import { ApiError } from '../middleware/errorHandler';
import { ErrorSeverity, ErrorCategory, ERROR_METADATA } from '../types/errors';
import { logger, securityLogger } from './logger';

// Error statistics tracking
interface ErrorStats {
  count: number;
  lastOccurrence: Date;
  firstOccurrence: Date;
  affectedUsers: Set<string>;
  affectedEndpoints: Set<string>;
}

// In-memory error tracking (in production, this would be stored in Redis or database)
const errorStats = new Map<string, ErrorStats>();

// Error rate tracking
interface ErrorRateWindow {
  timestamp: number;
  count: number;
}

const errorRateWindows = new Map<string, ErrorRateWindow[]>();
const RATE_WINDOW_SIZE = 5 * 60 * 1000; // 5 minutes
const MAX_WINDOWS = 12; // Keep 1 hour of data

// Track error occurrence
export const trackError = (error: ApiError, userId?: string, endpoint?: string): void => {
  const errorKey = `${error.code}_${error.category}`;
  const now = new Date();
  
  // Update error statistics
  let stats = errorStats.get(errorKey);
  if (!stats) {
    stats = {
      count: 0,
      lastOccurrence: now,
      firstOccurrence: now,
      affectedUsers: new Set(),
      affectedEndpoints: new Set()
    };
    errorStats.set(errorKey, stats);
  }
  
  stats.count++;
  stats.lastOccurrence = now;
  
  if (userId) {
    stats.affectedUsers.add(userId);
  }
  
  if (endpoint) {
    stats.affectedEndpoints.add(endpoint);
  }
  
  // Track error rate
  trackErrorRate(errorKey);
  
  // Check for alerting conditions
  checkAlertingConditions(error, stats);
};

// Track error rate in time windows
const trackErrorRate = (errorKey: string): void => {
  const now = Date.now();
  const windowKey = `${errorKey}_rate`;
  
  let windows = errorRateWindows.get(windowKey) || [];
  
  // Remove old windows
  windows = windows.filter(window => now - window.timestamp < RATE_WINDOW_SIZE * MAX_WINDOWS);
  
  // Find or create current window
  const currentWindowStart = Math.floor(now / RATE_WINDOW_SIZE) * RATE_WINDOW_SIZE;
  let currentWindow = windows.find(w => w.timestamp === currentWindowStart);
  
  if (!currentWindow) {
    currentWindow = { timestamp: currentWindowStart, count: 0 };
    windows.push(currentWindow);
  }
  
  currentWindow.count++;
  errorRateWindows.set(windowKey, windows);
};

// Check if error conditions warrant alerting
const checkAlertingConditions = (error: ApiError, stats: ErrorStats): void => {
  const metadata = ERROR_METADATA[error.code];
  
  if (!metadata.alerting) {
    return;
  }
  
  const shouldAlert = 
    // High severity errors always alert
    error.severity === ErrorSeverity.CRITICAL ||
    // High frequency of errors
    stats.count > 10 ||
    // Multiple users affected
    stats.affectedUsers.size > 5 ||
    // Security-related errors
    error.category === ErrorCategory.SECURITY;
  
  if (shouldAlert) {
    sendAlert(error, stats);
  }
};

// Send alert (in production, this would integrate with monitoring services)
const sendAlert = (error: ApiError, stats: ErrorStats): void => {
  const alertData = {
    error: {
      code: error.code,
      message: error.message,
      category: error.category,
      severity: error.severity
    },
    stats: {
      count: stats.count,
      affectedUsers: stats.affectedUsers.size,
      affectedEndpoints: Array.from(stats.affectedEndpoints),
      firstOccurrence: stats.firstOccurrence,
      lastOccurrence: stats.lastOccurrence
    },
    timestamp: new Date()
  };
  
  // Log alert
  logger.error('ERROR ALERT TRIGGERED', alertData);
  
  // In production, send to monitoring service (e.g., Sentry, DataDog, etc.)
  if (process.env.NODE_ENV === 'production') {
    // Example: await sendToMonitoringService(alertData);
    console.error('PRODUCTION ALERT:', JSON.stringify(alertData, null, 2));
  }
};

// Get error statistics for monitoring dashboard
export const getErrorStats = (): Record<string, any> => {
  const stats: Record<string, any> = {};
  
  for (const [errorKey, errorStat] of errorStats.entries()) {
    stats[errorKey] = {
      count: errorStat.count,
      affectedUsers: errorStat.affectedUsers.size,
      affectedEndpoints: errorStat.affectedEndpoints.size,
      firstOccurrence: errorStat.firstOccurrence,
      lastOccurrence: errorStat.lastOccurrence
    };
  }
  
  return stats;
};

// Get error rate for specific error type
export const getErrorRate = (errorKey: string, windowMinutes: number = 5): number => {
  const windowKey = `${errorKey}_rate`;
  const windows = errorRateWindows.get(windowKey) || [];
  const now = Date.now();
  const cutoff = now - (windowMinutes * 60 * 1000);
  
  const recentWindows = windows.filter(w => w.timestamp >= cutoff);
  return recentWindows.reduce((sum, window) => sum + window.count, 0);
};

// Health check for error monitoring
export const getErrorMonitoringHealth = (): {
  status: 'healthy' | 'warning' | 'critical';
  details: Record<string, any>;
} => {
  const now = Date.now();
  const last5Minutes = now - (5 * 60 * 1000);
  
  let totalErrors = 0;
  let criticalErrors = 0;
  let securityErrors = 0;
  
  // Count recent errors
  for (const [errorKey, stats] of errorStats.entries()) {
    if (stats.lastOccurrence.getTime() >= last5Minutes) {
      const rate = getErrorRate(errorKey.split('_')[0], 5);
      totalErrors += rate;
      
      if (errorKey.includes('CRITICAL')) {
        criticalErrors += rate;
      }
      
      if (errorKey.includes('SECURITY')) {
        securityErrors += rate;
      }
    }
  }
  
  let status: 'healthy' | 'warning' | 'critical' = 'healthy';
  
  if (criticalErrors > 0 || securityErrors > 5) {
    status = 'critical';
  } else if (totalErrors > 50) {
    status = 'warning';
  }
  
  return {
    status,
    details: {
      totalErrors,
      criticalErrors,
      securityErrors,
      trackedErrorTypes: errorStats.size,
      monitoringUptime: process.uptime()
    }
  };
};

// Clean up old error statistics (should be called periodically)
export const cleanupErrorStats = (): void => {
  const now = Date.now();
  const cutoff = now - (24 * 60 * 60 * 1000); // 24 hours
  
  for (const [errorKey, stats] of errorStats.entries()) {
    if (stats.lastOccurrence.getTime() < cutoff) {
      errorStats.delete(errorKey);
    }
  }
  
  // Clean up rate windows
  for (const [windowKey, windows] of errorRateWindows.entries()) {
    const filteredWindows = windows.filter(w => now - w.timestamp < RATE_WINDOW_SIZE * MAX_WINDOWS);
    if (filteredWindows.length === 0) {
      errorRateWindows.delete(windowKey);
    } else {
      errorRateWindows.set(windowKey, filteredWindows);
    }
  }
  
  logger.info('Error statistics cleanup completed', {
    remainingErrorTypes: errorStats.size,
    remainingRateWindows: errorRateWindows.size
  });
};

// Initialize periodic cleanup
if (process.env.NODE_ENV === 'production') {
  setInterval(cleanupErrorStats, 60 * 60 * 1000); // Clean up every hour
}