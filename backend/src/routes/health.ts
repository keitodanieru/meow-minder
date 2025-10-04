import { Router, Request, Response } from 'express';
import { getErrorStats, getErrorMonitoringHealth } from '../utils/errorMonitoring';
import { logger } from '../utils/logger';

const router = Router();

// Basic health check
router.get('/', (req: Request, res: Response) => {
  res.json({ 
    message: 'MeowMinder API is running with Supabase!', 
    status: 'healthy',
    database: 'supabase',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    uptime: process.uptime()
  });
});

// Detailed health check with error monitoring
router.get('/detailed', (req: Request, res: Response) => {
  try {
    const errorMonitoring = getErrorMonitoringHealth();
    const memoryUsage = process.memoryUsage();
    
    const health = {
      status: errorMonitoring.status,
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      database: {
        type: 'supabase',
        status: 'connected' // Supabase handles connection management
      },
      memory: {
        used: Math.round(memoryUsage.heapUsed / 1024 / 1024),
        total: Math.round(memoryUsage.heapTotal / 1024 / 1024),
        external: Math.round(memoryUsage.external / 1024 / 1024),
        rss: Math.round(memoryUsage.rss / 1024 / 1024)
      },
      errorMonitoring: errorMonitoring.details,
      services: {
        calendar: {
          google: process.env.GOOGLE_CLIENT_ID ? 'configured' : 'not_configured'
        }
      }
    };
    
    // Set appropriate status code based on health
    const statusCode = errorMonitoring.status === 'critical' ? 503 : 
                      errorMonitoring.status === 'warning' ? 200 : 200;
    
    res.status(statusCode).json(health);
  } catch (error) {
    logger.error('Health check failed', { error });
    res.status(500).json({
      status: 'error',
      message: 'Health check failed',
      timestamp: new Date().toISOString()
    });
  }
});

// Error statistics endpoint (for monitoring dashboards)
router.get('/errors', (req: Request, res: Response) => {
  try {
    const stats = getErrorStats();
    const monitoring = getErrorMonitoringHealth();
    
    res.json({
      status: 'success',
      data: {
        errorStats: stats,
        monitoring: monitoring,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    logger.error('Error stats retrieval failed', { error });
    res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve error statistics',
      timestamp: new Date().toISOString()
    });
  }
});

export default router;