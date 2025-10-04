import { Request, Response } from 'express';
import { google } from 'googleapis';
import { UserRepository } from '../repositories/UserRepository';
import { CalendarIntegration } from '../types';
import { ErrorCodes } from '../types/errors';

export class OAuthController {
  private static userRepository = new UserRepository();

  /**
   * Initiate Google OAuth flow
   */
  static async initiateGoogleAuth(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
            timestamp: new Date()
          }
        });
        return;
      }

      const oauth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/auth/google/callback'
      );

      const scopes = [
        'https://www.googleapis.com/auth/calendar',
        'https://www.googleapis.com/auth/calendar.events'
      ];

      const authUrl = oauth2Client.generateAuthUrl({
        access_type: 'offline',
        scope: scopes,
        prompt: 'consent',
        state: req.user.userId // Pass user ID in state for callback
      });

      res.json({
        authUrl,
        message: 'Redirect user to this URL to authorize calendar access',
        timestamp: new Date()
      });

    } catch (error) {
      console.error('Failed to initiate Google OAuth:', error);
      res.status(500).json({
        error: {
          code: 'OAUTH_INIT_ERROR',
          message: 'Failed to initiate OAuth flow',
          timestamp: new Date()
        }
      });
    }
  }

  /**
   * Handle Google OAuth callback
   */
  static async handleGoogleCallback(req: Request, res: Response): Promise<void> {
    try {
      const { code, state, error } = req.query;

      if (error) {
        res.status(400).json({
          error: {
            code: 'OAUTH_ERROR',
            message: `OAuth error: ${error}`,
            timestamp: new Date()
          }
        });
        return;
      }

      if (!code || !state) {
        res.status(400).json({
          error: {
            code: 'MISSING_PARAMETERS',
            message: 'Missing authorization code or state parameter',
            timestamp: new Date()
          }
        });
        return;
      }

      const userId = state as string;

      // Find the user
      const user = await OAuthController.userRepository.findById(userId);
      if (!user) {
        res.status(404).json({
          error: {
            code: 'USER_NOT_FOUND',
            message: 'User not found',
            timestamp: new Date()
          }
        });
        return;
      }

      // Exchange authorization code for tokens
      const oauth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/auth/google/callback'
      );

      const { tokens } = await oauth2Client.getToken(code as string);

      if (!tokens.access_token || !tokens.refresh_token || !tokens.expiry_date) {
        res.status(400).json({
          error: {
            code: 'INVALID_TOKENS',
            message: 'Failed to obtain valid tokens from Google',
            timestamp: new Date()
          }
        });
        return;
      }

      // Create calendar integration object
      const calendarIntegration: CalendarIntegration = {
        provider: 'google',
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt: new Date(tokens.expiry_date)
      };

      // Remove existing Google integration if it exists
      const updatedIntegrations = user.calendarIntegrations.filter(
        (integration: CalendarIntegration) => integration.provider !== 'google'
      );

      // Add new integration
      updatedIntegrations.push(calendarIntegration);

      // Update user with new integrations
      await OAuthController.userRepository.update(userId, {
        calendarIntegrations: updatedIntegrations
      });

      res.json({
        message: 'Google Calendar integration successful',
        integration: {
          provider: 'google',
          expiresAt: calendarIntegration.expiresAt
        },
        timestamp: new Date()
      });

    } catch (error) {
      console.error('Failed to handle Google OAuth callback:', error);
      res.status(500).json({
        error: {
          code: 'OAUTH_CALLBACK_ERROR',
          message: 'Failed to process OAuth callback',
          timestamp: new Date()
        }
      });
    }
  }

  /**
   * Get user's calendar integrations
   */
  static async getCalendarIntegrations(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
            timestamp: new Date()
          }
        });
        return;
      }

      const user = await OAuthController.userRepository.findById(req.user.userId);
      if (!user) {
        res.status(404).json({
          error: {
            code: 'USER_NOT_FOUND',
            message: 'User not found',
            timestamp: new Date()
          }
        });
        return;
      }

      // Return integrations without sensitive tokens
      const integrations = user.calendarIntegrations.map((integration: CalendarIntegration) => ({
        provider: integration.provider,
        expiresAt: integration.expiresAt,
        isExpired: new Date() >= integration.expiresAt
      }));

      res.json({
        integrations,
        timestamp: new Date()
      });

    } catch (error) {
      console.error('Failed to get calendar integrations:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to get calendar integrations',
          timestamp: new Date()
        }
      });
    }
  }

  /**
   * Remove a calendar integration
   */
  static async removeCalendarIntegration(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
            timestamp: new Date()
          }
        });
        return;
      }

      const { provider } = req.params;

      if (!['google', 'outlook', 'apple'].includes(provider)) {
        res.status(400).json({
          error: {
            code: 'INVALID_PROVIDER',
            message: 'Invalid calendar provider',
            timestamp: new Date()
          }
        });
        return;
      }

      const user = await OAuthController.userRepository.findById(req.user.userId);
      if (!user) {
        res.status(404).json({
          error: {
            code: 'USER_NOT_FOUND',
            message: 'User not found',
            timestamp: new Date()
          }
        });
        return;
      }

      // Remove the integration
      const initialLength = user.calendarIntegrations.length;
      const updatedIntegrations = user.calendarIntegrations.filter(
        (integration: CalendarIntegration) => integration.provider !== provider
      );

      if (updatedIntegrations.length === initialLength) {
        res.status(404).json({
          error: {
            code: 'INTEGRATION_NOT_FOUND',
            message: `No ${provider} calendar integration found`,
            timestamp: new Date()
          }
        });
        return;
      }

      // Update user with filtered integrations
      await OAuthController.userRepository.update(req.user.userId, {
        calendarIntegrations: updatedIntegrations
      });

      res.json({
        message: `${provider} calendar integration removed successfully`,
        timestamp: new Date()
      });

    } catch (error) {
      console.error('Failed to remove calendar integration:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to remove calendar integration',
          timestamp: new Date()
        }
      });
    }
  }

  /**
   * Test a calendar integration
   */
  static async testCalendarIntegration(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
            timestamp: new Date()
          }
        });
        return;
      }

      const { provider } = req.params;

      if (!['google', 'outlook', 'apple'].includes(provider)) {
        res.status(400).json({
          error: {
            code: 'INVALID_PROVIDER',
            message: 'Invalid calendar provider',
            timestamp: new Date()
          }
        });
        return;
      }

      const { CalendarIntegrationService } = await import('../services/CalendarIntegrationService');

      const isWorking = await CalendarIntegrationService.testIntegration(
        req.user.userId,
        provider as 'google' | 'outlook' | 'apple'
      );

      res.json({
        provider,
        isWorking,
        message: isWorking
          ? `${provider} calendar integration is working correctly`
          : `${provider} calendar integration test failed`,
        timestamp: new Date()
      });

    } catch (error) {
      console.error('Failed to test calendar integration:', error);
      res.status(500).json({
        error: {
          code: 'INTEGRATION_TEST_ERROR',
          message: error instanceof Error ? error.message : 'Failed to test calendar integration',
          timestamp: new Date()
        }
      });
    }
  }
}