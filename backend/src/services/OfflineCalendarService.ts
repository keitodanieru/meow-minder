import { Task } from '../types';

export interface PendingCalendarOperation {
  id: string;
  type: 'create' | 'update' | 'delete';
  taskId: string;
  userId: string;
  taskData?: Task;
  eventId?: string;
  timestamp: Date;
  retryCount: number;
  lastError?: string;
}

export interface OfflineCalendarStorage {
  pendingOperations: PendingCalendarOperation[];
  lastSyncAttempt?: Date;
  syncErrors: Array<{
    operation: PendingCalendarOperation;
    error: string;
    timestamp: Date;
  }>;
}

/**
 * Service for handling offline calendar operations and local storage fallback
 */
export class OfflineCalendarService {
  private static readonly STORAGE_KEY = 'meow_minder_offline_calendar';
  private static readonly MAX_RETRY_COUNT = 5;
  private static readonly RETRY_DELAY_BASE = 1000; // 1 second

  /**
   * Add a pending calendar operation to local storage
   */
  static addPendingOperation(operation: Omit<PendingCalendarOperation, 'id' | 'timestamp' | 'retryCount'>): void {
    const storage = this.getStorage();
    
    const pendingOperation: PendingCalendarOperation = {
      ...operation,
      id: this.generateId(),
      timestamp: new Date(),
      retryCount: 0
    };

    // Remove any existing operation for the same task to avoid duplicates
    storage.pendingOperations = storage.pendingOperations.filter(
      op => !(op.taskId === operation.taskId && op.type === operation.type)
    );

    storage.pendingOperations.push(pendingOperation);
    this.saveStorage(storage);
  }

  /**
   * Get all pending operations for a user
   */
  static getPendingOperations(userId: string): PendingCalendarOperation[] {
    const storage = this.getStorage();
    return storage.pendingOperations.filter(op => op.userId === userId);
  }

  /**
   * Get all pending operations (for admin/sync purposes)
   */
  static getAllPendingOperations(): PendingCalendarOperation[] {
    const storage = this.getStorage();
    return storage.pendingOperations;
  }

  /**
   * Mark an operation as completed and remove it from pending
   */
  static markOperationCompleted(operationId: string): void {
    const storage = this.getStorage();
    storage.pendingOperations = storage.pendingOperations.filter(op => op.id !== operationId);
    this.saveStorage(storage);
  }

  /**
   * Mark an operation as failed and increment retry count
   */
  static markOperationFailed(operationId: string, error: string): boolean {
    const storage = this.getStorage();
    const operation = storage.pendingOperations.find(op => op.id === operationId);
    
    if (!operation) {
      return false;
    }

    operation.retryCount++;
    operation.lastError = error;

    // If max retries exceeded, move to error log and remove from pending
    if (operation.retryCount >= this.MAX_RETRY_COUNT) {
      storage.syncErrors.push({
        operation: { ...operation },
        error,
        timestamp: new Date()
      });
      
      storage.pendingOperations = storage.pendingOperations.filter(op => op.id !== operationId);
      
      // Keep only last 100 errors to prevent storage bloat
      if (storage.syncErrors.length > 100) {
        storage.syncErrors = storage.syncErrors.slice(-100);
      }
    }

    this.saveStorage(storage);
    return operation.retryCount < this.MAX_RETRY_COUNT;
  }

  /**
   * Get retry delay for an operation based on retry count
   */
  static getRetryDelay(retryCount: number): number {
    return this.RETRY_DELAY_BASE * Math.pow(2, retryCount); // Exponential backoff
  }

  /**
   * Get operations ready for retry (past their retry delay)
   */
  static getOperationsReadyForRetry(): PendingCalendarOperation[] {
    const storage = this.getStorage();
    const now = new Date();
    
    return storage.pendingOperations.filter(operation => {
      if (operation.retryCount === 0) return true; // First attempt
      
      const retryDelay = this.getRetryDelay(operation.retryCount);
      const nextRetryTime = new Date(operation.timestamp.getTime() + retryDelay);
      
      return now >= nextRetryTime;
    });
  }

  /**
   * Get sync status for a user
   */
  static getSyncStatus(userId: string): {
    pendingCount: number;
    errorCount: number;
    lastSyncAttempt?: Date;
    recentErrors: Array<{ error: string; timestamp: Date; taskId: string }>;
  } {
    const storage = this.getStorage();
    const userPending = storage.pendingOperations.filter(op => op.userId === userId);
    const userErrors = storage.syncErrors.filter(op => op.operation.userId === userId);
    
    return {
      pendingCount: userPending.length,
      errorCount: userErrors.length,
      lastSyncAttempt: storage.lastSyncAttempt,
      recentErrors: userErrors.slice(-5).map(err => ({
        error: err.error,
        timestamp: err.timestamp,
        taskId: err.operation.taskId
      }))
    };
  }

  /**
   * Update last sync attempt timestamp
   */
  static updateLastSyncAttempt(): void {
    const storage = this.getStorage();
    storage.lastSyncAttempt = new Date();
    this.saveStorage(storage);
  }

  /**
   * Clear all pending operations for a user (use with caution)
   */
  static clearPendingOperations(userId: string): void {
    const storage = this.getStorage();
    storage.pendingOperations = storage.pendingOperations.filter(op => op.userId !== userId);
    this.saveStorage(storage);
  }

  /**
   * Clear old error logs (older than 30 days)
   */
  static clearOldErrors(): void {
    const storage = this.getStorage();
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    
    storage.syncErrors = storage.syncErrors.filter(err => err.timestamp > thirtyDaysAgo);
    this.saveStorage(storage);
  }

  /**
   * Get storage from in-memory store or initialize empty storage
   */
  private static getStorage(): OfflineCalendarStorage {
    return NodeOfflineStorage.getStorage();
  }

  /**
   * Save storage to in-memory store
   */
  private static saveStorage(storage: OfflineCalendarStorage): void {
    NodeOfflineStorage.saveStorage(storage);
  }

  /**
   * Generate a unique ID for operations
   */
  private static generateId(): string {
    return `op_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }
}

/**
 * In-memory storage for Node.js environment (since localStorage is not available)
 * In production, this should be replaced with a proper database or file storage
 */
class NodeOfflineStorage {
  private static storage: OfflineCalendarStorage = {
    pendingOperations: [],
    syncErrors: []
  };

  static getStorage(): OfflineCalendarStorage {
    return this.storage;
  }

  static saveStorage(storage: OfflineCalendarStorage): void {
    this.storage = storage;
  }
}

// Note: In production, this should be replaced with a proper database or file storage