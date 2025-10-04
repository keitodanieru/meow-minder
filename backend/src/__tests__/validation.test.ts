import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { 
  validate, 
  sanitizeInput, 
  rateLimitByUser,
  sanitize,
  commonSchemas
} from '../middleware/validation';
import { ErrorCodes } from '../types/errors';

// Mock logger
jest.mock('../utils/logger', () => ({
  securityLogger: {
    warn: jest.fn()
  }
}));

describe('Validation Middleware', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockReq = {
      body: {},
      params: {},
      query: {},
      headers: {},
      ip: '127.0.0.1'
    };
    
    mockRes = {
      setHeader: jest.fn()
    };
    
    mockNext = jest.fn();
  });

  describe('validate middleware', () => {
    it('should validate request body successfully', () => {
      const schema = Joi.object({
        name: Joi.string().required(),
        email: Joi.string().email().required()
      });

      mockReq.body = {
        name: 'John Doe',
        email: 'john@example.com'
      };

      const middleware = validate({ body: schema });
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
      expect(mockReq.body).toEqual({
        name: 'John Doe',
        email: 'john@example.com'
      });
    });

    it('should fail validation with invalid data', () => {
      const schema = Joi.object({
        name: Joi.string().required(),
        email: Joi.string().email().required()
      });

      mockReq.body = {
        name: '',
        email: 'invalid-email'
      };

      const middleware = validate({ body: schema });
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          code: ErrorCodes.VALIDATION_ERROR,
          statusCode: 400,
          details: expect.arrayContaining([
            expect.objectContaining({
              location: 'body',
              field: 'name'
            }),
            expect.objectContaining({
              location: 'body',
              field: 'email'
            })
          ])
        })
      );
    });

    it('should validate request parameters', () => {
      const schema = Joi.object({
        id: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required()
      });

      mockReq.params = {
        id: '507f1f77bcf86cd799439011'
      };

      const middleware = validate({ params: schema });
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should validate query parameters', () => {
      const schema = Joi.object({
        limit: Joi.number().integer().min(1).max(100),
        page: Joi.number().integer().min(1)
      });

      mockReq.query = {
        limit: '20',
        page: '1'
      };

      const middleware = validate({ query: schema });
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should validate headers', () => {
      const schema = Joi.object({
        'content-type': Joi.string().valid('application/json').required()
      });

      mockReq.headers = {
        'content-type': 'application/json'
      };

      const middleware = validate({ headers: schema });
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should strip unknown fields when enabled', () => {
      const schema = Joi.object({
        name: Joi.string().required()
      });

      mockReq.body = {
        name: 'John Doe',
        unknownField: 'should be removed'
      };

      const middleware = validate({ body: schema, stripUnknown: true });
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
      expect(mockReq.body).toEqual({ name: 'John Doe' });
    });
  });

  describe('sanitizeInput middleware', () => {
    it('should sanitize HTML tags from strings', () => {
      mockReq.body = {
        name: '<script>alert("xss")</script>John Doe',
        description: '<p>Valid content</p>'
      };

      sanitizeInput(mockReq as Request, mockRes as Response, mockNext);

      expect(mockReq.body.name).not.toContain('<script>');
      expect(mockReq.body.description).not.toContain('<p>');
      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should sanitize SQL injection patterns', () => {
      mockReq.body = {
        search: "'; DROP TABLE users; --",
        filter: "1 OR 1=1"
      };

      sanitizeInput(mockReq as Request, mockRes as Response, mockNext);

      expect(mockReq.body.search).not.toContain('DROP TABLE');
      expect(mockReq.body.filter).not.toContain('OR 1=1');
      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should sanitize nested objects and arrays', () => {
      mockReq.body = {
        user: {
          name: '<script>alert("xss")</script>John',
          tags: ['<img src=x onerror=alert(1)>', 'valid tag']
        }
      };

      sanitizeInput(mockReq as Request, mockRes as Response, mockNext);

      expect(mockReq.body.user.name).not.toContain('<script>');
      expect(mockReq.body.user.tags[0]).not.toContain('onerror');
      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should sanitize query parameters', () => {
      mockReq.query = {
        search: '<script>alert("xss")</script>test'
      };

      sanitizeInput(mockReq as Request, mockRes as Response, mockNext);

      expect(mockReq.query.search).not.toContain('<script>');
      expect(mockNext).toHaveBeenCalledWith();
    });
  });

  describe('rateLimitByUser middleware', () => {
    beforeEach(() => {
      // Clear any existing rate limit data
      jest.clearAllTimers();
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should allow requests within rate limit', () => {
      mockReq.user = { userId: 'user-123' };
      
      const middleware = rateLimitByUser(10, 60000); // 10 requests per minute
      
      // Make 5 requests
      for (let i = 0; i < 5; i++) {
        middleware(mockReq as Request, mockRes as Response, mockNext);
      }

      expect(mockNext).toHaveBeenCalledTimes(5);
      expect(mockNext).toHaveBeenCalledWith(); // No error
    });

    it('should block requests exceeding rate limit', () => {
      mockReq.user = { userId: 'user-123' };
      
      const middleware = rateLimitByUser(3, 60000); // 3 requests per minute
      
      // Make 4 requests (should block the 4th)
      for (let i = 0; i < 4; i++) {
        middleware(mockReq as Request, mockRes as Response, mockNext);
      }

      // First 3 should pass
      expect(mockNext).toHaveBeenCalledTimes(4);
      
      // Last call should have error
      const lastCall = (mockNext as jest.Mock).mock.calls[3][0];
      expect(lastCall).toMatchObject({
        code: ErrorCodes.RATE_LIMIT_EXCEEDED,
        statusCode: 429
      });
    });

    it('should use IP address when user is not authenticated', () => {
      mockReq.user = undefined;
      mockReq.ip = '192.168.1.1';
      
      const middleware = rateLimitByUser(2, 60000);
      
      // Make 3 requests
      for (let i = 0; i < 3; i++) {
        middleware(mockReq as Request, mockRes as Response, mockNext);
      }

      // First 2 should pass, 3rd should be blocked
      const lastCall = (mockNext as jest.Mock).mock.calls[2][0];
      expect(lastCall).toMatchObject({
        code: ErrorCodes.RATE_LIMIT_EXCEEDED
      });
    });

    it('should reset rate limit after time window', () => {
      mockReq.user = { userId: 'user-123' };
      
      const middleware = rateLimitByUser(2, 60000); // 2 requests per minute
      
      // Make 2 requests
      middleware(mockReq as Request, mockRes as Response, mockNext);
      middleware(mockReq as Request, mockRes as Response, mockNext);
      
      // Advance time by 61 seconds
      jest.advanceTimersByTime(61000);
      
      // Should be able to make requests again
      middleware(mockReq as Request, mockRes as Response, mockNext);
      
      expect(mockNext).toHaveBeenCalledTimes(3);
      expect((mockNext as jest.Mock).mock.calls[2][0]).toBeUndefined();
    });

    it('should set rate limit headers', () => {
      mockReq.user = { userId: 'user-123' };
      
      const middleware = rateLimitByUser(10, 60000);
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.setHeader).toHaveBeenCalledWith('X-RateLimit-Limit', 10);
      expect(mockRes.setHeader).toHaveBeenCalledWith('X-RateLimit-Remaining', 9);
      expect(mockRes.setHeader).toHaveBeenCalledWith('X-RateLimit-Reset', expect.any(Number));
    });
  });

  describe('sanitize functions', () => {
    describe('sanitize.html', () => {
      it('should remove HTML tags', () => {
        const input = '<p>Hello <strong>world</strong></p>';
        const result = sanitize.html(input);
        expect(result).toBe('Hello world');
      });

      it('should handle malicious scripts', () => {
        const input = '<script>alert("xss")</script>Hello';
        const result = sanitize.html(input);
        expect(result).toBe('Hello');
      });
    });

    describe('sanitize.sql', () => {
      it('should remove SQL injection patterns', () => {
        const input = "'; DROP TABLE users; --";
        const result = sanitize.sql(input);
        expect(result).not.toContain('DROP TABLE');
        expect(result).not.toContain('--');
      });

      it('should remove OR/AND patterns', () => {
        const input = "1 OR 1=1";
        const result = sanitize.sql(input);
        expect(result).not.toContain('OR 1=1');
      });
    });

    describe('sanitize.xss', () => {
      it('should remove XSS patterns', () => {
        const input = '<img src=x onerror=alert(1)>';
        const result = sanitize.xss(input);
        expect(result).not.toContain('onerror');
      });

      it('should remove javascript: URLs', () => {
        const input = 'javascript:alert("xss")';
        const result = sanitize.xss(input);
        expect(result).not.toContain('javascript:');
      });
    });

    describe('sanitize.general', () => {
      it('should apply all sanitization methods', () => {
        const input = '<script>alert("xss")</script><p>Hello</p>; DROP TABLE users;';
        const result = sanitize.general(input);
        
        expect(result).not.toContain('<script>');
        expect(result).not.toContain('<p>');
        expect(result).not.toContain('DROP TABLE');
      });
    });
  });

  describe('commonSchemas', () => {
    it('should validate MongoDB ObjectId', () => {
      const validId = '507f1f77bcf86cd799439011';
      const invalidId = 'invalid-id';

      const { error: validError } = commonSchemas.objectId.validate(validId);
      const { error: invalidError } = commonSchemas.objectId.validate(invalidId);

      expect(validError).toBeUndefined();
      expect(invalidError).toBeDefined();
    });

    it('should validate email addresses', () => {
      const validEmail = 'test@example.com';
      const invalidEmail = 'invalid-email';

      const { error: validError } = commonSchemas.email.validate(validEmail);
      const { error: invalidError } = commonSchemas.email.validate(invalidEmail);

      expect(validError).toBeUndefined();
      expect(invalidError).toBeDefined();
    });

    it('should validate strong passwords', () => {
      const strongPassword = 'StrongPass123!';
      const weakPassword = 'weak';

      const { error: strongError } = commonSchemas.password.validate(strongPassword);
      const { error: weakError } = commonSchemas.password.validate(weakPassword);

      expect(strongError).toBeUndefined();
      expect(weakError).toBeDefined();
    });

    it('should validate URLs', () => {
      const validUrl = 'https://example.com';
      const invalidUrl = 'not-a-url';

      const { error: validError } = commonSchemas.url.validate(validUrl);
      const { error: invalidError } = commonSchemas.url.validate(invalidUrl);

      expect(validError).toBeUndefined();
      expect(invalidError).toBeDefined();
    });

    it('should validate ISO dates', () => {
      const validDate = '2023-12-01T10:00:00.000Z';
      const invalidDate = '2023-13-01'; // Invalid month

      const { error: validError } = commonSchemas.date.validate(validDate);
      const { error: invalidError } = commonSchemas.date.validate(invalidDate);

      expect(validError).toBeUndefined();
      expect(invalidError).toBeDefined();
    });
  });
});