import React from 'react';
import { useCalendarSync } from '../../hooks/useCalendarSync';
import styles from './SyncStatusIndicator.module.css';

const SyncStatusIndicator: React.FC = () => {
  const { 
    syncStatus, 
    isOnline, 
    isSyncing, 
    processPendingSync, 
    retryFailedOperations 
  } = useCalendarSync();

  if (!syncStatus) {
    return null;
  }

  const { offline } = syncStatus;
  const hasPendingOperations = offline.pendingCount > 0;
  const hasErrors = offline.errorCount > 0;

  const getStatusIcon = () => {
    if (isSyncing) return '🔄';
    if (!isOnline) return '📴';
    if (hasErrors) return '⚠️';
    if (hasPendingOperations) return '⏳';
    return '✅';
  };

  const getStatusText = () => {
    if (isSyncing) return 'Syncing...';
    if (!isOnline) return 'Offline';
    if (hasErrors) return `${offline.errorCount} sync errors`;
    if (hasPendingOperations) return `${offline.pendingCount} pending`;
    return 'Synced';
  };

  const getStatusClass = () => {
    if (isSyncing) return styles.syncing;
    if (!isOnline) return styles.offline;
    if (hasErrors) return styles.error;
    if (hasPendingOperations) return styles.pending;
    return styles.synced;
  };

  return (
    <div className={`${styles.container} ${getStatusClass()}`}>
      <div className={styles.indicator}>
        <span className={styles.icon}>{getStatusIcon()}</span>
        <span className={styles.text}>{getStatusText()}</span>
      </div>
      
      {(hasPendingOperations || hasErrors) && isOnline && !isSyncing && (
        <div className={styles.actions}>
          <button
            className={styles.retryButton}
            onClick={hasErrors ? retryFailedOperations : processPendingSync}
            type="button"
            title={hasErrors ? 'Retry failed operations' : 'Sync pending operations'}
          >
            🔄 Retry
          </button>
        </div>
      )}

      {syncStatus && (
        <div className={styles.tooltip}>
          <div className={styles.tooltipContent}>
            <div className={styles.section}>
              <h4>Calendar Integration</h4>
              <p>
                {syncStatus.online.hasIntegration 
                  ? `${syncStatus.online.integrationCount} calendar(s) connected`
                  : 'No calendar connected'
                }
              </p>
              <p>
                Tasks: {syncStatus.online.tasksWithEvents} synced, {syncStatus.online.tasksWithoutEvents} local
              </p>
            </div>
            
            {(hasPendingOperations || hasErrors) && (
              <div className={styles.section}>
                <h4>Sync Status</h4>
                {hasPendingOperations && (
                  <p>{offline.pendingCount} operations pending</p>
                )}
                {hasErrors && (
                  <p>{offline.errorCount} operations failed</p>
                )}
                {offline.lastSyncAttempt && (
                  <p>Last attempt: {new Date(offline.lastSyncAttempt).toLocaleTimeString()}</p>
                )}
              </div>
            )}

            {offline.recentErrors.length > 0 && (
              <div className={styles.section}>
                <h4>Recent Errors</h4>
                {offline.recentErrors.slice(0, 3).map((error, index) => (
                  <p key={index} className={styles.error}>
                    {error.error}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SyncStatusIndicator;