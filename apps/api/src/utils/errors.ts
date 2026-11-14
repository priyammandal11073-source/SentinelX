export class ApiError extends Error {
  public statusCode: number;
  public code: string;
  public details?: unknown[];

  constructor(statusCode: number, code: string, message: string, details?: unknown[]) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, ApiError.prototype);
  }

  static badRequest(message: string, code = 'VALIDATION_FAILED', details?: unknown[]) {
    return new ApiError(400, code, message, details);
  }

  static unauthorized(message: string, code = 'AUTH_REQUIRED', details?: unknown[]) {
    return new ApiError(401, code, message, details);
  }

  static forbidden(message = 'Access denied. Insufficient permissions.', code = 'FORBIDDEN_INSUFFICIENT_ROLE') {
    return new ApiError(403, code, message);
  }

  static notFound(message = 'Requested resource not found', code = 'RESOURCE_NOT_FOUND') {
    return new ApiError(404, code, message);
  }

  static conflict(message: string, code = 'DUPLICATE_RESOURCE') {
    return new ApiError(409, code, message);
  }

  static locked(message = 'Account is temporarily locked due to repeated authentication failures', code = 'ACCOUNT_LOCKED') {
    return new ApiError(423, code, message);
  }

  static internal(message = 'An unexpected internal error occurred', code = 'INTERNAL_SERVER_ERROR') {
    return new ApiError(500, code, message);
  }

  static serviceUnavailable(message = 'Service temporarily unavailable', code = 'SERVICE_UNAVAILABLE') {
    return new ApiError(503, code, message);
  }
}

