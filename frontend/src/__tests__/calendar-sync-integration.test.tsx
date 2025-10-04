import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NotificationProvider } from '../components/notifications/NotificationProvider';
import NotificationContainer from '../components/notifications/NotificationContainer';
import SyncStatusIndicator from '../components/sync/SyncStatusIndicator';
import { api } from '../services/api';

// Mock the API
jest.mock('../services/api');
const mockApi = api as jest.Mocked<typeof api>;

// Mock navigator.onLine
Object.defineProperty(navigator, 'onLine', {
  writable: true,
  value: true
});

const TestApp: React.FC = () => (
  <NotificationProvider>
    <div>
      <SyncStatusIndicator />
      <NotificationContainer />
    </div>
  </NotificationProvider>
);

describe('Calendar Sync Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock successful status fetch by default
    mockApi.get.mockResolvedValue({
      success: true,
      data: {
        online: {
          hasIntegration: true,
          integrationCount: 1,
          tasksWithEvents: 3,
          tasksWithoutEvents: 1
        },
        offline: {
          pendingCount: 0,
          errorCount: 0,
          recentErrors: []
        }
      }
    });
  });

  it('should show sync status indicator when calendar is connected', async () => {
    render(<TestApp />);

    await waitFor(() => {
      expect(screen.getByText('Synced')).toBeInTheDocument();
      expect(screen.getByText('✅')).toBeInTheDocument();
    });
  });

  it('should show pending operations status', async () => {
    mockApi.get.mockResolvedValue({
      success: true,
      data: {
        online: {
          hasIntegration: true,
          integrationCount: 1,
          tasksWithEvents: 3,
          tasksWithoutEvents: 1
        },
        offline: {
          pendingCount: 2,
          errorCount: 0,
          recentErrors: []
        }
      }
    });

    render(<TestApp />);

    await waitFor(() => {
      expect(screen.getByText('2 pending')).toBeInTheDocument();
      expect(screen.getByText('⏳')).toBeInTheDocument();
    });
  });

  it('should show error status and allow retry', async () => {
    mockApi.get.mockResolvedValue({
      success: true,
      data: {
        online: {
          hasIntegration: true,
          integrationCount: 1,
          tasksWithEvents: 3,
          tasksWithoutEvents: 1
        },
        offline: {
          pendingCount: 0,
          errorCount: 2,
          recentErrors: [
            {
              error: 'Network timeout',
              timestamp: new Date(),
              taskId: 'task1'
            }
          ]
        }
      }
    });

    mockApi.post.mockResolvedValue({
      success: true,
      data: {
        processed: 1,
        successful: 1,
        failed: 0,
        notifications: []
      }
    });

    render(<TestApp />);

    await waitFor(() => {
      expect(screen.getByText('2 sync errors')).toBeInTheDocument();
      expect(screen.getByText('⚠️')).toBeInTheDocument();
    });

    // Click retry button
    const retryButton = screen.getByTitle('Retry failed operations');
    fireEvent.click(retryButton);

    await waitFor(() => {
      expect(mockApi.post).toHaveBeenCalledWith('/calendar-sync/process-pending');
    });
  });

  it('should show offline status', async () => {
    // Simulate offline
    Object.defineProperty(navigator, 'onLine', { value: false });

    render(<TestApp />);

    await waitFor(() => {
      expect(screen.getByText('Offline')).toBeInTheDocument();
      expect(screen.getByText('📴')).toBeInTheDocument();
    });
  });

  it('should show syncing status', async () => {
    // Mock a slow API response to simulate syncing
    mockApi.post.mockImplementation(() => 
      new Promise(resolve => 
        setTimeout(() => resolve({
          success: true,
          data: { processed: 0, successful: 0, failed: 0, notifications: [] }
        }), 100)
      )
    );

    render(<TestApp />);

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByText('Synced')).toBeInTheDocument();
    });

    // Trigger sync by clicking retry (if available)
    const indicator = screen.getByText('Synced').closest('div');
    if (indicator) {
      fireEvent.click(indicator);
    }

    // Should show syncing status briefly
    await waitFor(() => {
      expect(screen.getByText('Syncing...')).toBeInTheDocument();
      expect(screen.getByText('🔄')).toBeInTheDocument();
    });
  });

  it('should display detailed status in tooltip on hover', async () => {
    mockApi.get.mockResolvedValue({
      success: true,
      data: {
        online: {
          hasIntegration: true,
          integrationCount: 2,
          tasksWithEvents: 5,
          tasksWithoutEvents: 3
        },
        offline: {
          pendingCount: 1,
          errorCount: 1,
          lastSyncAttempt: new Date(),
          recentErrors: [
            {
              error: 'Rate limit exceeded',
              timestamp: new Date(),
              taskId: 'task1'
            }
          ]
        }
      }
    });

    render(<TestApp />);

    await waitFor(() => {
      expect(screen.getByText('1 pending')).toBeInTheDocument();
    });

    // Hover over the indicator to show tooltip
    const indicator = screen.getByText('1 pending').closest('div');
    if (indicator) {
      fireEvent.mouseEnter(indicator);

      await waitFor(() => {
        expect(screen.getByText('Calendar Integration')).toBeInTheDocument();
        expect(screen.getByText('2 calendar(s) connected')).toBeInTheDocument();
        expect(screen.getByText('Tasks: 5 synced, 3 local')).toBeInTheDocument();
        expect(screen.getByText('1 operations pending')).toBeInTheDocument();
        expect(screen.getByText('Rate limit exceeded')).toBeInTheDocument();
      });
    }
  });

  it('should handle API errors gracefully', async () => {
    mockApi.get.mockRejectedValue(new Error('Network error'));

    render(<TestApp />);

    // Should not crash and should handle the error gracefully
    await waitFor(() => {
      // The component should still render, just without status
      expect(screen.queryByText('Synced')).not.toBeInTheDocument();
    });
  });
});