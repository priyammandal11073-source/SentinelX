import { Request, Response, NextFunction } from 'express';
import * as incidentService from '../services/incidentService.js';
import { ApiError } from '../utils/errors.js';

function getActor(req: Request): incidentService.ServiceActor {
  if (!req.user) {
    throw ApiError.unauthorized('Authentication required');
  }
  return {
    user_id: req.user.id || req.user._id.toString(),
    username: req.user.username,
    role: req.user.role,
    ip_address: req.ip || (req.headers['x-forwarded-for'] as string) || '127.0.0.1',
    user_agent: req.headers['user-agent'],
  };
}

export async function createIncidentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const actor = getActor(req);
    const { title, description, severity, priority, classification, assigned_to, alert_ids } =
      req.body;

    const incident = await incidentService.createIncident(
      {
        title,
        description,
        severity,
        priority,
        classification,
        assigned_to,
        alert_ids,
      },
      actor
    );

    res.status(201).json({
      success: true,
      data: incident,
    });
  } catch (err) {
    next(err);
  }
}

export async function listIncidentsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const {
      search,
      severity,
      priority,
      status,
      classification,
      assigned_to,
      from,
      to,
      sort_by,
      sort_order,
      page,
      limit,
    } = req.query;

    const result = await incidentService.listIncidents({
      search: search as string,
      severity: severity as string,
      priority: priority as string,
      status: status as string,
      classification: classification as string,
      assigned_to: assigned_to as string,
      from: from as string,
      to: to as string,
      sort_by: sort_by as any,
      sort_order: sort_order as any,
      page: page ? parseInt(page as string, 10) : undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
    });

    res.status(200).json({
      success: true,
      data: result.incidents,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
}

export async function getIncidentDetailsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    const details = await incidentService.getIncidentDetails(id);

    res.status(200).json({
      success: true,
      data: details.incident,
      alerts: details.alerts,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateIncidentStatusHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const actor = getActor(req);
    const id = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    const { status, note } = req.body;

    if (!status) {
      throw ApiError.badRequest('Status parameter is required');
    }

    const updated = await incidentService.updateIncidentStatus(id, status, note, actor);

    res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

export async function assignIncidentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const actor = getActor(req);
    const id = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    const { analyst_id, note } = req.body;

    const updated = await incidentService.assignIncident(id, analyst_id, note, actor);

    res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

export async function addAlertsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const actor = getActor(req);
    const id = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    const { alert_ids } = req.body;

    if (!Array.isArray(alert_ids) || alert_ids.length === 0) {
      throw ApiError.badRequest('alert_ids must be a non-empty array of alert IDs');
    }

    const updated = await incidentService.addAlertsToIncident(id, alert_ids, actor);

    res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

export async function removeAlertHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const actor = getActor(req);
    const id = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    const alertId = (Array.isArray(req.params.alertId)
      ? req.params.alertId[0]
      : req.params.alertId) as string;

    const updated = await incidentService.removeAlertFromIncident(id, alertId, actor);

    res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

export async function addCommentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const actor = getActor(req);
    const id = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    const { content } = req.body;

    const updated = await incidentService.addIncidentComment(id, content, actor);

    res.status(201).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateIncidentDetailsHandler(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const actor = getActor(req);
    const id = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    const { classification, priority, containment_notes } = req.body;

    const updated = await incidentService.updateIncidentDetails(
      id,
      { classification, priority, containment_notes },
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
