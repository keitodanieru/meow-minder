import { Request, Response, NextFunction } from 'express';
import { ValidationError } from 'joi';
import { logger, securityLogger } from '../utils/logger';
import { 
  ErrorCodes, 
  ErrorSeverity, 
  ErrorCategory, 
  ERROR_METADATA,
  ValidationErrorDetail,
  DatabaseErrorDetail,
  AuthErrorDetail,
  NetworkErrorDetail,
  CalendarErrorDetail,
  RateLimitErrorDetail
} from '../types/errors';
import { trackError } from '../utils/errorMonitoring';

export interface ApiError extends Error {
  statusCode?: number;
  code?: ErrorCodes;
  details?: any;
  isOperational?: boolean;
  category?: ErrorCategory;
  severity?: ErrorSeverity;
  retryable?: boolean;
  userFacing?: boolean;
  requestId?: string;
}

// Create a standardized API error
export const createApiError = (
  message: string,
  statusCode: number = 500,
  code: ErrorCodes = ErrorCodes.INTERNAL_ERROR,
  details?: any,
  isOperational: boolean = true
): ApiError => {
  const error = new Error(message) as ApiError;
  const metadata = ERROR_METADATA[code];
  
  error.statusCode = statusCode;
  error.code = code;
  error.details = details;
  error.isOperational = isOperational;
  error.category = metadata.category;
  error.severity = metadata.severity;
  error.retryable = metadata.retryable;
  error.userFacing = metadata.userFacing;
  
  return error;
};

// Standardized error response format
export interface ErrorResponse {
  success: false;
  error: {
    code: ErrorCodes;
    message: string;
    details?: any;
    timestamp: Date;
    status?: number;
    requestId?: string;
    retryable?: boolean;
    category?: ErrorCategory;
    severity?: ErrorSeverity;
  };
}

// Create standardized error response
export const createErrorResponse = (
  error: ApiError | Error,
  requestId?: string
): ErrorResponse => {
  const apiError = error as ApiError;
  
  // Determine user-facing message
  const userMessage = apiError.userFacing !== false 
    ? apiError.message 
    : 'An unexpected error occurred';
  
  return {
    success: false,
    error: {
      code: apiError.code || ErrorCodes.INTERNAL_ERROR,
      message: userMessage || 'An unexpected error occurred',
      details: process.env.NODE_ENV === 'development' ? apiError.details : undefined,
      timestamp: new Date(),
      status: apiError.statusCode,
      requestId: requestId || apiError.requestId,
      retryable: apiError.retryable,
      category: apiError.category,
      severity: apiError.severity
    }
  };
};

// Handle Joi validation errors
const handleValidationError = (error: ValidationError): ApiError => {
  const details: ValidationErrorDetail[] = error.details.map(detail => ({
    location: 'body', // Default to body, can be overridden
    field: detail.path.join('.'),
    message: detail.message,
    value: detail.context?.value
  }));

  return createApiError(
    'Validation failed',
    400,
    ErrorCodes.VALIDATION_ERROR,
    details
  );
};

// Handle database errors
const handleDatabaseError = (error: any): ApiError => {
  const details: DatabaseErrorDetail = {
    operation: error.operation || 'unknown',
    table: error.table,
    constraint: error.constraint,
    column: error.column
  };

  // Handle different types of database errors
  if (error.code === '23505') { // PostgreSQL unique violation
    return createApiError(
      'Resource already exists',
      409,
      ErrorCodes.UNIQUE_VIOLATION,
      details
    );
  }

  if (error.code === '23503') { // PostgreSQL foreign key violation
    return createApiError(
      'Referenced resource not found',
      400,
      ErrorCodes.FOREIGN_KEY_VIOLATION,
      details
    );
  }

  if (error.code === '23502') { // PostgreSQL not null violation
    return createApiError(
      'Required field missing',
      400,
      ErrorCodes.NOT_NULL_VIOLATION,
      details
    );
  }

  // Supabase specific errors
  if (error.message?.includes('duplicate key')) {
    return createApiError(
      'Resource already exists',
      409,
      ErrorCodes.DUPLICATE_RESOURCE,
      details
    );
  }

  if (error.message?.includes('connection')) {
    return createApiError(
      'Database connection failed',
      503,
      ErrorCodes.DATABASE_CONNECTION_ERROR,
      details
    );
  }

  // Generic database error
  return createApiError(
    'Database operation failed',
    500,
    ErrorCodes.DATABASE_ERROR,
    details
  );
};

// Handle authentication errors
const handleAuthError = (error: any): ApiError => {
  const details: AuthErrorDetail = {
    type: 'token',
    reason: error.message
  };

  if (error.message?.includes('jwt') || error.message?.includes('token')) {
    details.type = 'token';
    if (error.message?.includes('expired')) {
      return createApiError(
        'Token has expired',
        401,
        ErrorCodes.TOKEN_EXPIRED,
        details
      );
    }
    return createApiError(
      'Invalid or malformed token',
      401,
      ErrorCodes.TOKEN_INVALID,
      details
    );
  }

  if (error.message?.includes('credentials')) {
    details.type = 'credentials';
    return createApiError(
      'Invalid credentials provided',
      401,
      ErrorCodes.CREDENTIALS_INVALID,
      details
    );
  }

  if (error.message?.includes('permission')) {
    details.type = 'permissions';
    return createApiError(
      'Insufficient permissions',
      403,
      ErrorCodes.INSUFFICIENT_PERMISSIONS,
      details
    );
  }

  if (error.message?.includes('unauthorized')) {
    details.type = 'session';
    return createApiError(
      'Authentication required',
      401,
      ErrorCodes.UNAUTHORIZED,
      details
    );
  }

  return createApiError(
    'Authentication failed',
    401,
    ErrorCodes.UNAUTHORIZED,
    details
  );
};

// Handle network/external service errors
const handleNetworkError = (error: any): ApiError => {
  const details: NetworkErrorDetail = {
    service: error.service || 'unknown',
    endpoint: error.endpoint,
    timeout: error.timeout,
    retryCount: error.retryCount
  };

  if (error.code === 'ECONNREFUSED') {
    return createApiError(
      'External service unavailable',
      503,
      ErrorCodes.SERVICE_UNAVAILABLE,
      details
    );
  }

  if (error.code === 'ETIMEDOUT' || error.code === 'TIMEOUT') {
    return createApiError(
      'Request timeout',
      408,
      ErrorCodes.TIMEOUT_ERROR,
      details
    );
  }

  if (error.code === 'ENOTFOUND' || error.code === 'ECONNRESET') {
    return createApiError(
      'Connection error',
      502,
      ErrorCodes.CONNECTION_ERROR,
      details
    );
  }

  return createApiError(
    'Network error occurred',
    502,
    ErrorCodes.NETWORK_ERROR,
    details
  );
};

// Handle calendar-specific errors
const handleCalendarError = (error: any): ApiError => {
  const details: CalendarErrorDetail = {
    provider: error.provider || 'google',
    operation: error.operation || 'unknown',
    eventId: error.eventId,
    syncId: error.syncId
  };

  if (error.message?.includes('oauth') || error.message?.includes('authorization')) {
    return createApiError(
      'Calendar authorization failed',
      401,
      ErrorCodes.OAUTH_ERROR,
      details
    );
  }

  if (error.message?.includes('quota') || error.message?.includes('rate limit')) {
    return createApiError(
      'Calendar API rate limit exceeded',
      429,
      ErrorCodes.RATE_LIMIT_EXCEEDED,
      details
    );
  }

  if (error.message?.includes('not found') || error.status === 404) {
    return createApiError(
      'Calendar event not found',
      404,
      ErrorCodes.RESOURCE_NOT_FOUND,
      details
    );
  }

  return createApiError(
    'Calendar synchronization failed',
    502,
    ErrorCodes.CALENDAR_SYNC_ERROR,
    details
  );
};

// Main error handling middleware
export const errorHandler = (
  error: Error | ApiError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Generate request ID for tracking
  const requestId = req.headers['x-request-id'] as string || 
                   `req_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;

  let apiError: ApiError;

  // Handle different types of errors
  if (error.name === 'ValidationError') {
    apiError = handleValidationError(error as ValidationError);
  } else if (error.message?.includes('database') || error.message?.includes('sql') || error.message?.includes('supabase')) {
    apiError = handleDatabaseError(error);
  } else if (error.message?.includes('calendar') || error.message?.includes('google') || error.message?.includes('oauth')) {
    apiError = handleCalendarError(error);
  } else if (error.message?.includes('auth') || error.message?.includes('token') || error.message?.includes('unauthorized')) {
    apiError = handleAuthError(error);
  } else if (error.message?.includes('network') || error.message?.includes('ECONN') || error.message?.includes('timeout')) {
    apiError = handleNetworkError(error);
  } else if ((error as ApiError).isOperational) {
    // Already a properly formatted API error
    apiError = error as ApiError;
  } else {
    // Unknown error - treat as internal server error
    apiError = createApiError(
      process.env.NODE_ENV === 'production' 
        ? 'Internal server error' 
        : error.message,
      500,
      ErrorCodes.INTERNAL_ERROR,
      process.env.NODE_ENV === 'development' ? { 
        stack: error.stack,
        originalMessage: error.message 
      } : undefined,
      false
    );
  }

  // Store request ID in error for tracking
  apiError.requestId = requestId;

  // Track error for monitoring and alerting
  trackError(apiError, req.user?.userId, req.originalUrl);

  // Log error with appropriate level based on severity
  let logLevel: 'error' | 'warn' | 'info' = 'error';
  
  if (apiError.severity === ErrorSeverity.LOW) {
    logLevel = 'info';
  } else if (apiError.severity === ErrorSeverity.MEDIUM) {
    logLevel = 'warn';
  } else {
    logLevel = 'error';
  }
  
  // Log security events separately
  if (apiError.category === ErrorCategory.SECURITY) {
    securityLogger.warn('Security Error Detected', {
      requestId,
      error: {
        message: apiError.message,
        code: apiError.code,
        category: apiError.category,
        severity: apiError.severity
      },
      request: {
        method: req.method,
        url: req.url,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        userId: req.user?.userId
      }
    });
  }
  
  logger[logLevel]('API Error', {
    requestId,
    error: {
      message: apiError.message,
      code: apiError.code,
      statusCode: apiError.statusCode,
      category: apiError.category,
      severity: apiError.severity,
      retryable: apiError.retryable,
      userFacing: apiError.userFacing,
      stack: process.env.NODE_ENV === 'development' ? apiError.stack : undefined,
      details: apiError.details
    },
    request: {
      method: req.method,
      url: req.url,
      headers: {
        'user-agent': req.get('User-Agent'),
        'content-type': req.get('Content-Type'),
        'authorization': req.get('Authorization') ? '[REDACTED]' : undefined
      },
      body: req.method !== 'GET' && process.env.NODE_ENV === 'development' ? req.body : undefined,
      userId: req.user?.userId,
      ip: req.ip
    },
    performance: {
      responseTime: req.startTime ? Date.now() - req.startTime : undefined
    }
  });

  // Send error response
  const errorResponse = createErrorResponse(apiError, requestId);
  res.status(apiError.statusCode || 500).json(errorResponse);
};

// Async error wrapper for route handlers
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Not found handler
export const notFoundHandler = (req: Request, res: Response, next: NextFunction): void => {
  const error = createApiError(
    `Route ${req.method} ${req.originalUrl} not found`,
    404,
    ErrorCodes.ROUTE_NOT_FOUND
  );
  next(error);
};

// Request timeout handler
export const timeoutHandler = (timeoutMs: number = 30000) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const timeout = setTimeout(() => {
      const error = createApiError(
        `Request timeout after ${timeoutMs}ms`,
        408,
        ErrorCodes.REQUEST_TIMEOUT,
        { timeoutMs, url: req.originalUrl }
      );
      next(error);
    }, timeoutMs);

    // Clear timeout when response finishes
    res.on('finish', () => {
      clearTimeout(timeout);
    });

    next();
  };
};

// Rate limiting error handler
export const rateLimitHandler = (req: Request, res: Response): void => {
  const details: RateLimitErrorDetail = {
    limit: parseInt(res.getHeader('X-RateLimit-Limit') as string) || 100,
    windowMs: 15 * 60 * 1000, // 15 minutes default
    resetTime: new Date(Date.now() + 15 * 60 * 1000),
    identifier: req.user?.userId || req.ip || 'unknown'
  };

  const errorResponse = createErrorResponse(
    createApiError(
      'Too many requests, please try again later',
      429,
      ErrorCodes.RATE_LIMIT_EXCEEDED,
      details
    ),
    req.requestId
  );
  
  res.status(429).json(errorResponse);
};