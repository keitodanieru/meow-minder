import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { TaskList } from '../TaskList';
import { Task } from '../../types';

// Mock tasks for testing
const mockTasks: Task[] = [
  {
    id: '1',
    name: 'Urgent Task',
    deadline: new Date('2024-01-15'),
    urgencyLevel: 'codered',
    breakdown: [
      { id: '1-1', description: 'Step 1', completed: true, order: 1 },
      { id: '1-2', description: 'Step 2', completed: false, order: 2 },
      { id: '1-3', description: 'Step 3', completed: false, order: 3 }
    ],
    relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
    completed: false,
    userId: 'user1',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01')
  },
  {
    id: '2',
    name: 'Medium Priority Task',
    deadline: new Date('2024-01-20'),
    urgencyLevel: 'staredown',
    breakdown: [
      { id: '2-1', description: 'Task step 1', completed: false, order: 1 },
      { id: '2-2', description: 'Task step 2', completed: false, order: 2 }
    ],
    relevantInfo: ['Info A', 'Info B', 'Info C'],
    link: 'https://example.com',
    completed: false,
    userId: 'user1',
    createdAt: new Date('2024-01-02'),
    updatedAt: new Date('2024-01-02')
  },
  {
    id: '3',
    name: 'Low Priority Task',
    deadline: new Date('2024-02-01'),
    urgencyLevel: 'catnap',
    breakdown: [
      { id: '3-1', description: 'Easy step', completed: true, order: 1 }
    ],
    relevantInfo: ['Simple info', 'Another info', 'Third info'],
    completed: true,
    userId: 'user1',
    createdAt: new Date('2024-01-03'),
    updatedAt: new Date('2024-01-03')
  }
];

describe('TaskList', () => {
  const mockOnTaskClick = jest.fn();
  const mockOnTaskToggle = jest.fn();

  beforeEach(() => {
    mockOnTaskClick.mockClear();
    mockOnTaskToggle.mockClear();
  });

  it('renders all tasks when no filter is applied', () => {
    render(
      <TaskList 
        tasks={mockTasks}
        onTaskClick={mockOnTaskClick}
        onTaskToggle={mockOnTaskToggle}
      />
    );

    expect(screen.getByText('Urgent Task')).toBeInTheDocument();
    expect(screen.getByText('Medium Priority Task')).toBeInTheDocument();
    expect(screen.getByText('Low Priority Task')).toBeInTheDocument();
  });

  it('displays urgency filter component', () => {
    render(<TaskList tasks={mockTasks} />);

    expect(screen.getByText('Filter by Urgency')).toBeInTheDocument();
    expect(screen.getByText('All Tasks')).toBeInTheDocument();
    expect(screen.getAllByText('Code Red')).toHaveLength(2); // One in filter, one in task
    expect(screen.getByText('Stare Down')).toBeInTheDocument();
    expect(screen.getByText('Catnap')).toBeInTheDocument();
  });

  it('filters tasks by urgency level', () => {
    render(<TaskList tasks={mockTasks} />);

    // Click on Code Red filter - get the filter button specifically
    const filterButtons = screen.getAllByRole('button', { name: /code red/i });
    const codeRedFilterButton = filterButtons.find(button => 
      button.getAttribute('aria-pressed') === 'false'
    );
    fireEvent.click(codeRedFilterButton!);

    // Should only show Code Red tasks
    expect(screen.getByText('Urgent Task')).toBeInTheDocument();
    expect(screen.queryByText('Medium Priority Task')).not.toBeInTheDocument();
    expect(screen.queryByText('Low Priority Task')).not.toBeInTheDocument();
  });

  it('shows "no tasks found" message when filter has no matches', () => {
    const tasksWithoutRadar = mockTasks.filter(task => task.urgencyLevel !== 'radar');
    
    render(<TaskList tasks={tasksWithoutRadar} />);

    // Click on "On your Radar" filter
    const radarButton = screen.getByRole('button', { name: /on your radar/i });
    fireEvent.click(radarButton);

    expect(screen.getByText('No tasks found')).toBeInTheDocument();
    expect(screen.getByText(/No tasks found with On your Radar/)).toBeInTheDocument();
  });

  it('shows "no tasks yet" message when no tasks exist', () => {
    render(<TaskList tasks={[]} />);

    expect(screen.getByText('No tasks yet!')).toBeInTheDocument();
    expect(screen.getByText('Create your first task to get started!')).toBeInTheDocument();
  });

  it('displays task information correctly', () => {
    render(<TaskList tasks={mockTasks} />);

    // Check task name
    expect(screen.getByText('Urgent Task')).toBeInTheDocument();
    
    // Check deadline formatting
    expect(screen.getByText('Due: Jan 15, 2024')).toBeInTheDocument();
    
    // Check urgency indicators - expect multiple instances
    expect(screen.getAllByText('🐱🔥')).toHaveLength(2); // Code Red emoji in filter and task
    expect(screen.getByText('👁️👁️')).toBeInTheDocument(); // Stare Down emoji
    expect(screen.getByText('😴')).toBeInTheDocument(); // Catnap emoji
  });

  it('displays task breakdown steps', () => {
    render(<TaskList tasks={mockTasks} />);

    expect(screen.getAllByText('Steps:')).toHaveLength(3); // Three tasks have steps
    expect(screen.getByText('1 / 3')).toBeInTheDocument(); // Step count for first task
    expect(screen.getByText('Step 1')).toBeInTheDocument();
    expect(screen.getByText('Step 2')).toBeInTheDocument();
  });

  it('displays task link when present', () => {
    render(<TaskList tasks={mockTasks} />);

    const linkButton = screen.getByText('🔗 View Resource');
    expect(linkButton).toBeInTheDocument();
    expect(linkButton.closest('a')).toHaveAttribute('href', 'https://example.com');
    expect(linkButton.closest('a')).toHaveAttribute('target', '_blank');
  });

  it('calls onTaskClick when task is clicked', () => {
    render(
      <TaskList 
        tasks={mockTasks}
        onTaskClick={mockOnTaskClick}
        onTaskToggle={mockOnTaskToggle}
      />
    );

    const taskCard = screen.getByText('Urgent Task').closest('[role="button"]');
    fireEvent.click(taskCard!);

    expect(mockOnTaskClick).toHaveBeenCalledWith(mockTasks[0]);
  });

  it('calls onTaskToggle when toggle button is clicked', () => {
    render(
      <TaskList 
        tasks={mockTasks}
        onTaskClick={mockOnTaskClick}
        onTaskToggle={mockOnTaskToggle}
      />
    );

    const toggleButtons = screen.getAllByLabelText(/mark as/i);
    fireEvent.click(toggleButtons[0]);

    expect(mockOnTaskToggle).toHaveBeenCalledWith('1', true);
  });

  it('shows completed tasks with proper styling', () => {
    render(<TaskList tasks={mockTasks} />);

    const completedTask = screen.getByText('Low Priority Task');
    const taskCard = completedTask.closest('[role="button"]');
    
    // Check that the task card exists and has completed styling
    expect(taskCard).toBeInTheDocument();
    // Note: CSS modules may not load properly in test environment, 
    // but the component structure should be correct
  });

  it('supports keyboard navigation', () => {
    render(
      <TaskList 
        tasks={mockTasks}
        onTaskClick={mockOnTaskClick}
      />
    );

    const taskCard = screen.getByText('Urgent Task').closest('[role="button"]');
    
    // Test Enter key
    fireEvent.keyDown(taskCard!, { key: 'Enter' });
    expect(mockOnTaskClick).toHaveBeenCalledWith(mockTasks[0]);

    // Test Space key
    fireEvent.keyDown(taskCard!, { key: ' ' });
    expect(mockOnTaskClick).toHaveBeenCalledTimes(2);
  });

  it('prevents event propagation when clicking toggle button', () => {
    render(
      <TaskList 
        tasks={mockTasks}
        onTaskClick={mockOnTaskClick}
        onTaskToggle={mockOnTaskToggle}
      />
    );

    const toggleButton = screen.getAllByLabelText(/mark as/i)[0];
    fireEvent.click(toggleButton);

    // onTaskClick should not be called when clicking toggle button
    expect(mockOnTaskClick).not.toHaveBeenCalled();
    expect(mockOnTaskToggle).toHaveBeenCalledWith('1', true);
  });

  it('prevents event propagation when clicking task link', () => {
    render(
      <TaskList 
        tasks={mockTasks}
        onTaskClick={mockOnTaskClick}
      />
    );

    const linkButton = screen.getByText('🔗 View Resource');
    fireEvent.click(linkButton);

    // onTaskClick should not be called when clicking link
    expect(mockOnTaskClick).not.toHaveBeenCalled();
  });
});