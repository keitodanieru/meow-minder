import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import EmptyState from '../EmptyState';

describe('EmptyState', () => {
  it('should render empty state message', () => {
    const mockOnAddTask = jest.fn();
    render(<EmptyState onAddTask={mockOnAddTask} />);

    expect(screen.getByText('No tasks yet!')).toBeInTheDocument();
    expect(screen.getByText(/Start organizing your tasks/)).toBeInTheDocument();
  });

  it('should render cat emoji', () => {
    const mockOnAddTask = jest.fn();
    render(<EmptyState onAddTask={mockOnAddTask} />);

    expect(screen.getByText('🐱')).toBeInTheDocument();
  });

  it('should render Add Task button', () => {
    const mockOnAddTask = jest.fn();
    render(<EmptyState onAddTask={mockOnAddTask} />);

    const button = screen.getByRole('button', { name: /Add Task/i });
    expect(button).toBeInTheDocument();
  });

  it('should call onAddTask when button is clicked', () => {
    const mockOnAddTask = jest.fn();
    render(<EmptyState onAddTask={mockOnAddTask} />);

    const button = screen.getByRole('button', { name: /Add Task/i });
    fireEvent.click(button);

    expect(mockOnAddTask).toHaveBeenCalledTimes(1);
  });

  it('should have correct button type', () => {
    const mockOnAddTask = jest.fn();
    render(<EmptyState onAddTask={mockOnAddTask} />);

    const button = screen.getByRole('button', { name: /Add Task/i });
    expect(button).toHaveAttribute('type', 'button');
  });
});
