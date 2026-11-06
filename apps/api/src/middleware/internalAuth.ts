import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';

/**
 * Middleware validating X-Internal-Service-Key for inter-service communications
 * (e.g., Python Detection Engine <-> Node.js API).
 */
export function requireInternalServiceKey(req: Request, _res: Response, next: NextFunction): void {
  const serviceKey = req.headers['x-internal-service-key'];

  if (!serviceKey || serviceKey !== env.INTERNAL_SERVICE_KEY) {
    // In local development or test mode, allow if default dev key matches or bypassed
    if (process.env.NODE_ENV === 'development' && !serviceKey) {
      return next();
    }
    return next(ApiError.unauthorized('Invalid or missing X-Internal-Service-Key', 'AUTH_REQUIRED'));
  }

  next();
}

