import { TaskCreateRequest, TaskUpdateRequest, Task, ApiResponse } from '../types';
import { 
  fetchWithRetry, 
  handleApiResponse, 
  RetryOptions, 
  createNetworkError,
  networkStatusMonitor 
} from '../utils/networkErrorHandler';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Default retry options for API calls
const DEFAULT_RETRY_OPTIONS: RetryOptions = {
  maxAttempts: 3,
  baseDelay: 1000,
  maxDelay: 10000,
  backoffFactor: 2
};

// Helper function to get auth token from localStorage
const getAuthToken = (): string | null => {
  return localStorage.getItem('authToken');
};

// Helper function to create headers with auth token
const createHeaders = (includeAuth: boolean = true): HeadersInit => {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };

  if (includeAuth) {
    const token = getAuthToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  return headers;
};

// Enhanced API call wrapper with retry logic and network status checking
const makeApiCall = async <T>(
  endpoint: string,
  options: RequestInit = {},
  retryOptions: RetryOptions = DEFAULT_RETRY_OPTIONS
): Promise<ApiResponse<T>> => {
  // Check network status first
  if (!networkStatusMonitor.getStatus()) {
    return {
      success: false,
      error: {
        code: 'OFFLINE_ERROR',
        message: 'You are currently offline. Please check your internet connection.',
        timestamp: new Date()
      }
    };
  }

  try {
    const response = await fetchWithRetry(
      `${API_BASE_URL}${endpoint}`,
      {
        ...options,
        headers: {
          ...createHeaders(),
          ...options.headers
        }
      },
      retryOptions
    );

    return await handleApiResponse<T>(response);
  } catch (error: any) {
    // Handle different types of errors
    if (error?.isNetworkError) {
      return {
        success: false,
        error: {
          code: error.code,
          message: error.message,
          timestamp: new Date(),
          status: error.status
        }
      };
    }

    // Handle authentication errors
    if (error?.status === 401) {
      // Clear invalid token
      localStorage.removeItem('authToken');
      return {
        success: false,
        error: {
          code: 'AUTH_ERROR',
          message: 'Authentication failed. Please log in again.',
          timestamp: new Date(),
          status: 401
        }
      };
    }

    // Handle other errors
    return {
      success: false,
      error: {
        code: 'API_ERROR',
        message: error?.message || 'An unexpected error occurred',
        timestamp: new Date(),
        status: error?.status
      }
    };
  }
};

// Task API functions
export const taskApi = {
  // Create a new task
  create: async (taskData: TaskCreateRequest): Promise<ApiResponse<Task>> => {
    return makeApiCall<Task>('/tasks', {
      method: 'POST',
      body: JSON.stringify(taskData)
    });
  },

  // Get all tasks for the authenticated user
  getAll: async (filters?: {
    urgencyLevel?: string;
    completed?: boolean;
    limit?: number;
    skip?: number;
  }): Promise<ApiResponse<Task[]>> => {
    const params = new URLSearchParams();

    if (filters?.urgencyLevel) params.append('urgencyLevel', filters.urgencyLevel);
    if (filters?.completed !== undefined) params.append('completed', filters.completed.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());
    if (filters?.skip) params.append('skip', filters.skip.toString());

    const endpoint = `/tasks${params.toString() ? `?${params.toString()}` : ''}`;
    
    return makeApiCall<Task[]>(endpoint, { method: 'GET' });
  },

  // Get a specific task by ID
  getById: async (id: string): Promise<ApiResponse<Task>> => {
    return makeApiCall<Task>(`/tasks/${id}`, { method: 'GET' });
  },

  // Update a task
  update: async (id: string, updateData: TaskUpdateRequest): Promise<ApiResponse<Task>> => {
    return makeApiCall<Task>(`/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updateData)
    });
  },

  // Delete a task
  delete: async (id: string): Promise<ApiResponse<void>> => {
    return makeApiCall<void>(`/tasks/${id}`, { method: 'DELETE' });
  },

  // Toggle task completion
  toggleCompletion: async (id: string): Promise<ApiResponse<Task>> => {
    return makeApiCall<Task>(`/tasks/${id}/toggle`, { method: 'PATCH' });
  },

  // Get urgent tasks
  getUrgent: async (): Promise<ApiResponse<Task[]>> => {
    return makeApiCall<Task[]>('/tasks/urgent', { method: 'GET' });
  },

  // Get task statistics
  getStats: async (): Promise<ApiResponse<{
    total: number;
    completed: number;
    incomplete: number;
    overdue: number;
    urgentIncomplete: number;
  }>> => {
    return makeApiCall<{
      total: number;
      completed: number;
      incomplete: number;
      overdue: number;
      urgentIncomplete: number;
    }>('/tasks/stats', { method: 'GET' });
  }
};

// Auth API functions (for future use)
export const authApi = {
  // Login function (placeholder for future implementation)
  login: async (email: string, password: string): Promise<ApiResponse<{ token: string; user: any }>> => {
    const result = await makeApiCall<{ token: string; user: any }>('/auth/login', {
      method: 'POST',
      headers: createHeaders(false),
      body: JSON.stringify({ email, password })
    });

    // Store token in localStorage if login successful
    if (result.success && result.data?.token) {
      localStorage.setItem('authToken', result.data.token);
    }

    return result;
  },

  // Logout function
  logout: (): void => {
    localStorage.removeItem('authToken');
  },

  // Check if user is authenticated
  isAuthenticated: (): boolean => {
    return getAuthToken() !== null;
  }
};

// Calendar Sync API functions
export const calendarSyncApi = {
  // Get sync status
  getStatus: async (): Promise<ApiResponse<any>> => {
    return makeApiCall<any>('/calendar-sync/status', { method: 'GET' });
  },

  // Process pending operations
  processPending: async (): Promise<ApiResponse<{
    processed: number;
    successful: number;
    failed: number;
    notifications: any[];
  }>> => {
    return makeApiCall<{
      processed: number;
      successful: number;
      failed: number;
      notifications: any[];
    }>('/calendar-sync/process-pending', { method: 'POST' });
  },

  // Clear offline data
  clearOfflineData: async (): Promise<ApiResponse<void>> => {
    return makeApiCall<void>('/calendar-sync/offline-data', { method: 'DELETE' });
  },

  // Get notifications
  getNotifications: async (): Promise<ApiResponse<any[]>> => {
    return makeApiCall<any[]>('/calendar-sync/notifications', { method: 'GET' });
  },

  // Sync all tasks
  syncAll: async (options?: { retryAttempts?: number; skipFailures?: boolean }): Promise<ApiResponse<{
    synced: number;
    failed: number;
    errors: string[];
  }>> => {
    return makeApiCall<{
      synced: number;
      failed: number;
      errors: string[];
    }>('/calendar-sync/sync-all', {
      method: 'POST',
      body: JSON.stringify(options || {})
    });
  }
};

// Export combined API object
export const api = {
  tasks: taskApi,
  auth: authApi,
  calendarSync: calendarSyncApi,
  // Convenience methods for direct access
  get: async (endpoint: string): Promise<ApiResponse<any>> => {
    return makeApiCall<any>(endpoint, { method: 'GET' });
  },
  post: async (endpoint: string, data?: any): Promise<ApiResponse<any>> => {
    return makeApiCall<any>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined
    });
  },
  delete: async (endpoint: string): Promise<ApiResponse<any>> => {
    return makeApiCall<any>(endpoint, { method: 'DELETE' });
  }
};

export default api;