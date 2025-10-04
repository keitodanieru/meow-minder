import { Request, Response } from 'express';
import { UserModel } from '../models/User';
import { generateTokenPair, verifyRefreshToken, JWTPayload } from '../utils/jwt';
import { 
  validateData, 
  userRegistrationSchema, 
  userLoginSchema, 
  refreshTokenSchema,
  UserRegistrationRequest,
  UserLoginRequest,
  RefreshTokenRequest
} from '../validation/schemas';

export class AuthController {
  /**
   * Register a new user
   */
  static async register(req: Request, res: Response): Promise<void> {
    try {
      // Validate request data
      const { value: userData, error } = validateData<UserRegistrationRequest>(userRegistrationSchema, req.body);
      
      if (error) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid registration data',
            details: error.details.map(detail => ({
              field: detail.path.join('.'),
              message: detail.message
            })),
            timestamp: new Date()
          }
        });
        return;
      }

      // Check if user already exists
      const existingUser = await UserModel.findOne({ email: userData.email });
      if (existingUser) {
        res.status(409).json({
          error: {
            code: 'USER_EXISTS',
            message: 'User with this email already exists',
            timestamp: new Date()
          }
        });
        return;
      }

      // Create new user
      const user = new UserModel({
        email: userData.email,
        password: userData.password,
        name: userData.name,
        preferences: {
          defaultUrgencyLevel: 'radar',
          reminderFrequency: 'medium',
          catAnimationEnabled: true
        }
      });

      await user.save();

      // Generate tokens
      const tokenPayload: JWTPayload = {
        userId: user._id.toString(),
        email: user.email
      };
      const tokens = generateTokenPair(tokenPayload);

      // Return user data and tokens (excluding password)
      const userResponse = user.toJSON();
      delete (userResponse as any).password;

      res.status(201).json({
        message: 'User registered successfully',
        user: userResponse,
        tokens,
        timestamp: new Date()
      });

    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to register user',
          timestamp: new Date()
        }
      });
    }
  }

  /**
   * Login user
   */
  static async login(req: Request, res: Response): Promise<void> {
    try {
      // Validate request data
      const { value: loginData, error } = validateData<UserLoginRequest>(userLoginSchema, req.body);
      
      if (error) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid login data',
            details: error.details.map(detail => ({
              field: detail.path.join('.'),
              message: detail.message
            })),
            timestamp: new Date()
          }
        });
        return;
      }

      // Find user by email
      const user = await UserModel.findOne({ email: loginData.email });
      if (!user) {
        res.status(401).json({
          error: {
            code: 'INVALID_CREDENTIALS',
            message: 'Invalid email or password',
            timestamp: new Date()
          }
        });
        return;
      }

      // Check password
      const isPasswordValid = await user.comparePassword(loginData.password);
      if (!isPasswordValid) {
        res.status(401).json({
          error: {
            code: 'INVALID_CREDENTIALS',
            message: 'Invalid email or password',
            timestamp: new Date()
          }
        });
        return;
      }

      // Generate tokens
      const tokenPayload: JWTPayload = {
        userId: user._id.toString(),
        email: user.email
      };
      const tokens = generateTokenPair(tokenPayload);

      // Return user data and tokens (excluding password)
      const userResponse = user.toJSON();
      delete (userResponse as any).password;

      res.json({
        message: 'Login successful',
        user: userResponse,
        tokens,
        timestamp: new Date()
      });

    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to login',
          timestamp: new Date()
        }
      });
    }
  }

  /**
   * Refresh access token
   */
  static async refreshToken(req: Request, res: Response): Promise<void> {
    try {
      // Validate request data
      const { value: tokenData, error } = validateData<RefreshTokenRequest>(refreshTokenSchema, req.body);
      
      if (error) {
        res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Refresh token is required',
            timestamp: new Date()
          }
        });
        return;
      }

      // Verify refresh token
      const decoded = verifyRefreshToken(tokenData.refreshToken);

      // Check if user still exists
      const user = await UserModel.findById(decoded.userId);
      if (!user) {
        res.status(401).json({
          error: {
            code: 'USER_NOT_FOUND',
            message: 'User associated with token no longer exists',
            timestamp: new Date()
          }
        });
        return;
      }

      // Generate new tokens
      const tokenPayload: JWTPayload = {
        userId: user._id.toString(),
        email: user.email
      };
      const tokens = generateTokenPair(tokenPayload);

      res.json({
        message: 'Token refreshed successfully',
        tokens,
        timestamp: new Date()
      });

    } catch (error) {
      console.error('Token refresh error:', error);
      res.status(401).json({
        error: {
          code: 'INVALID_REFRESH_TOKEN',
          message: error instanceof Error ? error.message : 'Invalid refresh token',
          timestamp: new Date()
        }
      });
    }
  }

  /**
   * Logout user (client-side token removal)
   */
  static async logout(req: Request, res: Response): Promise<void> {
    // For JWT tokens, logout is typically handled client-side by removing tokens
    // This endpoint exists for consistency and potential future token blacklisting
    res.json({
      message: 'Logout successful. Please remove tokens from client storage.',
      timestamp: new Date()
    });
  }

  /**
   * Get current user profile
   */
  static async getProfile(req: Request, res: Response): Promise<void> {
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

      const user = await UserModel.findById(req.user.userId);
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

      // Return user data (excluding password)
      const userResponse = user.toJSON();
      delete (userResponse as any).password;

      res.json({
        user: userResponse,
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
}