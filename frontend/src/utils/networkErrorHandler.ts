import { ApiResponse } from '../types';

export interface RetryOptions {
  maxAttempts?: number;
  baseDelay?: number;
  maxDelay?: number;
  backoffFactor?: number;
  retryCondition?: (error: any) => boolean;
}

export interface NetworkError extends Error {
  code: string;
  status?: number;
  isNetworkError: boolean;
  isRetryable: boolean;
}

// Create a network error with additional metadata
export const createNetworkError = (
  message: string,
  code: string,
  status?: number,
  isRetryable: boolean = true
): NetworkError => {
  const error = new Error(message) as NetworkError;
  error.code = code;
  error.status = status;
  error.isNetworkError = true;
  error.isRetryable = isRetryable;
  return error;
};

// Check if an error is retryable
export const isRetryableError = (error: any): boolean => {
  if (error?.isNetworkError && error?.isRetryable === false) {
    return false;
  }

  // Network errors (no response)
  if (!error?.status) {
    return true;
  }

  // Server errors (5xx)
  if (error.status >= 500) {
    return true;
  }

  // Rate limiting
  if (error.status === 429) {
    return true;
  }

  // Timeout errors
  if (error.status === 408) {
    return true;
  }

  // Client errors (4xx) are generally not retryable
  return false;
};

// Calculate delay for exponential backoff
const calculateDelay = (
  attempt: number,
  baseDelay: number,
  maxDelay: number,
  backoffFactor: number
): number => {
  const delay = baseDelay * Math.pow(backoffFactor, attempt - 1);
  return Math.min(delay, maxDelay);
};

// Add jitter to prevent thundering herd
const addJitter = (delay: number): number => {
  return delay + Math.random() * 1000;
};

// Sleep utility
const sleep = (ms: number): Promise<void> => {
  return new Promise(resolve => setTimeout(resolve, ms));
};

// Retry wrapper for async functions
export const withRetry = async <T>(
  operation: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> => {
  const {
    maxAttempts = 3,
    baseDelay = 1000,
    maxDelay = 10000,
    backoffFactor = 2,
    retryCondition = isRetryableError
  } = options;

  let lastError: any;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      // Don't retry on the last attempt
      if (attempt === maxAttempts) {
        break;
      }

      // Check if error is retryable
      if (!retryCondition(error)) {
        break;
      }

      // Calculate delay with exponential backoff and jitter
      const delay = calculateDelay(attempt, baseDelay, maxDelay, backoffFactor);
      const delayWithJitter = addJitter(delay);

      console.warn(`Attempt ${attempt} failed, retrying in ${delayWithJitter}ms:`, error);
      await sleep(delayWithJitter);
    }
  }

  throw lastError;
};

// Enhanced fetch with retry logic
export const fetchWithRetry = async (
  url: string,
  options: RequestInit = {},
  retryOptions: RetryOptions = {}
): Promise<Response> => {
  return withRetry(async () => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout

      const response = await fetch(url, {
        ...options,
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      // Check for HTTP errors
      if (!response.ok) {
        const isRetryable = isRetryableError({ status: response.status });
        throw createNetworkError(
          `HTTP ${response.status}: ${response.statusText}`,
          'HTTP_ERROR',
          response.status,
          isRetryable
        );
      }

      return response;
    } catch (error) {
      // Handle different types of errors
      if (error instanceof TypeError && error.message.includes('fetch')) {
        // Network error (no internet, DNS failure, etc.)
        throw createNetworkError(
          'Network connection failed. Please check your internet connection.',
          'NETWORK_ERROR',
          undefined,
          true
        );
      }

      if ((error as Error).name === 'AbortError') {
        // Timeout error
        throw createNetworkError(
          'Request timed out. Please try again.',
          'TIMEOUT_ERROR',
          408,
          true
        );
      }

      // Re-throw if it's already a NetworkError
      if ((error as any)?.isNetworkError) {
        throw error;
      }

      // Unknown error
      throw createNetworkError(
        (error as Error)?.message || 'An unknown network error occurred',
        'UNKNOWN_ERROR',
        undefined,
        true
      );
    }
  }, retryOptions);
};

// Enhanced API response handler with better error information
export const handleApiResponse = async <T>(
  response: Response
): Promise<ApiResponse<T>> => {
  try {
    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        error: {
          code: data.error?.code || 'API_ERROR',
          message: data.error?.message || `HTTP ${response.status}: ${response.statusText}`,
          timestamp: new Date(),
          status: response.status
        }
      };
    }

    return {
      success: true,
      data: data.data
    };
  } catch (error) {
    // JSON parsing error
    return {
      success: false,
      error: {
        code: 'PARSE_ERROR',
        message: 'Failed to parse server response',
        timestamp: new Date(),
        status: response.status
      }
    };
  }
};

// Network status monitoring
export class NetworkStatusMonitor {
  private listeners: Set<(isOnline: boolean) => void> = new Set();
  private isOnline: boolean = navigator.onLine;

  constructor() {
    window.addEventListener('online', this.handleOnline);
    window.addEventListener('offline', this.handleOffline);
  }

  private handleOnline = () => {
    this.isOnline = true;
    this.notifyListeners(true);
  };

  private handleOffline = () => {
    this.isOnline = false;
    this.notifyListeners(false);
  };

  private notifyListeners = (isOnline: boolean) => {
    this.listeners.forEach(listener => listener(isOnline));
  };

  public getStatus = (): boolean => {
    return this.isOnline;
  };

  public addListener = (listener: (isOnline: boolean) => void): void => {
    this.listeners.add(listener);
  };

  public removeListener = (listener: (isOnline: boolean) => void): void => {
    this.listeners.delete(listener);
  };

  public destroy = (): void => {
    window.removeEventListener('online', this.handleOnline);
    window.removeEventListener('offline', this.handleOffline);
    this.listeners.clear();
  };
}

// Global network status monitor instance
export const networkStatusMonitor = new NetworkStatusMonitor();

// Hook for network status
export const useNetworkStatus = () => {
  const [isOnline, setIsOnline] = React.useState(networkStatusMonitor.getStatus());

  React.useEffect(() => {
    const handleStatusChange = (status: boolean) => {
      setIsOnline(status);
    };

    networkStatusMonitor.addListener(handleStatusChange);

    return () => {
      networkStatusMonitor.removeListener(handleStatusChange);
    };
  }, []);

  return isOnline;
};

// Import React for the hook
import React from 'react';