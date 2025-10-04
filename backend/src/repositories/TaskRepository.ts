import { TaskModel, TaskDocument } from '../models/Task';
import { Task, TaskStep, UrgencyLevel } from '../types';

export interface TaskFilters {
  userId: string;
  urgencyLevel?: UrgencyLevel;
  completed?: boolean;
  deadline?: {
    from?: Date;
    to?: Date;
  };
}

export class TaskRepository {
  // Create a new task
  async create(taskData: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Promise<TaskDocument> {
    try {
      const task = new TaskModel(taskData);
      return await task.save();
    } catch (error) {
      throw new Error(`Failed to create task: ${error}`);
    }
  }

  // Find task by ID
  async findById(id: string): Promise<TaskDocument | null> {
    try {
      return await TaskModel.findById(id);
    } catch (error) {
      throw new Error(`Failed to find task by ID: ${error}`);
    }
  }

  // Find tasks by user ID with optional filters
  async findByUserId(filters: TaskFilters, limit: number = 50, skip: number = 0): Promise<TaskDocument[]> {
    try {
      const query: any = { userId: filters.userId };

      // Add optional filters
      if (filters.urgencyLevel) {
        query.urgencyLevel = filters.urgencyLevel;
      }

      if (filters.completed !== undefined) {
        query.completed = filters.completed;
      }

      if (filters.deadline) {
        query.deadline = {};
        if (filters.deadline.from) {
          query.deadline.$gte = filters.deadline.from;
        }
        if (filters.deadline.to) {
          query.deadline.$lte = filters.deadline.to;
        }
      }

      return await TaskModel.find(query)
        .limit(limit)
        .skip(skip)
        .sort({ deadline: 1, createdAt: -1 });
    } catch (error) {
      throw new Error(`Failed to find tasks by user ID: ${error}`);
    }
  }

  // Update task
  async update(id: string, updateData: Partial<Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'userId'>>): Promise<TaskDocument | null> {
    try {
      return await TaskModel.findByIdAndUpdate(
        id,
        { $set: updateData },
        { new: true, runValidators: true }
      );
    } catch (error) {
      throw new Error(`Failed to update task: ${error}`);
    }
  }

  // Delete task
  async delete(id: string): Promise<boolean> {
    try {
      const result = await TaskModel.findByIdAndDelete(id);
      return result !== null;
    } catch (error) {
      throw new Error(`Failed to delete task: ${error}`);
    }
  }

  // Mark task as completed/incomplete
  async toggleCompletion(id: string): Promise<TaskDocument | null> {
    try {
      const task = await TaskModel.findById(id);
      if (!task) return null;

      task.completed = !task.completed;
      return await task.save();
    } catch (error) {
      throw new Error(`Failed to toggle task completion: ${error}`);
    }
  }

  // Update task step completion
  async updateTaskStep(taskId: string, stepId: string, completed: boolean): Promise<TaskDocument | null> {
    try {
      return await TaskModel.findOneAndUpdate(
        { _id: taskId, 'breakdown.id': stepId },
        { $set: { 'breakdown.$.completed': completed } },
        { new: true, runValidators: true }
      );
    } catch (error) {
      throw new Error(`Failed to update task step: ${error}`);
    }
  }

  // Get urgent incomplete tasks for a user
  async getUrgentIncompleteTasks(userId: string): Promise<TaskDocument[]> {
    try {
      return await TaskModel.find({
        userId,
        completed: false,
        urgencyLevel: { $in: ['codered', 'staredown'] }
      }).sort({ urgencyLevel: 1, deadline: 1 }); // codered comes before staredown alphabetically
    } catch (error) {
      throw new Error(`Failed to get urgent incomplete tasks: ${error}`);
    }
  }

  // Get tasks by urgency level
  async getTasksByUrgency(userId: string, urgencyLevel: UrgencyLevel): Promise<TaskDocument[]> {
    try {
      return await TaskModel.find({
        userId,
        urgencyLevel
      }).sort({ deadline: 1, createdAt: -1 });
    } catch (error) {
      throw new Error(`Failed to get tasks by urgency: ${error}`);
    }
  }

  // Get overdue tasks
  async getOverdueTasks(userId: string): Promise<TaskDocument[]> {
    try {
      return await TaskModel.find({
        userId,
        completed: false,
        deadline: { $lt: new Date() }
      }).sort({ deadline: 1 });
    } catch (error) {
      throw new Error(`Failed to get overdue tasks: ${error}`);
    }
  }

  // Get tasks due soon (within specified days)
  async getTasksDueSoon(userId: string, days: number = 7): Promise<TaskDocument[]> {
    try {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + days);

      return await TaskModel.find({
        userId,
        completed: false,
        deadline: {
          $gte: new Date(),
          $lte: futureDate
        }
      }).sort({ deadline: 1 });
    } catch (error) {
      throw new Error(`Failed to get tasks due soon: ${error}`);
    }
  }

  // Count tasks by status for a user
  async getTaskCounts(userId: string): Promise<{
    total: number;
    completed: number;
    incomplete: number;
    overdue: number;
    urgentIncomplete: number;
  }> {
    try {
      const [total, completed, overdue, urgentIncomplete] = await Promise.all([
        TaskModel.countDocuments({ userId }),
        TaskModel.countDocuments({ userId, completed: true }),
        TaskModel.countDocuments({ 
          userId, 
          completed: false, 
          deadline: { $lt: new Date() } 
        }),
        TaskModel.countDocuments({ 
          userId, 
          completed: false, 
          urgencyLevel: { $in: ['codered', 'staredown'] } 
        })
      ]);

      return {
        total,
        completed,
        incomplete: total - completed,
        overdue,
        urgentIncomplete
      };
    } catch (error) {
      throw new Error(`Failed to get task counts: ${error}`);
    }
  }

  // Find task by calendar event ID
  async findByCalendarEventId(calendarEventId: string): Promise<TaskDocument | null> {
    try {
      return await TaskModel.findOne({ calendarEventId });
    } catch (error) {
      throw new Error(`Failed to find task by calendar event ID: ${error}`);
    }
  }

  // Check if task belongs to user
  async belongsToUser(taskId: string, userId: string): Promise<boolean> {
    try {
      const count = await TaskModel.countDocuments({ _id: taskId, userId });
      return count > 0;
    } catch (error) {
      throw new Error(`Failed to check task ownership: ${error}`);
    }
  }
}