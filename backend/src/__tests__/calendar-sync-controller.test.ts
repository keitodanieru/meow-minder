import { Request, Response } from 'express';
import { CalendarSyncController } from '../controllers/CalendarSyncController';
import { CalendarSyncService } from '../services/CalendarSyncService';
import { CalendarIntegrationService } from '../services/CalendarIntegrationService';

// Mock dependencies
jest.mock('../services/CalendarSyncService');
jest.mock('../services/CalendarIntegrationService');

const mockCalendarSyncService = CalendarSyncService as jest.MockedClass<typeof CalendarSyncService>;
const mockCalendarIntegrationService = CalendarIntegrationService as jest.MockedClass<typeof CalendarIntegrationService>;

describe('CalendarSyncController', () => {
  let controller: CalendarSyncController;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockJson: jest.Mock;
  let mockStatus: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    
    controller = new CalendarSyncController();
    
    mockJson = jest.fn();
    mockStatus = jest.fn().mockReturnValue({ json: mockJson });
    
    mockRequest = {
      user: { userId: 'user-123' },
      params: {},
      body: {}
    };
    
    mockResponse = {
      json: mockJson,
      status: mockStatus
    };
  });

  describe('getSyncStatus', () => {
    it('should return calendar sync status', async () => {
      const mockStatus = {
        hasIntegration: true,
        integrationCount: 1,
        tasksWithEvents: 5,
        tasksWithoutEvents: 2
      };

      mockCalendarSyncService.prototype.getCalendarSyncStatus = jest.fn()
        .mockResolvedValue(mockStatus);

      await controller.getSyncStatus(mockRequest as Request, mockResponse as Response);

      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        data: mockStatus
      });
    });

    it('should handle unauthorized request', async () => {
      mockRequest.user = undefined;

      await controller.getSyncStatus(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(401);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'User authentication required',
          timestamp: expect.any(Date)
        }
      });
    });

    it('should handle service errors', async () => {
      mockCalendarSyncService.prototype.getCalendarSyncStatus = jest.fn()
        .mockRejectedValue(new Error('Service error'));

      await controller.getSyncStatus(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(500);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to get calendar sync status',
          timestamp: expect.any(Date)
        }
      });
    });
  });

  describe('syncAllTasks', () => {
    it('should sync all tasks successfully', async () => {
      const mockSyncResult = {
        synced: 5,
        failed: 1,
        errors: ['Task "Test": Calendar API error']
      };

      mockRequest.body = { retryAttempts: 3, skipFailures: true };
      mockCalendarSyncService.prototype.syncAllUserTasks = jest.fn()
        .mockResolvedValue(mockSyncResult);

      await controller.syncAllTasks(mockRequest as Request, mockResponse as Response);

      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        data: mockSyncResult,
        message: 'Sync completed: 5 synced, 1 failed'
      });
    });

    it('should handle unauthorized request', async () => {
      mockRequest.user = undefined;

      await controller.syncAllTasks(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(401);
    });

    it('should use default options when not provided', async () => {
      const mockSyncResult = { synced: 3, failed: 0, errors: [] };
      mockCalendarSyncService.prototype.syncAllUserTasks = jest.fn()
        .mockResolvedValue(mockSyncResult);

      await controller.syncAllTasks(mockRequest as Request, mockResponse as Response);

      expect(mockCalendarSyncService.prototype.syncAllUserTasks).toHaveBeenCalledWith(
        'user-123',
        { retryAttempts: 3, skipFailures: true }
      );
    });
  });

  describe('testIntegration', () => {
    it('should test Google calendar integration', async () => {
      mockRequest.params = { provider: 'google' };
      mockCalendarIntegrationService.testIntegration = jest.fn()
        .mockResolvedValue(true);

      await controller.testIntegration(mockRequest as Request, mockResponse as Response);

      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        data: {
          provider: 'google',
          working: true
        },
        message: 'google calendar integration is working'
      });
    });

    it('should handle failed integration test', async () => {
      mockRequest.params = { provider: 'google' };
      mockCalendarIntegrationService.testIntegration = jest.fn()
        .mockResolvedValue(false);

      await controller.testIntegration(mockRequest as Request, mockResponse as Response);

      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        data: {
          provider: 'google',
          working: false
        },
        message: 'google calendar integration failed'
      });
    });

    it('should handle invalid provider', async () => {
      mockRequest.params = { provider: 'invalid' };

      await controller.testIntegration(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        error: {
          code: 'INVALID_PROVIDER',
          message: 'Invalid calendar provider',
          timestamp: expect.any(Date)
        }
      });
    });

    it('should handle unauthorized request', async () => {
      mockRequest.user = undefined;
      mockRequest.params = { provider: 'google' };

      await controller.testIntegration(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(401);
    });
  });

  describe('resyncTask', () => {
    beforeEach(() => {
      mockRequest.params = { taskId: 'task-123' };
    });

    it('should resync task by creating new calendar event', async () => {
      const mockTask = {
        id: 'task-123',
        name: 'Test Task',
        userId: 'user-123',
        calendarEventId: undefined
      };

      const mockTaskRepository = {
        findById: jest.fn().mockResolvedValue(mockTask)
      };

      // Mock the require call
      jest.doMock('../repositories/TaskRepository', () => ({
        TaskRepository: jest.fn().mockImplementation(() => mockTaskRepository)
      }));

      mockCalendarSyncService.prototype.createTaskEvent = jest.fn()
        .mockResolvedValue({ success: true, eventId: 'event-123' });

      await controller.resyncTask(mockRequest as Request, mockResponse as Response);

      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        data: {
          taskId: 'task-123',
          eventId: 'event-123',
          action: 'created'
        },
        message: 'Task successfully synced with calendar'
      });
    });

    it('should resync task by updating existing calendar event', async () => {
      const mockTask = {
        id: 'task-123',
        name: 'Test Task',
        userId: 'user-123',
        calendarEventId: 'event-123'
      };

      const mockTaskRepository = {
        findById: jest.fn().mockResolvedValue(mockTask)
      };

      jest.doMock('../repositories/TaskRepository', () => ({
        TaskRepository: jest.fn().mockImplementation(() => mockTaskRepository)
      }));

      mockCalendarSyncService.prototype.updateTaskEvent = jest.fn()
        .mockResolvedValue({ success: true, eventId: 'event-123' });

      await controller.resyncTask(mockRequest as Request, mockResponse as Response);

      expect(mockJson).toHaveBeenCalledWith({
        success: true,
        data: {
          taskId: 'task-123',
          eventId: 'event-123',
          action: 'updated'
        },
        message: 'Task successfully synced with calendar'
      });
    });

    it('should handle task not found', async () => {
      const mockTaskRepository = {
        findById: jest.fn().mockResolvedValue(null)
      };

      jest.doMock('../repositories/TaskRepository', () => ({
        TaskRepository: jest.fn().mockImplementation(() => mockTaskRepository)
      }));

      await controller.resyncTask(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(404);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        error: {
          code: 'TASK_NOT_FOUND',
          message: 'Task not found or access denied',
          timestamp: expect.any(Date)
        }
      });
    });

    it('should handle sync failure', async () => {
      const mockTask = {
        id: 'task-123',
        name: 'Test Task',
        userId: 'user-123',
        calendarEventId: undefined
      };

      const mockTaskRepository = {
        findById: jest.fn().mockResolvedValue(mockTask)
      };

      jest.doMock('../repositories/TaskRepository', () => ({
        TaskRepository: jest.fn().mockImplementation(() => mockTaskRepository)
      }));

      mockCalendarSyncService.prototype.createTaskEvent = jest.fn()
        .mockResolvedValue({ 
          success: false, 
          error: 'Calendar API error',
          retryable: true 
        });

      await controller.resyncTask(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(400);
      expect(mockJson).toHaveBeenCalledWith({
        success: false,
        error: {
          code: 'SYNC_FAILED',
          message: 'Calendar API error',
          timestamp: expect.any(Date)
        },
        data: {
          retryable: true
        }
      });
    });

    it('should handle unauthorized request', async () => {
      mockRequest.user = undefined;

      await controller.resyncTask(mockRequest as Request, mockResponse as Response);

      expect(mockStatus).toHaveBeenCalledWith(401);
    });
  });
});