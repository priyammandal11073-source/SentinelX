import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';
import { getDecryptedSetting } from '../services/adminService.js';

/**
 * Middleware validating X-Internal-Service-Key for inter-service communications
 * (e.g., Python Detection Engine <-> Node.js API).
 * Checks both configured env key and encrypted detection_api_key stored in SystemSetting.
 */
export async function requireInternalServiceKey(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const serviceKey = req.headers['x-internal-service-key'];

  if (typeof serviceKey === 'string' && serviceKey === env.INTERNAL_SERVICE_KEY) {
    return next();
  }

  if (typeof serviceKey === 'string' && serviceKey.length > 0) {
    try {
      const dbKey = await getDecryptedSetting('detection_api_key');
      if (typeof dbKey === 'string' && dbKey.length > 0 && serviceKey === dbKey) {
        return next();
      }
    } catch {
      // Fall through to unauthorized if DB unavailable
    }
  }

  // In local development mode, allow if default dev key omitted
  if (process.env.NODE_ENV === 'development' && !serviceKey) {
    return next();
  }

  return next(ApiError.unauthorized('Invalid or missing X-Internal-Service-Key', 'AUTH_REQUIRED'));
}

