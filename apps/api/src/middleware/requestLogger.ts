import { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';

const SAFE_REQUEST_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();
  const rawRequestId = typeof req.headers['x-request-id'] === 'string' ? req.headers['x-request-id'].trim() : '';
  const requestId = SAFE_REQUEST_ID_REGEX.test(rawRequestId)
    ? rawRequestId
    : `req_${crypto.randomBytes(6).toString('hex')}`;
  req.headers['x-request-id'] = requestId;
  res.setHeader('X-Request-Id', requestId);

  res.on('finish', () => {
    const duration = Date.now() - start;
    const logLevel = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
    console.log(`[${new Date().toISOString()}] [${logLevel.toUpperCase()}] [${requestId}] ${req.method} ${req.originalUrl} ${res.statusCode} - ${duration}ms`);
  });

  next();
}
