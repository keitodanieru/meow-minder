import { Request, Response } from 'express';
import { TaskRepository } from '../repositories/TaskRepository';
import { CalendarIntegrationService } from '../services/CalendarIntegrationService';
import { taskCreateSchema, taskUpdateSchema, validateData } from '../validation/schemas';
import { TaskCreateRequest, TaskUpdateRequest, TaskStep } from '../types';
import mongoose from 'mongoose';

export class TaskController {
  private taskRepository: TaskRepository;

  constructor() {
    this.taskRepository = new TaskRepository();
  }

  // Create a new task
  createTask = async (req: Request, res: Response): Promise<void> => {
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

      // Validate request data
      const { value: taskData, error } = validateData<TaskCreateRequest>(taskCreateSchema, req.body);
      
      if (error) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid task data',
            details: error.details.map(detail => ({
              field: detail.path.join('.'),
              message: detail.message
            })),
            timestamp: new Date()
          }
        });
        return;
      }

      // Convert breakdown strings to TaskStep objects
      const breakdown: TaskStep[] = taskData.breakdown.map((step, index) => ({
        id: new mongoose.Types.ObjectId().toString(),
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
      const task = await this.taskRepository.create(newTaskData);

      // Try to create calendar event if user has calendar integration
      let calendarEventId: string | undefined;
      try {
        const calendarEventIds = await CalendarIntegrationService.createEventForUser(userId, {
          id: task._id.toString(),
          title: task.name,
          start: task.deadline,
          end: new Date(task.deadline.getTime() + 60 * 60 * 1000), // 1 hour duration
          description: `Task: ${task.name}\n\nBreakdown:\n${task.breakdown.map((step, i) => `${i + 1}. ${step.description}`).join('\n')}\n\nRelevant Info:\n${task.relevantInfo.map((info, i) => `${i + 1}. ${info}`).join('\n')}${task.link ? `\n\nLink: ${task.link}` : ''}`
        });
        
        if (calendarEventIds.length > 0) {
          calendarEventId = calendarEventIds[0]; // Use the first calendar event ID
          // Update task with calendar event ID
          await this.taskRepository.update(task._id.toString(), { calendarEventId });
        }
      } catch (calendarError) {
        console.warn('Failed to create calendar event:', calendarError);
        // Continue without calendar integration - this is not a critical failure
      }

      // Return the created task
      const createdTask = await this.taskRepository.findById(task._id.toString());
      
      res.status(201).json({
        success: true,
        data: createdTask,
        message: calendarEventId ? 'Task created and synced with calendar' : 'Task created (calendar sync unavailable)'
      });

    } catch (error) {
      console.error('Error creating task:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to create task',
          timestamp: new Date()
        }
      });
    }
  };

  // Get tasks for the authenticated user
  getTasks = async (req: Request, res: Response): Promise<void> => {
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

      // Parse query parameters
      const {
        urgencyLevel,
        completed,
        limit = '50',
        skip = '0'
      } = req.query;

      const filters = {
        userId,
        urgencyLevel: urgencyLevel as any,
        completed: completed === 'true' ? true : completed === 'false' ? false : undefined
      };

      const tasks = await this.taskRepository.findByUserId(
        filters,
        parseInt(limit as string),
        parseInt(skip as string)
      );

      res.json({
        success: true,
        data: tasks
      });

    } catch (error) {
      console.error('Error getting tasks:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to retrieve tasks',
          timestamp: new Date()
        }
      });
    }
  };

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

      if (!mongoose.Types.ObjectId.isValid(id)) {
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

      if (!mongoose.Types.ObjectId.isValid(id)) {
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
          id: existingTask.breakdown[index]?.id || new mongoose.Types.ObjectId().toString(),
          description: step,
          completed: existingTask.breakdown[index]?.completed || false,
          order: index
        }));
      }

      // Update task in database
      const updatedTask = await this.taskRepository.update(id, taskUpdateData);

      // Try to update calendar event if it exists
      if (existingTask.calendarEventId && (updateData.name || updateData.deadline)) {
        try {
          await CalendarIntegrationService.updateEventForUser(userId, existingTask.calendarEventId, {
            id: existingTask.calendarEventId,
            title: updatedTask?.name || existingTask.name,
            start: updatedTask?.deadline || existingTask.deadline,
            end: new Date((updatedTask?.deadline || existingTask.deadline).getTime() + 60 * 60 * 1000),
            description: `Task: ${updatedTask?.name || existingTask.name}\n\nBreakdown:\n${(updatedTask?.breakdown || existingTask.breakdown).map((step, i) => `${i + 1}. ${step.description}`).join('\n')}\n\nRelevant Info:\n${(updatedTask?.relevantInfo || existingTask.relevantInfo).map((info, i) => `${i + 1}. ${info}`).join('\n')}${(updatedTask?.link || existingTask.link) ? `\n\nLink: ${updatedTask?.link || existingTask.link}` : ''}`
          });
        } catch (calendarError) {
          console.warn('Failed to update calendar event:', calendarError);
          // Continue without calendar update - this is not a critical failure
        }
      }

      res.json({
        success: true,
        data: updatedTask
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

      if (!mongoose.Types.ObjectId.isValid(id)) {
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

      // Delete calendar event if it exists
      if (existingTask.calendarEventId) {
        try {
          await CalendarIntegrationService.deleteEventForUser(userId, existingTask.calendarEventId);
        } catch (calendarError) {
          console.warn('Failed to delete calendar event:', calendarError);
          // Continue with task deletion even if calendar deletion fails
        }
      }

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
        message: 'Task deleted successfully'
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

      if (!mongoose.Types.ObjectId.isValid(id)) {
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