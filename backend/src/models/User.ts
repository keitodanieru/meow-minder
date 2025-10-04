import mongoose, { Document, Schema } from 'mongoose';
import bcrypt from 'bcryptjs';
import { User, CalendarIntegration, UserPreferences } from '../types';

// Extend the User interface to include MongoDB document properties and authentication methods
export interface UserDocument extends Omit<User, 'id'>, Document {
  _id: mongoose.Types.ObjectId;
  password: string;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

// Calendar Integration Schema
const calendarIntegrationSchema = new Schema<CalendarIntegration>({
  provider: {
    type: String,
    enum: ['google', 'outlook', 'apple'],
    required: true
  },
  accessToken: {
    type: String,
    required: true
  },
  refreshToken: {
    type: String,
    required: true
  },
  expiresAt: {
    type: Date,
    required: true
  }
}, { _id: false });

// User Preferences Schema
const userPreferencesSchema = new Schema<UserPreferences>({
  defaultUrgencyLevel: {
    type: String,
    enum: ['catnap', 'radar', 'staredown', 'codered'],
    default: 'radar'
  },
  reminderFrequency: {
    type: String,
    enum: ['high', 'medium', 'low'],
    default: 'medium'
  },
  catAnimationEnabled: {
    type: Boolean,
    default: true
  }
}, { _id: false });

// User Schema
const userSchema = new Schema<UserDocument>({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 100
  },
  calendarIntegrations: {
    type: [calendarIntegrationSchema],
    default: []
  },
  preferences: {
    type: userPreferencesSchema,
    default: () => ({
      defaultUrgencyLevel: 'radar',
      reminderFrequency: 'medium',
      catAnimationEnabled: true
    })
  }
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc, ret) {
      ret.id = ret._id;
      delete (ret as any)._id;
      delete (ret as any).__v;
      return ret;
    }
  }
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error as Error);
  }
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword: string): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

// Indexes for better query performance
userSchema.index({ email: 1 });
userSchema.index({ createdAt: -1 });

// Export the model
export const UserModel = mongoose.model<UserDocument>('User', userSchema);