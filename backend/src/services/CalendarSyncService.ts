import { CalendarIntegrationService } from './CalendarIntegrationService';
import { TaskRepository } from '../repositories/TaskRepository';
import { UserRepository } from '../repositories/UserRepository';
import { CalendarEvent, Task } from '../types';

export interface CalendarSyncResult {
  success: boolean;
  eventId?: string;
  error?: string;
  retryable?: boolean;
}

export interface CalendarSyncOptions {
  retryAttempts?: number;
  retryDelay?: number;
  skipFailures?: boolean;
}

/**
 * Enhanced calendar synchronization service with error handling and retry logic
 */
export class CalendarSyncService {
  private taskRepository: TaskRepository;
  private userRepository: UserRepository;

  constructor() {
    this.taskRepository = new TaskRepository();
    this.userRepository = new UserRepository();
  }

  /**
   * Create calendar event for task with retry logic
   */
  async createTaskEvent(
    userId: string, 
    task: Task, 
    options: CalendarSyncOptions = {}
  ): Promise<CalendarSyncResult> {
    const { retryAttempts = 3, retryDelay = 1000, skipFailures = true } = options;

    const calendarEvent: CalendarEvent = {
      id: task.id,
      title: `📋 ${task.name}`,
      start: task.deadline,
      end: new Date(task.deadline.getTime() + 60 * 60 * 1000), // 1 hour duration
      description: this.formatTaskDescription(task)
    };

    for (let attempt = 1; attempt <= retryAttempts; attempt++) {
      try {
        const eventIds = await CalendarIntegrationService.createEventForUser(userId, calendarEvent);
        
        if (eventIds.length > 0) {
          // Update task with calendar event ID
          await this.taskRepository.update(task.id, { calendarEventId: eventIds[0] });
          
          return {
            success: true,
            eventId: eventIds[0]
          };
        } else {
          return {
            success: false,
            error: 'No calendar integrations available',
            retryable: false
          };
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        const isRetryable = this.isRetryableError(error);

        if (attempt === retryAttempts || !isRetryable) {
          return {
            success: false,
            error: errorMessage,
            retryable: isRetryable
          };
        }

        // Wait before retry
        await this.delay(retryDelay * attempt);
      }
    }

    return {
      success: false,
      error: 'Max retry attempts exceeded',
      retryable: true
    };
  }

  /**
   * Update calendar event for task with retry logic
   */
  async updateTaskEvent(
    userId: string, 
    task: Task, 
    options: CalendarSyncOptions = {}
  ): Promise<CalendarSyncResult> {
    if (!task.calendarEventId) {
      return {
        success: false,
        error: 'No calendar event ID found for task',
        retryable: false
      };
    }

    const { retryAttempts = 3, retryDelay = 1000 } = options;

    const calendarEvent: CalendarEvent = {
      id: task.calendarEventId,
      title: `📋 ${task.name}${task.completed ? ' ✅' : ''}`,
      start: task.deadline,
      end: new Date(task.deadline.getTime() + 60 * 60 * 1000),
      description: this.formatTaskDescription(task)
    };

    for (let attempt = 1; attempt <= retryAttempts; attempt++) {
      try {
        const success = await CalendarIntegrationService.updateEventForUser(
          userId, 
          task.calendarEventId, 
          calendarEvent
        );
        
        return {
          success,
          eventId: task.calendarEventId,
          error: success ? undefined : 'Failed to update calendar event'
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        const isRetryable = this.isRetryableError(error);

        if (attempt === retryAttempts || !isRetryable) {
          return {
            success: false,
            error: errorMessage,
            retryable: isRetryable
          };
        }

        await this.delay(retryDelay * attempt);
      }
    }

    return {
      success: false,
      error: 'Max retry attempts exceeded',
      retryable: true
    };
  }

  /**
   * Delete calendar event for task with retry logic
   */
  async deleteTaskEvent(
    userId: string, 
    task: Task, 
    options: CalendarSyncOptions = {}
  ): Promise<CalendarSyncResult> {
    if (!task.calendarEventId) {
      return {
        success: true, // Consider it successful if there's no event to delete
        error: 'No calendar event ID found for task'
      };
    }

    const { retryAttempts = 3, retryDelay = 1000 } = options;

    for (let attempt = 1; attempt <= retryAttempts; attempt++) {
      try {
        const success = await CalendarIntegrationService.deleteEventForUser(
          userId, 
          task.calendarEventId
        );
        
        if (success) {
          // Clear calendar event ID from task
          await this.taskRepository.update(task.id, { calendarEventId: undefined });
        }
        
        return {
          success,
          eventId: task.calendarEventId,
          error: success ? undefined : 'Failed to delete calendar event'
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        const isRetryable = this.isRetryableError(error);

        if (attempt === retryAttempts || !isRetryable) {
          return {
            success: false,
            error: errorMessage,
            retryable: isRetryable
          };
        }

        await this.delay(retryDelay * attempt);
      }
    }

    return {
      success: false,
      error: 'Max retry attempts exceeded',
      retryable: true
    };
  }

  /**
   * Sync all tasks for a user with their calendar
   */
  async syncAllUserTasks(userId: string, options: CalendarSyncOptions = {}): Promise<{
    synced: number;
    failed: number;
    errors: string[];
  }> {
    const tasks = await this.taskRepository.findByUserId({ userId });
    let synced = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const taskDoc of tasks) {
      try {
        // Convert TaskDocument to Task
        const task: Task = {
          id: taskDoc._id?.toString() || taskDoc.id || '',
          name: taskDoc.name,
          deadline: taskDoc.deadline,
          urgencyLevel: taskDoc.urgencyLevel,
          breakdown: taskDoc.breakdown,
          relevantInfo: taskDoc.relevantInfo,
          link: taskDoc.link,
          completed: taskDoc.completed,
          userId: taskDoc.userId,
          calendarEventId: taskDoc.calendarEventId,
          createdAt: taskDoc.createdAt,
          updatedAt: taskDoc.updatedAt
        };

        if (!task.calendarEventId) {
          // Create new calendar event
          const result = await this.createTaskEvent(userId, task, options);
          if (result.success) {
            synced++;
          } else {
            failed++;
            if (result.error) errors.push(`Task "${task.name}": ${result.error}`);
          }
        } else {
          // Update existing calendar event
          const result = await this.updateTaskEvent(userId, task, options);
          if (result.success) {
            synced++;
          } else {
            failed++;
            if (result.error) errors.push(`Task "${task.name}": ${result.error}`);
          }
        }
      } catch (error) {
        failed++;
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        errors.push(`Task "${taskDoc.name}": ${errorMessage}`);
      }
    }

    return { synced, failed, errors };
  }

  /**
   * Check calendar sync status for a user
   */
  async getCalendarSyncStatus(userId: string): Promise<{
    hasIntegration: boolean;
    integrationCount: number;
    tasksWithEvents: number;
    tasksWithoutEvents: number;
    lastSyncError?: string;
  }> {
    const user = await this.userRepository.findById(userId);
    const tasks = await this.taskRepository.findByUserId({ userId });

    const tasksWithEvents = tasks.filter(task => task.calendarEventId).length;
    const tasksWithoutEvents = tasks.length - tasksWithEvents;

    return {
      hasIntegration: (user?.calendarIntegrations?.length || 0) > 0,
      integrationCount: user?.calendarIntegrations?.length || 0,
      tasksWithEvents,
      tasksWithoutEvents
    };
  }

  /**
   * Format task description for calendar event
   */
  private formatTaskDescription(task: Task): string {
    const urgencyEmoji = this.getUrgencyEmoji(task.urgencyLevel);
    let description = `${urgencyEmoji} Urgency: ${task.urgencyLevel.toUpperCase()}\n\n`;
    
    if (task.breakdown.length > 0) {
      description += '📝 Breakdown:\n';
      task.breakdown.forEach((step, index) => {
        const checkmark = step.completed ? '✅' : '⬜';
        description += `${checkmark} ${index + 1}. ${step.description}\n`;
      });
      description += '\n';
    }

    if (task.relevantInfo.length > 0) {
      description += '📋 Relevant Information:\n';
      task.relevantInfo.forEach((info, index) => {
        description += `• ${info}\n`;
      });
      description += '\n';
    }

    if (task.link) {
      description += `🔗 Link: ${task.link}\n\n`;
    }

    description += `📅 Created: ${task.createdAt.toLocaleDateString()}\n`;
    description += `🔄 Last Updated: ${task.updatedAt.toLocaleDateString()}`;

    return description;
  }

  /**
   * Get emoji for urgency level
   */
  private getUrgencyEmoji(urgencyLevel: string): string {
    switch (urgencyLevel) {
      case 'catnap': return '😴';
      case 'radar': return '🐈‍⬛';
      case 'staredown': return '👁️👁️';
      case 'codered': return '🐱🔥';
      default: return '📋';
    }
  }

  /**
   * Determine if an error is retryable
   */
  private isRetryableError(error: any): boolean {
    if (!error) return false;
    
    const errorMessage = error.message?.toLowerCase() || '';
    const errorCode = error.code || error.status;

    // Network-related errors are usually retryable
    if (errorMessage.includes('network') || 
        errorMessage.includes('timeout') || 
        errorMessage.includes('connection')) {
      return true;
    }

    // Rate limiting errors are retryable
    if (errorCode === 429 || errorMessage.includes('rate limit')) {
      return true;
    }

    // Server errors (5xx) are usually retryable
    if (errorCode >= 500 && errorCode < 600) {
      return true;
    }

    // Authentication errors are usually not retryable
    if (errorCode === 401 || errorCode === 403) {
      return false;
    }

    // Default to not retryable for unknown errors
    return false;
  }

  /**
   * Delay utility for retry logic
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}