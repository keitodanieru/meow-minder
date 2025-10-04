import { CalendarSyncService, CalendarSyncResult, CalendarSyncOptions } from './CalendarSyncService';
import { OfflineCalendarService } from './OfflineCalendarService';
import { Task } from '../types';

export interface SyncNotification {
  type: 'success' | 'warning' | 'error' | 'info';
  message: string;
  taskId?: string;
  timestamp: Date;
  retryable?: boolean;
}

/**
 * Enhanced calendar sync service with offline support and user notifications
 */
export class EnhancedCalendarSyncService extends CalendarSyncService {
  private notifications: SyncNotification[] = [];

  /**
   * Create task event with offline fallback
   */
  async createTaskEventWithFallback(
    userId: string, 
    task: Task, 
    options: CalendarSyncOptions = {}
  ): Promise<CalendarSyncResult & { notification?: SyncNotification }> {
    try {
      const result = await this.createTaskEvent(userId, task, options);
      
      if (result.success) {
        const notification: SyncNotification = {
          type: 'success',
          message: `Task "${task.name}" synced with calendar`,
          taskId: task.id,
          timestamp: new Date()
        };
        this.addNotification(notification);
        return { ...result, notification };
      } else {
        // Add to offline queue for retry
        OfflineCalendarService.addPendingOperation({
          type: 'create',
          taskId: task.id,
          userId,
          taskData: task
        });

        const notification: SyncNotification = {
          type: 'warning',
          message: `Task "${task.name}" will be synced when connection is restored`,
          taskId: task.id,
          timestamp: new Date(),
          retryable: result.retryable
        };
        this.addNotification(notification);
        return { ...result, notification };
      }
    } catch (error) {
      // Add to offline queue
      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: task.id,
        userId,
        taskData: task
      });

      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const notification: SyncNotification = {
        type: 'error',
        message: `Failed to sync task "${task.name}": ${errorMessage}`,
        taskId: task.id,
        timestamp: new Date(),
        retryable: true
      };
      this.addNotification(notification);

      return {
        success: false,
        error: errorMessage,
        retryable: true,
        notification
      };
    }
  }

  /**
   * Update task event with offline fallback
   */
  async updateTaskEventWithFallback(
    userId: string, 
    task: Task, 
    options: CalendarSyncOptions = {}
  ): Promise<CalendarSyncResult & { notification?: SyncNotification }> {
    try {
      const result = await this.updateTaskEvent(userId, task, options);
      
      if (result.success) {
        const notification: SyncNotification = {
          type: 'success',
          message: `Task "${task.name}" updated in calendar`,
          taskId: task.id,
          timestamp: new Date()
        };
        this.addNotification(notification);
        return { ...result, notification };
      } else {
        // Add to offline queue for retry
        OfflineCalendarService.addPendingOperation({
          type: 'update',
          taskId: task.id,
          userId,
          taskData: task,
          eventId: task.calendarEventId
        });

        const notification: SyncNotification = {
          type: 'warning',
          message: `Task "${task.name}" update will be synced when connection is restored`,
          taskId: task.id,
          timestamp: new Date(),
          retryable: result.retryable
        };
        this.addNotification(notification);
        return { ...result, notification };
      }
    } catch (error) {
      // Add to offline queue
      OfflineCalendarService.addPendingOperation({
        type: 'update',
        taskId: task.id,
        userId,
        taskData: task,
        eventId: task.calendarEventId
      });

      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const notification: SyncNotification = {
        type: 'error',
        message: `Failed to update task "${task.name}": ${errorMessage}`,
        taskId: task.id,
        timestamp: new Date(),
        retryable: true
      };
      this.addNotification(notification);

      return {
        success: false,
        error: errorMessage,
        retryable: true,
        notification
      };
    }
  }

  /**
   * Delete task event with offline fallback
   */
  async deleteTaskEventWithFallback(
    userId: string, 
    task: Task, 
    options: CalendarSyncOptions = {}
  ): Promise<CalendarSyncResult & { notification?: SyncNotification }> {
    try {
      const result = await this.deleteTaskEvent(userId, task, options);
      
      if (result.success) {
        const notification: SyncNotification = {
          type: 'success',
          message: `Task "${task.name}" removed from calendar`,
          taskId: task.id,
          timestamp: new Date()
        };
        this.addNotification(notification);
        return { ...result, notification };
      } else {
        // Add to offline queue for retry
        if (task.calendarEventId) {
          OfflineCalendarService.addPendingOperation({
            type: 'delete',
            taskId: task.id,
            userId,
            eventId: task.calendarEventId
          });
        }

        const notification: SyncNotification = {
          type: 'warning',
          message: `Task "${task.name}" deletion will be synced when connection is restored`,
          taskId: task.id,
          timestamp: new Date(),
          retryable: result.retryable
        };
        this.addNotification(notification);
        return { ...result, notification };
      }
    } catch (error) {
      // Add to offline queue
      if (task.calendarEventId) {
        OfflineCalendarService.addPendingOperation({
          type: 'delete',
          taskId: task.id,
          userId,
          eventId: task.calendarEventId
        });
      }

      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const notification: SyncNotification = {
        type: 'error',
        message: `Failed to delete task "${task.name}": ${errorMessage}`,
        taskId: task.id,
        timestamp: new Date(),
        retryable: true
      };
      this.addNotification(notification);

      return {
        success: false,
        error: errorMessage,
        retryable: true,
        notification
      };
    }
  }

  /**
   * Process pending offline operations
   */
  async processPendingOperations(userId?: string): Promise<{
    processed: number;
    successful: number;
    failed: number;
    notifications: SyncNotification[];
  }> {
    const operations = userId 
      ? OfflineCalendarService.getPendingOperations(userId)
      : OfflineCalendarService.getOperationsReadyForRetry();

    let processed = 0;
    let successful = 0;
    let failed = 0;
    const notifications: SyncNotification[] = [];

    OfflineCalendarService.updateLastSyncAttempt();

    for (const operation of operations) {
      processed++;
      
      try {
        let result: CalendarSyncResult;

        switch (operation.type) {
          case 'create':
            if (operation.taskData) {
              result = await this.createTaskEvent(operation.userId, operation.taskData);
            } else {
              throw new Error('Missing task data for create operation');
            }
            break;

          case 'update':
            if (operation.taskData) {
              result = await this.updateTaskEvent(operation.userId, operation.taskData);
            } else {
              throw new Error('Missing task data for update operation');
            }
            break;

          case 'delete':
            if (operation.taskData) {
              result = await this.deleteTaskEvent(operation.userId, operation.taskData);
            } else {
              throw new Error('Missing task data for delete operation');
            }
            break;

          default:
            throw new Error(`Unknown operation type: ${operation.type}`);
        }

        if (result.success) {
          successful++;
          OfflineCalendarService.markOperationCompleted(operation.id);
          
          const notification: SyncNotification = {
            type: 'success',
            message: `Offline sync completed for task`,
            taskId: operation.taskId,
            timestamp: new Date()
          };
          notifications.push(notification);
        } else {
          const shouldRetry = OfflineCalendarService.markOperationFailed(
            operation.id, 
            result.error || 'Unknown error'
          );
          
          if (shouldRetry) {
            const notification: SyncNotification = {
              type: 'warning',
              message: `Sync retry scheduled for task (attempt ${operation.retryCount + 1})`,
              taskId: operation.taskId,
              timestamp: new Date(),
              retryable: true
            };
            notifications.push(notification);
          } else {
            failed++;
            const notification: SyncNotification = {
              type: 'error',
              message: `Sync failed permanently for task after ${operation.retryCount} attempts`,
              taskId: operation.taskId,
              timestamp: new Date(),
              retryable: false
            };
            notifications.push(notification);
          }
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        const shouldRetry = OfflineCalendarService.markOperationFailed(operation.id, errorMessage);
        
        if (!shouldRetry) {
          failed++;
        }

        const notification: SyncNotification = {
          type: 'error',
          message: `Sync error for task: ${errorMessage}`,
          taskId: operation.taskId,
          timestamp: new Date(),
          retryable: shouldRetry
        };
        notifications.push(notification);
      }
    }

    // Add notifications to instance
    notifications.forEach(notification => this.addNotification(notification));

    return { processed, successful, failed, notifications };
  }

  /**
   * Get comprehensive sync status including offline operations
   */
  async getComprehensiveSyncStatus(userId: string): Promise<{
    online: {
      hasIntegration: boolean;
      integrationCount: number;
      tasksWithEvents: number;
      tasksWithoutEvents: number;
    };
    offline: {
      pendingCount: number;
      errorCount: number;
      lastSyncAttempt?: Date;
      recentErrors: Array<{ error: string; timestamp: Date; taskId: string }>;
    };
    notifications: SyncNotification[];
  }> {
    const onlineStatus = await this.getCalendarSyncStatus(userId);
    const offlineStatus = OfflineCalendarService.getSyncStatus(userId);
    
    return {
      online: onlineStatus,
      offline: offlineStatus,
      notifications: this.getNotifications(userId)
    };
  }

  /**
   * Add a notification
   */
  private addNotification(notification: SyncNotification): void {
    this.notifications.push(notification);
    
    // Keep only last 50 notifications to prevent memory bloat
    if (this.notifications.length > 50) {
      this.notifications = this.notifications.slice(-50);
    }
  }

  /**
   * Get notifications for a user
   */
  getNotifications(userId?: string): SyncNotification[] {
    if (userId) {
      return this.notifications.filter(n => !n.taskId || n.taskId.includes(userId));
    }
    return [...this.notifications];
  }

  /**
   * Clear notifications
   */
  clearNotifications(userId?: string): void {
    if (userId) {
      this.notifications = this.notifications.filter(n => n.taskId && !n.taskId.includes(userId));
    } else {
      this.notifications = [];
    }
  }

  /**
   * Start background sync process (call this periodically)
   */
  async startBackgroundSync(): Promise<void> {
    try {
      const result = await this.processPendingOperations();
      
      if (result.processed > 0) {
        const notification: SyncNotification = {
          type: 'info',
          message: `Background sync completed: ${result.successful} successful, ${result.failed} failed`,
          timestamp: new Date()
        };
        this.addNotification(notification);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      const notification: SyncNotification = {
        type: 'error',
        message: `Background sync failed: ${errorMessage}`,
        timestamp: new Date()
      };
      this.addNotification(notification);
    }
  }
}