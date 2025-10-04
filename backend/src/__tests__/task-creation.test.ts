import request from 'supertest';
import express from 'express';
import mongoose from 'mongoose';
import { TaskController } from '../controllers/TaskController';
import { authenticateToken } from '../middleware/auth';
import taskRoutes from '../routes/tasks';

// Mock the authentication middleware
jest.mock('../middleware/auth', () => ({
  authenticateToken: jest.fn((req, res, next) => {
    // Mock authenticated user
    req.user = {
      userId: '507f1f77bcf86cd799439011',
      email: 'test@example.com'
    };
    next();
  })
}));

// Mock the CalendarIntegrationService
jest.mock('../services/CalendarIntegrationService', () => ({
  CalendarIntegrationService: {
    createEventForUser: jest.fn().mockResolvedValue(['mock-calendar-event-id']),
    updateEventForUser: jest.fn().mockResolvedValue(true),
    deleteEventForUser: jest.fn().mockResolvedValue(true)
  }
}));

// Mock the TaskRepository
const mockTaskRepository = {
  create: jest.fn(),
  findById: jest.fn(),
  update: jest.fn()
};

jest.mock('../repositories/TaskRepository', () => ({
  TaskRepository: jest.fn().mockImplementation(() => mockTaskRepository)
}));

describe('Task Creation API', () => {
  let app: express.Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/api/tasks', taskRoutes);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/tasks', () => {
    const validTaskData = {
      name: 'Test Task',
      deadline: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // Tomorrow
      breakdown: ['Step 1', 'Step 2', 'Step 3'],
      relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
      urgencyLevel: 'radar',
      link: 'https://example.com'
    };

    it('should create a task with valid data', async () => {
      const mockCreatedTask = {
        _id: new mongoose.Types.ObjectId(),
        ...validTaskData,
        userId: '507f1f77bcf86cd799439011',
        completed: false,
        breakdown: validTaskData.breakdown.map((step, index) => ({
          id: new mongoose.Types.ObjectId().toString(),
          description: step,
          completed: false,
          order: index
        })),
        createdAt: new Date(),
        updatedAt: new Date()
      };

      mockTaskRepository.create.mockResolvedValue(mockCreatedTask);
      mockTaskRepository.findById.mockResolvedValue(mockCreatedTask);
      mockTaskRepository.update.mockResolvedValue(mockCreatedTask);

      const response = await request(app)
        .post('/api/tasks')
        .send(validTaskData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(mockTaskRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: validTaskData.name,
          urgencyLevel: validTaskData.urgencyLevel,
          userId: '507f1f77bcf86cd799439011'
        })
      );
    });

    it('should reject task with missing required fields', async () => {
      const invalidTaskData = {
        name: 'Test Task'
        // Missing deadline, breakdown, relevantInfo, urgencyLevel
      };

      const response = await request(app)
        .post('/api/tasks')
        .send(invalidTaskData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.details).toBeDefined();
    });

    it('should reject task with insufficient breakdown steps', async () => {
      const invalidTaskData = {
        ...validTaskData,
        breakdown: ['Step 1', 'Step 2'] // Only 2 steps, need minimum 3
      };

      const response = await request(app)
        .post('/api/tasks')
        .send(invalidTaskData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject task with insufficient relevant info fields', async () => {
      const invalidTaskData = {
        ...validTaskData,
        relevantInfo: ['Info 1', 'Info 2'] // Only 2 fields, need minimum 3
      };

      const response = await request(app)
        .post('/api/tasks')
        .send(invalidTaskData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject task with invalid URL', async () => {
      const invalidTaskData = {
        ...validTaskData,
        link: 'not-a-valid-url'
      };

      const response = await request(app)
        .post('/api/tasks')
        .send(invalidTaskData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject task with past deadline', async () => {
      const invalidTaskData = {
        ...validTaskData,
        deadline: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString() // Yesterday
      };

      const response = await request(app)
        .post('/api/tasks')
        .send(invalidTaskData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject task with invalid urgency level', async () => {
      const invalidTaskData = {
        ...validTaskData,
        urgencyLevel: 'invalid-level'
      };

      const response = await request(app)
        .post('/api/tasks')
        .send(invalidTaskData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should handle calendar integration failure gracefully', async () => {
      const mockCreatedTask = {
        _id: new mongoose.Types.ObjectId(),
        ...validTaskData,
        userId: '507f1f77bcf86cd799439011',
        completed: false,
        breakdown: validTaskData.breakdown.map((step, index) => ({
          id: new mongoose.Types.ObjectId().toString(),
          description: step,
          completed: false,
          order: index
        })),
        createdAt: new Date(),
        updatedAt: new Date()
      };

      mockTaskRepository.create.mockResolvedValue(mockCreatedTask);
      mockTaskRepository.findById.mockResolvedValue(mockCreatedTask);

      // Mock calendar service to throw error
      const { CalendarIntegrationService } = require('../services/CalendarIntegrationService');
      CalendarIntegrationService.createEventForUser.mockRejectedValue(new Error('Calendar service unavailable'));

      const response = await request(app)
        .post('/api/tasks')
        .send(validTaskData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('calendar sync unavailable');
    });
  });
});