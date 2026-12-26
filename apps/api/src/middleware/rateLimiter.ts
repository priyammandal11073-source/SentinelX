import { Request, Response, NextFunction } from 'express';
import { getSettingNumber } from '../services/settingsRuntimeService.js';
import { extractClientIp } from '../utils/userAgent.js';

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

interface AuthFailureBucket {
  failures: number;
  blockedUntil: number;
  resetTime: number;
}

const MAX_RATE_LIMIT_ENTRIES = 20_000;
const agentRateLimits = new Map<string, RateLimitRecord>();
const authRequestBuckets = new Map<string, RateLimitRecord>();
const authFailureBuckets = new Map<string, AuthFailureBucket>();

function setBounded<T>(map: Map<string, T>, key: string, value: T): void {
  if (!map.has(key) && map.size >= MAX_RATE_LIMIT_ENTRIES) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) {
      map.delete(oldestKey);
    }
  }
  map.set(key, value);
}

// Cleanup stale rate limit buckets every 60 seconds
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of agentRateLimits.entries()) {
    if (now > record.resetTime) {
      agentRateLimits.delete(key);
    }
  }
  for (const [key, record] of authRequestBuckets.entries()) {
    if (now > record.resetTime) {
      authRequestBuckets.delete(key);
    }
  }
  for (const [key, record] of authFailureBuckets.entries()) {
    if (now > record.resetTime && now > record.blockedUntil) {
      authFailureBuckets.delete(key);
    }
  }
}, 60000).unref();

/**
 * Enforces rate limiting on agent batch event ingestion.
 * Limit: 100 batches per 60-second rolling window per agent.
 * Returns 429 RATE_LIMIT_EXCEEDED with Retry-After: 5 if exceeded.
 */
export function agentRateLimiter(
  maxRequests = 100,
  windowMs = 60000,
  retryAfterSec = 5
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const agentId = req.agent?.agent_id || (req.headers['x-sentinelx-agent-id'] as string) || req.ip || 'anonymous';
      const now = Date.now();
      const effectiveMax = await getSettingNumber('rate_limit_per_agent', maxRequests, 10, 1000);

      let record = agentRateLimits.get(agentId);
      if (!record || now > record.resetTime) {
        record = {
          count: 1,
          resetTime: now + windowMs,
        };
        setBounded(agentRateLimits, agentId, record);
        return next();
      }

      record.count += 1;

      if (record.count > effectiveMax) {
        res.setHeader('Retry-After', retryAfterSec.toString());
        res.status(429).json({
          success: false,
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: `Agent rate limit exceeded. Please wait ${retryAfterSec} seconds before retrying.`,
            request_id: (req.headers['x-request-id'] as string) || 'unknown',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Rate limiter for authentication endpoints (login, MFA verify, passkey auth, recovery).
 * Enforces both rolling request burst limits and failed-attempt progressive throttling.
 */
export function authRateLimiter(options: {
  scope: string;
  maxRequests?: number;
  windowMs?: number;
  maxFailures?: number;
  blockDurationMs?: number;
}) {
  const {
    scope,
    maxRequests = 40,
    windowMs = 60_000,
    maxFailures = 12,
    blockDurationMs = 5 * 60_000,
  } = options;

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = extractClientIp(req);
    const identifier =
      typeof req.body?.username === 'string'
        ? req.body.username.trim().toLowerCase().slice(0, 100)
        : typeof req.body?.identifier === 'string'
          ? req.body.identifier.trim().toLowerCase().slice(0, 100)
          : '';

    const ipKey = `${scope}:${ip}`;
    const pairKey = identifier ? `${scope}:${ip}:${identifier}` : ipKey;
    const now = Date.now();

    // 1. Check active failure block on IP or IP+identifier
    const keysToCheck = pairKey === ipKey ? [ipKey] : [ipKey, pairKey];
    for (const k of keysToCheck) {
      const failRec = authFailureBuckets.get(k);
      if (failRec && failRec.blockedUntil > now) {
        const retryAfter = Math.max(1, Math.ceil((failRec.blockedUntil - now) / 1000));
        res.setHeader('Retry-After', retryAfter.toString());
        res.status(429).json({
          success: false,
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: `Too many failed authentication attempts. Please wait ${retryAfter} seconds before trying again.`,
            retry_after: retryAfter,
            request_id: (req.headers['x-request-id'] as string) || 'unknown',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }
    }

    // 2. Enforce rolling request burst limit per IP
    let reqRecord = authRequestBuckets.get(ipKey);
    if (!reqRecord || now > reqRecord.resetTime) {
      reqRecord = { count: 1, resetTime: now + windowMs };
      setBounded(authRequestBuckets, ipKey, reqRecord);
    } else {
      reqRecord.count += 1;
      if (reqRecord.count > maxRequests) {
        const retryAfter = Math.max(1, Math.ceil((reqRecord.resetTime - now) / 1000));
        res.setHeader('Retry-After', retryAfter.toString());
        res.status(429).json({
          success: false,
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: `Authentication rate limit exceeded. Please wait ${retryAfter} seconds before retrying.`,
            retry_after: retryAfter,
            request_id: (req.headers['x-request-id'] as string) || 'unknown',
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }
    }

    // 3. Record failure outcomes dynamically on response finish
    res.on('finish', () => {
      if (res.statusCode === 401 || res.statusCode === 403 || res.statusCode === 423) {
        const finishNow = Date.now();
        const failureTargets: Array<readonly [string, number]> =
          pairKey === ipKey
            ? [[ipKey, maxFailures] as const]
            : [
                [pairKey, maxFailures] as const,
                [ipKey, maxFailures * 2] as const,
              ];
        const maxFactor = Math.max(1, Math.ceil(blockDurationMs / 30_000));
        for (const [k, threshold] of failureTargets) {
          let fb = authFailureBuckets.get(k);
          if (!fb || finishNow > fb.resetTime) {
            fb = { failures: 1, blockedUntil: 0, resetTime: finishNow + 10 * 60_000 };
          } else {
            fb.failures += 1;
          }
          if (fb.failures >= threshold) {
            // Progressive backoff scaling dynamically up to blockDurationMs
            const factor = Math.min(maxFactor, Math.pow(2, fb.failures - threshold));
            const penaltyMs = Math.min(blockDurationMs, 30_000 * factor);
            fb.blockedUntil = finishNow + penaltyMs;
          }
          setBounded(authFailureBuckets, k, fb);
        }
      } else if (res.statusCode === 200 && identifier) {
        authFailureBuckets.delete(pairKey);
      }
    });

    next();
  };
}

/**
 * Resets rate limit map for testing purposes.
 */
export function resetRateLimits(): void {
  agentRateLimits.clear();
  authRequestBuckets.clear();
  authFailureBuckets.clear();
}

