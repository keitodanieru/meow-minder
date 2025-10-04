import { Request, Response, NextFunction } from 'express';
import { ValidationError } from 'joi';
import { 
  errorHandler, 
  createApiError, 
  createErrorResponse,
  notFoundHandler,
  timeoutHandler,
  rateLimitHandler
} from '../middleware/errorHandler';
import { ErrorCodes, ErrorSeverity, ErrorCategory } from '../types/errors';

// Mock logger
jest.mock('../utils/logger', () => ({
  logger: {
    error: jest.fn(),
    warn: jest.fn(),
    info: jest.fn()
  },
  securityLogger: {
    warn: jest.fn()
  }
}));

// Mock error monitoring
jest.mock('../utils/errorMonitoring', () => ({
  trackError: jest.fn()
}));

describe('Error Handler Middleware', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockReq = {
      method: 'GET',
      url: '/api/test',
      originalUrl: '/api/test',
      headers: { 'user-agent': 'test-agent' },
      ip: '127.0.0.1',
      user: { userId: 'test-user' }
    };
    
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      setHeader: jest.fn(),
      getHeader: jest.fn()
    };
    
    mockNext = jest.fn();
  });

  describe('createApiError', () => {
    it('should create a standardized API error with metadata', () => {
      const error = createApiError(
        'Test error',
        400,
        ErrorCodes.VALIDATION_ERROR,
        { field: 'test' }
      );

      expect(error.message).toBe('Test error');
      expect(error.statusCode).toBe(400);
      expect(error.code).toBe(ErrorCodes.VALIDATION_ERROR);
      expect(error.details).toEqual({ field: 'test' });
      expect(error.category).toBe(ErrorCategory.VALIDATION);
      expect(error.severity).toBe(ErrorSeverity.LOW);
      expect(error.retryable).toBe(false);
      expect(error.userFacing).toBe(true);
    });

    it('should use default values when not provided', () => {
      const error = createApiError('Test error');

      expect(error.statusCode).toBe(500);
      expect(error.code).toBe(ErrorCodes.INTERNAL_ERROR);
      expect(error.isOperational).toBe(true);
    });
  });

  describe('createErrorResponse', () => {
    it('should create a standardized error response', () => {
      const error = createApiError(
        'Test error',
        400,
        ErrorCodes.VALIDATION_ERROR
      );
      
      const response = createErrorResponse(error, 'req-123');

      expect(response.success).toBe(false);
      expect(response.error.code).toBe(ErrorCodes.VALIDATION_ERROR);
      expect(response.error.message).toBe('Test error');
      expect(response.error.requestId).toBe('req-123');
      expect(response.error.retryable).toBe(false);
      expect(response.error.category).toBe(ErrorCategory.VALIDATION);
    });

    it('should hide internal error details in production', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const error = createApiError(
        'Internal error',
        500,
        ErrorCodes.INTERNAL_ERROR,
        { sensitive: 'data' }
      );
      
      const response = createErrorResponse(error);

      expect(response.error.details).toBeUndefined();
      
      process.env.NODE_ENV = originalEnv;
    });
  });

  describe('errorHandler', () => {
    it('should handle validation errors correctly', () => {
      const validationError = new ValidationError('Validation failed', [
        {
          message: 'Field is required',
          path: ['name'],
          type: 'any.required',
          context: { key: 'name' }
        }
      ], 'test');

      errorHandler(validationError, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCodes.VALIDATION_ERROR,
            message: 'Validation failed'
          })
        })
      );
    });

    it('should handle database errors correctly', () => {
      const dbError = new Error('Database connection failed');
      dbError.message = 'database connection error';

      errorHandler(dbError, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCodes.DATABASE_ERROR
          })
        })
      );
    });

    it('should handle authentication errors correctly', () => {
      const authError = new Error('Invalid token');
      authError.message = 'jwt malformed';

      errorHandler(authError, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCodes.TOKEN_INVALID
          })
        })
      );
    });

    it('should handle calendar errors correctly', () => {
      const calendarError = new Error('Calendar sync failed');
      calendarError.message = 'google calendar api error';

      errorHandler(calendarError, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(502);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCodes.CALENDAR_SYNC_ERROR
          })
        })
      );
    });

    it('should handle network errors correctly', () => {
      const networkError = new Error('Connection refused') as any;
      networkError.code = 'ECONNREFUSED';

      errorHandler(networkError, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(503);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCodes.SERVICE_UNAVAILABLE
          })
        })
      );
    });

    it('should handle unknown errors as internal errors', () => {
      const unknownError = new Error('Something went wrong');

      errorHandler(unknownError, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCodes.INTERNAL_ERROR
          })
        })
      );
    });

    it('should preserve already formatted API errors', () => {
      const apiError = createApiError(
        'Custom error',
        422,
        ErrorCodes.RESOURCE_CONFLICT
      );

      errorHandler(apiError, mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(422);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCodes.RESOURCE_CONFLICT,
            message: 'Custom error'
          })
        })
      );
    });
  });

  describe('notFoundHandler', () => {
    it('should create a 404 error for undefined routes', () => {
      notFoundHandler(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 404,
          code: ErrorCodes.ROUTE_NOT_FOUND,
          message: 'Route GET /api/test not found'
        })
      );
    });
  });

  describe('timeoutHandler', () => {
    it('should create timeout middleware with custom timeout', () => {
      const timeoutMiddleware = timeoutHandler(5000);
      
      // Mock setTimeout to immediately call the callback
      const originalSetTimeout = global.setTimeout;
      global.setTimeout = jest.fn((callback) => {
        callback();
        return 123 as any;
      });

      timeoutMiddleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 408,
          code: ErrorCodes.REQUEST_TIMEOUT,
          message: 'Request timeout after 5000ms'
        })
      );

      global.setTimeout = originalSetTimeout;
    });
  });

  describe('rateLimitHandler', () => {
    it('should create rate limit error response', () => {
      mockRes.getHeader = jest.fn().mockReturnValue('100');
      
      rateLimitHandler(mockReq as Request, mockRes as Response);

      expect(mockRes.status).toHaveBeenCalledWith(429);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCodes.RATE_LIMIT_EXCEEDED,
            message: 'Too many requests, please try again later'
          })
        })
      );
    });
  });
});