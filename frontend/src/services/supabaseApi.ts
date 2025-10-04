import { createClient } from '@supabase/supabase-js';
import { TaskCreateRequest, TaskUpdateRequest, Task, ApiResponse } from '../types';
import { Database } from '../types/database';

// Create typed supabase client
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables. Please check your .env file.');
}

const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true
  }
});

type SupabaseTask = Database['public']['Tables']['tasks']['Row'];
type SupabaseTaskInsert = Database['public']['Tables']['tasks']['Insert'];
type SupabaseTaskUpdate = Database['public']['Tables']['tasks']['Update'];

// Helper function to convert Supabase task to frontend Task type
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

// Helper function to convert frontend TaskCreateRequest to Supabase insert
const convertTaskCreateToSupabaseInsert = (taskData: TaskCreateRequest): Omit<SupabaseTaskInsert, 'user_id'> => {
  return {
    name: taskData.name,
    deadline: taskData.deadline.toISOString(),
    urgency_level: taskData.urgencyLevel,
    breakdown: taskData.breakdown,
    relevant_info: taskData.relevantInfo,
    link: taskData.link || null,
    completed: false
  };
};

// Helper function to convert frontend TaskUpdateRequest to Supabase update
const convertTaskUpdateToSupabaseUpdate = (updateData: TaskUpdateRequest): SupabaseTaskUpdate => {
  const update: SupabaseTaskUpdate = {};

  if (updateData.name !== undefined) update.name = updateData.name;
  if (updateData.deadline !== undefined) update.deadline = updateData.deadline.toISOString();
  if (updateData.urgencyLevel !== undefined) update.urgency_level = updateData.urgencyLevel;
  if (updateData.breakdown !== undefined) update.breakdown = updateData.breakdown;
  if (updateData.relevantInfo !== undefined) update.relevant_info = updateData.relevantInfo;
  if (updateData.link !== undefined) update.link = updateData.link || null;
  if (updateData.completed !== undefined) update.completed = updateData.completed;

  return update;
};

// Task API functions using Supabase
export const supabaseTaskApi = {
  // Create a new task
  create: async (taskData: TaskCreateRequest): Promise<ApiResponse<Task>> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        return {
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User not authenticated',
            timestamp: new Date()
          }
        };
      }

      const insertData: SupabaseTaskInsert = {
        ...convertTaskCreateToSupabaseInsert(taskData),
        user_id: user.id
      };

      const { data, error } = await (supabase as any)
        .from('tasks')
        .insert(insertData)
        .select()
        .single();

      if (error) {
        return {
          success: false,
          error: {
            code: 'DATABASE_ERROR',
            message: error.message,
            details: error,
            timestamp: new Date()
          }
        };
      }

      return {
        success: true,
        data: convertSupabaseTaskToTask(data)
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: error instanceof Error ? error.message : 'Network error occurred',
          timestamp: new Date()
        }
      };
    }
  },

  // Get all tasks for the authenticated user
  getAll: async (filters?: {
    urgencyLevel?: string;
    completed?: boolean;
    limit?: number;
    skip?: number;
  }): Promise<ApiResponse<Task[]>> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        return {
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User not authenticated',
            timestamp: new Date()
          }
        };
      }

      let query = (supabase as any)
        .from('tasks')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      // Apply filters
      if (filters?.urgencyLevel) {
        query = query.eq('urgency_level', filters.urgencyLevel);
      }
      if (filters?.completed !== undefined) {
        query = query.eq('completed', filters.completed);
      }
      if (filters?.limit) {
        query = query.limit(filters.limit);
      }
      if (filters?.skip) {
        query = query.range(filters.skip, filters.skip + (filters.limit || 50) - 1);
      }

      const { data, error } = await query;

      if (error) {
        return {
          success: false,
          error: {
            code: 'DATABASE_ERROR',
            message: error.message,
            details: error,
            timestamp: new Date()
          }
        };
      }

      return {
        success: true,
        data: data.map(convertSupabaseTaskToTask)
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: error instanceof Error ? error.message : 'Network error occurred',
          timestamp: new Date()
        }
      };
    }
  },

  // Get a specific task by ID
  getById: async (id: string): Promise<ApiResponse<Task>> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        return {
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User not authenticated',
            timestamp: new Date()
          }
        };
      }

      const { data, error } = await (supabase as any)
        .from('tasks')
        .select('*')
        .eq('id', id)
        .eq('user_id', user.id)
        .single();

      if (error) {
        return {
          success: false,
          error: {
            code: 'DATABASE_ERROR',
            message: error.message,
            details: error,
            timestamp: new Date()
          }
        };
      }

      return {
        success: true,
        data: convertSupabaseTaskToTask(data)
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: error instanceof Error ? error.message : 'Network error occurred',
          timestamp: new Date()
        }
      };
    }
  },

  // Update a task
  update: async (id: string, updateData: TaskUpdateRequest): Promise<ApiResponse<Task>> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        return {
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User not authenticated',
            timestamp: new Date()
          }
        };
      }

      const supabaseUpdate = convertTaskUpdateToSupabaseUpdate(updateData);

      const { data, error } = await (supabase as any)
        .from('tasks')
        .update(supabaseUpdate)
        .eq('id', id)
        .eq('user_id', user.id)
        .select()
        .single();

      if (error) {
        return {
          success: false,
          error: {
            code: 'DATABASE_ERROR',
            message: error.message,
            details: error,
            timestamp: new Date()
          }
        };
      }

      return {
        success: true,
        data: convertSupabaseTaskToTask(data)
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: error instanceof Error ? error.message : 'Network error occurred',
          timestamp: new Date()
        }
      };
    }
  },

  // Delete a task
  delete: async (id: string): Promise<ApiResponse<void>> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        return {
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User not authenticated',
            timestamp: new Date()
          }
        };
      }

      const { error } = await (supabase as any)
        .from('tasks')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

      if (error) {
        return {
          success: false,
          error: {
            code: 'DATABASE_ERROR',
            message: error.message,
            details: error,
            timestamp: new Date()
          }
        };
      }

      return {
        success: true
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: error instanceof Error ? error.message : 'Network error occurred',
          timestamp: new Date()
        }
      };
    }
  },

  // Toggle task completion
  toggleCompletion: async (id: string): Promise<ApiResponse<Task>> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        return {
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User not authenticated',
            timestamp: new Date()
          }
        };
      }

      // First get the current task to toggle its completion status
      const { data: currentTask, error: fetchError } = await (supabase as any)
        .from('tasks')
        .select('completed')
        .eq('id', id)
        .eq('user_id', user.id)
        .single();

      if (fetchError) {
        return {
          success: false,
          error: {
            code: 'DATABASE_ERROR',
            message: fetchError.message,
            details: fetchError,
            timestamp: new Date()
          }
        };
      }

      // Toggle the completion status
      const { data, error } = await (supabase as any)
        .from('tasks')
        .update({ completed: !currentTask.completed })
        .eq('id', id)
        .eq('user_id', user.id)
        .select()
        .single();

      if (error) {
        return {
          success: false,
          error: {
            code: 'DATABASE_ERROR',
            message: error.message,
            details: error,
            timestamp: new Date()
          }
        };
      }

      return {
        success: true,
        data: convertSupabaseTaskToTask(data)
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: error instanceof Error ? error.message : 'Network error occurred',
          timestamp: new Date()
        }
      };
    }
  },

  // Get urgent tasks
  getUrgent: async (): Promise<ApiResponse<Task[]>> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        return {
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User not authenticated',
            timestamp: new Date()
          }
        };
      }

      const { data, error } = await (supabase as any)
        .from('tasks')
        .select('*')
        .eq('user_id', user.id)
        .eq('completed', false)
        .in('urgency_level', ['codered', 'staredown'])
        .order('urgency_level', { ascending: true }) // codered comes before staredown
        .order('deadline', { ascending: true });

      if (error) {
        return {
          success: false,
          error: {
            code: 'DATABASE_ERROR',
            message: error.message,
            details: error,
            timestamp: new Date()
          }
        };
      }

      return {
        success: true,
        data: data.map(convertSupabaseTaskToTask)
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: error instanceof Error ? error.message : 'Network error occurred',
          timestamp: new Date()
        }
      };
    }
  },

  // Get task statistics
  getStats: async (): Promise<ApiResponse<{
    total: number;
    completed: number;
    incomplete: number;
    overdue: number;
    urgentIncomplete: number;
  }>> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        return {
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'User not authenticated',
            timestamp: new Date()
          }
        };
      }

      const { data, error } = await (supabase as any)
        .from('tasks')
        .select('completed, urgency_level, deadline')
        .eq('user_id', user.id);

      if (error) {
        return {
          success: false,
          error: {
            code: 'DATABASE_ERROR',
            message: error.message,
            details: error,
            timestamp: new Date()
          }
        };
      }

      const now = new Date();
      const stats = {
        total: data.length,
        completed: data.filter((task: any) => task.completed).length,
        incomplete: data.filter((task: any) => !task.completed).length,
        overdue: data.filter((task: any) => !task.completed && new Date(task.deadline) < now).length,
        urgentIncomplete: data.filter((task: any) =>
          !task.completed &&
          (task.urgency_level === 'codered' || task.urgency_level === 'staredown')
        ).length
      };

      return {
        success: true,
        data: stats
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: error instanceof Error ? error.message : 'Network error occurred',
          timestamp: new Date()
        }
      };
    }
  }
};

// Auth API functions using Supabase Auth
export const supabaseAuthApi = {
  // Sign up with email and password
  signUp: async (email: string, password: string, name?: string): Promise<ApiResponse<{ user: any }>> => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            name: name || ''
          }
        }
      });

      if (error) {
        return {
          success: false,
          error: {
            code: 'AUTH_ERROR',
            message: error.message,
            details: error,
            timestamp: new Date()
          }
        };
      }

      return {
        success: true,
        data: { user: data.user }
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: error instanceof Error ? error.message : 'Network error occurred',
          timestamp: new Date()
        }
      };
    }
  },

  // Sign in with email and password
  signIn: async (email: string, password: string): Promise<ApiResponse<{ user: any }>> => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) {
        return {
          success: false,
          error: {
            code: 'AUTH_ERROR',
            message: error.message,
            details: error,
            timestamp: new Date()
          }
        };
      }

      return {
        success: true,
        data: { user: data.user }
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: error instanceof Error ? error.message : 'Network error occurred',
          timestamp: new Date()
        }
      };
    }
  },

  // Sign out
  signOut: async (): Promise<ApiResponse<void>> => {
    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        return {
          success: false,
          error: {
            code: 'AUTH_ERROR',
            message: error.message,
            details: error,
            timestamp: new Date()
          }
        };
      }

      return {
        success: true
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: error instanceof Error ? error.message : 'Network error occurred',
          timestamp: new Date()
        }
      };
    }
  },

  // Get current user
  getCurrentUser: async (): Promise<ApiResponse<{ user: any }>> => {
    try {
      const { data: { user }, error } = await supabase.auth.getUser();

      if (error) {
        return {
          success: false,
          error: {
            code: 'AUTH_ERROR',
            message: error.message,
            details: error,
            timestamp: new Date()
          }
        };
      }

      return {
        success: true,
        data: { user }
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: error instanceof Error ? error.message : 'Network error occurred',
          timestamp: new Date()
        }
      };
    }
  },

  // Check if user is authenticated
  isAuthenticated: async (): Promise<boolean> => {
    const { data: { session } } = await supabase.auth.getSession();
    return !!session;
  }
};

export default {
  tasks: supabaseTaskApi,
  auth: supabaseAuthApi
};