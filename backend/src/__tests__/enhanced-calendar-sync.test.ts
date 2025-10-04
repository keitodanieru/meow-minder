import { EnhancedCalendarSyncService } from '../services/EnhancedCalendarSyncService';
import { CalendarSyncService } from '../services/CalendarSyncService';
import { OfflineCalendarService } from '../services/OfflineCalendarService';
import { Task, UrgencyLevel } from '../types';

// Mock dependencies
jest.mock('../services/CalendarSyncService');
jest.mock('../services/OfflineCalendarService');

const mockCalendarSyncService = CalendarSyncService as jest.MockedClass<typeof CalendarSyncService>;
const mockOfflineCalendarService = OfflineCalendarService as jest.MockedClass<typeof OfflineCalendarService>;

describe('EnhancedCalendarSyncService', () => {
  let enhancedService: EnhancedCalendarSyncService;
  let mockTask: Task;

  beforeEach(() => {
    jest.clearAllMocks();
    enhancedService = new EnhancedCalendarSyncService();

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

  describe('createTaskEventWithFallback', () => {
    it('should create event successfully and add success notification', async () => {
      // Mock successful creation
      mockCalendarSyncService.prototype.createTaskEvent = jest.fn()
        .mockResolvedValue({ success: true, eventId: 'event-123' });

      const result = await enhancedService.createTaskEventWithFallback('user-123', mockTask);

      expect(result.success).toBe(true);
      expect(result.eventId).toBe('event-123');
      expect(result.notification).toBeDefined();
      expect(result.notification?.type).toBe('success');
      expect(result.notification?.message).toContain('Test Task');
      expect(mockOfflineCalendarService.addPendingOperation).not.toHaveBeenCalled();
    });

    it('should add to offline queue on failure and create warning notification', async () => {
      // Mock failed creation
      mockCalendarSyncService.prototype.createTaskEvent = jest.fn()
        .mockResolvedValue({ success: false, error: 'Network error', retryable: true });

      const result = await enhancedService.createTaskEventWithFallback('user-123', mockTask);

      expect(result.success).toBe(false);
      expect(result.notification).toBeDefined();
      expect(result.notification?.type).toBe('warning');
      expect(result.notification?.message).toContain('will be synced when connection is restored');
      expect(mockOfflineCalendarService.addPendingOperation).toHaveBeenCalledWith({
        type: 'create',
        taskId: 'task-123',
        userId: 'user-123',
        taskData: mockTask
      });
    });

    it('should handle exceptions and add to offline queue', async () => {
      // Mock exception
      mockCalendarSyncService.prototype.createTaskEvent = jest.fn()
        .mockRejectedValue(new Error('Connection timeout'));

      const result = await enhancedService.createTaskEventWithFallback('user-123', mockTask);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Connection timeout');
      expect(result.notification).toBeDefined();
      expect(result.notification?.type).toBe('error');
      expect(mockOfflineCalendarService.addPendingOperation).toHaveBeenCalled();
    });
  });

  describe('updateTaskEventWithFallback', () => {
    beforeEach(() => {
      mockTask.calendarEventId = 'event-123';
    });

    it('should update event successfully and add success notification', async () => {
      mockCalendarSyncService.prototype.updateTaskEvent = jest.fn()
        .mockResolvedValue({ success: true, eventId: 'event-123' });

      const result = await enhancedService.updateTaskEventWithFallback('user-123', mockTask);

      expect(result.success).toBe(true);
      expect(result.notification?.type).toBe('success');
      expect(result.notification?.message).toContain('updated in calendar');
    });

    it('should add to offline queue on update failure', async () => {
      mockCalendarSyncService.prototype.updateTaskEvent = jest.fn()
        .mockResolvedValue({ success: false, error: 'API error', retryable: true });

      const result = await enhancedService.updateTaskEventWithFallback('user-123', mockTask);

      expect(result.success).toBe(false);
      expect(result.notification?.type).toBe('warning');
      expect(mockOfflineCalendarService.addPendingOperation).toHaveBeenCalledWith({
        type: 'update',
        taskId: 'task-123',
        userId: 'user-123',
        taskData: mockTask,
        eventId: 'event-123'
      });
    });
  });

  describe('deleteTaskEventWithFallback', () => {
    beforeEach(() => {
      mockTask.calendarEventId = 'event-123';
    });

    it('should delete event successfully and add success notification', async () => {
      mockCalendarSyncService.prototype.deleteTaskEvent = jest.fn()
        .mockResolvedValue({ success: true, eventId: 'event-123' });

      const result = await enhancedService.deleteTaskEventWithFallback('user-123', mockTask);

      expect(result.success).toBe(true);
      expect(result.notification?.type).toBe('success');
      expect(result.notification?.message).toContain('removed from calendar');
    });

    it('should add to offline queue on delete failure', async () => {
      mockCalendarSyncService.prototype.deleteTaskEvent = jest.fn()
        .mockResolvedValue({ success: false, error: 'Delete failed', retryable: true });

      const result = await enhancedService.deleteTaskEventWithFallback('user-123', mockTask);

      expect(result.success).toBe(false);
      expect(result.notification?.type).toBe('warning');
      expect(mockOfflineCalendarService.addPendingOperation).toHaveBeenCalledWith({
        type: 'delete',
        taskId: 'task-123',
        userId: 'user-123',
        eventId: 'event-123'
      });
    });

    it('should not add to offline queue if no calendar event ID', async () => {
      const taskWithoutEventId = { ...mockTask, calendarEventId: undefined };
      
      mockCalendarSyncService.prototype.deleteTaskEvent = jest.fn()
        .mockRejectedValue(new Error('Delete error'));

      const result = await enhancedService.deleteTaskEventWithFallback('user-123', taskWithoutEventId);

      expect(result.success).toBe(false);
      expect(mockOfflineCalendarService.addPendingOperation).not.toHaveBeenCalled();
    });
  });

  describe('processPendingOperations', () => {
    it('should process pending operations successfully', async () => {
      const mockOperations = [
        {
          id: 'op-1',
          type: 'create' as const,
          taskId: 'task-1',
          userId: 'user-123',
          taskData: mockTask,
          timestamp: new Date(),
          retryCount: 0
        },
        {
          id: 'op-2',
          type: 'update' as const,
          taskId: 'task-2',
          userId: 'user-123',
          taskData: { ...mockTask, calendarEventId: 'event-2' },
          eventId: 'event-2',
          timestamp: new Date(),
          retryCount: 0
        }
      ];

      mockOfflineCalendarService.getPendingOperations = jest.fn()
        .mockReturnValue(mockOperations);
      mockOfflineCalendarService.updateLastSyncAttempt = jest.fn();
      mockOfflineCalendarService.markOperationCompleted = jest.fn();

      mockCalendarSyncService.prototype.createTaskEvent = jest.fn()
        .mockResolvedValue({ success: true, eventId: 'event-1' });
      mockCalendarSyncService.prototype.updateTaskEvent = jest.fn()
        .mockResolvedValue({ success: true, eventId: 'event-2' });

      const result = await enhancedService.processPendingOperations('user-123');

      expect(result.processed).toBe(2);
      expect(result.successful).toBe(2);
      expect(result.failed).toBe(0);
      expect(result.notifications).toHaveLength(2);
      expect(mockOfflineCalendarService.markOperationCompleted).toHaveBeenCalledTimes(2);
    });

    it('should handle mixed success and failure', async () => {
      const mockOperations = [
        {
          id: 'op-1',
          type: 'create' as const,
          taskId: 'task-1',
          userId: 'user-123',
          taskData: mockTask,
          timestamp: new Date(),
          retryCount: 0
        },
        {
          id: 'op-2',
          type: 'update' as const,
          taskId: 'task-2',
          userId: 'user-123',
          taskData: mockTask,
          timestamp: new Date(),
          retryCount: 4 // High retry count
        }
      ];

      mockOfflineCalendarService.getPendingOperations = jest.fn()
        .mockReturnValue(mockOperations);
      mockOfflineCalendarService.updateLastSyncAttempt = jest.fn();
      mockOfflineCalendarService.markOperationCompleted = jest.fn();
      mockOfflineCalendarService.markOperationFailed = jest.fn()
        .mockReturnValueOnce(false); // No more retries

      mockCalendarSyncService.prototype.createTaskEvent = jest.fn()
        .mockResolvedValue({ success: true, eventId: 'event-1' });
      mockCalendarSyncService.prototype.updateTaskEvent = jest.fn()
        .mockResolvedValue({ success: false, error: 'Update failed' });

      const result = await enhancedService.processPendingOperations('user-123');

      expect(result.processed).toBe(2);
      expect(result.successful).toBe(1);
      expect(result.failed).toBe(1);
    });

    it('should handle unknown operation type', async () => {
      const mockOperations = [
        {
          id: 'op-1',
          type: 'unknown' as any,
          taskId: 'task-1',
          userId: 'user-123',
          taskData: mockTask,
          timestamp: new Date(),
          retryCount: 0
        }
      ];

      mockOfflineCalendarService.getPendingOperations = jest.fn()
        .mockReturnValue(mockOperations);
      mockOfflineCalendarService.updateLastSyncAttempt = jest.fn();
      mockOfflineCalendarService.markOperationFailed = jest.fn()
        .mockReturnValue(false);

      const result = await enhancedService.processPendingOperations('user-123');

      expect(result.processed).toBe(1);
      expect(result.successful).toBe(0);
      expect(result.failed).toBe(1);
      expect(result.notifications[0].message).toContain('Unknown operation type');
    });
  });

  describe('getComprehensiveSyncStatus', () => {
    it('should return comprehensive sync status', async () => {
      const mockOnlineStatus = {
        hasIntegration: true,
        integrationCount: 1,
        tasksWithEvents: 5,
        tasksWithoutEvents: 2
      };

      const mockOfflineStatus = {
        pendingCount: 3,
        errorCount: 1,
        lastSyncAttempt: new Date(),
        recentErrors: []
      };

      mockCalendarSyncService.prototype.getCalendarSyncStatus = jest.fn()
        .mockResolvedValue(mockOnlineStatus);
      mockOfflineCalendarService.getSyncStatus = jest.fn()
        .mockReturnValue(mockOfflineStatus);

      const status = await enhancedService.getComprehensiveSyncStatus('user-123');

      expect(status.online).toEqual(mockOnlineStatus);
      expect(status.offline).toEqual(mockOfflineStatus);
      expect(status.notifications).toBeDefined();
    });
  });

  describe('notifications management', () => {
    it('should add and retrieve notifications', () => {
      const service = enhancedService as any;
      
      service.addNotification({
        type: 'success',
        message: 'Test notification',
        taskId: 'task-123',
        timestamp: new Date()
      });

      const notifications = enhancedService.getNotifications();
      expect(notifications).toHaveLength(1);
      expect(notifications[0].message).toBe('Test notification');
    });

    it('should limit notifications to 50', () => {
      const service = enhancedService as any;
      
      // Add 60 notifications
      for (let i = 0; i < 60; i++) {
        service.addNotification({
          type: 'info',
          message: `Notification ${i}`,
          timestamp: new Date()
        });
      }

      const notifications = enhancedService.getNotifications();
      expect(notifications).toHaveLength(50);
    });

    it('should clear notifications', () => {
      const service = enhancedService as any;
      
      service.addNotification({
        type: 'success',
        message: 'Test notification',
        timestamp: new Date()
      });

      enhancedService.clearNotifications();
      const notifications = enhancedService.getNotifications();
      expect(notifications).toHaveLength(0);
    });
  });

  describe('startBackgroundSync', () => {
    it('should process pending operations and add info notification', async () => {
      mockOfflineCalendarService.getOperationsReadyForRetry = jest.fn()
        .mockReturnValue([]);
      mockOfflineCalendarService.updateLastSyncAttempt = jest.fn();

      await enhancedService.startBackgroundSync();

      const notifications = enhancedService.getNotifications();
      expect(notifications).toHaveLength(1);
      expect(notifications[0].type).toBe('info');
      expect(notifications[0].message).toContain('Background sync completed');
    });

    it('should handle background sync errors', async () => {
      mockOfflineCalendarService.getOperationsReadyForRetry = jest.fn()
        .mockImplementation(() => {
          throw new Error('Background sync error');
        });

      await enhancedService.startBackgroundSync();

      const notifications = enhancedService.getNotifications();
      expect(notifications).toHaveLength(1);
      expect(notifications[0].type).toBe('error');
      expect(notifications[0].message).toContain('Background sync failed');
    });
  });
});