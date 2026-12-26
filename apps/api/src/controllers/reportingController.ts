import { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import * as reportingService from '../services/reportingService.js';
import { ReportType } from '../models/GeneratedReport.js';
import { ApiError } from '../utils/errors.js';
import { extractClientIp } from '../utils/userAgent.js';

const VALID_REPORT_TYPES: ReportType[] = [
  'SOC_OVERVIEW',
  'ALERT_SUMMARY',
  'INCIDENT_REPORT',
  'ENDPOINT_HEALTH',
  'THREAT_INTELLIGENCE',
  'DETECTION_COVERAGE',
  'ANALYST_ACTIVITY',
  'AUDIT_REPORT',
];

function canReadAudit(req: Request): boolean {
  if (!req.user) return false;
  if (req.user.role === 'ADMIN') return true;
  return (req.user.permissions || []).some(
    (p) => (p.module === '*' || p.module.toLowerCase() === 'audit') && p.actions.includes('READ')
  );
}

function assertAuditReportPermission(req: Request, reportType: string): void {
  if (reportType === 'AUDIT_REPORT' && !canReadAudit(req)) {
    throw ApiError.forbidden(
      'Access forbidden: AUDIT_REPORT requires ADMIN role or audit:READ permission',
      'FORBIDDEN_INSUFFICIENT_ROLE'
    );
  }
}

function getActor(req: Request) {
  if (!req.user) {
    throw ApiError.unauthorized('Authentication required');
  }
  return {
    user_id: req.user.id || (req.user as any)._id?.toString() || 'anonymous',
    username: req.user.username || 'analyst',
    role: req.user.role || 'SECURITY_ANALYST',
    ip_address: extractClientIp(req),
  };
}

export async function generateReportHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const { report_type, time_window, custom_start, custom_end, filters } = req.body;

    if (!report_type || !VALID_REPORT_TYPES.includes(report_type)) {
      throw ApiError.badRequest(
        `Invalid or missing report_type. Allowed: ${VALID_REPORT_TYPES.join(', ')}`
      );
    }

    assertAuditReportPermission(req, report_type);

    const report = await reportingService.generateReportAndFiles(
      report_type,
      time_window || '7d',
      custom_start,
      custom_end,
      filters || {},
      actor
    );

    res.status(201).json({
      success: true,
      data: report,
    });
  } catch (err) {
    next(err);
  }
}

export async function previewReportHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { report_type, time_window, custom_start, custom_end, filters } = req.body;

    if (!report_type || !VALID_REPORT_TYPES.includes(report_type)) {
      throw ApiError.badRequest(
        `Invalid or missing report_type. Allowed: ${VALID_REPORT_TYPES.join(', ')}`
      );
    }

    assertAuditReportPermission(req, report_type);

    const preview = await reportingService.previewReportData(
      report_type,
      time_window || '7d',
      custom_start,
      custom_end,
      filters || {}
    );

    res.status(200).json({
      success: true,
      data: preview,
    });
  } catch (err) {
    next(err);
  }
}

export async function listReportsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { report_type, limit, skip } = req.query;
    const allowAudit = canReadAudit(req);
    if (report_type === 'AUDIT_REPORT' && !allowAudit) {
      throw ApiError.forbidden(
        'Access forbidden: AUDIT_REPORT requires ADMIN role or audit:READ permission',
        'FORBIDDEN_INSUFFICIENT_ROLE'
      );
    }
    const result = await reportingService.listGeneratedReports({
      report_type: report_type as string | undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
      skip: skip ? parseInt(skip as string, 10) : undefined,
      excludeAuditReports: !allowAudit,
    });

    res.status(200).json({
      success: true,
      data: result.reports,
      meta: {
        total: result.total,
        limit: limit ? parseInt(limit as string, 10) : 50,
        skip: skip ? parseInt(skip as string, 10) : 0,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getReportByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id);
    const report = await reportingService.getGeneratedReportById(id);

    assertAuditReportPermission(req, report.report_type);

    res.status(200).json({
      success: true,
      data: report,
    });
  } catch (err) {
    next(err);
  }
}

export async function downloadReportHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const id = String(req.params.id);
    const format = String(req.params.format || '').toLowerCase();

    if (!format || !['pdf', 'csv', 'json'].includes(format)) {
      throw ApiError.badRequest("Invalid format parameter. Must be 'pdf', 'csv', or 'json'");
    }

    const fileMeta = await reportingService.getReportDownloadFile(
      id,
      format as 'pdf' | 'csv' | 'json',
      actor,
      canReadAudit(req)
    );

    res.setHeader('Content-Type', fileMeta.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${fileMeta.fileName}"`);
    res.setHeader('X-Report-SHA256', fileMeta.hash);
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, X-Report-SHA256');

    const stream = fs.createReadStream(fileMeta.filePath);
    stream.on('error', (streamErr) => {
      next(streamErr);
    });
    stream.pipe(res);
  } catch (err) {
    next(err);
  }
}

export async function deleteReportHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const id = String(req.params.id);

    await reportingService.deleteGeneratedReport(id, actor);

    res.status(200).json({
      success: true,
      message: `Report '${id}' successfully deleted`,
    });
  } catch (err) {
    next(err);
  }
}
