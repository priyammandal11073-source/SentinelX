import { Request, Response, NextFunction } from 'express';

function sanitizeObject(obj: any): void {
  if (!obj || typeof obj !== 'object') return;

  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      if (typeof obj[i] === 'object' && obj[i] !== null) {
        sanitizeObject(obj[i]);
      }
    }
    return;
  }

  for (const key of Object.keys(obj)) {
    // Detect and remove NoSQL operator injection, dot notation paths, and prototype pollution
    if (
      key.startsWith('$') ||
      key.includes('.') ||
      key === '__proto__' ||
      key === 'constructor' ||
      key === 'prototype'
    ) {
      delete obj[key];
    } else if (typeof obj[key] === 'object' && obj[key] !== null) {
      sanitizeObject(obj[key]);
    }
  }
}

/**
 * Global middleware that sanitizes request body, query parameters, and URL params
 * to prevent NoSQL query operator injection and prototype pollution.
 */
export function mongoSanitize(req: Request, _res: Response, next: NextFunction): void {
  if (req.body) sanitizeObject(req.body);
  if (req.query) sanitizeObject(req.query);
  if (req.params) sanitizeObject(req.params);
  next();
}
