import React from 'react';
import { useNotifications } from './NotificationProvider';
import styles from './NotificationContainer.module.css';

const NotificationContainer: React.FC = () => {
  const { notifications, removeNotification } = useNotifications();

  if (notifications.length === 0) {
    return null;
  }

  return (
    <div className={styles.container}>
      {notifications.map(notification => (
        <div
          key={notification.id}
          className={`${styles.notification} ${styles[notification.type]}`}
          role="alert"
          aria-live="polite"
        >
          <div className={styles.content}>
            <div className={styles.icon}>
              {getNotificationIcon(notification.type)}
            </div>
            <div className={styles.message}>
              {notification.message}
            </div>
            {notification.action && (
              <button
                className={styles.actionButton}
                onClick={notification.action.onClick}
                type="button"
              >
                {notification.action.label}
              </button>
            )}
            <button
              className={styles.closeButton}
              onClick={() => removeNotification(notification.id)}
              type="button"
              aria-label="Close notification"
            >
              ×
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

const getNotificationIcon = (type: string): string => {
  switch (type) {
    case 'success': return '✅';
    case 'warning': return '⚠️';
    case 'error': return '❌';
    case 'info': return 'ℹ️';
    default: return 'ℹ️';
  }
};

export default NotificationContainer;