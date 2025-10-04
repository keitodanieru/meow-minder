import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { TaskCard } from '../TaskCard';
import { Task } from '../../types';

const mockTask: Task = {
  id: '1',
  name: 'Test Task',
  deadline: new Date('2025-12-31'),
  urgencyLevel: 'codered',
  breakdown: [
    { id: 's1', description: 'Step 1', completed: false, order: 0 },
    { id: 's2', description: 'Step 2', completed: true, order: 1 },
    { id: 's3', description: 'Step 3', completed: false, order: 2 }
  ],
  relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
  link: 'https://example.com',
  completed: false,
  userId: 'user1',
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01')
};

describe('TaskCard', () => {
  it('renders task information correctly', () => {
    render(<TaskCard task={mockTask} />);
    
    expect(screen.getByText('Test Task')).toBeInTheDocument();
    expect(screen.getByText(/1\/3 steps/)).toBeInTheDocument();
  });

  it('calls onToggleCompletion when toggle button is clicked', () => {
    const onToggleCompletion = jest.fn();
    render(<TaskCard task={mockTask} onToggleCompletion={onToggleCompletion} />);
    
    const toggleButton = screen.getByRole('button', { name: /mark as complete/i });
    fireEvent.click(toggleButton);
    
    expect(onToggleCompletion).toHaveBeenCalledWith('1', true);
  });

  it('expands to show detailed information when clicked', () => {
    render(<TaskCard task={mockTask} />);
    
    const card = screen.getByRole('button');
    fireEvent.click(card);
    
    expect(screen.getByText('Task Breakdown')).toBeInTheDocument();
    expect(screen.getByText('Step 1')).toBeInTheDocument();
    expect(screen.getByText('Relevant Information')).toBeInTheDocument();
  });

  it('shows edit and delete buttons when expanded', () => {
    const onEdit = jest.fn();
    const onDelete = jest.fn();
    
    render(<TaskCard task={mockTask} onEdit={onEdit} onDelete={onDelete} expanded={true} />);
    
    expect(screen.getByText(/edit/i)).toBeInTheDocument();
    expect(screen.getByText(/delete/i)).toBeInTheDocument();
  });

  it('calls onEdit when edit button is clicked', () => {
    const onEdit = jest.fn();
    render(<TaskCard task={mockTask} onEdit={onEdit} expanded={true} />);
    
    const editButton = screen.getByText(/edit/i);
    fireEvent.click(editButton);
    
    expect(onEdit).toHaveBeenCalledWith(mockTask);
  });

  it('shows delete confirmation when delete button is clicked', () => {
    const onDelete = jest.fn();
    render(<TaskCard task={mockTask} onDelete={onDelete} expanded={true} />);
    
    const deleteButton = screen.getByText(/delete/i);
    fireEvent.click(deleteButton);
    
    expect(screen.getByText(/delete this task/i)).toBeInTheDocument();
    expect(screen.getByText(/yes, delete/i)).toBeInTheDocument();
  });

  it('calls onDelete when delete is confirmed', () => {
    const onDelete = jest.fn();
    render(<TaskCard task={mockTask} onDelete={onDelete} expanded={true} />);
    
    const deleteButton = screen.getByText(/delete/i);
    fireEvent.click(deleteButton);
    
    const confirmButton = screen.getByText(/yes, delete/i);
    fireEvent.click(confirmButton);
    
    expect(onDelete).toHaveBeenCalledWith('1');
  });

  it('calls onToggleStep when step toggle is clicked', () => {
    const onToggleStep = jest.fn();
    render(<TaskCard task={mockTask} onToggleStep={onToggleStep} expanded={true} />);
    
    const stepToggles = screen.getAllByRole('button', { name: /mark step as/i });
    fireEvent.click(stepToggles[0]);
    
    expect(onToggleStep).toHaveBeenCalledWith('1', 's1', true);
  });

  it('displays completed badge for completed tasks', () => {
    const completedTask = { ...mockTask, completed: true };
    render(<TaskCard task={completedTask} />);
    
    expect(screen.getByText(/completed/i)).toBeInTheDocument();
  });

  it('displays link when provided', () => {
    render(<TaskCard task={mockTask} expanded={true} />);
    
    const link = screen.getByRole('link', { name: /open link/i });
    expect(link).toHaveAttribute('href', 'https://example.com');
  });
});
