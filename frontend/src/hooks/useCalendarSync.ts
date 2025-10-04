import { useState, useEffect, useCallback } from 'react';
import { useNotifications } from '../components/notifications/NotificationProvider';
import { api } from '../services/api';

export interface CalendarSyncStatus {
  online: {
    hasIntegration: boolean;
    integrationCount: number;
    tasksWithEvents: number;
    tasksWithoutEvents: number;
  };
  offline: {
    pendingCount: number;
    errorCount: number;
    lastSyncAttempt?: Date;
    recentErrors: Array<{ error: string; timestamp: Date; taskId: string }>;
  };
  isOnline: boolean;
  isSyncing: boolean;
}

export interface SyncNotification {
  type: 'success' | 'warning' | 'error' | 'info';
  message: string;
  taskId?: string;
  timestamp: Date;
  retryable?: boolean;
}

export const useCalendarSync = () => {
  const [syncStatus, setSyncStatus] = useState<CalendarSyncStatus | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const { addNotification } = useNotifications();

  // Monitor online/offline status
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      addNotification({
        type: 'success',
        message: 'Connection restored. Syncing pending tasks...',
        duration: 3000
      });
      // Trigger sync when coming back online
      processPendingSync();
    };

    const handleOffline = () => {
      setIsOnline(false);
      addNotification({
        type: 'warning',
        message: 'You are offline. Tasks will be synced when connection is restored.',
        persistent: true
      });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [addNotification]);

  // Fetch sync status
  const fetchSyncStatus = useCallback(async () => {
    try {
      const response = await api.get('/calendar-sync/status');
      if (response.success && response.data) {
        const status: CalendarSyncStatus = {
          ...response.data,
          isOnline,
          isSyncing
        };
        setSyncStatus(status);
        return status;
      }
    } catch (error) {
      console.error('Failed to fetch sync status:', error);
      // If we can't fetch status, we're likely offline
      if (!isOnline) {
        setSyncStatus(prev => prev ? { ...prev, isOnline: false } : null);
      }
    }
    return null;
  }, [isOnline, isSyncing]);

  // Process pending sync operations
  const processPendingSync = useCallback(async () => {
    if (!isOnline || isSyncing) return;

    setIsSyncing(true);
    try {
      const response = await api.post('/calendar-sync/process-pending');
      if (response.success && response.data) {
        const { processed, successful, failed, notifications } = response.data;
        
        if (processed > 0) {
          addNotification({
            type: successful === processed ? 'success' : 'warning',
            message: `Sync completed: ${successful} successful, ${failed} failed`,
            duration: 5000
          });

          // Show individual notifications for important failures
          if (notifications && Array.isArray(notifications)) {
            notifications
              .filter((n: SyncNotification) => n.type === 'error')
              .slice(0, 3) // Limit to 3 error notifications
              .forEach((n: SyncNotification) => {
                addNotification({
                  type: n.type,
                  message: n.message,
                  duration: 8000,
                  action: n.retryable ? {
                    label: 'Retry',
                    onClick: () => processPendingSync()
                  } : undefined
                });
              });
          }
        }

        // Refresh status after sync
        await fetchSyncStatus();
      }
    } catch (error) {
      console.error('Failed to process pending sync:', error);
      addNotification({
        type: 'error',
        message: 'Failed to sync pending tasks. Will retry automatically.',
        duration: 5000
      });
    } finally {
      setIsSyncing(false);
    }
  }, [isOnline, isSyncing, addNotification, fetchSyncStatus]);

  // Manual retry for failed operations
  const retryFailedOperations = useCallback(async () => {
    await processPendingSync();
  }, [processPendingSync]);

  // Clear offline data (use with caution)
  const clearOfflineData = useCallback(async () => {
    try {
      const response = await api.delete('/calendar-sync/offline-data');
      if (response.success) {
        addNotification({
          type: 'success',
          message: 'Offline data cleared successfully',
          duration: 3000
        });
        await fetchSyncStatus();
      }
    } catch (error) {
      console.error('Failed to clear offline data:', error);
      addNotification({
        type: 'error',
        message: 'Failed to clear offline data',
        duration: 5000
      });
    }
  }, [addNotification, fetchSyncStatus]);

  // Auto-sync when online
  useEffect(() => {
    if (isOnline && !isSyncing) {
      const interval = setInterval(() => {
        processPendingSync();
      }, 30000); // Check every 30 seconds

      return () => clearInterval(interval);
    }
  }, [isOnline, isSyncing, processPendingSync]);

  // Initial status fetch
  useEffect(() => {
    fetchSyncStatus();
  }, [fetchSyncStatus]);

  return {
    syncStatus,
    isOnline,
    isSyncing,
    fetchSyncStatus,
    processPendingSync,
    retryFailedOperations,
    clearOfflineData
  };
};