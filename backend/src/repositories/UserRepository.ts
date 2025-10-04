import { supabase } from '../config/supabase';
import { User, CalendarIntegration, UserPreferences } from '../types';
import { Database } from '../types/database';

type SupabaseUserProfile = Database['public']['Tables']['user_profiles']['Row'];
type SupabaseUserProfileInsert = Database['public']['Tables']['user_profiles']['Insert'];
type SupabaseUserProfileUpdate = Database['public']['Tables']['user_profiles']['Update'];
type SupabaseCalendarIntegration = Database['public']['Tables']['calendar_integrations']['Row'];
type SupabaseCalendarIntegrationInsert = Database['public']['Tables']['calendar_integrations']['Insert'];

// Helper function to convert Supabase user profile to User type
const convertSupabaseUserToUser = async (supabaseUser: SupabaseUserProfile): Promise<User> => {
  // Get calendar integrations for this user
  const { data: integrations } = await supabase
    .from('calendar_integrations')
    .select('*')
    .eq('user_id', supabaseUser.id);

  const calendarIntegrations: CalendarIntegration[] = (integrations || []).map(integration => ({
    provider: integration.provider,
    accessToken: integration.access_token || '',
    refreshToken: integration.refresh_token || '',
    expiresAt: integration.expires_at ? new Date(integration.expires_at) : new Date()
  }));

  const preferences: UserPreferences = supabaseUser.preferences 
    ? supabaseUser.preferences as any
    : {
        defaultUrgencyLevel: 'radar',
        reminderFrequency: 'medium',
        catAnimationEnabled: true
      };

  return {
    id: supabaseUser.id,
    email: supabaseUser.email || '',
    name: supabaseUser.name || '',
    calendarIntegrations,
    preferences,
    createdAt: new Date(supabaseUser.created_at)
  };
};

export class UserRepository {
  // Create a new user profile (called after Supabase auth signup)
  async create(userData: Omit<User, 'id' | 'createdAt'>, userId: string): Promise<User> {
    try {
      const insertData: SupabaseUserProfileInsert = {
        id: userId, // This should be the Supabase auth user ID
        email: userData.email,
        name: userData.name,
        preferences: userData.preferences as any
      };

      const { data, error } = await supabase
        .from('user_profiles')
        .insert(insertData)
        .select()
        .single();

      if (error) throw error;
      return convertSupabaseUserToUser(data);
    } catch (error) {
      throw new Error(`Failed to create user profile: ${error}`);
    }
  }

  // Find user by ID
  async findById(id: string): Promise<User | null> {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', id)
        .single();

      if (error) {
        if (error.code === 'PGRST116') return null; // Not found
        throw error;
      }

      return convertSupabaseUserToUser(data);
    } catch (error) {
      throw new Error(`Failed to find user by ID: ${error}`);
    }
  }

  // Find user by email
  async findByEmail(email: string): Promise<User | null> {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('email', email.toLowerCase())
        .single();

      if (error) {
        if (error.code === 'PGRST116') return null; // Not found
        throw error;
      }

      return convertSupabaseUserToUser(data);
    } catch (error) {
      throw new Error(`Failed to find user by email: ${error}`);
    }
  }

  // Update user
  async update(id: string, updateData: Partial<Omit<User, 'id' | 'createdAt'>>): Promise<User | null> {
    try {
      const supabaseUpdate: SupabaseUserProfileUpdate = {};

      if (updateData.email !== undefined) supabaseUpdate.email = updateData.email;
      if (updateData.name !== undefined) supabaseUpdate.name = updateData.name;
      if (updateData.preferences !== undefined) supabaseUpdate.preferences = updateData.preferences as any;

      const { data, error } = await supabase
        .from('user_profiles')
        .update(supabaseUpdate)
        .eq('id', id)
        .select()
        .single();

      if (error) {
        if (error.code === 'PGRST116') return null;
        throw error;
      }

      return convertSupabaseUserToUser(data);
    } catch (error) {
      throw new Error(`Failed to update user: ${error}`);
    }
  }

  // Delete user
  async delete(id: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('user_profiles')
        .delete()
        .eq('id', id);

      if (error) throw error;
      return true;
    } catch (error) {
      throw new Error(`Failed to delete user: ${error}`);
    }
  }

  // Add calendar integration
  async addCalendarIntegration(userId: string, integration: CalendarIntegration): Promise<User | null> {
    try {
      const insertData: SupabaseCalendarIntegrationInsert = {
        user_id: userId,
        provider: integration.provider,
        access_token: integration.accessToken,
        refresh_token: integration.refreshToken,
        expires_at: integration.expiresAt.toISOString()
      };

      const { error } = await supabase
        .from('calendar_integrations')
        .insert(insertData);

      if (error) throw error;

      // Return updated user
      return this.findById(userId);
    } catch (error) {
      throw new Error(`Failed to add calendar integration: ${error}`);
    }
  }

  // Remove calendar integration
  async removeCalendarIntegration(userId: string, provider: string): Promise<User | null> {
    try {
      const { error } = await supabase
        .from('calendar_integrations')
        .delete()
        .eq('user_id', userId)
        .eq('provider', provider);

      if (error) throw error;

      // Return updated user
      return this.findById(userId);
    } catch (error) {
      throw new Error(`Failed to remove calendar integration: ${error}`);
    }
  }

  // Update user preferences
  async updatePreferences(userId: string, preferences: Partial<UserPreferences>): Promise<User | null> {
    try {
      // Get current preferences
      const currentUser = await this.findById(userId);
      if (!currentUser) return null;

      const updatedPreferences = {
        ...currentUser.preferences,
        ...preferences
      };

      const { data, error } = await supabase
        .from('user_profiles')
        .update({ preferences: updatedPreferences as any })
        .eq('id', userId)
        .select()
        .single();

      if (error) throw error;
      return convertSupabaseUserToUser(data);
    } catch (error) {
      throw new Error(`Failed to update user preferences: ${error}`);
    }
  }

  // Check if user exists
  async exists(id: string): Promise<boolean> {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('id')
        .eq('id', id)
        .single();

      if (error) {
        if (error.code === 'PGRST116') return false;
        throw error;
      }

      return !!data;
    } catch (error) {
      throw new Error(`Failed to check if user exists: ${error}`);
    }
  }

  // Get all users (admin function)
  async findAll(limit: number = 50, skip: number = 0): Promise<User[]> {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .order('created_at', { ascending: false })
        .range(skip, skip + limit - 1);

      if (error) throw error;

      const users = await Promise.all(
        data.map(userProfile => convertSupabaseUserToUser(userProfile))
      );

      return users;
    } catch (error) {
      throw new Error(`Failed to find all users: ${error}`);
    }
  }

  // Get calendar integration by provider
  async getCalendarIntegration(userId: string, provider: string): Promise<CalendarIntegration | null> {
    try {
      const { data, error } = await supabase
        .from('calendar_integrations')
        .select('*')
        .eq('user_id', userId)
        .eq('provider', provider)
        .single();

      if (error) {
        if (error.code === 'PGRST116') return null;
        throw error;
      }

      return {
        provider: data.provider,
        accessToken: data.access_token || '',
        refreshToken: data.refresh_token || '',
        expiresAt: data.expires_at ? new Date(data.expires_at) : new Date()
      };
    } catch (error) {
      throw new Error(`Failed to get calendar integration: ${error}`);
    }
  }

  // Update calendar integration tokens
  async updateCalendarIntegration(userId: string, provider: string, tokens: {
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: Date;
  }): Promise<boolean> {
    try {
      const updateData: any = {};
      if (tokens.accessToken !== undefined) updateData.access_token = tokens.accessToken;
      if (tokens.refreshToken !== undefined) updateData.refresh_token = tokens.refreshToken;
      if (tokens.expiresAt !== undefined) updateData.expires_at = tokens.expiresAt.toISOString();

      const { error } = await supabase
        .from('calendar_integrations')
        .update(updateData)
        .eq('user_id', userId)
        .eq('provider', provider);

      if (error) throw error;
      return true;
    } catch (error) {
      throw new Error(`Failed to update calendar integration: ${error}`);
    }
  }
}