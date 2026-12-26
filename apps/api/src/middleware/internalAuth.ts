import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';
import { getDecryptedSetting } from '../services/adminService.js';
import { timingSafeEqualStrings } from '../utils/crypto.js';

const DISALLOWED_PLACEHOLDER_KEYS = new Set([
  'sk_live_sentinelx_detection_internal_key',
  'dev_internal_secret_key_change_in_production',
]);

/**
 * Middleware validating X-Internal-Service-Key for inter-service communications
 * (e.g., Python Detection Engine <-> Node.js API).
 * Checks both configured env key and encrypted detection_api_key stored in SystemSetting
 * using constant-time comparison. Fails closed in all environments (including development)
 * and explicitly rejects known hardcoded placeholder keys.
 */
export async function requireInternalServiceKey(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const rawKey = req.headers['x-internal-service-key'];
  const serviceKey = typeof rawKey === 'string' ? rawKey.trim() : '';

  if (!serviceKey || DISALLOWED_PLACEHOLDER_KEYS.has(serviceKey)) {
    return next(ApiError.unauthorized('Invalid or missing X-Internal-Service-Key', 'AUTH_REQUIRED'));
  }

  if (
    env.INTERNAL_SERVICE_KEY &&
    !DISALLOWED_PLACEHOLDER_KEYS.has(env.INTERNAL_SERVICE_KEY.trim()) &&
    timingSafeEqualStrings(serviceKey, env.INTERNAL_SERVICE_KEY.trim())
  ) {
    return next();
  }

  try {
    const dbKey = await getDecryptedSetting('detection_api_key');
    const trimmedDbKey = typeof dbKey === 'string' ? dbKey.trim() : '';
    if (
      trimmedDbKey.length > 0 &&
      !DISALLOWED_PLACEHOLDER_KEYS.has(trimmedDbKey) &&
      timingSafeEqualStrings(serviceKey, trimmedDbKey)
    ) {
      return next();
    }
  } catch {
    // Fall through to unauthorized if DB unavailable
  }

  return next(ApiError.unauthorized('Invalid or missing X-Internal-Service-Key', 'AUTH_REQUIRED'));
}

