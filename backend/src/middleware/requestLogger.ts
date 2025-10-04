import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { logApiRequest, perfLogger } from '../utils/logger';

// Extend Request interface to include timing
declare global {
  namespace Express {
    interface Request {
      startTime?: number;
      requestId?: string;
    }
  }
}

// Request ID middleware
export const requestIdMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  // Use existing request ID from headers or generate new one
  req.requestId = (req.headers['x-request-id'] as string) || uuidv4();
  
  // Add request ID to response headers
  res.setHeader('X-Request-ID', req.requestId || 'unknown');
  
  next();
};

// Request timing middleware
export const requestTimingMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  req.startTime = Date.now();
  next();
};

// Request logging middleware
export const requestLoggingMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  // Skip logging for health checks and static assets
  const skipPaths = ['/api/health', '/favicon.ico', '/robots.txt'];
  const shouldSkip = skipPaths.some(path => req.path.startsWith(path));
  
  if (shouldSkip) {
    return next();
  }

  // Log request completion
  const originalSend = res.send;
  res.send = function(body) {
    const responseTime = req.startTime ? Date.now() - req.startTime : undefined;
    
    // Log the API request
    logApiRequest(req, res, responseTime);
    
    // Log performance metrics for slow requests
    if (responseTime && responseTime > 1000) {
      perfLogger.warn('Slow API Request', {
        method: req.method,
        url: req.originalUrl,
        responseTime: `${responseTime}ms`,
        statusCode: res.statusCode,
        requestId: req.requestId
      });
    }
    
    return originalSend.call(this, body);
  };

  next();
};

// Request size limiting middleware
export const requestSizeLimitMiddleware = (maxSize: number = 10 * 1024 * 1024) => { // 10MB default
  return (req: Request, res: Response, next: NextFunction): void => {
    const contentLength = parseInt(req.headers['content-length'] || '0');
    
    if (contentLength > maxSize) {
      const error = new Error('Request entity too large') as any;
      error.statusCode = 413;
      error.code = 'REQUEST_TOO_LARGE';
      error.details = { contentLength, maxSize };
      return next(error);
    }
    
    next();
  };
};

// Request validation middleware
export const requestValidationMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  // Validate Content-Type for POST/PUT requests
  if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
    const contentType = req.headers['content-type'];
    
    if (!contentType || !contentType.includes('application/json')) {
      const error = new Error('Content-Type must be application/json') as any;
      error.statusCode = 415;
      error.code = 'UNSUPPORTED_MEDIA_TYPE';
      error.details = { receivedContentType: contentType };
      return next(error);
    }
  }
  
  // Validate required headers
  const requiredHeaders = ['user-agent'];
  for (const header of requiredHeaders) {
    if (!req.headers[header]) {
      const error = new Error(`Missing required header: ${header}`) as any;
      error.statusCode = 400;
      error.code = 'MISSING_REQUIRED_FIELD';
      error.details = { missingHeader: header };
      return next(error);
    }
  }
  
  next();
};

// Security headers middleware
export const securityHeadersMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  // Set security headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // Remove server information
  res.removeHeader('X-Powered-By');
  
  next();
};

// Rate limiting information middleware
export const rateLimitInfoMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  // Add rate limit headers (these would be set by actual rate limiting middleware)
  res.setHeader('X-RateLimit-Limit', '1000');
  res.setHeader('X-RateLimit-Remaining', '999');
  res.setHeader('X-RateLimit-Reset', Math.floor(Date.now() / 1000) + 3600);
  
  next();
};

// Combined middleware function
export const setupRequestMiddleware = () => {
  return [
    requestIdMiddleware,
    requestTimingMiddleware,
    securityHeadersMiddleware,
    rateLimitInfoMiddleware,
    requestSizeLimitMiddleware(),
    requestValidationMiddleware,
    requestLoggingMiddleware
  ];
};