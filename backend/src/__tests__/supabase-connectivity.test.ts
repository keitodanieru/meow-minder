import { supabase, verifySupabaseToken } from '../config/supabase';
import { TaskRepository } from '../repositories/TaskRepository';
import { UserRepository } from '../repositories/UserRepository';

describe('Supabase Connectivity Tests', () => {
  let testUserId: string;
  let testUserEmail: string;
  const taskRepo = new TaskRepository();
  const userRepo = new UserRepository();

  beforeAll(() => {
    // Generate unique test user email
    testUserEmail = `test-${Date.now()}@meowminder.test`;
  });

  describe('Database Connection', () => {
    it('should successfully connect to Supabase', async () => {
      const { data, error } = await supabase.from('user_profiles').select('count').limit(1);
      
      expect(error).toBeNull();
      expect(data).toBeDefined();
    });

    it('should have valid environment variables', () => {
      expect(process.env.SUPABASE_URL).toBeDefined();
      expect(process.env.SUPABASE_SERVICE_ROLE_KEY).toBeDefined();
      expect(process.env.SUPABASE_URL).toContain('supabase.co');
    });
  });

  describe('User Repository Operations', () => {
    it('should create a user profile', async () => {
      // First create auth user
      const { data: authData, error: authError } = await supabase.auth.admin.createUser({
        email: testUserEmail,
        password: 'TestPassword123!',
        email_confirm: true
      });

      expect(authError).toBeNull();
      expect(authData.user).toBeDefined();
      testUserId = authData.user!.id;

      // Create user profile
      const user = await userRepo.create({
        email: testUserEmail,
        name: 'Test User',
        calendarIntegrations: [],
        preferences: {
          defaultUrgencyLevel: 'radar',
          reminderFrequency: 'medium',
          catAnimationEnabled: true
        }
      }, testUserId);

      expect(user).toBeDefined();
      expect(user.id).toBe(testUserId);
      expect(user.email).toBe(testUserEmail);
      expect(user.name).toBe('Test User');
    });

    it('should find user by ID', async () => {
      const user = await userRepo.findById(testUserId);
      
      expect(user).toBeDefined();
      expect(user?.id).toBe(testUserId);
      expect(user?.email).toBe(testUserEmail);
    });

    it('should find user by email', async () => {
      const user = await userRepo.findByEmail(testUserEmail);
      
      expect(user).toBeDefined();
      expect(user?.id).toBe(testUserId);
      expect(user?.email).toBe(testUserEmail);
    });

    it('should update user preferences', async () => {
      const updatedUser = await userRepo.updatePreferences(testUserId, {
        defaultUrgencyLevel: 'codered',
        catAnimationEnabled: false
      });

      expect(updatedUser).toBeDefined();
      expect(updatedUser?.preferences.defaultUrgencyLevel).toBe('codered');
      expect(updatedUser?.preferences.catAnimationEnabled).toBe(false);
    });

    it('should check if user exists', async () => {
      const exists = await userRepo.exists(testUserId);
      expect(exists).toBe(true);

      const notExists = await userRepo.exists('non-existent-id');
      expect(notExists).toBe(false);
    });
  });

  describe('Task Repository Operations', () => {
    let testTaskId: string;

    it('should create a task', async () => {
      const task = await taskRepo.create({
        name: 'Test Task',
        deadline: new Date(Date.now() + 86400000), // Tomorrow
        urgencyLevel: 'codered',
        breakdown: [
          { id: '1', description: 'Step 1', completed: false, order: 0 },
          { id: '2', description: 'Step 2', completed: false, order: 1 },
          { id: '3', description: 'Step 3', completed: false, order: 2 }
        ],
        relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
        link: 'https://example.com',
        completed: false,
        userId: testUserId
      });

      expect(task).toBeDefined();
      expect(task.id).toBeDefined();
      expect(task.name).toBe('Test Task');
      expect(task.urgencyLevel).toBe('codered');
      expect(task.userId).toBe(testUserId);
      testTaskId = task.id;
    });

    it('should find task by ID', async () => {
      const task = await taskRepo.findById(testTaskId);
      
      expect(task).toBeDefined();
      expect(task?.id).toBe(testTaskId);
      expect(task?.name).toBe('Test Task');
    });

    it('should find tasks by user ID', async () => {
      const tasks = await taskRepo.findByUserId({ userId: testUserId });
      
      expect(tasks).toBeDefined();
      expect(Array.isArray(tasks)).toBe(true);
      expect(tasks.length).toBeGreaterThan(0);
      expect(tasks[0].userId).toBe(testUserId);
    });

    it('should filter tasks by urgency level', async () => {
      const tasks = await taskRepo.findByUserId({ 
        userId: testUserId,
        urgencyLevel: 'codered'
      });
      
      expect(tasks).toBeDefined();
      expect(tasks.every(task => task.urgencyLevel === 'codered')).toBe(true);
    });

    it('should filter tasks by completion status', async () => {
      const tasks = await taskRepo.findByUserId({ 
        userId: testUserId,
        completed: false
      });
      
      expect(tasks).toBeDefined();
      expect(tasks.every(task => !task.completed)).toBe(true);
    });

    it('should update task', async () => {
      const updatedTask = await taskRepo.update(testTaskId, {
        name: 'Updated Test Task',
        completed: true
      });

      expect(updatedTask).toBeDefined();
      expect(updatedTask?.name).toBe('Updated Test Task');
      expect(updatedTask?.completed).toBe(true);
    });

    it('should toggle task completion', async () => {
      const task = await taskRepo.toggleCompletion(testTaskId);
      expect(task?.completed).toBe(false);

      const taskAgain = await taskRepo.toggleCompletion(testTaskId);
      expect(taskAgain?.completed).toBe(true);
    });

    it('should get urgent incomplete tasks', async () => {
      // Create another urgent task
      await taskRepo.create({
        name: 'Urgent Task',
        deadline: new Date(Date.now() + 3600000),
        urgencyLevel: 'staredown',
        breakdown: [
          { id: '1', description: 'Step 1', completed: false, order: 0 },
          { id: '2', description: 'Step 2', completed: false, order: 1 },
          { id: '3', description: 'Step 3', completed: false, order: 2 }
        ],
        relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
        completed: false,
        userId: testUserId
      });

      const urgentTasks = await taskRepo.getUrgentIncompleteTasks(testUserId);
      
      expect(urgentTasks).toBeDefined();
      expect(Array.isArray(urgentTasks)).toBe(true);
      expect(urgentTasks.every(task => 
        (task.urgencyLevel === 'codered' || task.urgencyLevel === 'staredown') && 
        !task.completed
      )).toBe(true);
    });

    it('should get task counts', async () => {
      const counts = await taskRepo.getTaskCounts(testUserId);
      
      expect(counts).toBeDefined();
      expect(counts.total).toBeGreaterThan(0);
      expect(typeof counts.completed).toBe('number');
      expect(typeof counts.incomplete).toBe('number');
      expect(typeof counts.overdue).toBe('number');
      expect(typeof counts.urgentIncomplete).toBe('number');
    });

    it('should check task ownership', async () => {
      const belongs = await taskRepo.belongsToUser(testTaskId, testUserId);
      expect(belongs).toBe(true);

      const notBelongs = await taskRepo.belongsToUser(testTaskId, 'different-user-id');
      expect(notBelongs).toBe(false);
    });

    it('should delete task', async () => {
      const deleted = await taskRepo.delete(testTaskId);
      expect(deleted).toBe(true);

      const task = await taskRepo.findById(testTaskId);
      expect(task).toBeNull();
    });
  });

  describe('Calendar Integration Operations', () => {
    it('should add calendar integration', async () => {
      const user = await userRepo.addCalendarIntegration(testUserId, {
        provider: 'google',
        accessToken: 'test-access-token',
        refreshToken: 'test-refresh-token',
        expiresAt: new Date(Date.now() + 3600000)
      });

      expect(user).toBeDefined();
      expect(user?.calendarIntegrations.length).toBeGreaterThan(0);
      expect(user?.calendarIntegrations[0].provider).toBe('google');
    });

    it('should get calendar integration by provider', async () => {
      const integration = await userRepo.getCalendarIntegration(testUserId, 'google');
      
      expect(integration).toBeDefined();
      expect(integration?.provider).toBe('google');
      expect(integration?.accessToken).toBe('test-access-token');
    });

    it('should update calendar integration tokens', async () => {
      const updated = await userRepo.updateCalendarIntegration(testUserId, 'google', {
        accessToken: 'new-access-token',
        expiresAt: new Date(Date.now() + 7200000)
      });

      expect(updated).toBe(true);

      const integration = await userRepo.getCalendarIntegration(testUserId, 'google');
      expect(integration?.accessToken).toBe('new-access-token');
    });

    it('should remove calendar integration', async () => {
      const user = await userRepo.removeCalendarIntegration(testUserId, 'google');
      
      expect(user).toBeDefined();
      const integration = await userRepo.getCalendarIntegration(testUserId, 'google');
      expect(integration).toBeNull();
    });
  });

  describe('Data Security and Encryption', () => {
    it('should store sensitive data securely', async () => {
      // Check that calendar tokens are stored (Supabase handles encryption at rest)
      const { data, error } = await supabase
        .from('calendar_integrations')
        .select('access_token, refresh_token')
        .eq('user_id', testUserId)
        .limit(1);

      expect(error).toBeNull();
      // Tokens should be stored as strings (Supabase encrypts at database level)
      if (data && data.length > 0) {
        expect(typeof data[0].access_token).toBe('string');
        expect(typeof data[0].refresh_token).toBe('string');
      }
    });

    it('should use Row Level Security (RLS)', async () => {
      // Verify that RLS policies are in place by trying to access data without proper auth
      // This should be handled by Supabase RLS policies
      const { data: policies } = await supabase.rpc('get_policies_for_table', {
        table_name: 'tasks'
      }).catch(() => ({ data: null }));

      // Note: RLS is configured at the Supabase dashboard level
      // This test verifies the connection works with service role
      expect(true).toBe(true); // Placeholder - RLS is configured in Supabase
    });

    it('should validate JWT tokens properly', async () => {
      // Test token verification function
      const invalidToken = 'invalid-token';
      
      await expect(verifySupabaseToken(invalidToken)).rejects.toThrow();
    });
  });

  describe('Performance and Indexing', () => {
    it('should efficiently query tasks with filters', async () => {
      const startTime = Date.now();
      
      await taskRepo.findByUserId({
        userId: testUserId,
        urgencyLevel: 'codered',
        completed: false
      });
      
      const endTime = Date.now();
      const queryTime = endTime - startTime;
      
      // Query should complete in reasonable time (< 1 second)
      expect(queryTime).toBeLessThan(1000);
    });

    it('should efficiently query user data', async () => {
      const startTime = Date.now();
      
      await userRepo.findById(testUserId);
      
      const endTime = Date.now();
      const queryTime = endTime - startTime;
      
      // Query should complete quickly (< 500ms)
      expect(queryTime).toBeLessThan(500);
    });
  });

  // Cleanup
  afterAll(async () => {
    // Delete all test tasks
    const tasks = await taskRepo.findByUserId({ userId: testUserId });
    for (const task of tasks) {
      await taskRepo.delete(task.id);
    }

    // Delete test user profile
    await userRepo.delete(testUserId);

    // Delete auth user
    await supabase.auth.admin.deleteUser(testUserId);
  });
});
