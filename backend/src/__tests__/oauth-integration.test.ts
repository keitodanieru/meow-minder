import { CalendarServiceFactory } from '../services/CalendarService';
import { GoogleCalendarService } from '../services/GoogleCalendarService';

describe('OAuth Integration', () => {
  describe('CalendarServiceFactory', () => {
    it('should create GoogleCalendarService for google provider', () => {
      const service = CalendarServiceFactory.createService(
        'google',
        'test-access-token',
        'test-refresh-token',
        new Date(Date.now() + 3600000)
      );

      expect(service).toBeInstanceOf(GoogleCalendarService);
    });

    it('should throw error for unsupported providers', () => {
      expect(() => {
        CalendarServiceFactory.createService(
          'outlook' as any,
          'test-access-token',
          'test-refresh-token',
          new Date(Date.now() + 3600000)
        );
      }).toThrow('Outlook calendar integration not yet implemented');

      expect(() => {
        CalendarServiceFactory.createService(
          'apple' as any,
          'test-access-token',
          'test-refresh-token',
          new Date(Date.now() + 3600000)
        );
      }).toThrow('Apple calendar integration not yet implemented');
    });
  });

  describe('GoogleCalendarService', () => {
    let service: GoogleCalendarService;

    beforeEach(() => {
      // Set up environment variables for testing
      process.env.GOOGLE_CLIENT_ID = 'test-client-id';
      process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
      process.env.GOOGLE_REDIRECT_URI = 'http://localhost:3000/auth/google/callback';

      service = new GoogleCalendarService(
        'test-access-token',
        'test-refresh-token',
        new Date(Date.now() + 3600000)
      );
    });

    it('should be instantiated correctly', () => {
      expect(service).toBeInstanceOf(GoogleCalendarService);
    });

    it('should detect expired tokens', () => {
      const expiredService = new GoogleCalendarService(
        'test-access-token',
        'test-refresh-token',
        new Date(Date.now() - 3600000) // 1 hour ago
      );

      // Access the protected method through any casting for testing
      const isExpired = (expiredService as any).isTokenExpired();
      expect(isExpired).toBe(true);
    });

    it('should detect valid tokens', () => {
      // Access the protected method through any casting for testing
      const isExpired = (service as any).isTokenExpired();
      expect(isExpired).toBe(false);
    });
  });
});