import { Request, Response } from 'express';
import { CalendarSyncService } from '../services/CalendarSyncService';
import { EnhancedCalendarSyncService } from '../services/EnhancedCalendarSyncService';
import { OfflineCalendarService } from '../services/OfflineCalendarService';
import { CalendarIntegrationService } from '../services/CalendarIntegrationService';

export class CalendarSyncController {
  private calendarSyncService: CalendarSyncService;
  private enhancedCalendarSyncService: EnhancedCalendarSyncService;

  constructor() {
    this.calendarSyncService = new CalendarSyncService();
    this.enhancedCalendarSyncService = new EnhancedCalendarSyncService();
  }

  /**
   * Get comprehensive calendar sync status for the authenticated user
   */
  getSyncStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User authentication required',
            timestamp: new Date()
          }
        });
        return;
      }

      const status = await this.enhancedCalendarSyncService.getComprehensiveSyncStatus(userId);

      res.json({
        success: true,
        data: status
      });

    } catch (error) {
      console.error('Error getting calendar sync status:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to get calendar sync status',
          timestamp: new Date()
        }
      });
    }
  };

  /**
   * Manually sync all tasks with calendar
   */
  syncAllTasks = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User authentication required',
            timestamp: new Date()
          }
        });
        return;
      }

      const { retryAttempts = 3, skipFailures = true } = req.body;

      const result = await this.calendarSyncService.syncAllUserTasks(userId, {
        retryAttempts,
        skipFailures
      });

      res.json({
        success: true,
        data: result,
        message: `Sync completed: ${result.synced} synced, ${result.failed} failed`
      });

    } catch (error) {
      console.error('Error syncing tasks with calendar:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to sync tasks with calendar',
          timestamp: new Date()
        }
      });
    }
  };

  /**
   * Test calendar integration for a specific provider
   */
  testIntegration = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      const { provider } = req.params;

      if (!userId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User authentication required',
            timestamp: new Date()
          }
        });
        return;
      }

      if (!['google', 'outlook', 'apple'].includes(provider)) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_PROVIDER',
            message: 'Invalid calendar provider',
            timestamp: new Date()
          }
        });
        return;
      }

      const isWorking = await CalendarIntegrationService.testIntegration(
        userId, 
        provider as 'google' | 'outlook' | 'apple'
      );

      res.json({
        success: true,
        data: {
          provider,
          working: isWorking
        },
        message: isWorking 
          ? `${provider} calendar integration is working` 
          : `${provider} calendar integration failed`
      });

    } catch (error) {
      console.error('Error testing calendar integration:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to test calendar integration',
          timestamp: new Date()
        }
      });
    }
  };

  /**
   * Force resync a specific task with calendar
   */
  resyncTask = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      const { taskId } = req.params;

      if (!userId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User authentication required',
            timestamp: new Date()
          }
        });
        return;
      }

      // Get the task first
      const taskRepository = new (require('../repositories/TaskRepository').TaskRepository)();
      const task = await taskRepository.findById(taskId);

      if (!task || task.userId !== userId) {
        res.status(404).json({
          success: false,
          error: {
            code: 'TASK_NOT_FOUND',
            message: 'Task not found or access denied',
            timestamp: new Date()
          }
        });
        return;
      }

      // Determine if we need to create or update
      let result;
      if (task.calendarEventId) {
        result = await this.calendarSyncService.updateTaskEvent(userId, task);
      } else {
        result = await this.calendarSyncService.createTaskEvent(userId, task);
      }

      if (result.success) {
        res.json({
          success: true,
          data: {
            taskId,
            eventId: result.eventId,
            action: task.calendarEventId ? 'updated' : 'created'
          },
          message: 'Task successfully synced with calendar'
        });
      } else {
        res.status(400).json({
          success: false,
          error: {
            code: 'SYNC_FAILED',
            message: result.error || 'Failed to sync task with calendar',
            timestamp: new Date()
          },
          data: {
            retryable: result.retryable
          }
        });
      }

    } catch (error) {
      console.error('Error resyncing task:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to resync task',
          timestamp: new Date()
        }
      });
    }
  };

  /**
   * Process pending offline operations
   */
  processPendingOperations = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User authentication required',
            timestamp: new Date()
          }
        });
        return;
      }

      const result = await this.enhancedCalendarSyncService.processPendingOperations(userId);

      res.json({
        success: true,
        data: result,
        message: `Processed ${result.processed} operations: ${result.successful} successful, ${result.failed} failed`
      });

    } catch (error) {
      console.error('Error processing pending operations:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to process pending operations',
          timestamp: new Date()
        }
      });
    }
  };

  /**
   * Get sync notifications for the user
   */
  getNotifications = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User authentication required',
            timestamp: new Date()
          }
        });
        return;
      }

      const notifications = this.enhancedCalendarSyncService.getNotifications(userId);

      res.json({
        success: true,
        data: notifications
      });

    } catch (error) {
      console.error('Error getting notifications:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to get notifications',
          timestamp: new Date()
        }
      });
    }
  };

  /**
   * Clear sync notifications for the user
   */
  clearNotifications = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User authentication required',
            timestamp: new Date()
          }
        });
        return;
      }

      this.enhancedCalendarSyncService.clearNotifications(userId);

      res.json({
        success: true,
        message: 'Notifications cleared'
      });

    } catch (error) {
      console.error('Error clearing notifications:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to clear notifications',
          timestamp: new Date()
        }
      });
    }
  };

  /**
   * Get pending operations for the user
   */
  getPendingOperations = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User authentication required',
            timestamp: new Date()
          }
        });
        return;
      }

      const operations = OfflineCalendarService.getPendingOperations(userId);

      res.json({
        success: true,
        data: operations
      });

    } catch (error) {
      console.error('Error getting pending operations:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to get pending operations',
          timestamp: new Date()
        }
      });
    }
  };

  /**
   * Clear pending operations for the user (use with caution)
   */
  clearPendingOperations = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User authentication required',
            timestamp: new Date()
          }
        });
        return;
      }

      OfflineCalendarService.clearPendingOperations(userId);

      res.json({
        success: true,
        message: 'Pending operations cleared'
      });

    } catch (error) {
      console.error('Error clearing pending operations:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to clear pending operations',
          timestamp: new Date()
        }
      });
    }
  };

  /**
   * Clear all offline data for the user (use with caution)
   */
  clearOfflineData = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User authentication required',
            timestamp: new Date()
          }
        });
        return;
      }

      // Clear pending operations and notifications
      OfflineCalendarService.clearPendingOperations(userId);
      this.enhancedCalendarSyncService.clearNotifications(userId);

      res.json({
        success: true,
        message: 'All offline data cleared'
      });

    } catch (error) {
      console.error('Error clearing offline data:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to clear offline data',
          timestamp: new Date()
        }
      });
    }
  };
}