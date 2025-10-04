import { CalendarService } from '../types';

/**
 * Calendar service factory
 */
export class CalendarServiceFactory {
  static createService(
    provider: 'google' | 'outlook' | 'apple',
    accessToken: string,
    refreshToken: string,
    expiresAt: Date
  ): CalendarService {
    switch (provider) {
      case 'google':
        const { GoogleCalendarService } = require('./GoogleCalendarService');
        return new GoogleCalendarService(accessToken, refreshToken, expiresAt);
      case 'outlook':
        throw new Error('Outlook calendar integration not yet implemented');
      case 'apple':
        throw new Error('Apple calendar integration not yet implemented');
      default:
        throw new Error(`Unsupported calendar provider: ${provider}`);
    }
  }
}

