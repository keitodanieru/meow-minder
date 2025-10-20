import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { AuthProvider } from '../contexts/AuthContext';
import { NotificationProvider } from '../components/notifications/NotificationProvider';
import { api, taskApi } from '../services/api';
import { supabase } from '../lib/supabase';

// Mock dependencies
jest.mock('../services/api');
jest.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      onAuthStateChange: jest.fn(() => ({
        data: { subscription: { unsubscribe: jest.fn() } },
      })),
      signInWithPassword: jest.fn(),
      signUp: jest.fn(),
      signOut: jest.fn(),
    },
  },
}));

const mockApi = api as jest.Mocked<typeof api>;
const mockTaskApi = taskApi as jest.Mocked<typeof taskApi>;
const mockSupabase = supabase as jest.Mocked<typeof supabase>;

// Test wrapper with all providers
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AuthProvider>
    <NotificationProvider>
      {children}
    </NotificationProvider>
  </AuthProvider>
);

describe('End-to-End User Workflows', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    
    // Mock authenticated session by default
    mockSupabase.auth.getSession.mockResolvedValue({
      data: {
        session: {
          access_token: 'test-token',
          user: {
            id: 'user123',
            email: 'test@example.com',
          },
        },
      },
      error: null,
    } as any);
  });

  describe('Complete Task Management Workflow', () => {
    it('should complete full task lifecycle: create, filter, edit, complete, delete', async () => {
      const user = userEvent.setup();

      // Mock initial empty task list
      mockTaskApi.getAll = jest.fn().mockResolvedValue({
        success: true,
        data: [],
      });

      // Mock task creation
      const createdTask = {
        id: 'task123',
        name: 'Complete Project Proposal',
        deadline: new Date('2025-12-31'),
        urgencyLevel: 'codered',
        breakdown: [
          { id: '1', description: 'Research requirements', completed: false, order: 0 },
          { id: '2', description: 'Draft outline', completed: false, order: 1 },
          { id: '3', description: 'Write proposal', completed: false, order: 2 },
        ],
        relevantInfo: ['Budget: $50k', 'Deadline: End of year', 'Stakeholders: 5'],
        link: 'https://example.com/proposal',
        completed: false,
        userId: 'user123',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockTaskApi.create = jest.fn().mockResolvedValue({
        success: true,
        data: createdTask,
      });

      // Mock window.alert
      const alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});

      render(
        <TestWrapper>
          <App />
        </TestWrapper>
      );

      // Wait for initial load
      await waitFor(() => {
        expect(screen.getByText('no tasks yet!')).toBeInTheDocument();
      });

      // Step 1: Create a task
      const addTaskButton = screen.getByText('Add Task');
      await user.click(addTaskButton);

      await waitFor(() => {
        expect(screen.getByText('Create New Task')).toBeInTheDocument();
      });

      // Fill out the form
      await user.type(screen.getByLabelText('Task Name *'), 'Complete Project Proposal');
      
      const deadlineInput = screen.getByLabelText('Deadline *');
      await user.type(deadlineInput, '2025-12-31T23:59');

      await user.type(screen.getByPlaceholderText('Step 1'), 'Research requirements');
      await user.type(screen.getByPlaceholderText('Step 2'), 'Draft outline');
      await user.type(screen.getByPlaceholderText('Step 3'), 'Write proposal');

      await user.type(screen.getByPlaceholderText('Information field 1'), 'Budget: $50k');
      await user.type(screen.getByPlaceholderText('Information field 2'), 'Deadline: End of year');
      await user.type(screen.getByPlaceholderText('Information field 3'), 'Stakeholders: 5');

      await user.type(screen.getByLabelText('Related Link (optional)'), 'https://example.com/proposal');

      // Submit the form
      const submitButton = screen.getByText('Create Task');
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockTaskApi.create).toHaveBeenCalled();
        expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('Task created successfully'));
      });

      // Step 2: Mock updated task list with the new task
      mockTaskApi.getAll = jest.fn().mockResolvedValue({
        success: true,
        data: [createdTask],
      });

      // Reload to see the task
      await waitFor(() => {
        expect(screen.queryByText('no tasks yet!')).not.toBeInTheDocument();
      });

      // Step 3: Filter by urgency level
      const codeRedFilter = screen.getByText('Code Red 🐱🔥');
      await user.click(codeRedFilter);

      await waitFor(() => {
        expect(screen.getByText('Complete Project Proposal')).toBeInTheDocument();
      });

      // Step 4: Edit the task
      mockTaskApi.update = jest.fn().mockResolvedValue({
        success: true,
        data: { ...createdTask, name: 'Updated Project Proposal' },
      });

      const editButton = screen.getByTitle('Edit task');
      await user.click(editButton);

      await waitFor(() => {
        expect(screen.getByText('Edit Task')).toBeInTheDocument();
      });

      const nameInput = screen.getByLabelText('Task Name *');
      await user.clear(nameInput);
      await user.type(nameInput, 'Updated Project Proposal');

      const updateButton = screen.getByText('Update Task');
      await user.click(updateButton);

      await waitFor(() => {
        expect(mockTaskApi.update).toHaveBeenCalledWith('task123', expect.any(Object));
      });

      // Step 5: Mark task as complete
      mockTaskApi.update = jest.fn().mockResolvedValue({
        success: true,
        data: { ...createdTask, completed: true },
      });

      const completeCheckbox = screen.getByRole('checkbox', { name: /mark task as complete/i });
      await user.click(completeCheckbox);

      await waitFor(() => {
        expect(mockTaskApi.update).toHaveBeenCalledWith('task123', { completed: true });
      });

      // Step 6: Delete the task
      mockTaskApi.delete = jest.fn().mockResolvedValue({
        success: true,
      });

      // Mock window.confirm
      const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);

      const deleteButton = screen.getByTitle('Delete task');
      await user.click(deleteButton);

      await waitFor(() => {
        expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining('delete'));
        expect(mockTaskApi.delete).toHaveBeenCalledWith('task123');
      });

      alertSpy.mockRestore();
      confirmSpy.mockRestore();
    });
  });

  describe('Calendar Integration Workflow', () => {
    it('should complete OAuth flow and sync tasks with calendar', async () => {
      const user = userEvent.setup();

      // Mock OAuth initiation
      mockApi.get = jest.fn().mockResolvedValue({
        success: true,
        data: { authUrl: 'https://accounts.google.com/oauth' },
      });

      // Mock calendar integration status
      mockApi.get = jest.fn().mockImplementation((url) => {
        if (url.includes('/calendar-sync/status')) {
          return Promise.resolve({
            success: true,
            data: {
              online: {
                hasIntegration: true,
                integrationCount: 1,
                tasksWithEvents: 0,
                tasksWithoutEvents: 0,
              },
              offline: {
                pendingCount: 0,
                errorCount: 0,
                recentErrors: [],
              },
            },
          });
        }
        return Promise.resolve({ success: true, data: {} });
      });

      render(
        <TestWrapper>
          <App />
        </TestWrapper>
      );

      // Wait for app to load
      await waitFor(() => {
        expect(screen.getByText(/MeowMinder/i)).toBeInTheDocument();
      });

      // Navigate to calendar integration
      const settingsButton = screen.queryByText(/Settings/i) || screen.queryByTitle(/Settings/i);
      if (settingsButton) {
        await user.click(settingsButton);
      }

      // Verify calendar sync status is displayed
      await waitFor(() => {
        expect(screen.getByText(/Synced/i)).toBeInTheDocument();
      });
    });

    it('should handle calendar sync failures gracefully', async () => {
      const user = userEvent.setup();

      // Mock sync failure
      mockApi.get = jest.fn().mockImplementation((url) => {
        if (url.includes('/calendar-sync/status')) {
          return Promise.resolve({
            success: true,
            data: {
              online: {
                hasIntegration: true,
                integrationCount: 1,
                tasksWithEvents: 2,
                tasksWithoutEvents: 1,
              },
              offline: {
                pendingCount: 0,
                errorCount: 2,
                recentErrors: [
                  {
                    error: 'Rate limit exceeded',
                    timestamp: new Date(),
                    taskId: 'task1',
                  },
                ],
              },
            },
          });
        }
        return Promise.resolve({ success: true, data: {} });
      });

      mockApi.post = jest.fn().mockResolvedValue({
        success: true,
        data: {
          processed: 2,
          successful: 2,
          failed: 0,
          notifications: [],
        },
      });

      render(
        <TestWrapper>
          <App />
        </TestWrapper>
      );

      // Wait for sync status to show errors
      await waitFor(() => {
        expect(screen.getByText(/sync errors/i)).toBeInTheDocument();
      });

      // Click retry button
      const retryButton = screen.getByTitle(/Retry/i);
      await user.click(retryButton);

      await waitFor(() => {
        expect(mockApi.post).toHaveBeenCalledWith('/calendar-sync/process-pending');
      });
    });
  });

  describe('Cat Reminder Interaction Workflow', () => {
    it('should show cat reminder for urgent tasks and navigate on click', async () => {
      const user = userEvent.setup();

      const urgentTask = {
        id: 'urgent-task',
        name: 'Critical Bug Fix',
        deadline: new Date(),
        urgencyLevel: 'codered',
        breakdown: [
          { id: '1', description: 'Identify bug', completed: false, order: 0 },
          { id: '2', description: 'Fix bug', completed: false, order: 1 },
          { id: '3', description: 'Test fix', completed: false, order: 2 },
        ],
        relevantInfo: ['Priority: High', 'Impact: Critical', 'Users affected: 1000'],
        completed: false,
        userId: 'user123',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockTaskApi.getAll = jest.fn().mockResolvedValue({
        success: true,
        data: [urgentTask],
      });

      render(
        <TestWrapper>
          <App />
        </TestWrapper>
      );

      // Wait for tasks to load
      await waitFor(() => {
        expect(screen.getByText('Critical Bug Fix')).toBeInTheDocument();
      });

      // Cat reminder should appear for Code Red task
      await waitFor(() => {
        const catReminder = screen.queryByTestId('cat-reminder');
        expect(catReminder).toBeInTheDocument();
      });

      // Click on cat reminder
      const catReminder = screen.getByTestId('cat-reminder');
      await user.click(catReminder);

      // Should highlight or scroll to the urgent task
      await waitFor(() => {
        const taskCard = screen.getByText('Critical Bug Fix').closest('div');
        expect(taskCard).toBeInTheDocument();
      });
    });

    it('should hide cat reminder when all urgent tasks are completed', async () => {
      const user = userEvent.setup();

      const completedUrgentTask = {
        id: 'urgent-task',
        name: 'Critical Bug Fix',
        deadline: new Date(),
        urgencyLevel: 'codered',
        breakdown: [
          { id: '1', description: 'Identify bug', completed: true, order: 0 },
          { id: '2', description: 'Fix bug', completed: true, order: 1 },
          { id: '3', description: 'Test fix', completed: true, order: 2 },
        ],
        relevantInfo: ['Priority: High', 'Impact: Critical', 'Users affected: 1000'],
        completed: true,
        userId: 'user123',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockTaskApi.getAll = jest.fn().mockResolvedValue({
        success: true,
        data: [completedUrgentTask],
      });

      render(
        <TestWrapper>
          <App />
        </TestWrapper>
      );

      // Wait for tasks to load
      await waitFor(() => {
        expect(screen.getByText('Critical Bug Fix')).toBeInTheDocument();
      });

      // Cat reminder should NOT appear for completed tasks
      await waitFor(() => {
        const catReminder = screen.queryByTestId('cat-reminder');
        expect(catReminder).not.toBeInTheDocument();
      });
    });
  });

  describe('Multi-Task Filtering and Management', () => {
    it('should filter and manage multiple tasks across urgency levels', async () => {
      const user = userEvent.setup();

      const tasks = [
        {
          id: 'task1',
          name: 'Critical Task',
          urgencyLevel: 'codered',
          completed: false,
          deadline: new Date(),
          breakdown: [
            { id: '1', description: 'Step 1', completed: false, order: 0 },
            { id: '2', description: 'Step 2', completed: false, order: 1 },
            { id: '3', description: 'Step 3', completed: false, order: 2 },
          ],
          relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
          userId: 'user123',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'task2',
          name: 'Important Task',
          urgencyLevel: 'staredown',
          completed: false,
          deadline: new Date(),
          breakdown: [
            { id: '1', description: 'Step 1', completed: false, order: 0 },
            { id: '2', description: 'Step 2', completed: false, order: 1 },
            { id: '3', description: 'Step 3', completed: false, order: 2 },
          ],
          relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
          userId: 'user123',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'task3',
          name: 'Normal Task',
          urgencyLevel: 'radar',
          completed: false,
          deadline: new Date(),
          breakdown: [
            { id: '1', description: 'Step 1', completed: false, order: 0 },
            { id: '2', description: 'Step 2', completed: false, order: 1 },
            { id: '3', description: 'Step 3', completed: false, order: 2 },
          ],
          relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
          userId: 'user123',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'task4',
          name: 'Low Priority Task',
          urgencyLevel: 'catnap',
          completed: false,
          deadline: new Date(),
          breakdown: [
            { id: '1', description: 'Step 1', completed: false, order: 0 },
            { id: '2', description: 'Step 2', completed: false, order: 1 },
            { id: '3', description: 'Step 3', completed: false, order: 2 },
          ],
          relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
          userId: 'user123',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      mockTaskApi.getAll = jest.fn().mockResolvedValue({
        success: true,
        data: tasks,
      });

      render(
        <TestWrapper>
          <App />
        </TestWrapper>
      );

      // Wait for all tasks to load
      await waitFor(() => {
        expect(screen.getByText('Critical Task')).toBeInTheDocument();
        expect(screen.getByText('Important Task')).toBeInTheDocument();
        expect(screen.getByText('Normal Task')).toBeInTheDocument();
        expect(screen.getByText('Low Priority Task')).toBeInTheDocument();
      });

      // Filter by Code Red
      const codeRedFilter = screen.getByText('Code Red 🐱🔥');
      await user.click(codeRedFilter);

      await waitFor(() => {
        expect(screen.getByText('Critical Task')).toBeInTheDocument();
        expect(screen.queryByText('Important Task')).not.toBeInTheDocument();
        expect(screen.queryByText('Normal Task')).not.toBeInTheDocument();
        expect(screen.queryByText('Low Priority Task')).not.toBeInTheDocument();
      });

      // Filter by Stare Down
      const stareDownFilter = screen.getByText('Stare Down 👁️👁️');
      await user.click(stareDownFilter);

      await waitFor(() => {
        expect(screen.queryByText('Critical Task')).not.toBeInTheDocument();
        expect(screen.getByText('Important Task')).toBeInTheDocument();
        expect(screen.queryByText('Normal Task')).not.toBeInTheDocument();
        expect(screen.queryByText('Low Priority Task')).not.toBeInTheDocument();
      });

      // Clear filter (show all)
      const allFilter = screen.getByText('All Tasks');
      await user.click(allFilter);

      await waitFor(() => {
        expect(screen.getByText('Critical Task')).toBeInTheDocument();
        expect(screen.getByText('Important Task')).toBeInTheDocument();
        expect(screen.getByText('Normal Task')).toBeInTheDocument();
        expect(screen.getByText('Low Priority Task')).toBeInTheDocument();
      });
    });
  });

  describe('Error Recovery Workflows', () => {
    it('should recover from network errors with retry', async () => {
      const user = userEvent.setup();

      // Mock network error initially
      mockTaskApi.getAll = jest.fn()
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({
          success: true,
          data: [],
        });

      const alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});

      render(
        <TestWrapper>
          <App />
        </TestWrapper>
      );

      // Wait for error to be handled
      await waitFor(() => {
        expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('Network error'));
      });

      // Retry should work
      await waitFor(() => {
        expect(mockTaskApi.getAll).toHaveBeenCalledTimes(2);
      });

      alertSpy.mockRestore();
    });

    it('should handle validation errors during task creation', async () => {
      const user = userEvent.setup();

      mockTaskApi.getAll = jest.fn().mockResolvedValue({
        success: true,
        data: [],
      });

      mockTaskApi.create = jest.fn().mockResolvedValue({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Task name must be at least 3 characters',
          timestamp: new Date(),
        },
      });

      const alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});

      render(
        <TestWrapper>
          <App />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Add Task')).toBeInTheDocument();
      });

      const addTaskButton = screen.getByText('Add Task');
      await user.click(addTaskButton);

      // Try to submit with invalid data
      await user.type(screen.getByLabelText('Task Name *'), 'AB'); // Too short

      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      await user.type(screen.getByLabelText('Deadline *'), tomorrow.toISOString().slice(0, 16));

      await user.type(screen.getByPlaceholderText('Step 1'), 'Step 1');
      await user.type(screen.getByPlaceholderText('Step 2'), 'Step 2');
      await user.type(screen.getByPlaceholderText('Step 3'), 'Step 3');

      await user.type(screen.getByPlaceholderText('Information field 1'), 'Info 1');
      await user.type(screen.getByPlaceholderText('Information field 2'), 'Info 2');
      await user.type(screen.getByPlaceholderText('Information field 3'), 'Info 3');

      const submitButton = screen.getByText('Create Task');
      await user.click(submitButton);

      await waitFor(() => {
        expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('at least 3 characters'));
      });

      // Modal should stay open for correction
      expect(screen.getByText('Create New Task')).toBeInTheDocument();

      alertSpy.mockRestore();
    });
  });
});
