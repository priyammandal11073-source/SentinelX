import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import * as logSourceService from '../services/logSourceService.js';
import { ApiError } from '../utils/errors.js';

const CreateLogSourceSchema = z.object({
  agent_id: z.string().optional(),
  endpoint_id: z.string().optional(),
  name: z.string().max(100).optional(),
  description: z.string().max(255).optional(),
  provider: z.string().min(1, 'provider is required'),
  channel: z.string().min(1, 'channel is required'),
  os_type: z.enum(['windows', 'linux']),
  filter_rules: z
    .object({
      included_event_ids: z.array(z.number().int()).optional(),
      excluded_event_ids: z.array(z.number().int()).optional(),
      max_batch_size: z.number().int().min(1).max(100).optional(),
      flush_interval_sec: z.number().int().min(1).max(60).optional(),
    })
    .optional(),
});

const UpdateLogSourceSchema = z.object({
  name: z.string().max(100).optional(),
  description: z.string().max(255).optional(),
  provider: z.string().min(1).optional(),
  channel: z.string().min(1).optional(),
  filter_rules: z
    .object({
      included_event_ids: z.array(z.number().int()).optional(),
      excluded_event_ids: z.array(z.number().int()).optional(),
      max_batch_size: z.number().int().min(1).max(100).optional(),
      flush_interval_sec: z.number().int().min(1).max(60).optional(),
    })
    .optional(),
});

const ToggleStatusSchema = z.object({
  is_enabled: z.boolean(),
});

export async function listLogSourcesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const {
      page,
      limit,
      search,
      os_type,
      status,
      provider,
      channel,
      activity,
      sort_by,
      sort_order,
    } = req.query;

    const result = await logSourceService.listLogSources({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search: search as string,
      os_type: os_type as string,
      status: status as string,
      provider: provider as string,
      channel: channel as string,
      activity: activity as string,
      sort_by: sort_by as string,
      sort_order: sort_order as 'asc' | 'desc',
    });

    res.status(200).json({
      success: true,
      data: result.sources,
      pagination: result.pagination,
      metrics: result.metrics,
    });
  } catch (error) {
    next(error);
  }
}

export async function getLogSourceMetricsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await logSourceService.listLogSources({ limit: 1 });
    res.status(200).json({
      success: true,
      data: result.metrics,
    });
  } catch (error) {
    next(error);
  }
}

export async function getLogSourceDetailsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const sourceId = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    if (!sourceId) {
      throw ApiError.badRequest('Log source ID is required', 'INVALID_SOURCE_ID');
    }

    const details = await logSourceService.getLogSourceDetails(sourceId);
    res.status(200).json({
      success: true,
      data: details,
    });
  } catch (error) {
    next(error);
  }
}

export async function createLogSourceHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required', 'AUTH_REQUIRED');
    }

    const parsed = CreateLogSourceSchema.safeParse(req.body);
    if (!parsed.success) {
      throw ApiError.badRequest('Invalid log source parameters', 'VALIDATION_FAILED', parsed.error.errors);
    }

    const source = await logSourceService.createLogSource(parsed.data, {
      userId: req.user.id,
      username: req.user.username,
      role: req.user.role,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(201).json({
      success: true,
      data: source,
      message: 'Log source registered successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function updateLogSourceHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required', 'AUTH_REQUIRED');
    }

    const sourceId = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    if (!sourceId) {
      throw ApiError.badRequest('Log source ID is required', 'INVALID_SOURCE_ID');
    }

    const parsed = UpdateLogSourceSchema.safeParse(req.body);
    if (!parsed.success) {
      throw ApiError.badRequest('Invalid log source update parameters', 'VALIDATION_FAILED', parsed.error.errors);
    }

    const updated = await logSourceService.updateLogSource(sourceId, parsed.data, {
      userId: req.user.id,
      username: req.user.username,
      role: req.user.role,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(200).json({
      success: true,
      data: updated,
      message: 'Log source configuration updated successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function toggleLogSourceStatusHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required', 'AUTH_REQUIRED');
    }

    const sourceId = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    if (!sourceId) {
      throw ApiError.badRequest('Log source ID is required', 'INVALID_SOURCE_ID');
    }

    const parsed = ToggleStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      throw ApiError.badRequest('is_enabled boolean is required', 'VALIDATION_FAILED', parsed.error.errors);
    }

    const result = await logSourceService.toggleLogSourceStatus(sourceId, parsed.data.is_enabled, {
      userId: req.user.id,
      username: req.user.username,
      role: req.user.role,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(200).json({
      success: true,
      data: result,
      message: `Log source ${parsed.data.is_enabled ? 'enabled' : 'disabled'} successfully`,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteLogSourceHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required', 'AUTH_REQUIRED');
    }

    const sourceId = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    if (!sourceId) {
      throw ApiError.badRequest('Log source ID is required', 'INVALID_SOURCE_ID');
    }

    const result = await logSourceService.deleteLogSource(sourceId, {
      userId: req.user.id,
      username: req.user.username,
      role: req.user.role,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(200).json({
      success: true,
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
}

export async function getLogSourceEventsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const sourceId = (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id) as string;
    if (!sourceId) {
      throw ApiError.badRequest('Log source ID is required', 'INVALID_SOURCE_ID');
    }

    const { page, limit, severity, search } = req.query;

    const result = await logSourceService.getLogSourceEvents(sourceId, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      severity: severity as string,
      search: search as string,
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
