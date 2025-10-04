import { EnhancedCalendarSyncService } from './EnhancedCalendarSyncService';
import { OfflineCalendarService } from './OfflineCalendarService';

/**
 * Background service for processing pending calendar operations
 */
export class BackgroundSyncService {
  private enhancedCalendarSyncService: EnhancedCalendarSyncService;
  private syncInterval: NodeJS.Timeout | null = null;
  private isRunning = false;

  constructor() {
    this.enhancedCalendarSyncService = new EnhancedCalendarSyncService();
  }

  /**
   * Start the background sync process
   */
  start(intervalMs: number = 5 * 60 * 1000): void { // Default: 5 minutes
    if (this.isRunning) {
      console.warn('Background sync service is already running');
      return;
    }

    this.isRunning = true;
    console.log(`Starting background calendar sync service (interval: ${intervalMs}ms)`);

    // Run immediately
    this.performSync();

    // Set up periodic sync
    this.syncInterval = setInterval(() => {
      this.performSync();
    }, intervalMs);
  }

  /**
   * Stop the background sync process
   */
  stop(): void {
    if (!this.isRunning) {
      console.warn('Background sync service is not running');
      return;
    }

    this.isRunning = false;
    
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }

    console.log('Background calendar sync service stopped');
  }

  /**
   * Perform a single sync operation
   */
  private async performSync(): Promise<void> {
    try {
      // Clean up old errors first
      OfflineCalendarService.clearOldErrors();

      // Process pending operations
      const result = await this.enhancedCalendarSyncService.processPendingOperations();

      if (result.processed > 0) {
        console.log(
          `Background sync completed: ${result.processed} processed, ` +
          `${result.successful} successful, ${result.failed} failed`
        );
      }

      // Start background sync for the enhanced service
      await this.enhancedCalendarSyncService.startBackgroundSync();

    } catch (error) {
      console.error('Background sync error:', error);
    }
  }

  /**
   * Get sync service status
   */
  getStatus(): {
    isRunning: boolean;
    intervalMs: number | null;
  } {
    return {
      isRunning: this.isRunning,
      intervalMs: this.syncInterval ? 5 * 60 * 1000 : null // Default interval
    };
  }

  /**
   * Force a sync operation
   */
  async forceSync(): Promise<{
    processed: number;
    successful: number;
    failed: number;
  }> {
    const result = await this.enhancedCalendarSyncService.processPendingOperations();
    console.log(
      `Force sync completed: ${result.processed} processed, ` +
      `${result.successful} successful, ${result.failed} failed`
    );
    return result;
  }
}

// Export a singleton instance
export const backgroundSyncService = new BackgroundSyncService();