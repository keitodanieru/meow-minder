import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TaskForm from '../TaskForm';
import { TaskCreateRequest } from '../../types';

// Mock the validation module
jest.mock('../../utils/validation', () => ({
  validateTaskCreate: jest.fn(() => ({
    isValid: true,
    errors: []
  }))
}));

describe('TaskForm', () => {
  const mockOnClose = jest.fn();
  const mockOnSubmit = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const defaultProps = {
    isOpen: true,
    onClose: mockOnClose,
    onSubmit: mockOnSubmit,
    isSubmitting: false
  };

  it('renders when open', () => {
    render(<TaskForm {...defaultProps} />);
    
    expect(screen.getByText('Create New Task')).toBeInTheDocument();
    expect(screen.getByLabelText('Task Name *')).toBeInTheDocument();
    expect(screen.getByLabelText('Deadline *')).toBeInTheDocument();
    expect(screen.getByLabelText('Urgency Level *')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    render(<TaskForm {...defaultProps} isOpen={false} />);
    
    expect(screen.queryByText('Create New Task')).not.toBeInTheDocument();
  });

  it('calls onClose when close button is clicked', async () => {
    const user = userEvent.setup();
    render(<TaskForm {...defaultProps} />);
    
    const closeButton = screen.getByLabelText('Close modal');
    await user.click(closeButton);
    
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when overlay is clicked', async () => {
    const user = userEvent.setup();
    render(<TaskForm {...defaultProps} />);
    
    const overlay = screen.getByRole('dialog').parentElement;
    if (overlay) {
      await user.click(overlay);
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    }
  });

  it('renders all required form fields', () => {
    render(<TaskForm {...defaultProps} />);
    
    expect(screen.getByLabelText('Task Name *')).toBeInTheDocument();
    expect(screen.getByLabelText('Deadline *')).toBeInTheDocument();
    expect(screen.getByLabelText('Urgency Level *')).toBeInTheDocument();
    expect(screen.getByText('Task Breakdown * (minimum 3 steps)')).toBeInTheDocument();
    expect(screen.getByText('Relevant Information * (minimum 3 fields)')).toBeInTheDocument();
    expect(screen.getByLabelText('Related Link (optional)')).toBeInTheDocument();
  });

  it('renders initial breakdown and relevant info fields', () => {
    render(<TaskForm {...defaultProps} />);
    
    // Should have 3 initial breakdown fields
    expect(screen.getByPlaceholderText('Step 1')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Step 2')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Step 3')).toBeInTheDocument();
    
    // Should have 3 initial relevant info fields
    expect(screen.getByPlaceholderText('Information field 1')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Information field 2')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Information field 3')).toBeInTheDocument();
  });

  it('allows adding additional breakdown steps', async () => {
    const user = userEvent.setup();
    render(<TaskForm {...defaultProps} />);
    
    const addStepButton = screen.getByText('+ Add Step');
    await user.click(addStepButton);
    
    expect(screen.getByPlaceholderText('Step 4')).toBeInTheDocument();
  });

  it('allows adding additional relevant info fields', async () => {
    const user = userEvent.setup();
    render(<TaskForm {...defaultProps} />);
    
    const addInfoButton = screen.getByText('+ Add Information Field');
    await user.click(addInfoButton);
    
    expect(screen.getByPlaceholderText('Information field 4')).toBeInTheDocument();
  });

  it('allows removing breakdown steps when more than 3 exist', async () => {
    const user = userEvent.setup();
    render(<TaskForm {...defaultProps} />);
    
    // Add a fourth step
    const addStepButton = screen.getByText('+ Add Step');
    await user.click(addStepButton);
    
    // Now remove buttons should be visible
    const removeButtons = screen.getAllByLabelText(/Remove step/);
    expect(removeButtons).toHaveLength(4);
    
    // Remove the fourth step
    await user.click(removeButtons[3]);
    
    expect(screen.queryByPlaceholderText('Step 4')).not.toBeInTheDocument();
  });

  it('shows urgency level options', () => {
    render(<TaskForm {...defaultProps} />);
    
    const urgencySelect = screen.getByLabelText('Urgency Level *');
    expect(urgencySelect).toBeInTheDocument();
    
    // Check that all urgency levels are present
    expect(screen.getByText(/😴 Catnap/)).toBeInTheDocument();
    expect(screen.getByText(/🐈‍⬛ On your Radar/)).toBeInTheDocument();
    expect(screen.getByText(/👁️👁️ Stare Down/)).toBeInTheDocument();
    expect(screen.getByText(/🐱🔥 Code Red/)).toBeInTheDocument();
  });

  it('submits form with valid data', async () => {
    const user = userEvent.setup();
    render(<TaskForm {...defaultProps} />);
    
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
    
    // Submit form
    const submitButton = screen.getByText('Create Task');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(mockOnSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Test Task',
          breakdown: ['First step', 'Second step', 'Third step'],
          relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
          urgencyLevel: 'radar'
        })
      );
    });
  });

  it('disables submit button when submitting', () => {
    render(<TaskForm {...defaultProps} isSubmitting={true} />);
    
    const submitButton = screen.getByText('Creating...');
    expect(submitButton).toBeDisabled();
  });

  it('resets form when modal opens', () => {
    const { rerender } = render(<TaskForm {...defaultProps} isOpen={false} />);
    
    // Open modal
    rerender(<TaskForm {...defaultProps} isOpen={true} />);
    
    // Check that form fields are empty/default
    expect(screen.getByLabelText('Task Name *')).toHaveValue('');
    expect(screen.getByLabelText('Urgency Level *')).toHaveValue('radar');
    expect(screen.getByPlaceholderText('Step 1')).toHaveValue('');
  });
});