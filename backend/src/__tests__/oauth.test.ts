import request from 'supertest';
import express from 'express';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import authRoutes from '../routes/auth';
import oauthRoutes from '../routes/oauth';
import { UserModel } from '../models/User';

const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/oauth', oauthRoutes);

describe('OAuth API', () => {
  let mongoServer: MongoMemoryServer;
  let accessToken: string;
  let userId: string;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const mongoUri = mongoServer.getUri();
    await mongoose.connect(mongoUri);

    // Set up environment variables for testing
    process.env.GOOGLE_CLIENT_ID = 'test-client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
    process.env.GOOGLE_REDIRECT_URI = 'http://localhost:3000/auth/google/callback';
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  beforeEach(async () => {
    await UserModel.deleteMany({});

    // Create and authenticate a test user
    const userData = {
      email: 'test@example.com',
      password: 'password123',
      name: 'Test User'
    };

    const response = await request(app)
      .post('/api/auth/register')
      .send(userData);

    accessToken = response.body.tokens.accessToken;
    userId = response.body.user.id;
  });

  describe('GET /api/oauth/google/initiate', () => {
    it('should initiate Google OAuth flow for authenticated user', async () => {
      const response = await request(app)
        .get('/api/oauth/google/initiate')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.authUrl).toBeDefined();
      expect(response.body.authUrl).toContain('accounts.google.com');
      expect(response.body.authUrl).toContain('scope=');
      expect(response.body.authUrl).toContain('calendar');
      expect(response.body.message).toBe('Redirect user to this URL to authorize calendar access');
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .get('/api/oauth/google/initiate')
        .expect(401);

      expect(response.body.error.code).toBe('MISSING_TOKEN');
    });

    it('should reject invalid token', async () => {
      const response = await request(app)
        .get('/api/oauth/google/initiate')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      expect(response.body.error.code).toBe('INVALID_TOKEN');
    });
  });

  describe('GET /api/oauth/integrations', () => {
    it('should return empty integrations for new user', async () => {
      const response = await request(app)
        .get('/api/oauth/integrations')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.integrations).toEqual([]);
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .get('/api/oauth/integrations')
        .expect(401);

      expect(response.body.error.code).toBe('MISSING_TOKEN');
    });
  });

  describe('DELETE /api/oauth/integrations/:provider', () => {
    beforeEach(async () => {
      // Add a mock Google integration to the user
      const user = await UserModel.findById(userId);
      if (user) {
        user.calendarIntegrations.push({
          provider: 'google',
          accessToken: 'mock-access-token',
          refreshToken: 'mock-refresh-token',
          expiresAt: new Date(Date.now() + 3600000) // 1 hour from now
        });
        await user.save();
      }
    });

    it('should remove existing calendar integration', async () => {
      const response = await request(app)
        .delete('/api/oauth/integrations/google')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.message).toBe('google calendar integration removed successfully');

      // Verify integration was removed
      const user = await UserModel.findById(userId);
      expect(user?.calendarIntegrations).toHaveLength(0);
    });

    it('should return 404 for non-existent integration', async () => {
      // First remove the integration
      await request(app)
        .delete('/api/oauth/integrations/google')
        .set('Authorization', `Bearer ${accessToken}`);

      // Try to remove again
      const response = await request(app)
        .delete('/api/oauth/integrations/google')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(404);

      expect(response.body.error.code).toBe('INTEGRATION_NOT_FOUND');
    });

    it('should validate provider parameter', async () => {
      const response = await request(app)
        .delete('/api/oauth/integrations/invalid-provider')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);

      expect(response.body.error.code).toBe('INVALID_PROVIDER');
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .delete('/api/oauth/integrations/google')
        .expect(401);

      expect(response.body.error.code).toBe('MISSING_TOKEN');
    });
  });

  describe('GET /api/oauth/google/callback', () => {
    it('should handle missing parameters', async () => {
      const response = await request(app)
        .get('/api/oauth/google/callback')
        .expect(400);

      expect(response.body.error.code).toBe('MISSING_PARAMETERS');
    });

    it('should handle OAuth error', async () => {
      const response = await request(app)
        .get('/api/oauth/google/callback?error=access_denied&state=test-user-id')
        .expect(400);

      expect(response.body.error.code).toBe('OAUTH_ERROR');
      expect(response.body.error.message).toContain('access_denied');
    });

    it('should handle invalid user ID in state', async () => {
      const response = await request(app)
        .get('/api/oauth/google/callback?code=test-code&state=invalid-user-id')
        .expect(404);

      expect(response.body.error.code).toBe('USER_NOT_FOUND');
    });

    // Note: Testing the full OAuth callback flow would require mocking Google's OAuth service
    // which is complex and beyond the scope of this basic test suite
  });
});