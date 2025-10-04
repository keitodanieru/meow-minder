import { CalendarSyncService } from '../services/CalendarSyncService';
import { TaskRepository } from '../repositories/TaskRepository';
import { UserRepository } from '../repositories/UserRepository';
import { CalendarIntegrationService } from '../services/CalendarIntegrationService';
import { Task, UrgencyLevel } from '../types';

// Mock dependencies
jest.mock('../repositories/TaskRepository');
jest.mock('../repositories/UserRepository');
jest.mock('../services/CalendarIntegrationService');

const mockTaskRepository = TaskRepository as jest.MockedClass<typeof TaskRepository>;
const mockUserRepository = UserRepository as jest.MockedClass<typeof UserRepository>;
const mockCalendarIntegrationService = CalendarIntegrationService as jest.MockedClass<typeof CalendarIntegrationService>;

describe('CalendarSyncService', () => {
  let calendarSyncService: CalendarSyncService;
  let mockTask: Task;

  beforeEach(() => {
    jest.clearAllMocks();
    calendarSyncService = new CalendarSyncService();

    mockTask = {
      id: 'task-123',
      name: 'Test Task',
      deadline: new Date('2024-12-31T10:00:00Z'),
      urgencyLevel: 'codered' as UrgencyLevel,
      breakdown: [
        { id: 'step-1', description: 'Step 1', completed: false, order: 0 },
        { id: 'step-2', description: 'Step 2', completed: true, order: 1 }
      ],
      relevantInfo: ['Info 1', 'Info 2'],
      link: 'https://example.com',
      completed: false,
      userId: 'user-123',
      createdAt: new Date('2024-01-01T00:00:00Z'),
      updatedAt: new Date('2024-01-02T00:00:00Z')
    };
  });

  describe('createTaskEvent', () => {
    it('should successfully create a calendar event', async () => {
      const mockEventIds = ['event-123'];
      mockCalendarIntegrationService.createEventForUser.mockResolvedValue(mockEventIds);
      mockTaskRepository.prototype.update = jest.fn().mockResolvedValue(true);

      const result = await calendarSyncService.createTaskEvent('user-123', mockTask);

      expect(result.success).toBe(true);
      expect(result.eventId).toBe('event-123');
      expect(mockCalendarIntegrationService.createEventForUser).toHaveBeenCalledWith(
        'user-123',
        expect.objectContaining({
          id: 'task-123',
          title: '📋 Test Task',
          start: mockTask.deadline,
          end: new Date(mockTask.deadline.getTime() + 60 * 60 * 1000)
        })
      );
    });

    it('should handle calendar integration failure', async () => {
      mockCalendarIntegrationService.createEventForUser.mockRejectedValue(
        new Error('Calendar API error')
      );

      const result = await calendarSyncService.createTaskEvent('user-123', mockTask);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Calendar API error');
      expect(result.retryable).toBe(false);
    });

    it('should retry on retryable errors', async () => {
      const networkError = new Error('Network timeout');
      mockCalendarIntegrationService.createEventForUser
        .mockRejectedValueOnce(networkError)
        .mockResolvedValue(['event-123']);
      mockTaskRepository.prototype.update = jest.fn().mockResolvedValue(true);

      const result = await calendarSyncService.createTaskEvent('user-123', mockTask, {
        retryAttempts: 2,
        retryDelay: 10
      });

      expect(result.success).toBe(true);
      expect(mockCalendarIntegrationService.createEventForUser).toHaveBeenCalledTimes(2);
    });

    it('should handle no calendar integrations', async () => {
      mockCalendarIntegrationService.createEventForUser.mockResolvedValue([]);

      const result = await calendarSyncService.createTaskEvent('user-123', mockTask);

      expect(result.success).toBe(false);
      expect(result.error).toBe('No calendar integrations available');
      expect(result.retryable).toBe(false);
    });
  });

  describe('updateTaskEvent', () => {
    beforeEach(() => {
      mockTask.calendarEventId = 'event-123';
    });

    it('should successfully update a calendar event', async () => {
      mockCalendarIntegrationService.updateEventForUser.mockResolvedValue(true);

      const result = await calendarSyncService.updateTaskEvent('user-123', mockTask);

      expect(result.success).toBe(true);
      expect(result.eventId).toBe('event-123');
      expect(mockCalendarIntegrationService.updateEventForUser).toHaveBeenCalledWith(
        'user-123',
        'event-123',
        expect.objectContaining({
          title: '📋 Test Task',
          start: mockTask.deadline
        })
      );
    });

    it('should handle missing calendar event ID', async () => {
      const taskWithoutEventId = { ...mockTask, calendarEventId: undefined };

      const result = await calendarSyncService.updateTaskEvent('user-123', taskWithoutEventId);

      expect(result.success).toBe(false);
      expect(result.error).toBe('No calendar event ID found for task');
      expect(result.retryable).toBe(false);
    });

    it('should handle calendar update failure', async () => {
      mockCalendarIntegrationService.updateEventForUser.mockResolvedValue(false);

      const result = await calendarSyncService.updateTaskEvent('user-123', mockTask);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Failed to update calendar event');
    });

    it('should include completion status in title', async () => {
      const completedTask = { ...mockTask, completed: true };
      mockCalendarIntegrationService.updateEventForUser.mockResolvedValue(true);

      await calendarSyncService.updateTaskEvent('user-123', completedTask);

      expect(mockCalendarIntegrationService.updateEventForUser).toHaveBeenCalledWith(
        'user-123',
        'event-123',
        expect.objectContaining({
          title: '📋 Test Task ✅'
        })
      );
    });
  });

  describe('deleteTaskEvent', () => {
    beforeEach(() => {
      mockTask.calendarEventId = 'event-123';
    });

    it('should successfully delete a calendar event', async () => {
      mockCalendarIntegrationService.deleteEventForUser.mockResolvedValue(true);
      mockTaskRepository.prototype.update = jest.fn().mockResolvedValue(true);

      const result = await calendarSyncService.deleteTaskEvent('user-123', mockTask);

      expect(result.success).toBe(true);
      expect(mockCalendarIntegrationService.deleteEventForUser).toHaveBeenCalledWith(
        'user-123',
        'event-123'
      );
      expect(mockTaskRepository.prototype.update).toHaveBeenCalledWith(
        'task-123',
        { calendarEventId: undefined }
      );
    });

    it('should handle missing calendar event ID gracefully', async () => {
      const taskWithoutEventId = { ...mockTask, calendarEventId: undefined };

      const result = await calendarSyncService.deleteTaskEvent('user-123', taskWithoutEventId);

      expect(result.success).toBe(true);
      expect(result.error).toBe('No calendar event ID found for task');
      expect(mockCalendarIntegrationService.deleteEventForUser).not.toHaveBeenCalled();
    });

    it('should handle calendar deletion failure', async () => {
      mockCalendarIntegrationService.deleteEventForUser.mockResolvedValue(false);

      const result = await calendarSyncService.deleteTaskEvent('user-123', mockTask);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Failed to delete calendar event');
    });
  });

  describe('syncAllUserTasks', () => {
    it('should sync all user tasks', async () => {
      const tasks = [
        { ...mockTask, id: 'task-1', calendarEventId: undefined },
        { ...mockTask, id: 'task-2', calendarEventId: 'event-2' }
      ];

      mockTaskRepository.prototype.findByUserId = jest.fn().mockResolvedValue(tasks);
      mockCalendarIntegrationService.createEventForUser.mockResolvedValue(['event-1']);
      mockCalendarIntegrationService.updateEventForUser.mockResolvedValue(true);
      mockTaskRepository.prototype.update = jest.fn().mockResolvedValue(true);

      const result = await calendarSyncService.syncAllUserTasks('user-123');

      expect(result.synced).toBe(2);
      expect(result.failed).toBe(0);
      expect(result.errors).toHaveLength(0);
    });

    it('should handle mixed success and failure', async () => {
      const tasks = [
        { ...mockTask, id: 'task-1', calendarEventId: undefined },
        { ...mockTask, id: 'task-2', calendarEventId: 'event-2' }
      ];

      mockTaskRepository.prototype.findByUserId = jest.fn().mockResolvedValue(tasks);
      mockCalendarIntegrationService.createEventForUser.mockResolvedValue(['event-1']);
      mockCalendarIntegrationService.updateEventForUser.mockRejectedValue(
        new Error('Update failed')
      );
      mockTaskRepository.prototype.update = jest.fn().mockResolvedValue(true);

      const result = await calendarSyncService.syncAllUserTasks('user-123');

      expect(result.synced).toBe(1);
      expect(result.failed).toBe(1);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain('Update failed');
    });
  });

  describe('getCalendarSyncStatus', () => {
    it('should return sync status', async () => {
      const mockUser = {
        id: 'user-123',
        calendarIntegrations: [
          { provider: 'google', accessToken: 'token', refreshToken: 'refresh', expiresAt: new Date() }
        ]
      };

      const tasks = [
        { ...mockTask, calendarEventId: 'event-1' },
        { ...mockTask, calendarEventId: undefined }
      ];

      mockUserRepository.prototype.findById = jest.fn().mockResolvedValue(mockUser);
      mockTaskRepository.prototype.findByUserId = jest.fn().mockResolvedValue(tasks);

      const status = await calendarSyncService.getCalendarSyncStatus('user-123');

      expect(status.hasIntegration).toBe(true);
      expect(status.integrationCount).toBe(1);
      expect(status.tasksWithEvents).toBe(1);
      expect(status.tasksWithoutEvents).toBe(1);
    });
  });

  describe('formatTaskDescription', () => {
    it('should format task description correctly', () => {
      const service = calendarSyncService as any;
      const description = service.formatTaskDescription(mockTask);

      expect(description).toContain('🐱🔥 Urgency: CODERED');
      expect(description).toContain('📝 Breakdown:');
      expect(description).toContain('⬜ 1. Step 1');
      expect(description).toContain('✅ 2. Step 2');
      expect(description).toContain('📋 Relevant Information:');
      expect(description).toContain('• Info 1');
      expect(description).toContain('🔗 Link: https://example.com');
    });
  });

  describe('isRetryableError', () => {
    const service = calendarSyncService as any;

    it('should identify retryable network errors', () => {
      const networkError = new Error('Network timeout');
      expect(service.isRetryableError(networkError)).toBe(true);
    });

    it('should identify retryable rate limit errors', () => {
      const rateLimitError = { code: 429, message: 'Rate limit exceeded' };
      expect(service.isRetryableError(rateLimitError)).toBe(true);
    });

    it('should identify retryable server errors', () => {
      const serverError = { code: 500, message: 'Internal server error' };
      expect(service.isRetryableError(serverError)).toBe(true);
    });

    it('should identify non-retryable auth errors', () => {
      const authError = { code: 401, message: 'Unauthorized' };
      expect(service.isRetryableError(authError)).toBe(false);
    });

    it('should default to non-retryable for unknown errors', () => {
      const unknownError = { code: 400, message: 'Bad request' };
      expect(service.isRetryableError(unknownError)).toBe(false);
    });
  });
});