// Shared types for MeowMinder frontend application
// These should match the backend types for consistency

export type UrgencyLevel = 'catnap' | 'radar' | 'staredown' | 'codered';

export interface TaskStep {
  id: string;
  description: string;
  completed: boolean;
  order: number;
}

export interface CalendarIntegration {
  provider: 'google' | 'outlook' | 'apple';
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}

export interface UserPreferences {
  defaultUrgencyLevel: UrgencyLevel;
  reminderFrequency: 'high' | 'medium' | 'low';
  catAnimationEnabled: boolean;
}

export interface User {
  id: string;
  email: string;
  name: string;
  calendarIntegrations: CalendarIntegration[];
  preferences: UserPreferences;
  createdAt: Date;
}

export interface Task {
  id: string;
  name: string;
  deadline: Date;
  urgencyLevel: UrgencyLevel;
  breakdown: TaskStep[];
  relevantInfo: string[];
  link?: string;
  completed: boolean;
  userId: string;
  calendarEventId?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Request/Response interfaces for API communication
export interface TaskCreateRequest {
  name: string;
  deadline: Date;
  breakdown: string[];
  relevantInfo: string[];
  link?: string;
  urgencyLevel: UrgencyLevel;
}

export interface TaskUpdateRequest {
  name?: string;
  deadline?: Date;
  breakdown?: string[];
  relevantInfo?: string[];
  link?: string;
  urgencyLevel?: UrgencyLevel;
  completed?: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  description?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    status?: number;
    details?: any;
    timestamp: Date;
  };
}

// Urgency level display information
export interface UrgencyLevelInfo {
  level: UrgencyLevel;
  label: string;
  emoji: string;
  description: string;
}

export const URGENCY_LEVELS: Record<UrgencyLevel, UrgencyLevelInfo> = {
  catnap: {
    level: 'catnap',
    label: 'Catnap',
    emoji: '😴',
    description: 'Lowest priority tasks'
  },
  radar: {
    level: 'radar',
    label: 'On your Radar',
    emoji: '🐈‍⬛',
    description: 'Low-medium priority tasks'
  },
  staredown: {
    level: 'staredown',
    label: 'Stare Down',
    emoji: '👁️👁️',
    description: 'Medium-high priority tasks'
  },
  codered: {
    level: 'codered',
    label: 'Code Red',
    emoji: '🐱🔥',
    description: 'Highest priority tasks'
  }
};