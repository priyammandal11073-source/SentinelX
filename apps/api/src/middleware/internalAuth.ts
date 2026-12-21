import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';
import { getDecryptedSetting } from '../services/adminService.js';
import { timingSafeEqualStrings } from '../utils/crypto.js';

/**
 * Middleware validating X-Internal-Service-Key for inter-service communications
 * (e.g., Python Detection Engine <-> Node.js API).
 * Checks both configured env key and encrypted detection_api_key stored in SystemSetting
 * using constant-time comparison. Fails closed in all environments (including development).
 */
export async function requireInternalServiceKey(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const rawKey = req.headers['x-internal-service-key'];
  const serviceKey = typeof rawKey === 'string' ? rawKey.trim() : '';

  if (!serviceKey) {
    return next(ApiError.unauthorized('Invalid or missing X-Internal-Service-Key', 'AUTH_REQUIRED'));
  }

  if (env.INTERNAL_SERVICE_KEY && timingSafeEqualStrings(serviceKey, env.INTERNAL_SERVICE_KEY)) {
    return next();
  }

  try {
    const dbKey = await getDecryptedSetting('detection_api_key');
    if (typeof dbKey === 'string' && dbKey.trim().length > 0 && timingSafeEqualStrings(serviceKey, dbKey.trim())) {
      return next();
    }
  } catch {
    // Fall through to unauthorized if DB unavailable
  }

  return next(ApiError.unauthorized('Invalid or missing X-Internal-Service-Key', 'AUTH_REQUIRED'));
}

