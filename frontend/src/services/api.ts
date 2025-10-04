import { TaskCreateRequest, TaskUpdateRequest, Task, ApiResponse } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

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

// Helper function to handle API responses
const handleResponse = async <T>(response: Response): Promise<ApiResponse<T>> => {
  const data = await response.json();
  
  if (!response.ok) {
    return {
      success: false,
      error: data.error || {
        code: 'UNKNOWN_ERROR',
        message: 'An unknown error occurred',
        timestamp: new Date()
      }
    };
  }

  return {
    success: true,
    data: data.data
  };
};

// Task API functions
export const taskApi = {
  // Create a new task
  create: async (taskData: TaskCreateRequest): Promise<ApiResponse<Task>> => {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks`, {
        method: 'POST',
        headers: createHeaders(),
        body: JSON.stringify(taskData)
      });

      return handleResponse<Task>(response);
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
      const params = new URLSearchParams();
      
      if (filters?.urgencyLevel) params.append('urgencyLevel', filters.urgencyLevel);
      if (filters?.completed !== undefined) params.append('completed', filters.completed.toString());
      if (filters?.limit) params.append('limit', filters.limit.toString());
      if (filters?.skip) params.append('skip', filters.skip.toString());

      const url = `${API_BASE_URL}/tasks${params.toString() ? `?${params.toString()}` : ''}`;
      
      const response = await fetch(url, {
        method: 'GET',
        headers: createHeaders()
      });

      return handleResponse<Task[]>(response);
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
      const response = await fetch(`${API_BASE_URL}/tasks/${id}`, {
        method: 'GET',
        headers: createHeaders()
      });

      return handleResponse<Task>(response);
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
      const response = await fetch(`${API_BASE_URL}/tasks/${id}`, {
        method: 'PUT',
        headers: createHeaders(),
        body: JSON.stringify(updateData)
      });

      return handleResponse<Task>(response);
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
      const response = await fetch(`${API_BASE_URL}/tasks/${id}`, {
        method: 'DELETE',
        headers: createHeaders()
      });

      return handleResponse<void>(response);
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
      const response = await fetch(`${API_BASE_URL}/tasks/${id}/toggle`, {
        method: 'PATCH',
        headers: createHeaders()
      });

      return handleResponse<Task>(response);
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
      const response = await fetch(`${API_BASE_URL}/tasks/urgent`, {
        method: 'GET',
        headers: createHeaders()
      });

      return handleResponse<Task[]>(response);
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
      const response = await fetch(`${API_BASE_URL}/tasks/stats`, {
        method: 'GET',
        headers: createHeaders()
      });

      return handleResponse<{
        total: number;
        completed: number;
        incomplete: number;
        overdue: number;
        urgentIncomplete: number;
      }>(response);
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

// Auth API functions (for future use)
export const authApi = {
  // Login function (placeholder for future implementation)
  login: async (email: string, password: string): Promise<ApiResponse<{ token: string; user: any }>> => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: createHeaders(false),
        body: JSON.stringify({ email, password })
      });

      const result = await handleResponse<{ token: string; user: any }>(response);
      
      // Store token in localStorage if login successful
      if (result.success && result.data?.token) {
        localStorage.setItem('authToken', result.data.token);
      }

      return result;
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

  // Logout function
  logout: (): void => {
    localStorage.removeItem('authToken');
  },

  // Check if user is authenticated
  isAuthenticated: (): boolean => {
    return getAuthToken() !== null;
  }
};

export default {
  tasks: taskApi,
  auth: authApi
};