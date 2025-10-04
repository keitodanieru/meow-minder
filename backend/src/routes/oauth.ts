import { Router } from 'express';
import { OAuthController } from '../controllers/OAuthController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// All OAuth routes require authentication
router.use(authenticateToken);

// Google Calendar OAuth routes
router.get('/google/initiate', OAuthController.initiateGoogleAuth);
router.get('/google/callback', OAuthController.handleGoogleCallback);

// Calendar integration management
router.get('/integrations', OAuthController.getCalendarIntegrations);
router.delete('/integrations/:provider', OAuthController.removeCalendarIntegration);
router.post('/integrations/:provider/test', OAuthController.testCalendarIntegration);

export default router;