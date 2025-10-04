import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HomePage from '../components/HomePage';
import { taskApi } from '../services/api';

// Mock the API service
jest.mock('../services/api', () => ({
  taskApi: {
    create: jest.fn()
  }
}));

const mockTaskApi = taskApi as jest.Mocked<typeof taskApi>;

describe('Task Creation Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should create a task through the complete flow', async () => {
    const user = userEvent.setup();
    
    // Mock successful API response
    mockTaskApi.create.mockResolvedValue({
      success: true,
      data: {
        id: '123',
        name: 'Test Task',
        deadline: new Date(),
        urgencyLevel: 'radar',
        breakdown: [
          { id: '1', description: 'Step 1', completed: false, order: 0 },
          { id: '2', description: 'Step 2', completed: false, order: 1 },
          { id: '3', description: 'Step 3', completed: false, order: 2 }
        ],
        relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
        completed: false,
        userId: 'user123',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    });

    // Mock window.alert
    const alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});

    render(<HomePage tasks={[]} />);

    // Click the Add Task button
    const addTaskButton = screen.getByText('Add Task');
    await user.click(addTaskButton);

    // Verify modal opens
    expect(screen.getByText('Create New Task')).toBeInTheDocument();

    // Fill out the form
    await user.type(screen.getByLabelText('Task Name *'), 'Test Task');
    
    // Set deadline to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const deadlineInput = screen.getByLabelText('Deadline *');
    await user.type(deadlineInput, tomorrow.toISOString().slice(0, 16));

    // Fill breakdown steps
    await user.type(screen.getByPlaceholderText('Step 1'), 'First step');
    await user.type(screen.getByPlaceholderText('Step 2'), 'Second step');
    await user.type(screen.getByPlaceholderText('Step 3'), 'Third step');

    // Fill relevant info
    await user.type(screen.getByPlaceholderText('Information field 1'), 'Info 1');
    await user.type(screen.getByPlaceholderText('Information field 2'), 'Info 2');
    await user.type(screen.getByPlaceholderText('Information field 3'), 'Info 3');

    // Add optional link
    await user.type(screen.getByLabelText('Related Link (optional)'), 'https://example.com');

    // Submit the form
    const submitButton = screen.getByText('Create Task');
    await user.click(submitButton);

    // Wait for API call and modal to close
    await waitFor(() => {
      expect(mockTaskApi.create).toHaveBeenCalledWith({
        name: 'Test Task',
        deadline: expect.any(Date),
        breakdown: ['First step', 'Second step', 'Third step'],
        relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
        link: 'https://example.com',
        urgencyLevel: 'radar'
      });
    });

    // Verify success alert
    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        expect.stringContaining('Task created successfully!')
      );
    });

    // Verify modal is closed
    await waitFor(() => {
      expect(screen.queryByText('Create New Task')).not.toBeInTheDocument();
    });

    alertSpy.mockRestore();
  });

  it('should handle API errors gracefully', async () => {
    const user = userEvent.setup();
    
    // Mock API error response
    mockTaskApi.create.mockResolvedValue({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Task name is required',
        timestamp: new Date()
      }
    });

    // Mock window.alert
    const alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});

    render(<HomePage tasks={[]} />);

    // Open modal and submit with minimal data
    const addTaskButton = screen.getByText('Add Task');
    await user.click(addTaskButton);

    // Fill only required fields
    await user.type(screen.getByLabelText('Task Name *'), 'Test Task');
    
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const deadlineInput = screen.getByLabelText('Deadline *');
    await user.type(deadlineInput, tomorrow.toISOString().slice(0, 16));

    await user.type(screen.getByPlaceholderText('Step 1'), 'Step 1');
    await user.type(screen.getByPlaceholderText('Step 2'), 'Step 2');
    await user.type(screen.getByPlaceholderText('Step 3'), 'Step 3');

    await user.type(screen.getByPlaceholderText('Information field 1'), 'Info 1');
    await user.type(screen.getByPlaceholderText('Information field 2'), 'Info 2');
    await user.type(screen.getByPlaceholderText('Information field 3'), 'Info 3');

    const submitButton = screen.getByText('Create Task');
    await user.click(submitButton);

    // Wait for error handling
    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        'Error creating task: Task name is required'
      );
    });

    // Verify modal stays open on error
    expect(screen.getByText('Create New Task')).toBeInTheDocument();

    alertSpy.mockRestore();
  });

  it('should handle network errors', async () => {
    const user = userEvent.setup();
    
    // Mock network error
    mockTaskApi.create.mockRejectedValue(new Error('Network error'));

    // Mock window.alert
    const alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});

    render(<HomePage tasks={[]} />);

    // Open modal and try to submit
    const addTaskButton = screen.getByText('Add Task');
    await user.click(addTaskButton);

    // Fill form quickly
    await user.type(screen.getByLabelText('Task Name *'), 'Test Task');
    
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const deadlineInput = screen.getByLabelText('Deadline *');
    await user.type(deadlineInput, tomorrow.toISOString().slice(0, 16));

    await user.type(screen.getByPlaceholderText('Step 1'), 'Step 1');
    await user.type(screen.getByPlaceholderText('Step 2'), 'Step 2');
    await user.type(screen.getByPlaceholderText('Step 3'), 'Step 3');

    await user.type(screen.getByPlaceholderText('Information field 1'), 'Info 1');
    await user.type(screen.getByPlaceholderText('Information field 2'), 'Info 2');
    await user.type(screen.getByPlaceholderText('Information field 3'), 'Info 3');

    const submitButton = screen.getByText('Create Task');
    await user.click(submitButton);

    // Wait for network error handling
    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        'Network error. Please check your connection and try again.'
      );
    });

    alertSpy.mockRestore();
  });
});