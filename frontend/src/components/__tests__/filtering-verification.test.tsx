import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { TaskList } from '../TaskList';
import { Task } from '../../types';

// Simple test to verify filtering functionality
describe('Task Filtering Verification', () => {
  const mockTasks: Task[] = [
    {
      id: '1',
      name: 'Code Red Task',
      deadline: new Date('2024-01-15'),
      urgencyLevel: 'codered',
      breakdown: [
        { id: '1-1', description: 'Step 1', completed: false, order: 1 }
      ],
      relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
      completed: false,
      userId: 'user1',
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01')
    },
    {
      id: '2',
      name: 'Catnap Task',
      deadline: new Date('2024-02-01'),
      urgencyLevel: 'catnap',
      breakdown: [
        { id: '2-1', description: 'Easy step', completed: false, order: 1 }
      ],
      relevantInfo: ['Info A', 'Info B', 'Info C'],
      completed: false,
      userId: 'user1',
      createdAt: new Date('2024-01-02'),
      updatedAt: new Date('2024-01-02')
    }
  ];

  it('should filter tasks correctly', () => {
    render(<TaskList tasks={mockTasks} />);

    // Initially should show both tasks
    expect(screen.getByText('Code Red Task')).toBeInTheDocument();
    expect(screen.getByText('Catnap Task')).toBeInTheDocument();

    // Click on Catnap filter - get the filter button specifically
    const filterButtons = screen.getAllByRole('button', { name: /catnap/i });
    const catnap = filterButtons.find(button => 
      button.getAttribute('aria-pressed') === 'false'
    );
    fireEvent.click(catnap!);

    // Should only show Catnap task
    expect(screen.queryByText('Code Red Task')).not.toBeInTheDocument();
    expect(screen.getByText('Catnap Task')).toBeInTheDocument();

    // Click on "All Tasks" to reset
    const allTasks = screen.getByRole('button', { name: /all tasks/i });
    fireEvent.click(allTasks);

    // Should show both tasks again
    expect(screen.getByText('Code Red Task')).toBeInTheDocument();
    expect(screen.getByText('Catnap Task')).toBeInTheDocument();
  });

  it('should show no tasks found message when filter has no matches', () => {
    const singleTask: Task[] = [mockTasks[0]]; // Only Code Red task
    
    render(<TaskList tasks={singleTask} />);

    // Click on Catnap filter (no matches)
    const catnap = screen.getByRole('button', { name: /catnap/i });
    fireEvent.click(catnap);

    // Should show no tasks found message
    expect(screen.getByText('No tasks found')).toBeInTheDocument();
    expect(screen.getByText(/No tasks found with Catnap/)).toBeInTheDocument();
  });
});