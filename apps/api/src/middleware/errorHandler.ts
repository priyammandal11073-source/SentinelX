import { Request, Response, NextFunction } from 'express';

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
  details?: any[];
}

export function errorHandler(
  err: AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (res.headersSent) {
    next(err);
    return;
  }
  let statusCode = err.statusCode || 500;
  let errorCode = err.code || (statusCode >= 500 ? 'INTERNAL_SERVER_ERROR' : 'BAD_REQUEST');
  const requestId = (req.headers['x-request-id'] as string) || 'unknown';

  let message = err.message || 'An unexpected error occurred.';

  // Gracefully handle Mongoose connection buffer timeouts without exposing raw driver internals
  if (
    (err.name === 'MongooseError' &&
      (err.message.includes('buffering timed out') ||
        err.message.includes('before initial connection') ||
        err.message.includes('bufferCommands') ||
        err.message.includes('disconnected'))) ||
    err.message?.includes('before initial connection is complete') ||
    err.message?.includes('bufferCommands = false')
  ) {
    statusCode = 503;
    errorCode = 'DATABASE_UNAVAILABLE';
    message = 'Security operations database is currently connecting or unavailable. Please retry in a moment.';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    errorCode = 'INVALID_RESOURCE_ID';
    message = 'Invalid resource identifier format.';
  } else if (statusCode >= 500 && process.env.NODE_ENV === 'production') {
    message = 'An internal server error occurred. Please contact the administrator.';
  }

  console.error(`[Error] [${requestId}] ${err.name || 'Error'}: ${err.message}`, err.stack);

  res.status(statusCode).json({
    success: false,
    error: {
      code: errorCode,
      message,
      details: err.details || [],
      request_id: requestId,
      timestamp: new Date().toISOString(),
    },
  });
}
