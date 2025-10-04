import { Request, Response } from 'express';
import { TaskRepository } from '../repositories/TaskRepository';
import { EnhancedCalendarSyncService } from '../services/EnhancedCalendarSyncService';
import { taskCreateSchema, taskUpdateSchema, validateData } from '../validation/schemas';
import { TaskCreateRequest, TaskUpdateRequest, TaskStep } from '../types';
import { asyncHandler, createApiError } from '../middleware/errorHandler';
import { apiLogger, perfLogger, dbLogger } from '../utils/logger';
import { ErrorCodes } from '../types/errors';

export class TaskController {
  private taskRepository: TaskRepository;
  private enhancedCalendarSyncService: EnhancedCalendarSyncService;

  constructor() {
    this.taskRepository = new TaskRepository();
    this.enhancedCalendarSyncService = new EnhancedCalendarSyncService();
  }

  // Create a new task
  createTask = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const startTime = Date.now();
    const userId = req.user?.userId;
    
    if (!userId) {
      throw createApiError('User authentication required', 401, ErrorCodes.UNAUTHORIZED);
    }

    apiLogger.info('Creating task', { userId, requestId: req.requestId });

    // Validate request data
    const { value: taskData, error } = validateData<TaskCreateRequest>(taskCreateSchema, req.body);

    if (error) {
      throw createApiError(
        'Invalid task data',
        400,
        ErrorCodes.VALIDATION_ERROR,
        error.details.map(detail => ({
          field: detail.path.join('.'),
          message: detail.message
        }))
      );
    }

    // Convert breakdown strings to TaskStep objects
    const breakdown: TaskStep[] = taskData.breakdown.map((step, index) => ({
      id: `step-${Date.now()}-${index}`,
      description: step,
      completed: false,
      order: index
    }));

    // Create task data
    const newTaskData = {
      name: taskData.name,
      deadline: new Date(taskData.deadline),
      urgencyLevel: taskData.urgencyLevel,
      breakdown,
      relevantInfo: taskData.relevantInfo,
      link: taskData.link || undefined,
      completed: false,
      userId
    };

    // Create task in database
    const dbStartTime = Date.now();
    const task = await this.taskRepository.create(newTaskData);
    const dbDuration = Date.now() - dbStartTime;
    
    dbLogger.debug('Task created in database', { 
      taskId: task.id, 
      userId, 
      duration: `${dbDuration}ms` 
    });

    // Try to create calendar event with enhanced error handling and offline fallback
    const calendarSyncResult = await this.enhancedCalendarSyncService.createTaskEventWithFallback(userId, task);

    const totalDuration = Date.now() - startTime;
    perfLogger.info('Task creation completed', {
      taskId: task.id,
      userId,
      totalDuration: `${totalDuration}ms`,
      dbDuration: `${dbDuration}ms`,
      calendarSync: calendarSyncResult.success
    });

    res.status(201).json({
      success: true,
      data: task,
      message: calendarSyncResult.success
        ? 'Task created and synced with calendar'
        : 'Task created (calendar sync unavailable)',
      calendarSync: {
        success: calendarSyncResult.success,
        error: calendarSyncResult.error,
        retryable: calendarSyncResult.retryable,
        notification: calendarSyncResult.notification
      }
    });
  });

  // Get tasks for the authenticated user
  getTasks = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const startTime = Date.now();
    const userId = req.user?.userId;
    
    if (!userId) {
      throw createApiError('User authentication required', 401, ErrorCodes.UNAUTHORIZED);
    }

    // Parse and validate query parameters
    const {
      urgencyLevel,
      completed,
      limit = '50',
      skip = '0'
    } = req.query;

    const parsedLimit = parseInt(limit as string);
    const parsedSkip = parseInt(skip as string);

    if (isNaN(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      throw createApiError('Invalid limit parameter (1-100)', 400, ErrorCodes.INVALID_INPUT);
    }

    if (isNaN(parsedSkip) || parsedSkip < 0) {
      throw createApiError('Invalid skip parameter (>= 0)', 400, ErrorCodes.INVALID_INPUT);
    }

    const filters = {
      userId,
      urgencyLevel: urgencyLevel as any,
      completed: completed === 'true' ? true : completed === 'false' ? false : undefined
    };

    apiLogger.debug('Fetching tasks', { userId, filters, limit: parsedLimit, skip: parsedSkip });

    const dbStartTime = Date.now();
    const tasks = await this.taskRepository.findByUserId(filters, parsedLimit, parsedSkip);
    const dbDuration = Date.now() - dbStartTime;

    const totalDuration = Date.now() - startTime;
    perfLogger.debug('Tasks retrieved', {
      userId,
      taskCount: tasks.length,
      totalDuration: `${totalDuration}ms`,
      dbDuration: `${dbDuration}ms`
    });

    res.json({
      success: true,
      data: tasks,
      meta: {
        count: tasks.length,
        limit: parsedLimit,
        skip: parsedSkip
      }
    });
  });

  // Get a specific task by ID
  getTask = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;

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

      if (!id || typeof id !== 'string') {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_ID',
            message: 'Invalid task ID format',
            timestamp: new Date()
          }
        });
        return;
      }

      const task = await this.taskRepository.findById(id);

      if (!task) {
        res.status(404).json({
          success: false,
          error: {
            code: 'TASK_NOT_FOUND',
            message: 'Task not found',
            timestamp: new Date()
          }
        });
        return;
      }

      // Check if task belongs to the authenticated user
      if (task.userId !== userId) {
        res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Access denied to this task',
            timestamp: new Date()
          }
        });
        return;
      }

      res.json({
        success: true,
        data: task
      });

    } catch (error) {
      console.error('Error getting task:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to retrieve task',
          timestamp: new Date()
        }
      });
    }
  };

  // Update a task
  updateTask = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;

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

      if (!id || typeof id !== 'string') {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_ID',
            message: 'Invalid task ID format',
            timestamp: new Date()
          }
        });
        return;
      }

      // Check if task exists and belongs to user
      const existingTask = await this.taskRepository.findById(id);
      if (!existingTask || existingTask.userId !== userId) {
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

      // Validate request data
      const { value: updateData, error } = validateData<TaskUpdateRequest>(taskUpdateSchema, req.body);

      if (error) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid update data',
            details: error.details.map(detail => ({
              field: detail.path.join('.'),
              message: detail.message
            })),
            timestamp: new Date()
          }
        });
        return;
      }

      // Prepare update data
      const taskUpdateData: any = {};

      if (updateData.name !== undefined) taskUpdateData.name = updateData.name;
      if (updateData.deadline !== undefined) taskUpdateData.deadline = new Date(updateData.deadline);
      if (updateData.urgencyLevel !== undefined) taskUpdateData.urgencyLevel = updateData.urgencyLevel;
      if (updateData.relevantInfo !== undefined) taskUpdateData.relevantInfo = updateData.relevantInfo;
      if (updateData.link !== undefined) taskUpdateData.link = updateData.link || undefined;
      if (updateData.completed !== undefined) taskUpdateData.completed = updateData.completed;

      // Handle breakdown update
      if (updateData.breakdown !== undefined) {
        taskUpdateData.breakdown = updateData.breakdown.map((step, index) => ({
          id: existingTask.breakdown[index]?.id || `step-${Date.now()}-${index}`,
          description: step,
          completed: existingTask.breakdown[index]?.completed || false,
          order: index
        }));
      }

      // Update task in database
      const updatedTask = await this.taskRepository.update(id, taskUpdateData);

      // Try to update calendar event with enhanced error handling and offline fallback
      let calendarSyncResult;
      if (updatedTask && (updateData.name || updateData.deadline || updateData.completed !== undefined)) {
        calendarSyncResult = await this.enhancedCalendarSyncService.updateTaskEventWithFallback(userId, updatedTask);
      }

      res.json({
        success: true,
        data: updatedTask,
        calendarSync: calendarSyncResult ? {
          success: calendarSyncResult.success,
          error: calendarSyncResult.error,
          retryable: calendarSyncResult.retryable,
          notification: calendarSyncResult.notification
        } : undefined
      });

    } catch (error) {
      console.error('Error updating task:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to update task',
          timestamp: new Date()
        }
      });
    }
  };

  // Delete a task
  deleteTask = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;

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

      if (!id || typeof id !== 'string') {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_ID',
            message: 'Invalid task ID format',
            timestamp: new Date()
          }
        });
        return;
      }

      // Check if task exists and belongs to user
      const existingTask = await this.taskRepository.findById(id);
      if (!existingTask || existingTask.userId !== userId) {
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

      // Delete calendar event with enhanced error handling and offline fallback
      const calendarSyncResult = await this.enhancedCalendarSyncService.deleteTaskEventWithFallback(userId, existingTask);

      // Delete task from database
      const deleted = await this.taskRepository.delete(id);

      if (!deleted) {
        res.status(500).json({
          success: false,
          error: {
            code: 'DELETE_FAILED',
            message: 'Failed to delete task',
            timestamp: new Date()
          }
        });
        return;
      }

      res.json({
        success: true,
        message: 'Task deleted successfully',
        calendarSync: {
          success: calendarSyncResult.success,
          error: calendarSyncResult.error,
          retryable: calendarSyncResult.retryable,
          notification: calendarSyncResult.notification
        }
      });

    } catch (error) {
      console.error('Error deleting task:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to delete task',
          timestamp: new Date()
        }
      });
    }
  };

  // Toggle task completion
  toggleTaskCompletion = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;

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

      if (!id || typeof id !== 'string') {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_ID',
            message: 'Invalid task ID format',
            timestamp: new Date()
          }
        });
        return;
      }

      // Check if task belongs to user
      const belongsToUser = await this.taskRepository.belongsToUser(id, userId);
      if (!belongsToUser) {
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

      const updatedTask = await this.taskRepository.toggleCompletion(id);

      if (!updatedTask) {
        res.status(404).json({
          success: false,
          error: {
            code: 'TASK_NOT_FOUND',
            message: 'Task not found',
            timestamp: new Date()
          }
        });
        return;
      }

      res.json({
        success: true,
        data: updatedTask
      });

    } catch (error) {
      console.error('Error toggling task completion:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to toggle task completion',
          timestamp: new Date()
        }
      });
    }
  };

  // Get urgent incomplete tasks
  getUrgentTasks = async (req: Request, res: Response): Promise<void> => {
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

      const urgentTasks = await this.taskRepository.getUrgentIncompleteTasks(userId);

      res.json({
        success: true,
        data: urgentTasks
      });

    } catch (error) {
      console.error('Error getting urgent tasks:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to retrieve urgent tasks',
          timestamp: new Date()
        }
      });
    }
  };

  // Get task statistics
  getTaskStats = async (req: Request, res: Response): Promise<void> => {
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

      const stats = await this.taskRepository.getTaskCounts(userId);

      res.json({
        success: true,
        data: stats
      });

    } catch (error) {
      console.error('Error getting task stats:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to retrieve task statistics',
          timestamp: new Date()
        }
      });
    }
  };
}