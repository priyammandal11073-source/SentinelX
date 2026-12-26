import { Request, Response, NextFunction } from 'express';
import * as playbookService from '../services/playbookService.js';
import { parseBooleanValue } from '../services/settingsRuntimeService.js';
import { extractClientIp } from '../utils/userAgent.js';
import { ApiError } from '../utils/errors.js';
import { ServiceActor } from '../services/playbookService.js';

function getActor(req: Request): ServiceActor {
  if (!req.user) {
    throw ApiError.unauthorized('Authentication required');
  }
  return {
    user_id: req.user.id || (req.user as any)._id?.toString() || 'anonymous',
    username: req.user.username || 'analyst',
    role: req.user.role || 'SECURITY_ANALYST',
    permissions: req.user.permissions || [],
    ip_address: extractClientIp(req),
    user_agent: req.headers['user-agent'],
  };
}

export async function listPlaybooksHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { search, category, severity, enabled } = req.query;
    const playbooks = await playbookService.listPlaybooks({
      search: search as string,
      category: category as string,
      severity: severity as string,
      enabled: enabled !== undefined ? enabled === 'true' : undefined,
    });

    res.status(200).json({
      success: true,
      data: playbooks,
    });
  } catch (err) {
    next(err);
  }
}

export async function getPlaybookHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id);
    const playbook = await playbookService.getPlaybook(id);
    res.status(200).json({
      success: true,
      data: playbook,
    });
  } catch (err) {
    next(err);
  }
}

export async function createPlaybookHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const playbook = await playbookService.createPlaybook(req.body, actor);
    res.status(201).json({
      success: true,
      data: playbook,
    });
  } catch (err) {
    next(err);
  }
}

export async function updatePlaybookHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const id = String(req.params.id);
    const playbook = await playbookService.updatePlaybook(id, req.body, actor);
    res.status(200).json({
      success: true,
      data: playbook,
    });
  } catch (err) {
    next(err);
  }
}

export async function togglePlaybookHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const id = String(req.params.id);
    const { enabled } = req.body;
    const playbook = await playbookService.togglePlaybookEnabled(
      id,
      parseBooleanValue(enabled, false),
      actor
    );
    res.status(200).json({
      success: true,
      data: playbook,
    });
  } catch (err) {
    next(err);
  }
}

export async function deletePlaybookHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const id = String(req.params.id);
    await playbookService.deletePlaybook(id, actor);
    res.status(200).json({
      success: true,
      message: 'Playbook deleted successfully',
    });
  } catch (err) {
    next(err);
  }
}

export async function requestExecutionHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const id = String(req.params.id);
    const execution = await playbookService.requestPlaybookExecution(id, req.body, actor);
    res.status(201).json({
      success: true,
      data: execution,
    });
  } catch (err) {
    next(err);
  }
}

export async function listExecutionsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { playbook_id, status, endpoint_id, alert_id, incident_id, page, limit } = req.query;
    const result = await playbookService.listExecutions({
      playbook_id: playbook_id as string,
      status: status as string,
      endpoint_id: endpoint_id as string,
      alert_id: alert_id as string,
      incident_id: incident_id as string,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });

    res.status(200).json({
      success: true,
      data: result.executions,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
}

export async function getPendingApprovalsHandler(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const pending = await playbookService.getPendingApprovals();
    res.status(200).json({
      success: true,
      data: pending,
    });
  } catch (err) {
    next(err);
  }
}

export async function getExecutionByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const executionId = String(req.params.executionId);
    const execution = await playbookService.getExecutionById(executionId);
    res.status(200).json({
      success: true,
      data: execution,
    });
  } catch (err) {
    next(err);
  }
}

export async function approveExecutionHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const executionId = String(req.params.executionId);
    const { rationale } = req.body;
    const execution = await playbookService.approveExecution(executionId, rationale, actor);
    res.status(200).json({
      success: true,
      data: execution,
    });
  } catch (err) {
    next(err);
  }
}

export async function rejectExecutionHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const executionId = String(req.params.executionId);
    const { rationale } = req.body;
    const execution = await playbookService.rejectExecution(executionId, rationale, actor);
    res.status(200).json({
      success: true,
      data: execution,
    });
  } catch (err) {
    next(err);
  }
}

export async function cancelExecutionHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const executionId = String(req.params.executionId);
    const { reason } = req.body;
    const execution = await playbookService.cancelExecution(executionId, reason, actor);
    res.status(200).json({
      success: true,
      data: execution,
    });
  } catch (err) {
    next(err);
  }
}
