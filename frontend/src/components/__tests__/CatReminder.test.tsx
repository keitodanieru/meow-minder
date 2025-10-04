import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { CatReminder } from '../CatReminder';
import { UrgencyLevel } from '../../types';

describe('CatReminder', () => {
  const mockOnClick = jest.fn();

  beforeEach(() => {
    mockOnClick.mockClear();
  });

  it('renders with correct emoji for Code Red urgency', () => {
    render(<CatReminder urgencyLevel="codered" onClick={mockOnClick} />);
    
    const catEmoji = screen.getByRole('img', { hidden: true });
    expect(catEmoji).toHaveTextContent('🐱🔥');
    
    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('aria-label', 'Code Red urgent tasks need attention! Click to view.');
  });

  it('renders with correct emoji for Stare Down urgency', () => {
    render(<CatReminder urgencyLevel="staredown" onClick={mockOnClick} />);
    
    const catEmoji = screen.getByRole('img', { hidden: true });
    expect(catEmoji).toHaveTextContent('👁️👁️');
    
    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('aria-label', 'Stare Down tasks need attention! Click to view.');
  });

  it('renders with default emoji for other urgency levels', () => {
    render(<CatReminder urgencyLevel="radar" onClick={mockOnClick} />);
    
    const catEmoji = screen.getByRole('img', { hidden: true });
    expect(catEmoji).toHaveTextContent('🐱');
  });

  it('displays correct text for Code Red urgency', () => {
    render(<CatReminder urgencyLevel="codered" onClick={mockOnClick} />);
    
    expect(screen.getByText('Code Red!')).toBeInTheDocument();
  });

  it('displays correct text for non-Code Red urgency', () => {
    render(<CatReminder urgencyLevel="staredown" onClick={mockOnClick} />);
    
    expect(screen.getByText('Pay Attention!')).toBeInTheDocument();
  });

  it('calls onClick when clicked', () => {
    render(<CatReminder urgencyLevel="codered" onClick={mockOnClick} />);
    
    const button = screen.getByRole('button');
    fireEvent.click(button);
    
    expect(mockOnClick).toHaveBeenCalledTimes(1);
  });

  it('applies correct CSS classes for different urgency levels', () => {
    const { rerender } = render(<CatReminder urgencyLevel="codered" onClick={mockOnClick} />);
    let button = screen.getByRole('button');
    expect(button).toHaveClass('codeRedAnimation');

    rerender(<CatReminder urgencyLevel="staredown" onClick={mockOnClick} />);
    button = screen.getByRole('button');
    expect(button).toHaveClass('stareDownAnimation');

    rerender(<CatReminder urgencyLevel="radar" onClick={mockOnClick} />);
    button = screen.getByRole('button');
    expect(button).toHaveClass('defaultAnimation');
  });

  it('applies custom className when provided', () => {
    render(<CatReminder urgencyLevel="codered" onClick={mockOnClick} className="custom-class" />);
    
    const button = screen.getByRole('button');
    expect(button).toHaveClass('custom-class');
  });

  it('has proper accessibility attributes', () => {
    render(<CatReminder urgencyLevel="codered" onClick={mockOnClick} />);
    
    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('title', 'Code Red urgent tasks need attention! Click to view.');
    
    const emoji = screen.getByRole('img', { hidden: true });
    expect(emoji).toHaveAttribute('aria-hidden', 'true');
  });

  it('supports keyboard interaction', () => {
    render(<CatReminder urgencyLevel="codered" onClick={mockOnClick} />);
    
    const button = screen.getByRole('button');
    button.focus();
    
    fireEvent.keyDown(button, { key: 'Enter' });
    expect(mockOnClick).toHaveBeenCalledTimes(1);
    
    fireEvent.keyDown(button, { key: ' ' });
    expect(mockOnClick).toHaveBeenCalledTimes(2);
  });

  describe('urgency level variations', () => {
    const urgencyLevels: UrgencyLevel[] = ['catnap', 'radar', 'staredown', 'codered'];
    
    urgencyLevels.forEach(level => {
      it(`renders correctly for ${level} urgency level`, () => {
        render(<CatReminder urgencyLevel={level} onClick={mockOnClick} />);
        
        const button = screen.getByRole('button');
        expect(button).toBeInTheDocument();
        expect(button).toHaveClass('catReminder');
        
        const emoji = screen.getByRole('img', { hidden: true });
        expect(emoji).toBeInTheDocument();
      });
    });
  });
});