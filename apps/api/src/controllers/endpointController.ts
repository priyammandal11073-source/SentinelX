import { Request, Response, NextFunction } from 'express';
import * as agentService from '../services/agentService.js';
import { ApiError } from '../utils/errors.js';

export async function listEndpointsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const {
      page,
      limit,
      search,
      os_family,
      status,
      health,
      sort_by,
      sort_order,
    } = req.query;

    const result = await agentService.listEndpointsPaginated({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search: search as string,
      os_family: os_family as string,
      status: status as string,
      health: health as string,
      sort_by: sort_by as string,
      sort_order: sort_order as 'asc' | 'desc',
    });

    res.status(200).json({
      success: true,
      data: result.endpoints,
      pagination: result.pagination,
      metrics: result.metrics,
    });
  } catch (error) {
    next(error);
  }
}

export async function getEndpointHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const endpointId = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    if (!endpointId) {
      throw ApiError.badRequest('Endpoint ID is required', 'INVALID_ENDPOINT_ID');
    }
    const endpoint = await agentService.getEndpointDetails(endpointId);
    res.status(200).json({
      success: true,
      data: endpoint,
    });
  } catch (error) {
    next(error);
  }
}

export async function getEndpointEventsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const endpointId = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    if (!endpointId) {
      throw ApiError.badRequest('Endpoint ID is required', 'INVALID_ENDPOINT_ID');
    }
    const { page, limit, severity, search, start_date, end_date, event_code } = req.query;

    const result = await agentService.getEndpointEvents(endpointId, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      severity: severity as string,
      search: search as string,
      start_date: start_date as string,
      end_date: end_date as string,
      event_code: event_code ? Number(event_code) : undefined,
    });

    res.status(200).json({
      success: true,
      data: result.events,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

export async function getEndpointAlertsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const endpointId = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    if (!endpointId) {
      throw ApiError.badRequest('Endpoint ID is required', 'INVALID_ENDPOINT_ID');
    }
    const { page, limit, status, severity } = req.query;

    const result = await agentService.getEndpointAlerts(endpointId, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      status: status as string,
      severity: severity as string,
    });

    res.status(200).json({
      success: true,
      data: result.alerts,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

export async function toggleEndpointStatusHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const endpointId = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    if (!endpointId) {
      throw ApiError.badRequest('Endpoint ID is required', 'INVALID_ENDPOINT_ID');
    }
    if (typeof req.body?.is_disabled !== 'boolean') {
      throw ApiError.badRequest('is_disabled boolean field is required', 'INVALID_REQUEST_BODY');
    }

    const actor = {
      user_id: req.user?._id || req.user?.id || 'system',
      username: req.user?.username || 'system',
      ipAddress: req.ip || '127.0.0.1',
    };

    const updated = await agentService.toggleEndpointStatus(endpointId, req.body.is_disabled, actor);

    res.status(200).json({
      success: true,
      message: `Endpoint ${req.body.is_disabled ? 'disabled' : 'enabled'} successfully`,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function rotateEndpointKeyHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const endpointId = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    if (!endpointId) {
      throw ApiError.badRequest('Endpoint ID is required', 'INVALID_ENDPOINT_ID');
    }

    const actor = {
      user_id: req.user?._id || req.user?.id || 'system',
      username: req.user?.username || 'system',
      ipAddress: req.ip || '127.0.0.1',
    };

    const result = await agentService.rotateEndpointAgentKey(endpointId, actor);

    res.status(200).json({
      success: true,
      message: 'Agent API key rotated successfully. Store this key securely; it will not be displayed again.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function revokeEndpointAgentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const endpointId = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    if (!endpointId) {
      throw ApiError.badRequest('Endpoint ID is required', 'INVALID_ENDPOINT_ID');
    }

    const actor = {
      user_id: req.user?._id || req.user?.id || 'system',
      username: req.user?.username || 'system',
      ipAddress: req.ip || '127.0.0.1',
    };

    const result = await agentService.revokeEndpointAgent(endpointId, actor);

    res.status(200).json({
      success: true,
      message: 'Agent credentials permanently revoked',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
