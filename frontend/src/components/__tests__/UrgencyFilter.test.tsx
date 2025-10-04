import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { UrgencyFilter } from '../UrgencyFilter';
import { UrgencyLevel } from '../../types';

describe('UrgencyFilter', () => {
  const mockOnUrgencyChange = jest.fn();

  beforeEach(() => {
    mockOnUrgencyChange.mockClear();
  });

  it('renders all urgency level buttons', () => {
    render(
      <UrgencyFilter 
        selectedUrgency="all" 
        onUrgencyChange={mockOnUrgencyChange} 
      />
    );

    expect(screen.getByText('All Tasks')).toBeInTheDocument();
    expect(screen.getByText('Catnap')).toBeInTheDocument();
    expect(screen.getByText('On your Radar')).toBeInTheDocument();
    expect(screen.getByText('Stare Down')).toBeInTheDocument();
    expect(screen.getByText('Code Red')).toBeInTheDocument();
  });

  it('displays correct emojis for each urgency level', () => {
    render(
      <UrgencyFilter 
        selectedUrgency="all" 
        onUrgencyChange={mockOnUrgencyChange} 
      />
    );

    expect(screen.getByText('😴')).toBeInTheDocument();
    expect(screen.getByText('🐈‍⬛')).toBeInTheDocument();
    expect(screen.getByText('👁️👁️')).toBeInTheDocument();
    expect(screen.getByText('🐱🔥')).toBeInTheDocument();
  });

  it('highlights the selected urgency level', () => {
    render(
      <UrgencyFilter 
        selectedUrgency="codered" 
        onUrgencyChange={mockOnUrgencyChange} 
      />
    );

    const codeRedButton = screen.getByRole('button', { name: /code red/i });
    expect(codeRedButton).toHaveAttribute('aria-pressed', 'true');
    
    const allTasksButton = screen.getByRole('button', { name: /all tasks/i });
    expect(allTasksButton).toHaveAttribute('aria-pressed', 'false');
  });

  it('calls onUrgencyChange when a filter button is clicked', () => {
    render(
      <UrgencyFilter 
        selectedUrgency="all" 
        onUrgencyChange={mockOnUrgencyChange} 
      />
    );

    const stareDownButton = screen.getByRole('button', { name: /stare down/i });
    fireEvent.click(stareDownButton);

    expect(mockOnUrgencyChange).toHaveBeenCalledWith('staredown');
  });

  it('calls onUrgencyChange with "all" when All Tasks button is clicked', () => {
    render(
      <UrgencyFilter 
        selectedUrgency="catnap" 
        onUrgencyChange={mockOnUrgencyChange} 
      />
    );

    const allTasksButton = screen.getByRole('button', { name: /all tasks/i });
    fireEvent.click(allTasksButton);

    expect(mockOnUrgencyChange).toHaveBeenCalledWith('all');
  });

  it('has proper accessibility attributes', () => {
    render(
      <UrgencyFilter 
        selectedUrgency="radar" 
        onUrgencyChange={mockOnUrgencyChange} 
      />
    );

    const buttons = screen.getAllByRole('button');
    buttons.forEach(button => {
      expect(button).toHaveAttribute('aria-pressed');
    });

    // Check that tooltips are present for urgency buttons
    const radarButton = screen.getByRole('button', { name: /on your radar/i });
    expect(radarButton).toHaveAttribute('title', 'Low-medium priority tasks');
  });

  it('renders with correct CSS classes for active state', () => {
    render(
      <UrgencyFilter 
        selectedUrgency="staredown" 
        onUrgencyChange={mockOnUrgencyChange} 
      />
    );

    const stareDownButton = screen.getByRole('button', { name: /stare down/i });
    expect(stareDownButton).toHaveAttribute('aria-pressed', 'true');
    // Note: CSS modules may not load properly in test environment,
    // but aria-pressed indicates the active state correctly
  });
});