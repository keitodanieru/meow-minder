import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import HomePage from '../HomePage';
import { Task } from '../../types';
import { taskApi } from '../../services/api';

// Mock the API
jest.mock('../../services/api', () => ({
  taskApi: {
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    getAll: jest.fn()
  }
}));

const mockTasks: Task[] = [
  {
    id: '1',
    name: 'Test Task 1',
    deadline: new Date('2025-12-31'),
    urgencyLevel: 'codered',
    breakdown: [
      { id: 's1', description: 'Step 1', completed: false, order: 0 },
      { id: 's2', description: 'Step 2', completed: false, order: 1 },
      { id: 's3', description: 'Step 3', completed: false, order: 2 }
    ],
    relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
    link: 'https://example.com',
    completed: false,
    userId: 'user1',
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01')
  }
];

describe('Task Edit and Delete Functionality', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Mock window.alert
    global.alert = jest.fn();
  });

  describe('Task Editing', () => {
    it('opens edit form when edit button is clicked', async () => {
      render(<HomePage tasks={mockTasks} />);
      
      // Click on task card to expand it
      const taskCard = screen.getByText('Test Task 1').closest('[role="button"]');
      if (taskCard) fireEvent.click(taskCard);
      
      // Wait for edit button to appear
      await waitFor(() => {
        expect(screen.getByText(/edit/i)).toBeInTheDocument();
      });
      
      // Click edit button
      const editButton = screen.getByText(/edit/i);
      fireEvent.click(editButton);
      
      // Check if form opens with "Edit Task" title
      await waitFor(() => {
        expect(screen.getByText(/edit task/i)).toBeInTheDocument();
      });
    });

    it('populates form with existing task data when editing', async () => {
      render(<HomePage tasks={mockTasks} />);
      
      // Expand task and click edit
      const taskCard = screen.getByText('Test Task 1').closest('[role="button"]');
      if (taskCard) fireEvent.click(taskCard);
      
      await waitFor(() => {
        const editButton = screen.getByText(/edit/i);
        fireEvent.click(editButton);
      });
      
      // Check if form is populated with task data
      await waitFor(() => {
        const nameInput = screen.getByLabelText(/task name/i) as HTMLInputElement;
        expect(nameInput.value).toBe('Test Task 1');
      });
    });

    it('calls update API when editing a task', async () => {
      const mockUpdate = taskApi.update as jest.Mock;
      mockUpdate.mockResolvedValue({
        success: true,
        data: { ...mockTasks[0], name: 'Updated Task' }
      });

      render(<HomePage tasks={mockTasks} />);
      
      // Expand task and click edit
      const taskCard = screen.getByText('Test Task 1').closest('[role="button"]');
      if (taskCard) fireEvent.click(taskCard);
      
      await waitFor(() => {
        const editButton = screen.getByText(/edit/i);
        fireEvent.click(editButton);
      });
      
      // Update task name
      await waitFor(() => {
        const nameInput = screen.getByLabelText(/task name/i);
        fireEvent.change(nameInput, { target: { value: 'Updated Task' } });
      });
      
      // Submit form
      const submitButton = screen.getByRole('button', { name: /update task/i });
      fireEvent.click(submitButton);
      
      // Verify API was called
      await waitFor(() => {
        expect(mockUpdate).toHaveBeenCalledWith('1', expect.objectContaining({
          name: 'Updated Task'
        }));
      });
    });

    it('shows success message after successful update', async () => {
      const mockUpdate = taskApi.update as jest.Mock;
      mockUpdate.mockResolvedValue({
        success: true,
        data: { ...mockTasks[0], calendarEventId: 'cal123' }
      });

      render(<HomePage tasks={mockTasks} />);
      
      // Expand, edit, and submit
      const taskCard = screen.getByText('Test Task 1').closest('[role="button"]');
      if (taskCard) fireEvent.click(taskCard);
      
      await waitFor(() => {
        const editButton = screen.getByText(/edit/i);
        fireEvent.click(editButton);
      });
      
      await waitFor(() => {
        const submitButton = screen.getByRole('button', { name: /update task/i });
        fireEvent.click(submitButton);
      });
      
      // Check for success alert
      await waitFor(() => {
        expect(global.alert).toHaveBeenCalledWith(
          expect.stringContaining('Task updated successfully')
        );
      });
    });

    it('handles calendar sync failure gracefully during update', async () => {
      const mockUpdate = taskApi.update as jest.Mock;
      mockUpdate.mockResolvedValue({
        success: true,
        data: { ...mockTasks[0] } // No calendarEventId
      });

      render(<HomePage tasks={mockTasks} />);
      
      // Expand, edit, and submit
      const taskCard = screen.getByText('Test Task 1').closest('[role="button"]');
      if (taskCard) fireEvent.click(taskCard);
      
      await waitFor(() => {
        const editButton = screen.getByText(/edit/i);
        fireEvent.click(editButton);
      });
      
      await waitFor(() => {
        const submitButton = screen.getByRole('button', { name: /update task/i });
        fireEvent.click(submitButton);
      });
      
      // Should still show success with calendar unavailable message
      await waitFor(() => {
        expect(global.alert).toHaveBeenCalledWith(
          expect.stringContaining('calendar sync unavailable')
        );
      });
    });
  });

  describe('Task Deletion', () => {
    it('shows delete confirmation when delete button is clicked', async () => {
      render(<HomePage tasks={mockTasks} />);
      
      // Expand task
      const taskCard = screen.getByText('Test Task 1').closest('[role="button"]');
      if (taskCard) fireEvent.click(taskCard);
      
      // Click delete button
      await waitFor(() => {
        const deleteButton = screen.getByText(/delete/i);
        fireEvent.click(deleteButton);
      });
      
      // Check for confirmation message
      await waitFor(() => {
        expect(screen.getByText(/delete this task/i)).toBeInTheDocument();
        expect(screen.getByText(/yes, delete/i)).toBeInTheDocument();
      });
    });

    it('cancels deletion when cancel button is clicked', async () => {
      render(<HomePage tasks={mockTasks} />);
      
      // Expand task and click delete
      const taskCard = screen.getByText('Test Task 1').closest('[role="button"]');
      if (taskCard) fireEvent.click(taskCard);
      
      await waitFor(() => {
        const deleteButton = screen.getByText(/delete/i);
        fireEvent.click(deleteButton);
      });
      
      // Click cancel
      await waitFor(() => {
        const cancelButton = screen.getByText(/cancel/i);
        fireEvent.click(cancelButton);
      });
      
      // Confirmation should disappear
      await waitFor(() => {
        expect(screen.queryByText(/delete this task/i)).not.toBeInTheDocument();
      });
    });

    it('calls delete API when deletion is confirmed', async () => {
      const mockDelete = taskApi.delete as jest.Mock;
      mockDelete.mockResolvedValue({ success: true });

      render(<HomePage tasks={mockTasks} />);
      
      // Expand task and click delete
      const taskCard = screen.getByText('Test Task 1').closest('[role="button"]');
      if (taskCard) fireEvent.click(taskCard);
      
      await waitFor(() => {
        const deleteButton = screen.getByText(/delete/i);
        fireEvent.click(deleteButton);
      });
      
      // Confirm deletion
      await waitFor(() => {
        const confirmButton = screen.getByText(/yes, delete/i);
        fireEvent.click(confirmButton);
      });
      
      // Verify API was called
      await waitFor(() => {
        expect(mockDelete).toHaveBeenCalledWith('1');
      });
    });

    it('shows success message after successful deletion', async () => {
      const mockDelete = taskApi.delete as jest.Mock;
      mockDelete.mockResolvedValue({ success: true });

      render(<HomePage tasks={mockTasks} />);
      
      // Expand, delete, and confirm
      const taskCard = screen.getByText('Test Task 1').closest('[role="button"]');
      if (taskCard) fireEvent.click(taskCard);
      
      await waitFor(() => {
        const deleteButton = screen.getByText(/delete/i);
        fireEvent.click(deleteButton);
      });
      
      await waitFor(() => {
        const confirmButton = screen.getByText(/yes, delete/i);
        fireEvent.click(confirmButton);
      });
      
      // Check for success alert
      await waitFor(() => {
        expect(global.alert).toHaveBeenCalledWith('Task deleted successfully!');
      });
    });

    it('shows error message when deletion fails', async () => {
      const mockDelete = taskApi.delete as jest.Mock;
      mockDelete.mockResolvedValue({
        success: false,
        error: { code: 'DELETE_FAILED', message: 'Failed to delete task', timestamp: new Date() }
      });

      render(<HomePage tasks={mockTasks} />);
      
      // Expand, delete, and confirm
      const taskCard = screen.getByText('Test Task 1').closest('[role="button"]');
      if (taskCard) fireEvent.click(taskCard);
      
      await waitFor(() => {
        const deleteButton = screen.getByText(/delete/i);
        fireEvent.click(deleteButton);
      });
      
      await waitFor(() => {
        const confirmButton = screen.getByText(/yes, delete/i);
        fireEvent.click(confirmButton);
      });
      
      // Check for error alert
      await waitFor(() => {
        expect(global.alert).toHaveBeenCalledWith(
          expect.stringContaining('Error deleting task')
        );
      });
    });
  });
});
