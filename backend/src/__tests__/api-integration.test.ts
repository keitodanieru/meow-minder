import request from 'supertest';
import express from 'express';
import { authRouter } from '../routes/auth';
import { tasksRouter } from '../routes/tasks';
import { oauthRouter } from '../routes/oauth';
import { calendarSyncRouter } from '../routes/calendar-sync';
import { errorHandler } from '../middleware/errorHandler';
import { supabase } from '../config/supabase';

// Mock Supabase
jest.mock('../config/supabase', () => ({
  supabase: {
    auth: {
      signUp: jest.fn(),
      signInWithPassword: jest.fn(),
      signOut: jest.fn(),
      getUser: jest.fn(),
    },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnThis(),
      insert: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      delete: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn(),
    })),
  },
}));

describe('API Integration Tests', () => {
  let app: express.Application;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/auth', authRouter);
    app.use('/tasks', tasksRouter);
    app.use('/oauth', oauthRouter);
    app.use('/calendar-sync', calendarSyncRouter);
    app.use(errorHandler);
    jest.clearAllMocks();
  });

  describe('Authentication Flow', () => {
    it('should register a new user', async () => {
      const mockUser = {
        id: 'user123',
        email: 'test@example.com',
        user_metadata: { name: 'Test User' },
      };

      (supabase.auth.signUp as jest.Mock).mockResolvedValue({
        data: { user: mockUser, session: { access_token: 'token123' } },
        error: null,
      });

      const response = await request(app)
        .post('/auth/register')
        .send({
          email: 'test@example.com',
          password: 'password123',
          name: 'Test User',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user.email).toBe('test@example.com');
      expect(supabase.auth.signUp).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
        options: {
          data: { name: 'Test User' },
        },
      });
    });

    it('should login an existing user', async () => {
      const mockSession = {
        access_token: 'token123',
        refresh_token: 'refresh123',
        user: {
          id: 'user123',
          email: 'test@example.com',
        },
      };

      (supabase.auth.signInWithPassword as jest.Mock).mockResolvedValue({
        data: { session: mockSession },
        error: null,
      });

      const response = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'password123',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.token).toBe('token123');
    });

    it('should handle login with invalid credentials', async () => {
      (supabase.auth.signInWithPassword as jest.Mock).mockResolvedValue({
        data: { session: null },
        error: { message: 'Invalid credentials' },
      });

      const response = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'wrongpassword',
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    it('should logout a user', async () => {
      (supabase.auth.signOut as jest.Mock).mockResolvedValue({
        error: null,
      });

      const response = await request(app)
        .post('/auth/logout')
        .set('Authorization', 'Bearer token123');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('Task Management Flow', () => {
    const mockAuthMiddleware = (req: any, res: any, next: any) => {
      req.user = { id: 'user123', email: 'test@example.com' };
      next();
    };

    beforeEach(() => {
      // Replace auth middleware for testing
      app.use((req, res, next) => {
        if (req.path.startsWith('/tasks')) {
          mockAuthMiddleware(req, res, next);
        } else {
          next();
        }
      });
    });

    it('should create a new task', async () => {
      const mockTask = {
        id: 'task123',
        user_id: 'user123',
        name: 'Test Task',
        deadline: new Date('2025-12-31'),
        urgency_level: 'radar',
        breakdown: [
          { id: '1', description: 'Step 1', completed: false, order: 0 },
          { id: '2', description: 'Step 2', completed: false, order: 1 },
          { id: '3', description: 'Step 3', completed: false, order: 2 },
        ],
        relevant_info: ['Info 1', 'Info 2', 'Info 3'],
        completed: false,
        created_at: new Date(),
        updated_at: new Date(),
      };

      const mockFrom = {
        insert: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: mockTask, error: null }),
      };

      (supabase.from as jest.Mock).mockReturnValue(mockFrom);

      const response = await request(app)
        .post('/tasks')
        .set('Authorization', 'Bearer token123')
        .send({
          name: 'Test Task',
          deadline: '2025-12-31',
          breakdown: ['Step 1', 'Step 2', 'Step 3'],
          relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
          urgencyLevel: 'radar',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe('Test Task');
    });

    it('should get all tasks for a user', async () => {
      const mockTasks = [
        {
          id: 'task1',
          name: 'Task 1',
          urgency_level: 'codered',
          completed: false,
        },
        {
          id: 'task2',
          name: 'Task 2',
          urgency_level: 'radar',
          completed: true,
        },
      ];

      const mockFrom = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockResolvedValue({ data: mockTasks, error: null }),
      };

      (supabase.from as jest.Mock).mockReturnValue(mockFrom);

      const response = await request(app)
        .get('/tasks')
        .set('Authorization', 'Bearer token123');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(2);
    });

    it('should update a task', async () => {
      const mockUpdatedTask = {
        id: 'task123',
        name: 'Updated Task',
        completed: true,
      };

      const mockFrom = {
        update: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: mockUpdatedTask, error: null }),
      };

      (supabase.from as jest.Mock).mockReturnValue(mockFrom);

      const response = await request(app)
        .put('/tasks/task123')
        .set('Authorization', 'Bearer token123')
        .send({
          name: 'Updated Task',
          completed: true,
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe('Updated Task');
    });

    it('should delete a task', async () => {
      const mockFrom = {
        delete: jest.fn().mockReturnThis(),
        eq: jest.fn().mockResolvedValue({ error: null }),
      };

      (supabase.from as jest.Mock).mockReturnValue(mockFrom);

      const response = await request(app)
        .delete('/tasks/task123')
        .set('Authorization', 'Bearer token123');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should validate task creation with missing fields', async () => {
      const response = await request(app)
        .post('/tasks')
        .set('Authorization', 'Bearer token123')
        .send({
          name: 'Test Task',
          // Missing required fields
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should validate minimum breakdown steps', async () => {
      const response = await request(app)
        .post('/tasks')
        .set('Authorization', 'Bearer token123')
        .send({
          name: 'Test Task',
          deadline: '2025-12-31',
          breakdown: ['Step 1', 'Step 2'], // Only 2 steps
          relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
          urgencyLevel: 'radar',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should validate minimum relevant info fields', async () => {
      const response = await request(app)
        .post('/tasks')
        .set('Authorization', 'Bearer token123')
        .send({
          name: 'Test Task',
          deadline: '2025-12-31',
          breakdown: ['Step 1', 'Step 2', 'Step 3'],
          relevantInfo: ['Info 1', 'Info 2'], // Only 2 fields
          urgencyLevel: 'radar',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('Calendar OAuth Flow', () => {
    it('should initiate Google OAuth flow', async () => {
      const response = await request(app)
        .get('/oauth/google')
        .query({ userId: 'user123' });

      expect(response.status).toBe(302);
      expect(response.header.location).toContain('accounts.google.com');
      expect(response.header.location).toContain('scope=');
      expect(response.header.location).toContain('calendar');
    });

    it('should handle OAuth callback with valid code', async () => {
      // Mock the token exchange
      const mockFrom = {
        insert: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({
          data: {
            id: 'integration123',
            user_id: 'user123',
            provider: 'google',
          },
          error: null,
        }),
      };

      (supabase.from as jest.Mock).mockReturnValue(mockFrom);

      const response = await request(app)
        .get('/oauth/google/callback')
        .query({
          code: 'auth_code_123',
          state: Buffer.from(JSON.stringify({ userId: 'user123' })).toString('base64'),
        });

      expect(response.status).toBe(302);
      expect(response.header.location).toContain('success');
    });

    it('should handle OAuth callback with error', async () => {
      const response = await request(app)
        .get('/oauth/google/callback')
        .query({
          error: 'access_denied',
          state: Buffer.from(JSON.stringify({ userId: 'user123' })).toString('base64'),
        });

      expect(response.status).toBe(302);
      expect(response.header.location).toContain('error');
    });
  });

  describe('Calendar Sync Operations', () => {
    const mockAuthMiddleware = (req: any, res: any, next: any) => {
      req.user = { id: 'user123', email: 'test@example.com' };
      next();
    };

    beforeEach(() => {
      app.use((req, res, next) => {
        if (req.path.startsWith('/calendar-sync')) {
          mockAuthMiddleware(req, res, next);
        } else {
          next();
        }
      });
    });

    it('should get sync status', async () => {
      const mockFrom = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockResolvedValue({
          data: [
            {
              id: 'integration123',
              provider: 'google',
              access_token: 'token123',
            },
          ],
          error: null,
        }),
      };

      (supabase.from as jest.Mock).mockReturnValue(mockFrom);

      const response = await request(app)
        .get('/calendar-sync/status')
        .set('Authorization', 'Bearer token123');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('online');
      expect(response.body.data).toHaveProperty('offline');
    });

    it('should process pending sync operations', async () => {
      const mockFrom = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockResolvedValue({
          data: [],
          error: null,
        }),
      };

      (supabase.from as jest.Mock).mockReturnValue(mockFrom);

      const response = await request(app)
        .post('/calendar-sync/process-pending')
        .set('Authorization', 'Bearer token123');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('processed');
    });

    it('should handle sync errors gracefully', async () => {
      const mockFrom = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockRejectedValue(new Error('Database error')),
      };

      (supabase.from as jest.Mock).mockReturnValue(mockFrom);

      const response = await request(app)
        .get('/calendar-sync/status')
        .set('Authorization', 'Bearer token123');

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
    });
  });

  describe('Error Handling', () => {
    it('should handle 404 for unknown routes', async () => {
      const response = await request(app).get('/unknown-route');

      expect(response.status).toBe(404);
    });

    it('should handle malformed JSON', async () => {
      const response = await request(app)
        .post('/auth/register')
        .set('Content-Type', 'application/json')
        .send('{ invalid json }');

      expect(response.status).toBe(400);
    });

    it('should handle missing authorization header', async () => {
      const response = await request(app).get('/tasks');

      expect(response.status).toBe(401);
    });

    it('should handle invalid authorization token', async () => {
      (supabase.auth.getUser as jest.Mock).mockResolvedValue({
        data: { user: null },
        error: { message: 'Invalid token' },
      });

      const response = await request(app)
        .get('/tasks')
        .set('Authorization', 'Bearer invalid_token');

      expect(response.status).toBe(401);
    });
  });
});
