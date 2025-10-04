import { OfflineCalendarService, PendingCalendarOperation } from '../services/OfflineCalendarService';
import { Task, UrgencyLevel } from '../types';

describe('OfflineCalendarService', () => {
  let mockTask: Task;

  beforeEach(() => {
    // Clear storage before each test
    (OfflineCalendarService as any).saveStorage({
      pendingOperations: [],
      syncErrors: []
    });

    mockTask = {
      id: 'task-123',
      name: 'Test Task',
      deadline: new Date('2024-12-31T10:00:00Z'),
      urgencyLevel: 'codered' as UrgencyLevel,
      breakdown: [
        { id: 'step-1', description: 'Step 1', completed: false, order: 0 }
      ],
      relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
      completed: false,
      userId: 'user-123',
      createdAt: new Date('2024-01-01T00:00:00Z'),
      updatedAt: new Date('2024-01-02T00:00:00Z')
    };
  });

  describe('addPendingOperation', () => {
    it('should add a pending create operation', () => {
      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: 'task-123',
        userId: 'user-123',
        taskData: mockTask
      });

      const operations = OfflineCalendarService.getPendingOperations('user-123');
      expect(operations).toHaveLength(1);
      expect(operations[0].type).toBe('create');
      expect(operations[0].taskId).toBe('task-123');
      expect(operations[0].retryCount).toBe(0);
    });

    it('should replace existing operation for same task and type', () => {
      // Add first operation
      OfflineCalendarService.addPendingOperation({
        type: 'update',
        taskId: 'task-123',
        userId: 'user-123',
        taskData: mockTask,
        eventId: 'event-123'
      });

      // Add second operation for same task and type
      OfflineCalendarService.addPendingOperation({
        type: 'update',
        taskId: 'task-123',
        userId: 'user-123',
        taskData: { ...mockTask, name: 'Updated Task' },
        eventId: 'event-123'
      });

      const operations = OfflineCalendarService.getPendingOperations('user-123');
      expect(operations).toHaveLength(1);
      expect(operations[0].taskData?.name).toBe('Updated Task');
    });
  });

  describe('getPendingOperations', () => {
    it('should return operations for specific user', () => {
      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: 'task-1',
        userId: 'user-1',
        taskData: mockTask
      });

      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: 'task-2',
        userId: 'user-2',
        taskData: mockTask
      });

      const user1Operations = OfflineCalendarService.getPendingOperations('user-1');
      const user2Operations = OfflineCalendarService.getPendingOperations('user-2');

      expect(user1Operations).toHaveLength(1);
      expect(user2Operations).toHaveLength(1);
      expect(user1Operations[0].userId).toBe('user-1');
      expect(user2Operations[0].userId).toBe('user-2');
    });
  });

  describe('markOperationCompleted', () => {
    it('should remove completed operation', () => {
      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: 'task-123',
        userId: 'user-123',
        taskData: mockTask
      });

      const operations = OfflineCalendarService.getPendingOperations('user-123');
      expect(operations).toHaveLength(1);

      OfflineCalendarService.markOperationCompleted(operations[0].id);

      const remainingOperations = OfflineCalendarService.getPendingOperations('user-123');
      expect(remainingOperations).toHaveLength(0);
    });
  });

  describe('markOperationFailed', () => {
    it('should increment retry count on failure', () => {
      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: 'task-123',
        userId: 'user-123',
        taskData: mockTask
      });

      const operations = OfflineCalendarService.getPendingOperations('user-123');
      const operationId = operations[0].id;

      const shouldRetry = OfflineCalendarService.markOperationFailed(operationId, 'Network error');

      expect(shouldRetry).toBe(true);

      const updatedOperations = OfflineCalendarService.getPendingOperations('user-123');
      expect(updatedOperations[0].retryCount).toBe(1);
      expect(updatedOperations[0].lastError).toBe('Network error');
    });

    it('should move to error log after max retries', () => {
      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: 'task-123',
        userId: 'user-123',
        taskData: mockTask
      });

      const operations = OfflineCalendarService.getPendingOperations('user-123');
      const operationId = operations[0].id;

      // Fail multiple times to exceed max retries
      for (let i = 0; i < 5; i++) {
        OfflineCalendarService.markOperationFailed(operationId, `Error ${i + 1}`);
      }

      const shouldRetry = OfflineCalendarService.markOperationFailed(operationId, 'Final error');

      expect(shouldRetry).toBe(false);

      const remainingOperations = OfflineCalendarService.getPendingOperations('user-123');
      expect(remainingOperations).toHaveLength(0);

      const status = OfflineCalendarService.getSyncStatus('user-123');
      expect(status.errorCount).toBe(1);
    });
  });

  describe('getRetryDelay', () => {
    it('should calculate exponential backoff delay', () => {
      expect(OfflineCalendarService.getRetryDelay(0)).toBe(1000);
      expect(OfflineCalendarService.getRetryDelay(1)).toBe(2000);
      expect(OfflineCalendarService.getRetryDelay(2)).toBe(4000);
      expect(OfflineCalendarService.getRetryDelay(3)).toBe(8000);
    });
  });

  describe('getOperationsReadyForRetry', () => {
    it('should return operations ready for retry', () => {
      // Add operation that failed once
      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: 'task-123',
        userId: 'user-123',
        taskData: mockTask
      });

      const operations = OfflineCalendarService.getPendingOperations('user-123');
      const operationId = operations[0].id;

      // Mark as failed to set retry count
      OfflineCalendarService.markOperationFailed(operationId, 'Network error');

      // Should not be ready immediately (needs to wait for retry delay)
      const readyOperations = OfflineCalendarService.getOperationsReadyForRetry();
      expect(readyOperations).toHaveLength(0);
    });

    it('should return new operations immediately', () => {
      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: 'task-123',
        userId: 'user-123',
        taskData: mockTask
      });

      const readyOperations = OfflineCalendarService.getOperationsReadyForRetry();
      expect(readyOperations).toHaveLength(1);
    });
  });

  describe('getSyncStatus', () => {
    it('should return correct sync status', () => {
      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: 'task-1',
        userId: 'user-123',
        taskData: mockTask
      });

      OfflineCalendarService.addPendingOperation({
        type: 'update',
        taskId: 'task-2',
        userId: 'user-123',
        taskData: mockTask
      });

      const status = OfflineCalendarService.getSyncStatus('user-123');

      expect(status.pendingCount).toBe(2);
      expect(status.errorCount).toBe(0);
      expect(status.recentErrors).toHaveLength(0);
    });
  });

  describe('clearPendingOperations', () => {
    it('should clear operations for specific user', () => {
      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: 'task-1',
        userId: 'user-1',
        taskData: mockTask
      });

      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: 'task-2',
        userId: 'user-2',
        taskData: mockTask
      });

      OfflineCalendarService.clearPendingOperations('user-1');

      const user1Operations = OfflineCalendarService.getPendingOperations('user-1');
      const user2Operations = OfflineCalendarService.getPendingOperations('user-2');

      expect(user1Operations).toHaveLength(0);
      expect(user2Operations).toHaveLength(1);
    });
  });

  describe('clearOldErrors', () => {
    it('should remove old error logs', () => {
      // Add an operation and make it fail to create an error log
      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: 'task-123',
        userId: 'user-123',
        taskData: mockTask
      });

      const operations = OfflineCalendarService.getPendingOperations('user-123');
      const operationId = operations[0].id;

      // Fail it enough times to move to error log
      for (let i = 0; i <= 5; i++) {
        OfflineCalendarService.markOperationFailed(operationId, 'Error');
      }

      // Manually set old timestamp for the error
      const storage = (OfflineCalendarService as any).getStorage();
      if (storage.syncErrors.length > 0) {
        storage.syncErrors[0].timestamp = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000); // 31 days ago
        (OfflineCalendarService as any).saveStorage(storage);
      }

      OfflineCalendarService.clearOldErrors();

      const status = OfflineCalendarService.getSyncStatus('user-123');
      expect(status.errorCount).toBe(0);
    });
  });
});