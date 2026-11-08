import { Request, Response, NextFunction } from 'express';

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

const agentRateLimits = new Map<string, RateLimitRecord>();

// Cleanup stale rate limit buckets every 60 seconds
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of agentRateLimits.entries()) {
    if (now > record.resetTime) {
      agentRateLimits.delete(key);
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
  return (req: Request, res: Response, next: NextFunction): void => {
    const agentId = req.agent?.agent_id || (req.headers['x-sentinelx-agent-id'] as string) || req.ip || 'anonymous';
    const now = Date.now();

    let record = agentRateLimits.get(agentId);
    if (!record || now > record.resetTime) {
      record = {
        count: 1,
        resetTime: now + windowMs,
      };
      agentRateLimits.set(agentId, record);
      return next();
    }

    record.count += 1;

    if (record.count > maxRequests) {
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
  };
}

/**
 * Resets rate limit map for testing purposes.
 */
export function resetRateLimits(): void {
  agentRateLimits.clear();
}

