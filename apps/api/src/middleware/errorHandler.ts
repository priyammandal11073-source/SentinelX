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
  _next: NextFunction
): void {
  const statusCode = err.statusCode || 500;
  const errorCode = err.code || (statusCode >= 500 ? 'INTERNAL_SERVER_ERROR' : 'BAD_REQUEST');
  const requestId = (req.headers['x-request-id'] as string) || 'unknown';

  // Do not leak internal stack traces or database connection details to clients
  const message = statusCode >= 500 && process.env.NODE_ENV === 'production'
    ? 'An internal server error occurred. Please contact the administrator.'
    : err.message || 'An unexpected error occurred.';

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
