import { Request, Response, NextFunction } from 'express';
import { BatchIngestPayloadSchema, ingestEventBatch, querySecurityEvents } from '../services/ingestionService.js';
import { ApiError } from '../utils/errors.js';

export async function ingestEventsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.agent || !req.endpoint) {
      throw ApiError.unauthorized('Agent authentication required', 'AGENT_UNAUTHENTICATED');
    }

    if (req.endpoint.is_disabled || req.agent.status === 'DISABLED') {
      throw ApiError.forbidden(
        'Endpoint event ingestion is disabled by an administrator',
        'ENDPOINT_DISABLED'
      );
    }

    // Check raw events array length before parsing to provide exact error code
    if (Array.isArray(req.body?.events) && req.body.events.length > 100) {
      throw ApiError.badRequest(
        'Batch size exceeded. Maximum allowed events per batch is 100',
        'BATCH_SIZE_EXCEEDED'
      );
    }

    const parsed = BatchIngestPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      throw ApiError.badRequest(
        'The submitted event batch contains schema validation errors',
        'INVALID_BATCH_PAYLOAD',
        parsed.error.errors
      );
    }

    const result = await ingestEventBatch(parsed.data, req.agent, req.endpoint);

    // Common Event Schema Ingestion Gateway explicitly returns HTTP 202 Accepted
    res.status(202).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function queryEventsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { hostname, event_code, user_name, severity, limit } = req.query;

    const events = await querySecurityEvents({
      hostname: hostname as string,
      event_code: event_code ? Number(event_code) : undefined,
      user_name: user_name as string,
      severity: severity as any,
      limit: limit ? Number(limit) : 50,
    });

    res.status(200).json({
      success: true,
      data: events,
    });
  } catch (error) {
    next(error);
  }
}

