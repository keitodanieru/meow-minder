// Core types for MeowMinder application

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

// Request/Response interfaces for API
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

export interface CalendarService {
  authenticate(): Promise<boolean>;
  createEvent(event: CalendarEvent): Promise<string>;
  updateEvent(id: string, event: CalendarEvent): Promise<boolean>;
  deleteEvent(id: string): Promise<boolean>;
}