// Simple logger implementation for MeowMinder
// In production, this would use winston or another logging library

type LogLevel = 'error' | 'warn' | 'info' | 'http' | 'debug';

interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  meta?: any;
}

class SimpleLogger {
  private logLevel: LogLevel;

  constructor() {
    this.logLevel = (process.env.LOG_LEVEL as LogLevel) || 
                   (process.env.NODE_ENV === 'production' ? 'info' : 'debug');
  }

  private shouldLog(level: LogLevel): boolean {
    const levels: Record<LogLevel, number> = {
      error: 0,
      warn: 1,
      info: 2,
      http: 3,
      debug: 4
    };
    
    return levels[level] <= levels[this.logLevel];
  }

  private formatMessage(level: LogLevel, message: string, meta?: any): string {
    const timestamp = new Date().toISOString();
    const logEntry: LogEntry = { level, message, timestamp, meta };
    
    if (process.env.NODE_ENV === 'production') {
      return JSON.stringify(logEntry);
    } else {
      let formatted = `${timestamp} [${level.toUpperCase()}]: ${message}`;
      if (meta && Object.keys(meta).length > 0) {
        formatted += `\n${JSON.stringify(meta, null, 2)}`;
      }
      return formatted;
    }
  }

  error(message: string, meta?: any): void {
    if (this.shouldLog('error')) {
      console.error(this.formatMessage('error', message, meta));
    }
  }

  warn(message: string, meta?: any): void {
    if (this.shouldLog('warn')) {
      console.warn(this.formatMessage('warn', message, meta));
    }
  }

  info(message: string, meta?: any): void {
    if (this.shouldLog('info')) {
      console.info(this.formatMessage('info', message, meta));
    }
  }

  http(message: string, meta?: any): void {
    if (this.shouldLog('http')) {
      console.log(this.formatMessage('http', message, meta));
    }
  }

  debug(message: string, meta?: any): void {
    if (this.shouldLog('debug')) {
      console.debug(this.formatMessage('debug', message, meta));
    }
  }
}

// Create the logger instance
export const logger = new SimpleLogger();

// Create specialized loggers for different components
export const createComponentLogger = (component: string) => {
  return {
    error: (message: string, meta?: any) => logger.error(message, { component, ...meta }),
    warn: (message: string, meta?: any) => logger.warn(message, { component, ...meta }),
    info: (message: string, meta?: any) => logger.info(message, { component, ...meta }),
    http: (message: string, meta?: any) => logger.http(message, { component, ...meta }),
    debug: (message: string, meta?: any) => logger.debug(message, { component, ...meta })
  };
};

// Database logger
export const dbLogger = createComponentLogger('DATABASE');

// Auth logger
export const authLogger = createComponentLogger('AUTH');

// Calendar sync logger
export const calendarLogger = createComponentLogger('CALENDAR');

// API logger
export const apiLogger = createComponentLogger('API');

// Performance logger
export const perfLogger = createComponentLogger('PERFORMANCE');

// Security logger
export const securityLogger = createComponentLogger('SECURITY');

// Utility functions for structured logging
export const logApiRequest = (req: any, res: any, responseTime?: number) => {
  const logData = {
    method: req.method,
    url: req.originalUrl,
    statusCode: res.statusCode,
    responseTime: responseTime ? `${responseTime}ms` : undefined,
    userAgent: req.get('User-Agent'),
    ip: req.ip || req.connection.remoteAddress,
    userId: req.user?.userId,
    requestId: req.headers['x-request-id']
  };

  if (res.statusCode >= 400) {
    apiLogger.warn('API Request Failed', logData);
  } else {
    apiLogger.http('API Request', logData);
  }
};

export const logDatabaseOperation = (operation: string, table: string, duration?: number, error?: any) => {
  const logData = {
    operation,
    table,
    duration: duration ? `${duration}ms` : undefined,
    error: error ? {
      message: error.message,
      code: error.code,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    } : undefined
  };

  if (error) {
    dbLogger.error('Database Operation Failed', logData);
  } else {
    dbLogger.debug('Database Operation', logData);
  }
};

export const logAuthEvent = (event: string, userId?: string, details?: any) => {
  const logData = {
    event,
    userId,
    timestamp: new Date().toISOString(),
    ...details
  };

  if (event.includes('failed') || event.includes('error')) {
    authLogger.warn('Auth Event', logData);
  } else {
    authLogger.info('Auth Event', logData);
  }
};

export const logCalendarSync = (operation: string, userId: string, success: boolean, error?: any) => {
  const logData = {
    operation,
    userId,
    success,
    error: error ? {
      message: error.message,
      code: error.code
    } : undefined
  };

  if (!success) {
    calendarLogger.warn('Calendar Sync Failed', logData);
  } else {
    calendarLogger.info('Calendar Sync Success', logData);
  }
};

export const logPerformance = (operation: string, duration: number, metadata?: any) => {
  const logData = {
    operation,
    duration: `${duration}ms`,
    ...metadata
  };

  if (duration > 5000) { // Log slow operations (>5s)
    perfLogger.warn('Slow Operation Detected', logData);
  } else if (duration > 1000) { // Log moderately slow operations (>1s)
    perfLogger.info('Performance Metric', logData);
  } else {
    perfLogger.debug('Performance Metric', logData);
  }
};

export const logSecurityEvent = (event: string, severity: 'low' | 'medium' | 'high', details?: any) => {
  const logData = {
    event,
    severity,
    timestamp: new Date().toISOString(),
    ...details
  };

  switch (severity) {
    case 'high':
      securityLogger.error('Security Event', logData);
      break;
    case 'medium':
      securityLogger.warn('Security Event', logData);
      break;
    default:
      securityLogger.info('Security Event', logData);
  }
};

// Export default logger
export default logger;