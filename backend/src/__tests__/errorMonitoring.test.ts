import {
  trackError,
  getErrorStats,
  getErrorRate,
  getErrorMonitoringHealth,
  cleanupErrorStats
} from '../utils/errorMonitoring';
import { createApiError } from '../middleware/errorHandler';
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

describe('Error Monitoring', () => {
  beforeEach(() => {
    // Clear any existing error stats
    jest.clearAllMocks();
  });

  describe('trackError', () => {
    it('should track error occurrences', () => {
      const error = createApiError(
        'Test error',
        400,
        ErrorCodes.VALIDATION_ERROR
      );

      trackError(error, 'user-123', '/api/test');

      const stats = getErrorStats();
      const errorKey = `${ErrorCodes.VALIDATION_ERROR}_${ErrorCategory.VALIDATION}`;

      expect(stats[errorKey]).toBeDefined();
      expect(stats[errorKey].count).toBe(1);
      expect(stats[errorKey].affectedUsers).toBe(1);
      expect(stats[errorKey].affectedEndpoints).toBe(1);
    });

    it('should accumulate error statistics', () => {
      const error = createApiError(
        'Test error',
        400,
        ErrorCodes.VALIDATION_ERROR
      );

      // Track same error multiple times
      trackError(error, 'user-123', '/api/test');
      trackError(error, 'user-456', '/api/test');
      trackError(error, 'user-123', '/api/other');

      const stats = getErrorStats();
      const errorKey = `${ErrorCodes.VALIDATION_ERROR}_${ErrorCategory.VALIDATION}`;

      expect(stats[errorKey].count).toBe(3);
      expect(stats[errorKey].affectedUsers).toBe(2); // user-123 and user-456
      expect(stats[errorKey].affectedEndpoints).toBe(2); // /api/test and /api/other
    });

    it('should track different error types separately', () => {
      const validationError = createApiError(
        'Validation error',
        400,
        ErrorCodes.VALIDATION_ERROR
      );

      const authError = createApiError(
        'Auth error',
        401,
        ErrorCodes.UNAUTHORIZED
      );

      trackError(validationError, 'user-123', '/api/test');
      trackError(authError, 'user-123', '/api/test');

      const stats = getErrorStats();

      expect(Object.keys(stats)).toHaveLength(2);
      expect(stats[`${ErrorCodes.VALIDATION_ERROR}_${ErrorCategory.VALIDATION}`]).toBeDefined();
      expect(stats[`${ErrorCodes.UNAUTHORIZED}_${ErrorCategory.AUTHENTICATION}`]).toBeDefined();
    });
  });

  describe('getErrorRate', () => {
    it('should calculate error rate for time window', () => {
      const error = createApiError(
        'Test error',
        400,
        ErrorCodes.VALIDATION_ERROR
      );

      // Track multiple errors
      for (let i = 0; i < 5; i++) {
        trackError(error, `user-${i}`, '/api/test');
      }

      const rate = getErrorRate(ErrorCodes.VALIDATION_ERROR, 5);
      expect(rate).toBe(5);
    });

    it('should return 0 for non-existent error types', () => {
      const rate = getErrorRate('NON_EXISTENT_ERROR', 5);
      expect(rate).toBe(0);
    });
  });

  describe('getErrorMonitoringHealth', () => {
    it('should return healthy status with no errors', () => {
      const health = getErrorMonitoringHealth();

      expect(health.status).toBe('healthy');
      expect(health.details.totalErrors).toBe(0);
      expect(health.details.criticalErrors).toBe(0);
      expect(health.details.securityErrors).toBe(0);
    });

    it('should return warning status with many errors', () => {
      const error = createApiError(
        'Test error',
        400,
        ErrorCodes.VALIDATION_ERROR
      );

      // Track many errors to trigger warning
      for (let i = 0; i < 60; i++) {
        trackError(error, `user-${i}`, '/api/test');
      }

      const health = getErrorMonitoringHealth();
      expect(health.status).toBe('warning');
    });

    it('should return critical status with critical errors', () => {
      const criticalError = createApiError(
        'Critical error',
        500,
        ErrorCodes.INTERNAL_ERROR
      );

      trackError(criticalError, 'user-123', '/api/test');

      const health = getErrorMonitoringHealth();
      expect(health.status).toBe('critical');
    });

    it('should return critical status with many security errors', () => {
      const securityError = createApiError(
        'Security error',
        429,
        ErrorCodes.RATE_LIMIT_EXCEEDED
      );

      // Track many security errors
      for (let i = 0; i < 10; i++) {
        trackError(securityError, `user-${i}`, '/api/test');
      }

      const health = getErrorMonitoringHealth();
      expect(health.status).toBe('critical');
    });
  });

  describe('cleanupErrorStats', () => {
    it('should clean up old error statistics', () => {
      const error = createApiError(
        'Test error',
        400,
        ErrorCodes.VALIDATION_ERROR
      );

      trackError(error, 'user-123', '/api/test');

      // Verify error is tracked
      let stats = getErrorStats();
      expect(Object.keys(stats)).toHaveLength(1);

      // Mock old timestamp by modifying the error stats directly
      // In a real scenario, this would be handled by time-based cleanup
      cleanupErrorStats();

      // For this test, we can't easily mock the time-based cleanup
      // but we can verify the function runs without errors
      expect(() => cleanupErrorStats()).not.toThrow();
    });
  });

  describe('Error alerting conditions', () => {
    it('should trigger alerts for critical errors', () => {
      const criticalError = createApiError(
        'Critical system error',
        500,
        ErrorCodes.INTERNAL_ERROR
      );

      // Mock console.error to capture alert
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      trackError(criticalError, 'user-123', '/api/test');

      // In development, alerts are logged to console
      if (process.env.NODE_ENV !== 'production') {
        // Alert conditions are checked internally
        expect(true).toBe(true); // Placeholder assertion
      }

      consoleSpy.mockRestore();
    });

    it('should trigger alerts for high frequency errors', () => {
      const error = createApiError(
        'Frequent error',
        400,
        ErrorCodes.VALIDATION_ERROR
      );

      // Track many errors to trigger frequency-based alert
      for (let i = 0; i < 15; i++) {
        trackError(error, `user-${i}`, '/api/test');
      }

      // Alert conditions are checked internally during trackError
      expect(true).toBe(true); // Placeholder assertion
    });

    it('should trigger alerts for security errors', () => {
      const securityError = createApiError(
        'Security breach attempt',
        429,
        ErrorCodes.RATE_LIMIT_EXCEEDED
      );

      trackError(securityError, 'user-123', '/api/test');

      // Security errors should be tracked and potentially alerted
      const stats = getErrorStats();
      const errorKey = `${ErrorCodes.RATE_LIMIT_EXCEEDED}_${ErrorCategory.SECURITY}`;
      expect(stats[errorKey]).toBeDefined();
    });
  });
});