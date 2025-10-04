import { supabase } from '../config/supabase';
import { Task, UrgencyLevel } from '../types';
import { Database } from '../types/database';

type SupabaseTask = Database['public']['Tables']['tasks']['Row'];
type SupabaseTaskInsert = Database['public']['Tables']['tasks']['Insert'];
type SupabaseTaskUpdate = Database['public']['Tables']['tasks']['Update'];

export interface TaskFilters {
  userId: string;
  urgencyLevel?: UrgencyLevel;
  completed?: boolean;
  deadline?: {
    from?: Date;
    to?: Date;
  };
}

// Helper function to convert Supabase task to Task type
const convertSupabaseTaskToTask = (supabaseTask: SupabaseTask): Task => {
  const breakdown = Array.isArray(supabaseTask.breakdown)
    ? (supabaseTask.breakdown as string[]).map((desc, index) => ({
        id: `${supabaseTask.id}-step-${index}`,
        description: desc,
        completed: false,
        order: index
      }))
    : [];

  const relevantInfo = Array.isArray(supabaseTask.relevant_info)
    ? supabaseTask.relevant_info as string[]
    : [];

  return {
    id: supabaseTask.id,
    name: supabaseTask.name,
    deadline: new Date(supabaseTask.deadline),
    urgencyLevel: supabaseTask.urgency_level,
    breakdown,
    relevantInfo,
    link: supabaseTask.link || undefined,
    completed: supabaseTask.completed || false,
    userId: supabaseTask.user_id || '',
    calendarEventId: supabaseTask.calendar_event_id || undefined,
    createdAt: new Date(supabaseTask.created_at),
    updatedAt: new Date(supabaseTask.updated_at)
  };
};

export class TaskRepository {
  // Create a new task
  async create(taskData: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Promise<Task> {
    try {
      const insertData: SupabaseTaskInsert = {
        name: taskData.name,
        deadline: taskData.deadline.toISOString(),
        urgency_level: taskData.urgencyLevel,
        breakdown: taskData.breakdown.map(step => step.description),
        relevant_info: taskData.relevantInfo,
        link: taskData.link || null,
        completed: taskData.completed,
        user_id: taskData.userId,
        calendar_event_id: taskData.calendarEventId || null
      };

      const { data, error } = await supabase
        .from('tasks')
        .insert(insertData)
        .select()
        .single();

      if (error) throw error;
      return convertSupabaseTaskToTask(data);
    } catch (error) {
      throw new Error(`Failed to create task: ${error}`);
    }
  }

  // Find task by ID
  async findById(id: string): Promise<Task | null> {
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('id', id)
        .single();

      if (error) {
        if (error.code === 'PGRST116') return null; // Not found
        throw error;
      }

      return convertSupabaseTaskToTask(data);
    } catch (error) {
      throw new Error(`Failed to find task by ID: ${error}`);
    }
  }

  // Find tasks by user ID with optional filters
  async findByUserId(filters: TaskFilters, limit: number = 50, skip: number = 0): Promise<Task[]> {
    try {
      let query = supabase
        .from('tasks')
        .select('*')
        .eq('user_id', filters.userId);

      // Add optional filters
      if (filters.urgencyLevel) {
        query = query.eq('urgency_level', filters.urgencyLevel);
      }

      if (filters.completed !== undefined) {
        query = query.eq('completed', filters.completed);
      }

      if (filters.deadline) {
        if (filters.deadline.from) {
          query = query.gte('deadline', filters.deadline.from.toISOString());
        }
        if (filters.deadline.to) {
          query = query.lte('deadline', filters.deadline.to.toISOString());
        }
      }

      query = query
        .order('deadline', { ascending: true })
        .order('created_at', { ascending: false })
        .range(skip, skip + limit - 1);

      const { data, error } = await query;

      if (error) throw error;
      return data.map(convertSupabaseTaskToTask);
    } catch (error) {
      throw new Error(`Failed to find tasks by user ID: ${error}`);
    }
  }

  // Update task
  async update(id: string, updateData: Partial<Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'userId'>>): Promise<Task | null> {
    try {
      const supabaseUpdate: SupabaseTaskUpdate = {};

      if (updateData.name !== undefined) supabaseUpdate.name = updateData.name;
      if (updateData.deadline !== undefined) supabaseUpdate.deadline = updateData.deadline.toISOString();
      if (updateData.urgencyLevel !== undefined) supabaseUpdate.urgency_level = updateData.urgencyLevel;
      if (updateData.breakdown !== undefined) supabaseUpdate.breakdown = updateData.breakdown.map(step => step.description);
      if (updateData.relevantInfo !== undefined) supabaseUpdate.relevant_info = updateData.relevantInfo;
      if (updateData.link !== undefined) supabaseUpdate.link = updateData.link || null;
      if (updateData.completed !== undefined) supabaseUpdate.completed = updateData.completed;
      if (updateData.calendarEventId !== undefined) supabaseUpdate.calendar_event_id = updateData.calendarEventId || null;

      const { data, error } = await supabase
        .from('tasks')
        .update(supabaseUpdate)
        .eq('id', id)
        .select()
        .single();

      if (error) {
        if (error.code === 'PGRST116') return null; // Not found
        throw error;
      }

      return convertSupabaseTaskToTask(data);
    } catch (error) {
      throw new Error(`Failed to update task: ${error}`);
    }
  }

  // Delete task
  async delete(id: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('tasks')
        .delete()
        .eq('id', id);

      if (error) throw error;
      return true;
    } catch (error) {
      throw new Error(`Failed to delete task: ${error}`);
    }
  }

  // Mark task as completed/incomplete
  async toggleCompletion(id: string): Promise<Task | null> {
    try {
      // First get the current task
      const { data: currentTask, error: fetchError } = await supabase
        .from('tasks')
        .select('completed')
        .eq('id', id)
        .single();

      if (fetchError) {
        if (fetchError.code === 'PGRST116') return null;
        throw fetchError;
      }

      // Toggle completion
      const { data, error } = await supabase
        .from('tasks')
        .update({ completed: !currentTask.completed })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return convertSupabaseTaskToTask(data);
    } catch (error) {
      throw new Error(`Failed to toggle task completion: ${error}`);
    }
  }

  // Get urgent incomplete tasks for a user
  async getUrgentIncompleteTasks(userId: string): Promise<Task[]> {
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', userId)
        .eq('completed', false)
        .in('urgency_level', ['codered', 'staredown'])
        .order('urgency_level', { ascending: true })
        .order('deadline', { ascending: true });

      if (error) throw error;
      return data.map(convertSupabaseTaskToTask);
    } catch (error) {
      throw new Error(`Failed to get urgent incomplete tasks: ${error}`);
    }
  }

  // Get tasks by urgency level
  async getTasksByUrgency(userId: string, urgencyLevel: UrgencyLevel): Promise<Task[]> {
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', userId)
        .eq('urgency_level', urgencyLevel)
        .order('deadline', { ascending: true })
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data.map(convertSupabaseTaskToTask);
    } catch (error) {
      throw new Error(`Failed to get tasks by urgency: ${error}`);
    }
  }

  // Get overdue tasks
  async getOverdueTasks(userId: string): Promise<Task[]> {
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', userId)
        .eq('completed', false)
        .lt('deadline', new Date().toISOString())
        .order('deadline', { ascending: true });

      if (error) throw error;
      return data.map(convertSupabaseTaskToTask);
    } catch (error) {
      throw new Error(`Failed to get overdue tasks: ${error}`);
    }
  }

  // Get tasks due soon (within specified days)
  async getTasksDueSoon(userId: string, days: number = 7): Promise<Task[]> {
    try {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + days);

      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', userId)
        .eq('completed', false)
        .gte('deadline', new Date().toISOString())
        .lte('deadline', futureDate.toISOString())
        .order('deadline', { ascending: true });

      if (error) throw error;
      return data.map(convertSupabaseTaskToTask);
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
      const { data, error } = await supabase
        .from('tasks')
        .select('completed, urgency_level, deadline')
        .eq('user_id', userId);

      if (error) throw error;

      const now = new Date();
      const stats = {
        total: data.length,
        completed: data.filter(task => task.completed).length,
        incomplete: data.filter(task => !task.completed).length,
        overdue: data.filter(task => !task.completed && new Date(task.deadline) < now).length,
        urgentIncomplete: data.filter(task => 
          !task.completed && 
          (task.urgency_level === 'codered' || task.urgency_level === 'staredown')
        ).length
      };

      return stats;
    } catch (error) {
      throw new Error(`Failed to get task counts: ${error}`);
    }
  }

  // Find task by calendar event ID
  async findByCalendarEventId(calendarEventId: string): Promise<Task | null> {
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('calendar_event_id', calendarEventId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') return null;
        throw error;
      }

      return convertSupabaseTaskToTask(data);
    } catch (error) {
      throw new Error(`Failed to find task by calendar event ID: ${error}`);
    }
  }

  // Check if task belongs to user
  async belongsToUser(taskId: string, userId: string): Promise<boolean> {
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('id')
        .eq('id', taskId)
        .eq('user_id', userId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') return false;
        throw error;
      }

      return !!data;
    } catch (error) {
      throw new Error(`Failed to check task ownership: ${error}`);
    }
  }
}