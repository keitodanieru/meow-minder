import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import NetworkStatus from '../NetworkStatus';
import * as networkErrorHandler from '../../utils/networkErrorHandler';
import { NotificationProvider } from '../notifications/NotificationProvider';

jest.mock('../../utils/networkErrorHandler');

const mockUseNetworkStatus = networkErrorHandler.useNetworkStatus as jest.MockedFunction<
  typeof networkErrorHandler.useNetworkStatus
>;

describe('NetworkStatus', () => {
  const renderWithProvider = (component: React.ReactElement) => {
    return render(
      <NotificationProvider>
        {component}
      </NotificationProvider>
    );
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render online status when connected', () => {
    mockUseNetworkStatus.mockReturnValue(true);
    
    renderWithProvider(<NetworkStatus />);

    expect(screen.getByText('Online')).toBeInTheDocument();
    expect(screen.getByText('🟢')).toBeInTheDocument();
  });

  it('should render offline status when disconnected', () => {
    mockUseNetworkStatus.mockReturnValue(false);
    
    renderWithProvider(<NetworkStatus />);

    expect(screen.getByText('Offline')).toBeInTheDocument();
    expect(screen.getByText('🔴')).toBeInTheDocument();
  });

  it('should not render when showIndicator is false', () => {
    mockUseNetworkStatus.mockReturnValue(true);
    
    const { container } = renderWithProvider(<NetworkStatus showIndicator={false} />);

    expect(container.firstChild).toBeNull();
  });

  it('should apply correct CSS class when online', () => {
    mockUseNetworkStatus.mockReturnValue(true);
    
    const { container } = renderWithProvider(<NetworkStatus />);
    const statusDiv = container.querySelector('.network-status');

    expect(statusDiv).toHaveClass('online');
    expect(statusDiv).not.toHaveClass('offline');
  });

  it('should apply correct CSS class when offline', () => {
    mockUseNetworkStatus.mockReturnValue(false);
    
    const { container } = renderWithProvider(<NetworkStatus />);
    const statusDiv = container.querySelector('.network-status');

    expect(statusDiv).toHaveClass('offline');
    expect(statusDiv).not.toHaveClass('online');
  });
});
