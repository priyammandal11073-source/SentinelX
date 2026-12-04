import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { ApiError } from '../utils/errors.js';

/**
 * Middleware that verifies MongoDB connection readiness before proceeding to database-backed handlers.
 * Prevents requests from triggering Mongoose bufferCommands errors when the database is unavailable or connecting.
 */
export function requireDatabaseReady(_req: Request, _res: Response, next: NextFunction): void {
  if (mongoose.connection.readyState !== 1) {
    return next(
      ApiError.serviceUnavailable(
        'Security operations database is currently unavailable or connecting. Please retry shortly.',
        'DATABASE_UNAVAILABLE'
      )
    );
  }
  next();
}
