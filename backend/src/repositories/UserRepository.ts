import { UserModel, UserDocument } from '../models/User';
import { User, CalendarIntegration, UserPreferences } from '../types';

export class UserRepository {
  // Create a new user
  async create(userData: Omit<User, 'id' | 'createdAt'>): Promise<UserDocument> {
    try {
      const user = new UserModel(userData);
      return await user.save();
    } catch (error) {
      throw new Error(`Failed to create user: ${error}`);
    }
  }

  // Find user by ID
  async findById(id: string): Promise<UserDocument | null> {
    try {
      return await UserModel.findById(id);
    } catch (error) {
      throw new Error(`Failed to find user by ID: ${error}`);
    }
  }

  // Find user by email
  async findByEmail(email: string): Promise<UserDocument | null> {
    try {
      return await UserModel.findOne({ email: email.toLowerCase() });
    } catch (error) {
      throw new Error(`Failed to find user by email: ${error}`);
    }
  }

  // Update user
  async update(id: string, updateData: Partial<Omit<User, 'id' | 'createdAt'>>): Promise<UserDocument | null> {
    try {
      return await UserModel.findByIdAndUpdate(
        id,
        { $set: updateData },
        { new: true, runValidators: true }
      );
    } catch (error) {
      throw new Error(`Failed to update user: ${error}`);
    }
  }

  // Delete user
  async delete(id: string): Promise<boolean> {
    try {
      const result = await UserModel.findByIdAndDelete(id);
      return result !== null;
    } catch (error) {
      throw new Error(`Failed to delete user: ${error}`);
    }
  }

  // Add calendar integration
  async addCalendarIntegration(userId: string, integration: CalendarIntegration): Promise<UserDocument | null> {
    try {
      return await UserModel.findByIdAndUpdate(
        userId,
        { $push: { calendarIntegrations: integration } },
        { new: true, runValidators: true }
      );
    } catch (error) {
      throw new Error(`Failed to add calendar integration: ${error}`);
    }
  }

  // Remove calendar integration
  async removeCalendarIntegration(userId: string, provider: string): Promise<UserDocument | null> {
    try {
      return await UserModel.findByIdAndUpdate(
        userId,
        { $pull: { calendarIntegrations: { provider } } },
        { new: true }
      );
    } catch (error) {
      throw new Error(`Failed to remove calendar integration: ${error}`);
    }
  }

  // Update user preferences
  async updatePreferences(userId: string, preferences: Partial<UserPreferences>): Promise<UserDocument | null> {
    try {
      return await UserModel.findByIdAndUpdate(
        userId,
        { $set: { preferences } },
        { new: true, runValidators: true }
      );
    } catch (error) {
      throw new Error(`Failed to update user preferences: ${error}`);
    }
  }

  // Check if user exists
  async exists(id: string): Promise<boolean> {
    try {
      const count = await UserModel.countDocuments({ _id: id });
      return count > 0;
    } catch (error) {
      throw new Error(`Failed to check if user exists: ${error}`);
    }
  }

  // Get all users (admin function)
  async findAll(limit: number = 50, skip: number = 0): Promise<UserDocument[]> {
    try {
      return await UserModel.find()
        .limit(limit)
        .skip(skip)
        .sort({ createdAt: -1 });
    } catch (error) {
      throw new Error(`Failed to find all users: ${error}`);
    }
  }
}