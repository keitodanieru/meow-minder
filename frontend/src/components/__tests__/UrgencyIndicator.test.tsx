import React from 'react';
import { render, screen } from '@testing-library/react';
import { UrgencyIndicator } from '../UrgencyIndicator';

describe('UrgencyIndicator', () => {
  it('renders with correct emoji and label for catnap urgency', () => {
    render(<UrgencyIndicator urgencyLevel="catnap" />);
    
    expect(screen.getByText('😴')).toBeInTheDocument();
    expect(screen.getByText('Catnap')).toBeInTheDocument();
  });

  it('renders with correct emoji and label for radar urgency', () => {
    render(<UrgencyIndicator urgencyLevel="radar" />);
    
    expect(screen.getByText('🐈‍⬛')).toBeInTheDocument();
    expect(screen.getByText('On your Radar')).toBeInTheDocument();
  });

  it('renders with correct emoji and label for staredown urgency', () => {
    render(<UrgencyIndicator urgencyLevel="staredown" />);
    
    expect(screen.getByText('👁️👁️')).toBeInTheDocument();
    expect(screen.getByText('Stare Down')).toBeInTheDocument();
  });

  it('renders with correct emoji and label for codered urgency', () => {
    render(<UrgencyIndicator urgencyLevel="codered" />);
    
    expect(screen.getByText('🐱🔥')).toBeInTheDocument();
    expect(screen.getByText('Code Red')).toBeInTheDocument();
  });

  it('renders without label when showLabel is false', () => {
    render(<UrgencyIndicator urgencyLevel="catnap" showLabel={false} />);
    
    expect(screen.getByText('😴')).toBeInTheDocument();
    expect(screen.queryByText('Catnap')).not.toBeInTheDocument();
  });

  it('applies correct size classes', () => {
    const { container } = render(<UrgencyIndicator urgencyLevel="radar" size="large" />);
    
    expect(container.firstChild).toHaveClass('large');
  });

  it('applies custom className', () => {
    const { container } = render(<UrgencyIndicator urgencyLevel="staredown" className="custom-class" />);
    
    expect(container.firstChild).toHaveClass('custom-class');
  });

  it('has proper accessibility attributes', () => {
    render(<UrgencyIndicator urgencyLevel="codered" />);
    
    const indicator = screen.getByTitle('Highest priority tasks');
    expect(indicator).toBeInTheDocument();
  });
});
 