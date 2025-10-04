import { Router } from 'express';
import { CalendarSyncController } from '../controllers/CalendarSyncController';
import { authenticateToken } from '../middleware/auth';

const router = Router();
const calendarSyncController = new CalendarSyncController();

// All routes require authentication
router.use(authenticateToken);

/**
 * @route GET /api/calendar-sync/status
 * @desc Get calendar sync status for the authenticated user
 * @access Private
 */
router.get('/status', calendarSyncController.getSyncStatus);

/**
 * @route POST /api/calendar-sync/sync-all
 * @desc Manually sync all tasks with calendar
 * @access Private
 */
router.post('/sync-all', calendarSyncController.syncAllTasks);

/**
 * @route GET /api/calendar-sync/test/:provider
 * @desc Test calendar integration for a specific provider
 * @access Private
 */
router.get('/test/:provider', calendarSyncController.testIntegration);

/**
 * @route POST /api/calendar-sync/resync/:taskId
 * @desc Force resync a specific task with calendar
 * @access Private
 */
router.post('/resync/:taskId', calendarSyncController.resyncTask);

/**
 * @route POST /api/calendar-sync/process-pending
 * @desc Process pending offline operations
 * @access Private
 */
router.post('/process-pending', calendarSyncController.processPendingOperations);

/**
 * @route GET /api/calendar-sync/notifications
 * @desc Get sync notifications for the user
 * @access Private
 */
router.get('/notifications', calendarSyncController.getNotifications);

/**
 * @route DELETE /api/calendar-sync/notifications
 * @desc Clear sync notifications for the user
 * @access Private
 */
router.delete('/notifications', calendarSyncController.clearNotifications);

/**
 * @route GET /api/calendar-sync/pending-operations
 * @desc Get pending operations for the user
 * @access Private
 */
router.get('/pending-operations', calendarSyncController.getPendingOperations);

/**
 * @route DELETE /api/calendar-sync/pending-operations
 * @desc Clear pending operations for the user
 * @access Private
 */
router.delete('/pending-operations', calendarSyncController.clearPendingOperations);

/**
 * @route DELETE /api/calendar-sync/offline-data
 * @desc Clear all offline data for the user
 * @access Private
 */
router.delete('/offline-data', calendarSyncController.clearOfflineData);

export default router;