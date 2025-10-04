export interface ApiErrorDetails {
  field?: string;
  value?: any;
  constraint?: string;
  code?: string;
  message?: string;
}

export interface ValidationErrorDetail {
  location: 'body' | 'params' | 'query' | 'headers';
  field: string;
  message: string;
  value?: any;
}

export interface DatabaseErrorDetail {
  operation: string;
  table?: string;
  constraint?: string;
  column?: string;
}

export interface AuthErrorDetail {
  type: 'token' | 'credentials' | 'permissions' | 'session';
  reason?: string;
}

export interface NetworkErrorDetail {
  service: string;
  endpoint?: string;
  timeout?: number;
  retryCount?: number;
}

export interface CalendarErrorDetail {
  provider: 'google' | 'outlook' | 'apple';
  operation: string;
  eventId?: string;
  syncId?: string;
}

export interface RateLimitErrorDetail {
  limit: number;
  windowMs: number;
  resetTime: Date;
  identifier: string;
}

// Error codes enum for consistent error handling
export enum ErrorCodes {
  // Validation errors (400)
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  INVALID_INPUT = 'INVALID_INPUT',
  MISSING_REQUIRED_FIELD = 'MISSING_REQUIRED_FIELD',
  INVALID_FORMAT = 'INVALID_FORMAT',
  
  // Authentication errors (401)
  UNAUTHORIZED = 'UNAUTHORIZED',
  TOKEN_INVALID = 'TOKEN_INVALID',
  TOKEN_EXPIRED = 'TOKEN_EXPIRED',
  CREDENTIALS_INVALID = 'CREDENTIALS_INVALID',
  
  // Authorization errors (403)
  FORBIDDEN = 'FORBIDDEN',
  INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',
  
  // Not found errors (404)
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',
  ROUTE_NOT_FOUND = 'ROUTE_NOT_FOUND',
  USER_NOT_FOUND = 'USER_NOT_FOUND',
  TASK_NOT_FOUND = 'TASK_NOT_FOUND',
  
  // Conflict errors (409)
  RESOURCE_CONFLICT = 'RESOURCE_CONFLICT',
  DUPLICATE_RESOURCE = 'DUPLICATE_RESOURCE',
  
  // Request errors (4xx)
  REQUEST_TIMEOUT = 'REQUEST_TIMEOUT',
  REQUEST_TOO_LARGE = 'REQUEST_TOO_LARGE',
  UNSUPPORTED_MEDIA_TYPE = 'UNSUPPORTED_MEDIA_TYPE',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  
  // Database errors (500)
  DATABASE_ERROR = 'DATABASE_ERROR',
  DATABASE_CONNECTION_ERROR = 'DATABASE_CONNECTION_ERROR',
  FOREIGN_KEY_VIOLATION = 'FOREIGN_KEY_VIOLATION',
  NOT_NULL_VIOLATION = 'NOT_NULL_VIOLATION',
  UNIQUE_VIOLATION = 'UNIQUE_VIOLATION',
  
  // External service errors (502, 503)
  EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
  CALENDAR_SYNC_ERROR = 'CALENDAR_SYNC_ERROR',
  OAUTH_ERROR = 'OAUTH_ERROR',
  
  // Network errors
  NETWORK_ERROR = 'NETWORK_ERROR',
  TIMEOUT_ERROR = 'TIMEOUT_ERROR',
  CONNECTION_ERROR = 'CONNECTION_ERROR',
  
  // Internal errors (500)
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR'
}

// Error severity levels
export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

// Error categories for monitoring and alerting
export enum ErrorCategory {
  VALIDATION = 'validation',
  AUTHENTICATION = 'authentication',
  AUTHORIZATION = 'authorization',
  DATABASE = 'database',
  EXTERNAL_SERVICE = 'external_service',
  NETWORK = 'network',
  INTERNAL = 'internal',
  SECURITY = 'security',
  PERFORMANCE = 'performance'
}

export interface ErrorMetadata {
  category: ErrorCategory;
  severity: ErrorSeverity;
  retryable: boolean;
  userFacing: boolean;
  alerting: boolean;
}

// Error code to metadata mapping
export const ERROR_METADATA: Record<ErrorCodes, ErrorMetadata> = {
  // Validation errors
  [ErrorCodes.VALIDATION_ERROR]: {
    category: ErrorCategory.VALIDATION,
    severity: ErrorSeverity.LOW,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  [ErrorCodes.INVALID_INPUT]: {
    category: ErrorCategory.VALIDATION,
    severity: ErrorSeverity.LOW,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  [ErrorCodes.MISSING_REQUIRED_FIELD]: {
    category: ErrorCategory.VALIDATION,
    severity: ErrorSeverity.LOW,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  [ErrorCodes.INVALID_FORMAT]: {
    category: ErrorCategory.VALIDATION,
    severity: ErrorSeverity.LOW,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  
  // Authentication errors
  [ErrorCodes.UNAUTHORIZED]: {
    category: ErrorCategory.AUTHENTICATION,
    severity: ErrorSeverity.MEDIUM,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  [ErrorCodes.TOKEN_INVALID]: {
    category: ErrorCategory.AUTHENTICATION,
    severity: ErrorSeverity.MEDIUM,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  [ErrorCodes.TOKEN_EXPIRED]: {
    category: ErrorCategory.AUTHENTICATION,
    severity: ErrorSeverity.LOW,
    retryable: true,
    userFacing: true,
    alerting: false
  },
  [ErrorCodes.CREDENTIALS_INVALID]: {
    category: ErrorCategory.AUTHENTICATION,
    severity: ErrorSeverity.MEDIUM,
    retryable: false,
    userFacing: true,
    alerting: true
  },
  
  // Authorization errors
  [ErrorCodes.FORBIDDEN]: {
    category: ErrorCategory.AUTHORIZATION,
    severity: ErrorSeverity.MEDIUM,
    retryable: false,
    userFacing: true,
    alerting: true
  },
  [ErrorCodes.INSUFFICIENT_PERMISSIONS]: {
    category: ErrorCategory.AUTHORIZATION,
    severity: ErrorSeverity.MEDIUM,
    retryable: false,
    userFacing: true,
    alerting: true
  },
  
  // Not found errors
  [ErrorCodes.RESOURCE_NOT_FOUND]: {
    category: ErrorCategory.VALIDATION,
    severity: ErrorSeverity.LOW,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  [ErrorCodes.ROUTE_NOT_FOUND]: {
    category: ErrorCategory.VALIDATION,
    severity: ErrorSeverity.LOW,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  [ErrorCodes.USER_NOT_FOUND]: {
    category: ErrorCategory.VALIDATION,
    severity: ErrorSeverity.LOW,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  [ErrorCodes.TASK_NOT_FOUND]: {
    category: ErrorCategory.VALIDATION,
    severity: ErrorSeverity.LOW,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  
  // Conflict errors
  [ErrorCodes.RESOURCE_CONFLICT]: {
    category: ErrorCategory.VALIDATION,
    severity: ErrorSeverity.MEDIUM,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  [ErrorCodes.DUPLICATE_RESOURCE]: {
    category: ErrorCategory.VALIDATION,
    severity: ErrorSeverity.LOW,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  
  // Request errors
  [ErrorCodes.REQUEST_TIMEOUT]: {
    category: ErrorCategory.NETWORK,
    severity: ErrorSeverity.MEDIUM,
    retryable: true,
    userFacing: true,
    alerting: true
  },
  [ErrorCodes.REQUEST_TOO_LARGE]: {
    category: ErrorCategory.VALIDATION,
    severity: ErrorSeverity.LOW,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  [ErrorCodes.UNSUPPORTED_MEDIA_TYPE]: {
    category: ErrorCategory.VALIDATION,
    severity: ErrorSeverity.LOW,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  [ErrorCodes.RATE_LIMIT_EXCEEDED]: {
    category: ErrorCategory.SECURITY,
    severity: ErrorSeverity.MEDIUM,
    retryable: true,
    userFacing: true,
    alerting: true
  },
  
  // Database errors
  [ErrorCodes.DATABASE_ERROR]: {
    category: ErrorCategory.DATABASE,
    severity: ErrorSeverity.HIGH,
    retryable: true,
    userFacing: false,
    alerting: true
  },
  [ErrorCodes.DATABASE_CONNECTION_ERROR]: {
    category: ErrorCategory.DATABASE,
    severity: ErrorSeverity.CRITICAL,
    retryable: true,
    userFacing: false,
    alerting: true
  },
  [ErrorCodes.FOREIGN_KEY_VIOLATION]: {
    category: ErrorCategory.DATABASE,
    severity: ErrorSeverity.MEDIUM,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  [ErrorCodes.NOT_NULL_VIOLATION]: {
    category: ErrorCategory.DATABASE,
    severity: ErrorSeverity.MEDIUM,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  [ErrorCodes.UNIQUE_VIOLATION]: {
    category: ErrorCategory.DATABASE,
    severity: ErrorSeverity.LOW,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  
  // External service errors
  [ErrorCodes.EXTERNAL_SERVICE_ERROR]: {
    category: ErrorCategory.EXTERNAL_SERVICE,
    severity: ErrorSeverity.HIGH,
    retryable: true,
    userFacing: false,
    alerting: true
  },
  [ErrorCodes.SERVICE_UNAVAILABLE]: {
    category: ErrorCategory.EXTERNAL_SERVICE,
    severity: ErrorSeverity.HIGH,
    retryable: true,
    userFacing: true,
    alerting: true
  },
  [ErrorCodes.CALENDAR_SYNC_ERROR]: {
    category: ErrorCategory.EXTERNAL_SERVICE,
    severity: ErrorSeverity.MEDIUM,
    retryable: true,
    userFacing: true,
    alerting: false
  },
  [ErrorCodes.OAUTH_ERROR]: {
    category: ErrorCategory.EXTERNAL_SERVICE,
    severity: ErrorSeverity.MEDIUM,
    retryable: false,
    userFacing: true,
    alerting: false
  },
  
  // Network errors
  [ErrorCodes.NETWORK_ERROR]: {
    category: ErrorCategory.NETWORK,
    severity: ErrorSeverity.MEDIUM,
    retryable: true,
    userFacing: false,
    alerting: true
  },
  [ErrorCodes.TIMEOUT_ERROR]: {
    category: ErrorCategory.NETWORK,
    severity: ErrorSeverity.MEDIUM,
    retryable: true,
    userFacing: true,
    alerting: true
  },
  [ErrorCodes.CONNECTION_ERROR]: {
    category: ErrorCategory.NETWORK,
    severity: ErrorSeverity.HIGH,
    retryable: true,
    userFacing: false,
    alerting: true
  },
  
  // Internal errors
  [ErrorCodes.INTERNAL_ERROR]: {
    category: ErrorCategory.INTERNAL,
    severity: ErrorSeverity.CRITICAL,
    retryable: false,
    userFacing: false,
    alerting: true
  },
  [ErrorCodes.CONFIGURATION_ERROR]: {
    category: ErrorCategory.INTERNAL,
    severity: ErrorSeverity.HIGH,
    retryable: false,
    userFacing: false,
    alerting: true
  },
  [ErrorCodes.UNKNOWN_ERROR]: {
    category: ErrorCategory.INTERNAL,
    severity: ErrorSeverity.HIGH,
    retryable: false,
    userFacing: false,
    alerting: true
  }
};