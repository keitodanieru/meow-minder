import { Request, Response } from 'express';
import { UserRepository } from '../repositories/UserRepository';
import { verifySupabaseToken } from '../config/supabase';
import { ErrorCodes } from '../types/errors';

export class AuthController {
  private static userRepository = new UserRepository();

  /**
   * Get current user profile
   * Note: Authentication is handled by Supabase on the frontend
   */
  static async getProfile(req: Request, res: Response): Promise<void> {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication token required',
            timestamp: new Date()
          }
        });
        return;
      }

      const token = authHeader.substring(7);
      
      // Verify Supabase token
      const supabaseUser = await verifySupabaseToken(token);
      
      if (!supabaseUser) {
        res.status(401).json({
          error: {
            code: 'INVALID_TOKEN',
            message: 'Invalid authentication token',
            timestamp: new Date()
          }
        });
        return;
      }

      // Get or create user profile
      let user = await AuthController.userRepository.findById(supabaseUser.id);
      
      if (!user) {
        // Create user profile if it doesn't exist
        user = await AuthController.userRepository.create({
          email: supabaseUser.email || '',
          name: supabaseUser.user_metadata?.name || supabaseUser.email || '',
          calendarIntegrations: [],
          preferences: {
            defaultUrgencyLevel: 'radar',
            reminderFrequency: 'medium',
            catAnimationEnabled: true
          }
        }, supabaseUser.id);
      }

      res.json({
        user,
        timestamp: new Date()
      });

    } catch (error) {
      console.error('Get profile error:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to get user profile',
          timestamp: new Date()
        }
      });
    }
  }

  /**
   * Update user profile
   */
  static async updateProfile(req: Request, res: Response): Promise<void> {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication token required',
            timestamp: new Date()
          }
        });
        return;
      }

      const token = authHeader.substring(7);
      const supabaseUser = await verifySupabaseToken(token);
      
      if (!supabaseUser) {
        res.status(401).json({
          error: {
            code: 'INVALID_TOKEN',
            message: 'Invalid authentication token',
            timestamp: new Date()
          }
        });
        return;
      }

      const { name, preferences } = req.body;
      
      const updatedUser = await AuthController.userRepository.update(supabaseUser.id, {
        name,
        preferences
      });

      if (!updatedUser) {
        res.status(404).json({
          error: {
            code: 'USER_NOT_FOUND',
            message: 'User profile not found',
            timestamp: new Date()
          }
        });
        return;
      }

      res.json({
        user: updatedUser,
        message: 'Profile updated successfully',
        timestamp: new Date()
      });

    } catch (error) {
      console.error('Update profile error:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to update user profile',
          timestamp: new Date()
        }
      });
    }
  }

  /**
   * Health check endpoint
   */
  static async healthCheck(req: Request, res: Response): Promise<void> {
    res.json({
      message: 'Auth service is running with Supabase',
      status: 'healthy',
      timestamp: new Date()
    });
  }
}