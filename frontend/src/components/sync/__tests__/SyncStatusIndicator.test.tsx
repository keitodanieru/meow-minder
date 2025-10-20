import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import SyncStatusIndicator from '../SyncStatusIndicator';
import * as useCalendarSyncHook from '../../../hooks/useCalendarSync';

jest.mock('../../../hooks/useCalendarSync');

const mockUseCalendarSync = useCalendarSyncHook.useCalendarSync as jest.MockedFunction<
  typeof useCalendarSyncHook.useCalendarSync
>;

describe('SyncStatusIndicator', () => {
  const mockProcessPendingSync = jest.fn();
  const mockRetryFailedOperations = jest.fn();

  const defaultSyncStatus = {
    online: {
      hasIntegration: true,
      integrationCount: 1,
      tasksWithEvents: 5,
      tasksWithoutEvents: 2
    },
    offline: {
      pendingCount: 0,
      errorCount: 0,
      lastSyncAttempt: null,
      recentErrors: []
    }
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseCalendarSync.mockReturnValue({
      syncStatus: defaultSyncStatus,
      isOnline: true,
      isSyncing: false,
      processPendingSync: mockProcessPendingSync,
      retryFailedOperations: mockRetryFailedOperations,
      syncTask: jest.fn(),
      updateTask: jest.fn(),
      deleteTask: jest.fn()
    });
  });

  it('should render synced status when everything is up to date', () => {
    render(<SyncStatusIndicator />);

    expect(screen.getByText('Synced')).toBeInTheDocument();
    expect(screen.getByText('✅')).toBeInTheDocument();
  });

  it('should render syncing status when sync is in progress', () => {
    mockUseCalendarSync.mockReturnValue({
      syncStatus: defaultSyncStatus,
      isOnline: true,
      isSyncing: true,
      processPendingSync: mockProcessPendingSync,
      retryFailedOperations: mockRetryFailedOperations,
      syncTask: jest.fn(),
      updateTask: jest.fn(),
      deleteTask: jest.fn()
    });

    render(<SyncStatusIndicator />);

    expect(screen.getByText('Syncing...')).toBeInTheDocument();
    expect(screen.getByText('🔄')).toBeInTheDocument();
  });

  it('should render offline status when not connected', () => {
    mockUseCalendarSync.mockReturnValue({
      syncStatus: defaultSyncStatus,
      isOnline: false,
      isSyncing: false,
      processPendingSync: mockProcessPendingSync,
      retryFailedOperations: mockRetryFailedOperations,
      syncTask: jest.fn(),
      updateTask: jest.fn(),
      deleteTask: jest.fn()
    });

    render(<SyncStatusIndicator />);

    expect(screen.getByText('Offline')).toBeInTheDocument();
    expect(screen.getByText('📴')).toBeInTheDocument();
  });

  it('should render pending status with count', () => {
    const syncStatusWithPending = {
      ...defaultSyncStatus,
      offline: {
        ...defaultSyncStatus.offline,
        pendingCount: 3
      }
    };

    mockUseCalendarSync.mockReturnValue({
      syncStatus: syncStatusWithPending,
      isOnline: true,
      isSyncing: false,
      processPendingSync: mockProcessPendingSync,
      retryFailedOperations: mockRetryFailedOperations,
      syncTask: jest.fn(),
      updateTask: jest.fn(),
      deleteTask: jest.fn()
    });

    render(<SyncStatusIndicator />);

    expect(screen.getByText('3 pending')).toBeInTheDocument();
    expect(screen.getByText('⏳')).toBeInTheDocument();
  });

  it('should render error status with count', () => {
    const syncStatusWithErrors = {
      ...defaultSyncStatus,
      offline: {
        ...defaultSyncStatus.offline,
        errorCount: 2,
        recentErrors: [
          { error: 'Failed to sync task 1', timestamp: Date.now() },
          { error: 'Failed to sync task 2', timestamp: Date.now() }
        ]
      }
    };

    mockUseCalendarSync.mockReturnValue({
      syncStatus: syncStatusWithErrors,
      isOnline: true,
      isSyncing: false,
      processPendingSync: mockProcessPendingSync,
      retryFailedOperations: mockRetryFailedOperations,
      syncTask: jest.fn(),
      updateTask: jest.fn(),
      deleteTask: jest.fn()
    });

    render(<SyncStatusIndicator />);

    expect(screen.getByText('2 sync errors')).toBeInTheDocument();
    expect(screen.getByText('⚠️')).toBeInTheDocument();
  });

  it('should show retry button when there are pending operations', () => {
    const syncStatusWithPending = {
      ...defaultSyncStatus,
      offline: {
        ...defaultSyncStatus.offline,
        pendingCount: 3
      }
    };

    mockUseCalendarSync.mockReturnValue({
      syncStatus: syncStatusWithPending,
      isOnline: true,
      isSyncing: false,
      processPendingSync: mockProcessPendingSync,
      retryFailedOperations: mockRetryFailedOperations,
      syncTask: jest.fn(),
      updateTask: jest.fn(),
      deleteTask: jest.fn()
    });

    render(<SyncStatusIndicator />);

    const retryButton = screen.getByRole('button', { name: /Retry/i });
    expect(retryButton).toBeInTheDocument();
  });

  it('should call processPendingSync when retry button is clicked with pending operations', () => {
    const syncStatusWithPending = {
      ...defaultSyncStatus,
      offline: {
        ...defaultSyncStatus.offline,
        pendingCount: 3
      }
    };

    mockUseCalendarSync.mockReturnValue({
      syncStatus: syncStatusWithPending,
      isOnline: true,
      isSyncing: false,
      processPendingSync: mockProcessPendingSync,
      retryFailedOperations: mockRetryFailedOperations,
      syncTask: jest.fn(),
      updateTask: jest.fn(),
      deleteTask: jest.fn()
    });

    render(<SyncStatusIndicator />);

    const retryButton = screen.getByRole('button', { name: /Retry/i });
    fireEvent.click(retryButton);

    expect(mockProcessPendingSync).toHaveBeenCalledTimes(1);
  });

  it('should call retryFailedOperations when retry button is clicked with errors', () => {
    const syncStatusWithErrors = {
      ...defaultSyncStatus,
      offline: {
        ...defaultSyncStatus.offline,
        errorCount: 2,
        recentErrors: [{ error: 'Failed to sync', timestamp: Date.now() }]
      }
    };

    mockUseCalendarSync.mockReturnValue({
      syncStatus: syncStatusWithErrors,
      isOnline: true,
      isSyncing: false,
      processPendingSync: mockProcessPendingSync,
      retryFailedOperations: mockRetryFailedOperations,
      syncTask: jest.fn(),
      updateTask: jest.fn(),
      deleteTask: jest.fn()
    });

    render(<SyncStatusIndicator />);

    const retryButton = screen.getByRole('button', { name: /Retry/i });
    fireEvent.click(retryButton);

    expect(mockRetryFailedOperations).toHaveBeenCalledTimes(1);
  });

  it('should not render when syncStatus is null', () => {
    mockUseCalendarSync.mockReturnValue({
      syncStatus: null,
      isOnline: true,
      isSyncing: false,
      processPendingSync: mockProcessPendingSync,
      retryFailedOperations: mockRetryFailedOperations,
      syncTask: jest.fn(),
      updateTask: jest.fn(),
      deleteTask: jest.fn()
    });

    const { container } = render(<SyncStatusIndicator />);

    expect(container.firstChild).toBeNull();
  });

  it('should not show retry button when offline', () => {
    const syncStatusWithPending = {
      ...defaultSyncStatus,
      offline: {
        ...defaultSyncStatus.offline,
        pendingCount: 3
      }
    };

    mockUseCalendarSync.mockReturnValue({
      syncStatus: syncStatusWithPending,
      isOnline: false,
      isSyncing: false,
      processPendingSync: mockProcessPendingSync,
      retryFailedOperations: mockRetryFailedOperations,
      syncTask: jest.fn(),
      updateTask: jest.fn(),
      deleteTask: jest.fn()
    });

    render(<SyncStatusIndicator />);

    expect(screen.queryByRole('button', { name: /Retry/i })).not.toBeInTheDocument();
  });
});
