import { renderHook, act } from '@testing-library/react';
import { useCalendarSync } from '../useCalendarSync';
import { api } from '../../services/api';
import { useNotifications } from '../../components/notifications/NotificationProvider';

// Mock dependencies
jest.mock('../../services/api');
jest.mock('../../components/notifications/NotificationProvider');

const mockApi = api as jest.Mocked<typeof api>;
const mockUseNotifications = useNotifications as jest.MockedFunction<typeof useNotifications>;

const mockAddNotification = jest.fn();

describe('useCalendarSync', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    mockUseNotifications.mockReturnValue({
      notifications: [],
      addNotification: mockAddNotification,
      removeNotification: jest.fn(),
      clearAll: jest.fn()
    });

    // Mock navigator.onLine
    Object.defineProperty(navigator, 'onLine', {
      writable: true,
      value: true
    });

    // Mock window event listeners
    global.addEventListener = jest.fn();
    global.removeEventListener = jest.fn();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should fetch sync status on mount', async () => {
    const mockStatus = {
      online: {
        hasIntegration: true,
        integrationCount: 1,
        tasksWithEvents: 5,
        tasksWithoutEvents: 2
      },
      offline: {
        pendingCount: 0,
        errorCount: 0,
        recentErrors: []
      }
    };

    mockApi.get.mockResolvedValue({
      success: true,
      data: mockStatus
    });

    const { result } = renderHook(() => useCalendarSync());

    // Wait for initial fetch
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(mockApi.get).toHaveBeenCalledWith('/calendar-sync/status');
    expect(result.current.syncStatus).toEqual({
      ...mockStatus,
      isOnline: true,
      isSyncing: false
    });
  });

  it('should handle online/offline status changes', () => {
    const { result } = renderHook(() => useCalendarSync());

    expect(result.current.isOnline).toBe(true);

    // Simulate going offline
    act(() => {
      Object.defineProperty(navigator, 'onLine', { value: false });
      // Trigger offline event
      const offlineEvent = new Event('offline');
      window.dispatchEvent(offlineEvent);
    });

    expect(mockAddNotification).toHaveBeenCalledWith({
      type: 'warning',
      message: 'You are offline. Tasks will be synced when connection is restored.',
      persistent: true
    });
  });

  it('should process pending sync operations', async () => {
    const mockResult = {
      processed: 3,
      successful: 2,
      failed: 1,
      notifications: [
        {
          type: 'success',
          message: 'Task synced successfully',
          timestamp: new Date()
        }
      ]
    };

    mockApi.post.mockResolvedValue({
      success: true,
      data: mockResult
    });

    const { result } = renderHook(() => useCalendarSync());

    await act(async () => {
      await result.current.processPendingSync();
    });

    expect(mockApi.post).toHaveBeenCalledWith('/calendar-sync/process-pending');
    expect(mockAddNotification).toHaveBeenCalledWith({
      type: 'warning',
      message: 'Sync completed: 2 successful, 1 failed',
      duration: 5000
    });
  });

  it('should handle sync errors gracefully', async () => {
    mockApi.post.mockRejectedValue(new Error('Network error'));

    const { result } = renderHook(() => useCalendarSync());

    await act(async () => {
      await result.current.processPendingSync();
    });

    expect(mockAddNotification).toHaveBeenCalledWith({
      type: 'error',
      message: 'Failed to sync pending tasks. Will retry automatically.',
      duration: 5000
    });
  });

  it('should not sync when offline or already syncing', async () => {
    const { result } = renderHook(() => useCalendarSync());

    // Set offline
    act(() => {
      Object.defineProperty(navigator, 'onLine', { value: false });
    });

    await act(async () => {
      await result.current.processPendingSync();
    });

    expect(mockApi.post).not.toHaveBeenCalled();

    // Set back online but simulate syncing
    act(() => {
      Object.defineProperty(navigator, 'onLine', { value: true });
    });

    // Mock ongoing sync
    mockApi.post.mockImplementation(() => new Promise(() => {})); // Never resolves

    // Start sync
    act(() => {
      result.current.processPendingSync();
    });

    // Try to sync again while first is ongoing
    await act(async () => {
      await result.current.processPendingSync();
    });

    // Should only be called once
    expect(mockApi.post).toHaveBeenCalledTimes(1);
  });

  it('should clear offline data', async () => {
    mockApi.delete.mockResolvedValue({ success: true });
    mockApi.get.mockResolvedValue({ success: true, data: {} });

    const { result } = renderHook(() => useCalendarSync());

    await act(async () => {
      await result.current.clearOfflineData();
    });

    expect(mockApi.delete).toHaveBeenCalledWith('/calendar-sync/offline-data');
    expect(mockAddNotification).toHaveBeenCalledWith({
      type: 'success',
      message: 'Offline data cleared successfully',
      duration: 3000
    });
  });

  it('should handle retry failed operations', async () => {
    const mockResult = {
      processed: 1,
      successful: 1,
      failed: 0,
      notifications: []
    };

    mockApi.post.mockResolvedValue({
      success: true,
      data: mockResult
    });

    const { result } = renderHook(() => useCalendarSync());

    await act(async () => {
      await result.current.retryFailedOperations();
    });

    expect(mockApi.post).toHaveBeenCalledWith('/calendar-sync/process-pending');
  });

  it('should show individual error notifications for failed operations', async () => {
    const mockResult = {
      processed: 2,
      successful: 1,
      failed: 1,
      notifications: [
        {
          type: 'error',
          message: 'Failed to sync task "Important Task"',
          retryable: true,
          timestamp: new Date()
        }
      ]
    };

    mockApi.post.mockResolvedValue({
      success: true,
      data: mockResult
    });

    const { result } = renderHook(() => useCalendarSync());

    await act(async () => {
      await result.current.processPendingSync();
    });

    // Should show summary notification
    expect(mockAddNotification).toHaveBeenCalledWith({
      type: 'warning',
      message: 'Sync completed: 1 successful, 1 failed',
      duration: 5000
    });

    // Should show individual error notification with retry action
    expect(mockAddNotification).toHaveBeenCalledWith({
      type: 'error',
      message: 'Failed to sync task "Important Task"',
      duration: 8000,
      action: {
        label: 'Retry',
        onClick: expect.any(Function)
      }
    });
  });

  it('should limit error notifications to prevent spam', async () => {
    const mockResult = {
      processed: 5,
      successful: 0,
      failed: 5,
      notifications: Array.from({ length: 5 }, (_, i) => ({
        type: 'error',
        message: `Failed to sync task ${i + 1}`,
        retryable: true,
        timestamp: new Date()
      }))
    };

    mockApi.post.mockResolvedValue({
      success: true,
      data: mockResult
    });

    const { result } = renderHook(() => useCalendarSync());

    await act(async () => {
      await result.current.processPendingSync();
    });

    // Should only show 3 individual error notifications (plus summary)
    const errorCalls = mockAddNotification.mock.calls.filter(
      call => call[0].type === 'error'
    );
    expect(errorCalls).toHaveLength(3);
  });
});