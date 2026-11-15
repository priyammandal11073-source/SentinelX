import { Request, Response, NextFunction } from 'express';
import * as reportingService from '../services/reportingService.js';
import { ComplianceFramework, CoverageStatus } from '../models/ComplianceMapping.js';
import { ApiError } from '../utils/errors.js';

const VALID_FRAMEWORKS: ComplianceFramework[] = ['NIST_CSF', 'CIS_CONTROLS', 'ISO_27001'];
const VALID_STATUSES: CoverageStatus[] = ['IMPLEMENTED', 'PARTIAL', 'UNSUPPORTED'];

function getActor(req: Request) {
  if (!req.user) {
    throw ApiError.unauthorized('Authentication required');
  }
  return {
    user_id: req.user.id || (req.user as any)._id?.toString() || 'anonymous',
    username: req.user.username || 'analyst',
    role: req.user.role || 'SECURITY_ANALYST',
    ip_address: req.ip || (req.headers['x-forwarded-for'] as string) || '127.0.0.1',
  };
}

export async function getComplianceMatrixHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { framework, status } = req.query;

    if (framework && !VALID_FRAMEWORKS.includes(framework as ComplianceFramework)) {
      throw ApiError.badRequest(
        `Invalid framework filter. Allowed values: ${VALID_FRAMEWORKS.join(', ')}`
      );
    }

    if (status && !VALID_STATUSES.includes(status as CoverageStatus)) {
      throw ApiError.badRequest(
        `Invalid status filter. Allowed values: ${VALID_STATUSES.join(', ')}`
      );
    }

    const matrix = await reportingService.getComplianceControlsWithEvidence(
      framework as ComplianceFramework | undefined,
      status as CoverageStatus | undefined
    );

    res.status(200).json({
      success: true,
      data: matrix,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateControlMappingHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const control_id = String(req.params.control_id);
    const { framework, coverage_status, rationale, linked_rule_ids } = req.body;

    if (!framework || !VALID_FRAMEWORKS.includes(framework)) {
      throw ApiError.badRequest(
        `Missing or invalid 'framework'. Allowed: ${VALID_FRAMEWORKS.join(', ')}`
      );
    }

    if (coverage_status && !VALID_STATUSES.includes(coverage_status)) {
      throw ApiError.badRequest(
        `Invalid 'coverage_status'. Allowed: ${VALID_STATUSES.join(', ')}`
      );
    }

    const updated = await reportingService.updateComplianceControlMapping(
      control_id,
      framework,
      {
        coverage_status,
        rationale,
        linked_rule_ids,
      },
      actor
    );

    res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}
