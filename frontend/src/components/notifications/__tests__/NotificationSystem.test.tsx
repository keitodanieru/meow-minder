import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NotificationProvider, useNotifications } from '../NotificationProvider';
import NotificationContainer from '../NotificationContainer';

// Test component to interact with notifications
const TestComponent: React.FC = () => {
  const { addNotification, clearAll } = useNotifications();

  return (
    <div>
      <button
        onClick={() => addNotification({
          type: 'success',
          message: 'Success message'
        })}
      >
        Add Success
      </button>
      <button
        onClick={() => addNotification({
          type: 'error',
          message: 'Error message',
          persistent: true
        })}
      >
        Add Error
      </button>
      <button
        onClick={() => addNotification({
          type: 'warning',
          message: 'Warning with action',
          action: {
            label: 'Retry',
            onClick: () => console.log('Retry clicked')
          }
        })}
      >
        Add Warning
      </button>
      <button onClick={clearAll}>Clear All</button>
    </div>
  );
};

const TestApp: React.FC = () => (
  <NotificationProvider>
    <TestComponent />
    <NotificationContainer />
  </NotificationProvider>
);

describe('Notification System', () => {
  beforeEach(() => {
    jest.clearAllTimers();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('should display success notifications', () => {
    render(<TestApp />);

    fireEvent.click(screen.getByText('Add Success'));

    expect(screen.getByText('Success message')).toBeInTheDocument();
    expect(screen.getByText('✅')).toBeInTheDocument();
  });

  it('should display error notifications', () => {
    render(<TestApp />);

    fireEvent.click(screen.getByText('Add Error'));

    expect(screen.getByText('Error message')).toBeInTheDocument();
    expect(screen.getByText('❌')).toBeInTheDocument();
  });

  it('should display warning notifications with actions', () => {
    render(<TestApp />);

    fireEvent.click(screen.getByText('Add Warning'));

    expect(screen.getByText('Warning with action')).toBeInTheDocument();
    expect(screen.getByText('⚠️')).toBeInTheDocument();
    expect(screen.getByText('Retry')).toBeInTheDocument();
  });

  it('should auto-remove non-persistent notifications', async () => {
    render(<TestApp />);

    fireEvent.click(screen.getByText('Add Success'));
    expect(screen.getByText('Success message')).toBeInTheDocument();

    // Fast-forward time to trigger auto-removal
    jest.advanceTimersByTime(5000);

    await waitFor(() => {
      expect(screen.queryByText('Success message')).not.toBeInTheDocument();
    });
  });

  it('should not auto-remove persistent notifications', async () => {
    render(<TestApp />);

    fireEvent.click(screen.getByText('Add Error'));
    expect(screen.getByText('Error message')).toBeInTheDocument();

    // Fast-forward time
    jest.advanceTimersByTime(10000);

    // Should still be there since it's persistent
    expect(screen.getByText('Error message')).toBeInTheDocument();
  });

  it('should allow manual removal of notifications', () => {
    render(<TestApp />);

    fireEvent.click(screen.getByText('Add Success'));
    expect(screen.getByText('Success message')).toBeInTheDocument();

    // Click close button
    const closeButton = screen.getByLabelText('Close notification');
    fireEvent.click(closeButton);

    expect(screen.queryByText('Success message')).not.toBeInTheDocument();
  });

  it('should clear all notifications', () => {
    render(<TestApp />);

    // Add multiple notifications
    fireEvent.click(screen.getByText('Add Success'));
    fireEvent.click(screen.getByText('Add Error'));

    expect(screen.getByText('Success message')).toBeInTheDocument();
    expect(screen.getByText('Error message')).toBeInTheDocument();

    // Clear all
    fireEvent.click(screen.getByText('Clear All'));

    expect(screen.queryByText('Success message')).not.toBeInTheDocument();
    expect(screen.queryByText('Error message')).not.toBeInTheDocument();
  });

  it('should handle action button clicks', () => {
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
    render(<TestApp />);

    fireEvent.click(screen.getByText('Add Warning'));
    
    const retryButton = screen.getByText('Retry');
    fireEvent.click(retryButton);

    expect(consoleSpy).toHaveBeenCalledWith('Retry clicked');
    consoleSpy.mockRestore();
  });

  it('should limit the number of notifications to prevent memory bloat', () => {
    const TestManyNotifications: React.FC = () => {
      const { addNotification, notifications } = useNotifications();

      return (
        <div>
          <button
            onClick={() => {
              // Add 60 notifications (more than the 50 limit)
              for (let i = 0; i < 60; i++) {
                addNotification({
                  type: 'info',
                  message: `Notification ${i}`,
                  persistent: true
                });
              }
            }}
          >
            Add Many
          </button>
          <div data-testid="notification-count">{notifications.length}</div>
        </div>
      );
    };

    const TestManyApp: React.FC = () => (
      <NotificationProvider>
        <TestManyNotifications />
        <NotificationContainer />
      </NotificationProvider>
    );

    render(<TestManyApp />);

    fireEvent.click(screen.getByText('Add Many'));

    // Should be limited to 50
    expect(screen.getByTestId('notification-count')).toHaveTextContent('50');
  });
});