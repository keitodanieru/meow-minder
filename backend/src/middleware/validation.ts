import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { createApiError } from './errorHandler';
import { securityLogger } from '../utils/logger';
import { ErrorCodes } from '../types/errors';

// Validation options
interface ValidationOptions {
  body?: Joi.ObjectSchema;
  params?: Joi.ObjectSchema;
  query?: Joi.ObjectSchema;
  headers?: Joi.ObjectSchema;
  stripUnknown?: boolean;
  abortEarly?: boolean;
}

// Create validation middleware
export const validate = (options: ValidationOptions) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const errors: any[] = [];

    // Validate request body
    if (options.body && req.body) {
      const { error, value } = options.body.validate(req.body, {
        stripUnknown: options.stripUnknown ?? true,
        abortEarly: options.abortEarly ?? false
      });

      if (error) {
        errors.push(...error.details.map(detail => ({
          location: 'body',
          field: detail.path.join('.'),
          message: detail.message,
          value: detail.context?.value
        })));
      } else {
        req.body = value;
      }
    }

    // Validate request parameters
    if (options.params && req.params) {
      const { error, value } = options.params.validate(req.params, {
        stripUnknown: options.stripUnknown ?? true,
        abortEarly: options.abortEarly ?? false
      });

      if (error) {
        errors.push(...error.details.map(detail => ({
          location: 'params',
          field: detail.path.join('.'),
          message: detail.message,
          value: detail.context?.value
        })));
      } else {
        req.params = value;
      }
    }

    // Validate query parameters
    if (options.query && req.query) {
      const { error, value } = options.query.validate(req.query, {
        stripUnknown: options.stripUnknown ?? true,
        abortEarly: options.abortEarly ?? false
      });

      if (error) {
        errors.push(...error.details.map(detail => ({
          location: 'query',
          field: detail.path.join('.'),
          message: detail.message,
          value: detail.context?.value
        })));
      } else {
        req.query = value;
      }
    }

    // Validate headers
    if (options.headers && req.headers) {
      const { error } = options.headers.validate(req.headers, {
        stripUnknown: true,
        abortEarly: false
      });

      if (error) {
        errors.push(...error.details.map(detail => ({
          location: 'headers',
          field: detail.path.join('.'),
          message: detail.message,
          value: detail.context?.value
        })));
      }
    }

    // If there are validation errors, return them
    if (errors.length > 0) {
      // Log security event for potential malicious input
      if (errors.some(err => err.message.includes('script') || err.message.includes('sql'))) {
        securityLogger.warn('Potential malicious input detected', {
          requestId: req.requestId,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          errors: errors
        });
      }

      const validationError = createApiError(
        'Validation failed',
        400,
        ErrorCodes.VALIDATION_ERROR,
        errors
      );

      return next(validationError);
    }

    next();
  };
};

// Common validation schemas
export const commonSchemas = {
  // MongoDB ObjectId validation
  objectId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).message('Invalid ID format'),

  // UUID validation
  uuid: Joi.string().uuid().message('Invalid UUID format'),

  // Email validation
  email: Joi.string().email().max(255).message('Invalid email format'),

  // Password validation
  password: Joi.string()
    .min(8)
    .max(128)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .message('Password must be 8-128 characters with at least one uppercase, lowercase, number, and special character'),

  // URL validation
  url: Joi.string().uri().max(2048).message('Invalid URL format'),

  // Date validation
  date: Joi.date().iso().message('Invalid date format (ISO 8601 required)'),

  // Pagination parameters
  pagination: Joi.object({
    limit: Joi.number().integer().min(1).max(100).default(20),
    skip: Joi.number().integer().min(0).default(0),
    page: Joi.number().integer().min(1).default(1)
  }),

  // Sorting parameters
  sort: Joi.object({
    field: Joi.string().max(50),
    order: Joi.string().valid('asc', 'desc').default('asc')
  })
};

// Sanitization functions
export const sanitize = {
  // Remove HTML tags and dangerous characters
  html: (str: string): string => {
    return str.replace(/<[^>]*>/g, '').trim();
  },

  // Remove SQL injection patterns
  sql: (str: string): string => {
    const sqlPatterns = [
      /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION|SCRIPT)\b)/gi,
      /(--|\/\*|\*\/|;)/g,
      /(\b(OR|AND)\s+\d+\s*=\s*\d+)/gi
    ];

    let sanitized = str;
    sqlPatterns.forEach(pattern => {
      sanitized = sanitized.replace(pattern, '');
    });

    return sanitized.trim();
  },

  // Remove XSS patterns
  xss: (str: string): string => {
    const xssPatterns = [
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
      /javascript:/gi,
      /on\w+\s*=/gi,
      /<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi
    ];

    let sanitized = str;
    xssPatterns.forEach(pattern => {
      sanitized = sanitized.replace(pattern, '');
    });

    return sanitized.trim();
  },

  // General sanitization
  general: (str: string): string => {
    return sanitize.xss(sanitize.sql(sanitize.html(str)));
  }
};

// Input sanitization middleware
export const sanitizeInput = (req: Request, res: Response, next: NextFunction): void => {
  const sanitizeObject = (obj: any): any => {
    if (typeof obj === 'string') {
      return sanitize.general(obj);
    }

    if (Array.isArray(obj)) {
      return obj.map(sanitizeObject);
    }

    if (obj && typeof obj === 'object') {
      const sanitized: any = {};
      for (const [key, value] of Object.entries(obj)) {
        sanitized[key] = sanitizeObject(value);
      }
      return sanitized;
    }

    return obj;
  };

  // Sanitize request body
  if (req.body) {
    req.body = sanitizeObject(req.body);
  }

  // Sanitize query parameters
  if (req.query) {
    req.query = sanitizeObject(req.query);
  }

  next();
};

// Rate limiting by user ID
export const rateLimitByUser = (maxRequests: number = 100, windowMs: number = 15 * 60 * 1000) => {
  const userRequests = new Map<string, { count: number; resetTime: number }>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const userId = req.user?.userId || req.ip || 'anonymous';
    const now = Date.now();

    // Clean up expired entries
    for (const [key, value] of userRequests.entries()) {
      if (now > value.resetTime) {
        userRequests.delete(key);
      }
    }

    // Get or create user entry
    let userEntry = userRequests.get(userId);
    if (!userEntry || now > userEntry.resetTime) {
      userEntry = {
        count: 0,
        resetTime: now + windowMs
      };
      userRequests.set(userId, userEntry);
    }

    // Check rate limit
    if (userEntry.count >= maxRequests) {
      securityLogger.warn('Rate limit exceeded', {
        userId,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        requestCount: userEntry.count,
        maxRequests
      });

      const error = createApiError(
        'Rate limit exceeded. Please try again later.',
        429,
        ErrorCodes.RATE_LIMIT_EXCEEDED,
        {
          maxRequests,
          windowMs,
          resetTime: new Date(userEntry.resetTime)
        }
      );

      return next(error);
    }

    // Increment counter
    userEntry.count++;

    // Add rate limit headers
    res.setHeader('X-RateLimit-Limit', maxRequests);
    res.setHeader('X-RateLimit-Remaining', maxRequests - userEntry.count);
    res.setHeader('X-RateLimit-Reset', Math.floor(userEntry.resetTime / 1000));

    next();
  };
};