import { Request, Response, NextFunction } from 'express';
import * as alertService from '../services/alertService.js';
import { AlertSeverity, AlertStatus } from '../models/Alert.js';

export async function listAlertsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const {
      search,
      status,
      severity,
      mitre_technique,
      hostname,
      user_name,
      source_ip,
      assigned_to,
      from,
      to,
      sort_by,
      sort_order,
      page,
      limit,
    } = req.query;

    const result = await alertService.listAlerts({
      search: search as string,
      status: status as any,
      severity: severity as any,
      mitre_technique: mitre_technique as string,
      hostname: hostname as string,
      user_name: user_name as string,
      source_ip: source_ip as string,
      assigned_to: assigned_to as string,
      from: from ? new Date(from as string) : undefined,
      to: to ? new Date(to as string) : undefined,
      sort_by: sort_by as any,
      sort_order: sort_order as any,
      page: page ? parseInt(page as string, 10) : undefined,
      limit: limit ? parseInt(limit as string, 10) : undefined,
    });

    res.status(200).json({
      success: true,
      data: result.alerts,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        total_pages: result.total_pages,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAlertHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const alert = await alertService.getAlertById(id);
    res.status(200).json({
      success: true,
      data: alert,
    });
  } catch (error) {
    next(error);
  }
}

export async function getAlertDetailsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const details = await alertService.getAlertDetails(id);
    res.status(200).json({
      success: true,
      data: details.alert,
      related_alerts: details.related_alerts,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAlertStatusHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { status, rationale, note } = req.body;
    const user = (req as any).user;
    const author = user?.username || 'analyst';
    const alert = await alertService.updateAlertStatus(id, status, note || rationale, author);
    res.status(200).json({
      success: true,
      data: alert,
    });
  } catch (error) {
    next(error);
  }
}

export async function assignAlertHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { analyst_id, note } = req.body;
    const user = (req as any).user;
    const author = user?.username || 'analyst';
    const alert = await alertService.assignAlert(id, analyst_id, note, author);
    res.status(200).json({
      success: true,
      data: alert,
    });
  } catch (error) {
    next(error);
  }
}

export async function listAnalystsHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    const analysts = await alertService.listAnalysts();
    res.status(200).json({
      success: true,
      data: analysts,
    });
  } catch (error) {
    next(error);
  }
}

export async function internalAlertWebhookHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await alertService.createInternalAlert(req.body);
    res.status(201).json({
      success: true,
      data: result.alert,
      deduplicated: result.deduplicated,
    });
  } catch (error) {
    next(error);
  }
}
