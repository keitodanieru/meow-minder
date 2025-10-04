import {
  withRetry,
  isRetryableError,
  createNetworkError,
  fetchWithRetry
} from '../networkErrorHandler';

// Mock fetch
global.fetch = jest.fn();

describe('networkErrorHandler', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.clearAllTimers();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('createNetworkError', () => {
    it('creates a network error with correct properties', () => {
      const error = createNetworkError('Test error', 'TEST_CODE', 500, true);

      expect(error.message).toBe('Test error');
      expect(error.code).toBe('TEST_CODE');
      expect(error.status).toBe(500);
      expect(error.isNetworkError).toBe(true);
      expect(error.isRetryable).toBe(true);
    });
  });

  describe('isRetryableError', () => {
    it('returns true for 5xx errors', () => {
      expect(isRetryableError({ status: 500 })).toBe(true);
      expect(isRetryableError({ status: 502 })).toBe(true);
      expect(isRetryableError({ status: 503 })).toBe(true);
    });

    it('returns true for 429 (rate limit)', () => {
      expect(isRetryableError({ status: 429 })).toBe(true);
    });

    it('returns true for 408 (timeout)', () => {
      expect(isRetryableError({ status: 408 })).toBe(true);
    });

    it('returns false for 4xx client errors (except 408, 429)', () => {
      expect(isRetryableError({ status: 400 })).toBe(false);
      expect(isRetryableError({ status: 401 })).toBe(false);
      expect(isRetryableError({ status: 404 })).toBe(false);
    });

    it('returns true for network errors without status', () => {
      expect(isRetryableError({})).toBe(true);
      expect(isRetryableError({ message: 'Network error' })).toBe(true);
    });

    it('respects isRetryable flag on network errors', () => {
      expect(isRetryableError({ isNetworkError: true, isRetryable: false })).toBe(false);
      expect(isRetryableError({ isNetworkError: true, isRetryable: true })).toBe(true);
    });
  });

  describe('withRetry', () => {
    it('succeeds on first attempt', async () => {
      const operation = jest.fn().mockResolvedValue('success');

      const result = await withRetry(operation);

      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('retries on retryable errors', async () => {
      const operation = jest.fn()
        .mockRejectedValueOnce(createNetworkError('Network error', 'NETWORK_ERROR', undefined, true))
        .mockResolvedValue('success');

      const promise = withRetry(operation, { maxAttempts: 3, baseDelay: 100 });

      // Fast-forward timers to resolve delays
      await jest.runAllTimersAsync();

      const result = await promise;

      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(2);
    }, 10000);

    it('stops retrying on non-retryable errors', async () => {
      const operation = jest.fn()
        .mockRejectedValue(createNetworkError('Bad request', 'BAD_REQUEST', 400, false));

      await expect(withRetry(operation, { maxAttempts: 3 })).rejects.toThrow('Bad request');
      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('exhausts all retry attempts', async () => {
      const operation = jest.fn()
        .mockRejectedValue(createNetworkError('Server error', 'SERVER_ERROR', 500, true));

      const promise = withRetry(operation, { maxAttempts: 3, baseDelay: 100 });

      // Fast-forward timers
      await jest.runAllTimersAsync();

      await expect(promise).rejects.toMatchObject({
        message: 'Server error',
        code: 'SERVER_ERROR',
        status: 500
      });
      expect(operation).toHaveBeenCalledTimes(3);
    }, 10000);
  });

  describe('fetchWithRetry', () => {
    it('returns successful response', async () => {
      const mockResponse = {
        ok: true,
        status: 200,
        statusText: 'OK'
      };

      (fetch as jest.Mock).mockResolvedValue(mockResponse);

      const result = await fetchWithRetry('https://api.example.com/test');

      expect(result).toBe(mockResponse);
      expect(fetch).toHaveBeenCalledWith('https://api.example.com/test', expect.any(Object));
    });

    it('throws network error for failed fetch', async () => {
      (fetch as jest.Mock).mockRejectedValue(new TypeError('Failed to fetch'));

      const promise = fetchWithRetry('https://api.example.com/test');

      // Fast-forward timers for retries
      await jest.runAllTimersAsync();

      await expect(promise).rejects.toMatchObject({
        message: 'Network connection failed. Please check your internet connection.',
        code: 'NETWORK_ERROR',
        isNetworkError: true
      });
    }, 10000);

    it('throws HTTP error for non-ok response', async () => {
      const mockResponse = {
        ok: false,
        status: 404,
        statusText: 'Not Found'
      };

      (fetch as jest.Mock).mockResolvedValue(mockResponse);

      await expect(fetchWithRetry('https://api.example.com/test')).rejects.toThrow('HTTP 404: Not Found');
    });
  });
});