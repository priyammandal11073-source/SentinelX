import { env } from '../config/env.js';
import { ApiError } from './errors.js';

const DEV_LOCAL_OR_LAN_ORIGIN_REGEX =
  /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/;

/**
 * Shared origin validation policy used by both Express HTTP CORS and Socket.IO CORS.
 * - Never allows wildcard '*' when credentials are enabled.
 * - Allows non-browser requests with no Origin header (agents, curl, internal services).
 * - Always permits explicitly configured CORS_ORIGIN entries.
 * - Permits localhost and RFC1918 LAN origins only when NODE_ENV === 'development'.
 */
export function isAllowedCorsOrigin(
  origin: string | undefined,
  options?: { allowedOrigins?: string; nodeEnv?: string }
): boolean {
  if (!origin) return true;

  const trimmed = origin.trim();
  if (!trimmed || trimmed === '*') return false;

  const rawAllowed = options?.allowedOrigins ?? env.CORS_ORIGIN;
  const nodeEnv = options?.nodeEnv ?? env.NODE_ENV;

  const allowedList = rawAllowed
    .split(',')
    .map((o) => o.trim())
    .filter((o) => o.length > 0 && o !== '*');

  if (allowedList.includes(trimmed)) {
    return true;
  }

  if (nodeEnv === 'development' && DEV_LOCAL_OR_LAN_ORIGIN_REGEX.test(trimmed)) {
    return true;
  }

  return false;
}

export function createCorsOriginCallback(
  errorMessage = (origin: string) => `CORS origin ${origin} not allowed`
) {
  return (
    origin: string | undefined,
    callback: (err: Error | null, allow?: boolean) => void
  ): void => {
    if (isAllowedCorsOrigin(origin)) {
      return callback(null, true);
    }
    return callback(ApiError.forbidden(errorMessage(origin || 'unknown'), 'CORS_ORIGIN_FORBIDDEN'));
  };
}
