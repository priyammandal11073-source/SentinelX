import { Request, Response, NextFunction } from 'express';
import * as forensicsService from '../services/forensicsService.js';
import { ApiError } from '../utils/errors.js';
import { ServiceActor } from '../services/incidentService.js';

function getActor(req: Request): ServiceActor {
  if (!req.user) {
    throw ApiError.unauthorized('Authentication required');
  }
  return {
    user_id: req.user.id || (req.user as any)._id?.toString() || 'anonymous',
    username: req.user.username || 'analyst',
    role: req.user.role || 'ANALYST',
    ip_address: req.ip || (req.headers['x-forwarded-for'] as string) || '127.0.0.1',
    user_agent: req.headers['user-agent'],
  };
}

export async function getUnifiedTimelineHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id);
    const {
      page,
      limit,
      sort,
      entry_type,
      severity,
      search,
      start_time,
      end_time,
      endpoint,
      user,
    } = req.query;

    const result = await forensicsService.getUnifiedTimeline(id, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      sort: sort === 'asc' ? 'asc' : 'desc',
      entry_type: entry_type as string,
      severity: severity as string,
      search: search as string,
      start_time: start_time as string,
      end_time: end_time as string,
      endpoint: endpoint as string,
      user: user as string,
    });

    res.status(200).json({
      success: true,
      data: result.entries,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
}

export async function listEvidenceHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id);
    const evidence = await forensicsService.listEvidence(id);
    res.status(200).json({
      success: true,
      data: evidence,
    });
  } catch (err) {
    next(err);
  }
}

export async function createEvidenceHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const id = String(req.params.id);
    const evidence = await forensicsService.createEvidence(id, req.body, actor);
    res.status(201).json({
      success: true,
      data: evidence,
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyEvidenceHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const id = String(req.params.id);
    const evidenceId = String(req.params.evidenceId);
    const result = await forensicsService.verifyEvidenceIntegrity(id, evidenceId, actor);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteEvidenceHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const id = String(req.params.id);
    const evidenceId = String(req.params.evidenceId);
    await forensicsService.deleteEvidence(id, evidenceId, actor);
    res.status(200).json({
      success: true,
      message: 'Evidence deleted successfully',
    });
  } catch (err) {
    next(err);
  }
}

export async function getProcessTreeHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id);
    const result = await forensicsService.getProcessTree(id);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function getRelationshipGraphHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id);
    const result = await forensicsService.getRelationshipGraph(id);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function listFindingsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id);
    const findings = await forensicsService.listFindings(id);
    res.status(200).json({
      success: true,
      data: findings,
    });
  } catch (err) {
    next(err);
  }
}

export async function createFindingHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const id = String(req.params.id);
    const finding = await forensicsService.createFinding(id, req.body, actor);
    res.status(201).json({
      success: true,
      data: finding,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateFindingHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const id = String(req.params.id);
    const findingId = String(req.params.findingId);
    const finding = await forensicsService.updateFinding(id, findingId, req.body, actor);
    res.status(200).json({
      success: true,
      data: finding,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteFindingHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const actor = getActor(req);
    const id = String(req.params.id);
    const findingId = String(req.params.findingId);
    await forensicsService.deleteFinding(id, findingId, actor);
    res.status(200).json({
      success: true,
      message: 'Finding deleted successfully',
    });
  } catch (err) {
    next(err);
  }
}

export async function getForensicReportHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id);
    const report = await forensicsService.generateForensicReport(id);
    res.status(200).json({
      success: true,
      data: report,
    });
  } catch (err) {
    next(err);
  }
}
