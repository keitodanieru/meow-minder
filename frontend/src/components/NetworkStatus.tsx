import React from 'react';
import { useNetworkStatus } from '../utils/networkErrorHandler';
import { useNotifications } from './notifications/NotificationProvider';

interface NetworkStatusProps {
  showIndicator?: boolean;
}

const NetworkStatus: React.FC<NetworkStatusProps> = ({ showIndicator = true }) => {
  const isOnline = useNetworkStatus();
  const { addNotification } = useNotifications();

  // Show notification when going offline/online
  React.useEffect(() => {
    if (!isOnline) {
      addNotification({
        type: 'warning',
        message: 'You are currently offline. Some features may not work properly.',
        persistent: true
      });
    } else {
      addNotification({
        type: 'success',
        message: 'Connection restored! You are back online.',
        duration: 3000
      });
    }
  }, [isOnline, addNotification]);

  if (!showIndicator) {
    return null;
  }

  return (
    <div className={`network-status ${isOnline ? 'online' : 'offline'}`}>
      <span className="status-indicator">
        {isOnline ? '🟢' : '🔴'}
      </span>
      <span className="status-text">
        {isOnline ? 'Online' : 'Offline'}
      </span>
    </div>
  );
};

export default NetworkStatus;