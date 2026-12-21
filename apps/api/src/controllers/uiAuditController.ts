import { Request, Response, NextFunction } from 'express';
import * as uiAuditService from '../services/uiAuditService.js';
import { ApiError } from '../utils/errors.js';
import { extractClientIp } from '../utils/userAgent.js';

function requireAuthenticatedActor(req: Request): uiAuditService.AuditActor {
  if (!req.user || !req.user.id || !req.user.username || !req.user.username.trim()) {
    throw ApiError.unauthorized('Authenticated operator identity is required', 'AUTH_REQUIRED');
  }

  return {
    user_id: req.user.id,
    username: req.user.username.trim(),
    role: req.user.role || 'UNKNOWN',
    ip_address: extractClientIp(req),
    user_agent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : 'Unknown',
  };
}

export async function getAuditOverviewHandler(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const overview = await uiAuditService.getAuditOverview();
    res.status(200).json({
      success: true,
      data: overview,
    });
  } catch (err) {
    next(err);
  }
}

export async function getAuditIssuesHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { search, severity, category, classification, route, component, page, limit } = req.query;

    const result = await uiAuditService.getAuditIssues({
      search: search as string,
      severity: severity as string,
      category: category as string,
      classification: classification as string,
      route: route as string,
      component: component as string,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });

    res.status(200).json({
      success: true,
      data: result.issues,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        pages: result.total_pages,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getRepairProposalsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { state, search, route, page, limit } = req.query;

    const result = await uiAuditService.getRepairProposals({
      state: state as string,
      search: search as string,
      route: route as string,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });

    res.status(200).json({
      success: true,
      data: result.proposals,
      state_counts: result.state_counts,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        pages: result.total_pages,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getRepairProposalByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const proposal = await uiAuditService.getRepairProposalById(id);

    res.status(200).json({
      success: true,
      data: proposal,
    });
  } catch (err) {
    next(err);
  }
}

function extractOperationId(req: Request): string | undefined {
  const fromHeader = req.headers['x-idempotency-key'] || req.headers['x-operation-id'];
  if (typeof fromHeader === 'string' && fromHeader.trim()) return fromHeader.trim();
  if (typeof req.body?.operation_id === 'string' && req.body.operation_id.trim()) {
    return req.body.operation_id.trim();
  }
  return undefined;
}

export async function approveProposalHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const actor = requireAuthenticatedActor(req);

    const updated = await uiAuditService.approveProposal(id, actor, extractOperationId(req));

    res.status(200).json({
      success: true,
      data: updated,
      message: `Proposal '${id}' successfully approved`,
    });
  } catch (err) {
    next(err);
  }
}

export async function rejectProposalHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const actor = requireAuthenticatedActor(req);
    const { reason } = req.body;

    const updated = await uiAuditService.rejectProposal(id, reason, actor, extractOperationId(req));

    res.status(200).json({
      success: true,
      data: updated,
      message: `Proposal '${id}' rejected`,
    });
  } catch (err) {
    next(err);
  }
}

export async function applyProposalHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const actor = requireAuthenticatedActor(req);
    const updated = await uiAuditService.applyProposal(id, actor, extractOperationId(req));

    res.status(200).json({
      success: true,
      data: updated,
      message: `Proposal '${id}' successfully applied with backup snapshot`,
    });
  } catch (err) {
    next(err);
  }
}

export async function rollbackProposalHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const actor = requireAuthenticatedActor(req);
    const updated = await uiAuditService.rollbackProposal(id, actor, extractOperationId(req));

    res.status(200).json({
      success: true,
      data: updated,
      message: `Proposal '${id}' successfully rolled back`,
    });
  } catch (err) {
    next(err);
  }
}

export async function getScreenshotHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const filename = Array.isArray(req.params.filename) ? req.params.filename[0] : req.params.filename;
    const filePath = uiAuditService.getScreenshotPath(filename);

    res.sendFile(filePath);
  } catch (err) {
    next(err);
  }
}

export async function getAuditHistoryHandler(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const history = await uiAuditService.getAuditHistory();
    res.status(200).json({
      success: true,
      data: history,
    });
  } catch (err) {
    next(err);
  }
}
