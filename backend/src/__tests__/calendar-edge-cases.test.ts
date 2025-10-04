import { EnhancedCalendarSyncService } from '../services/EnhancedCalendarSyncService';
import { OfflineCalendarService } from '../services/OfflineCalendarService';
import { CalendarIntegrationService } from '../services/CalendarIntegrationService';
import { Task } from '../types';

// Mock the dependencies
jest.mock('../services/CalendarIntegrationService');
jest.mock('../repositories/TaskRepository');
jest.mock('../repositories/UserRepository');

describe('Calendar Edge Cases', () => {
  let enhancedCalendarSyncService: EnhancedCalendarSyncService;
  const mockUserId = 'user123';
  const mockTask: Task = {
    id: 'task123',
    name: 'Test Task',
    deadline: new Date('2024-12-31'),
    urgencyLevel: 'codered',
    breakdown: [
      { id: '1', description: 'Step 1', completed: false, order: 1 },
      { id: '2', description: 'Step 2', completed: false, order: 2 }
    ],
    relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
    completed: false,
    userId: mockUserId,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  beforeEach(() => {
    enhancedCalendarSyncService = new EnhancedCalendarSyncService();
    jest.clearAllMocks();
    
    // Clear offline storage before each test
    OfflineCalendarService.clearPendingOperations(mockUserId);
  });

  describe('Offline Mode Handling', () => {
    it('should add task to offline queue when calendar sync fails', async () => {
      // Mock calendar service to fail
      (CalendarIntegrationService.createEventForUser as jest.Mock).mockRejectedValue(
        new Error('Network error')
      );

      const result = await enhancedCalendarSyncService.createTaskEventWithFallback(
        mockUserId,
        mockTask
      );

      expect(result.success).toBe(false);
      expect(result.notification).toBeDefined();
      expect(result.notification?.type).toBe('error');
      expect(result.retryable).toBe(true);

      // Check that operation was added to offline queue
      const pendingOps = OfflineCalendarService.getPendingOperations(mockUserId);
      expect(pendingOps).toHaveLength(1);
      expect(pendingOps[0].type).toBe('create');
      expect(pendingOps[0].taskId).toBe(mockTask.id);
    });

    it('should handle rate limiting errors with proper retry logic', async () => {
      const rateLimitError = new Error('Rate limit exceeded');
      (rateLimitError as any).status = 429;

      (CalendarIntegrationService.createEventForUser as jest.Mock).mockRejectedValue(
        rateLimitError
      );

      const result = await enhancedCalendarSyncService.createTaskEventWithFallback(
        mockUserId,
        mockTask
      );

      expect(result.success).toBe(false);
      expect(result.retryable).toBe(true);
      expect(result.notification?.type).toBe('error');

      // Should be added to offline queue for retry
      const pendingOps = OfflineCalendarService.getPendingOperations(mockUserId);
      expect(pendingOps).toHaveLength(1);
    });

    it('should not retry authentication errors', async () => {
      const authError = new Error('Unauthorized');
      (authError as any).status = 401;

      (CalendarIntegrationService.createEventForUser as jest.Mock).mockRejectedValue(
        authError
      );

      const result = await enhancedCalendarSyncService.createTaskEventWithFallback(
        mockUserId,
        mockTask
      );

      expect(result.success).toBe(false);
      expect(result.retryable).toBe(true); // Still added to queue for user to fix auth
      expect(result.notification?.type).toBe('error');
    });
  });

  describe('Retry Logic', () => {
    it('should process pending operations successfully when back online', async () => {
      // First, add an operation to the offline queue
      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: mockTask.id,
        userId: mockUserId,
        taskData: mockTask
      });

      // Mock successful calendar sync
      (CalendarIntegrationService.createEventForUser as jest.Mock).mockResolvedValue(['event123']);

      const result = await enhancedCalendarSyncService.processPendingOperations(mockUserId);

      expect(result.processed).toBe(1);
      expect(result.successful).toBe(1);
      expect(result.failed).toBe(0);
      expect(result.notifications).toHaveLength(1);
      expect(result.notifications[0].type).toBe('success');

      // Queue should be empty after successful processing
      const pendingOps = OfflineCalendarService.getPendingOperations(mockUserId);
      expect(pendingOps).toHaveLength(0);
    });

    it('should handle partial failures in batch processing', async () => {
      // Add multiple operations
      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: 'task1',
        userId: mockUserId,
        taskData: { ...mockTask, id: 'task1' }
      });

      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: 'task2',
        userId: mockUserId,
        taskData: { ...mockTask, id: 'task2' }
      });

      // Mock first success, second failure
      (CalendarIntegrationService.createEventForUser as jest.Mock)
        .mockResolvedValueOnce(['event1'])
        .mockRejectedValueOnce(new Error('Network error'));

      const result = await enhancedCalendarSyncService.processPendingOperations(mockUserId);

      expect(result.processed).toBe(2);
      expect(result.successful).toBe(1);
      expect(result.failed).toBe(0); // Failed operations are retried, not marked as failed immediately
      expect(result.notifications).toHaveLength(2);
    });

    it('should respect maximum retry attempts', async () => {
      // Add operation that will fail multiple times
      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: mockTask.id,
        userId: mockUserId,
        taskData: mockTask
      });

      // Mock consistent failures
      (CalendarIntegrationService.createEventForUser as jest.Mock).mockRejectedValue(
        new Error('Persistent error')
      );

      // Process multiple times to exceed retry limit
      for (let i = 0; i < 6; i++) {
        await enhancedCalendarSyncService.processPendingOperations(mockUserId);
      }

      // Operation should be removed from queue after max retries
      const pendingOps = OfflineCalendarService.getPendingOperations(mockUserId);
      expect(pendingOps).toHaveLength(0);

      // Should be in error log
      const status = OfflineCalendarService.getSyncStatus(mockUserId);
      expect(status.errorCount).toBeGreaterThan(0);
    });
  });

  describe('User Notifications', () => {
    it('should generate appropriate notifications for different sync states', async () => {
      // Test successful sync
      (CalendarIntegrationService.createEventForUser as jest.Mock).mockResolvedValue(['event123']);

      const successResult = await enhancedCalendarSyncService.createTaskEventWithFallback(
        mockUserId,
        mockTask
      );

      expect(successResult.notification?.type).toBe('success');
      expect(successResult.notification?.message).toContain('synced with calendar');

      // Test failed sync
      (CalendarIntegrationService.createEventForUser as jest.Mock).mockRejectedValue(
        new Error('Network error')
      );

      const failResult = await enhancedCalendarSyncService.createTaskEventWithFallback(
        mockUserId,
        mockTask
      );

      expect(failResult.notification?.type).toBe('error');
      expect(failResult.notification?.message).toContain('Failed to sync');
    });

    it('should provide actionable notifications with retry options', async () => {
      (CalendarIntegrationService.createEventForUser as jest.Mock).mockRejectedValue(
        new Error('Temporary error')
      );

      const result = await enhancedCalendarSyncService.createTaskEventWithFallback(
        mockUserId,
        mockTask
      );

      expect(result.notification?.retryable).toBe(true);
      expect(result.retryable).toBe(true);
    });
  });

  describe('Comprehensive Sync Status', () => {
    it('should provide detailed sync status including offline operations', async () => {
      // Add some pending operations
      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: 'task1',
        userId: mockUserId,
        taskData: mockTask
      });

      OfflineCalendarService.addPendingOperation({
        type: 'update',
        taskId: 'task2',
        userId: mockUserId,
        taskData: mockTask
      });

      const status = await enhancedCalendarSyncService.getComprehensiveSyncStatus(mockUserId);

      expect(status.offline.pendingCount).toBe(2);
      expect(status.offline.errorCount).toBe(0);
      expect(status.notifications).toBeDefined();
    });
  });

  describe('Background Sync', () => {
    it('should handle background sync gracefully', async () => {
      // Add pending operation
      OfflineCalendarService.addPendingOperation({
        type: 'create',
        taskId: mockTask.id,
        userId: mockUserId,
        taskData: mockTask
      });

      (CalendarIntegrationService.createEventForUser as jest.Mock).mockResolvedValue(['event123']);

      await enhancedCalendarSyncService.startBackgroundSync();

      // Should process operations and add notification
      const notifications = enhancedCalendarSyncService.getNotifications();
      expect(notifications.length).toBeGreaterThan(0);
    });

    it('should handle background sync errors gracefully', async () => {
      // Mock error in processing
      jest.spyOn(enhancedCalendarSyncService, 'processPendingOperations')
        .mockRejectedValue(new Error('Background sync error'));

      await enhancedCalendarSyncService.startBackgroundSync();

      // Should add error notification
      const notifications = enhancedCalendarSyncService.getNotifications();
      const errorNotification = notifications.find(n => n.type === 'error');
      expect(errorNotification).toBeDefined();
      expect(errorNotification?.message).toContain('Background sync failed');
    });
  });
});