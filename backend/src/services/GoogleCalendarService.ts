import { google, calendar_v3 } from 'googleapis';
import { CalendarService, CalendarEvent } from '../types';

export class GoogleCalendarService implements CalendarService {
  private calendar: calendar_v3.Calendar;
  private oauth2Client: any;
  protected accessToken: string;
  protected refreshToken: string;
  protected expiresAt: Date;

  constructor(accessToken: string, refreshToken: string, expiresAt: Date) {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
    this.expiresAt = expiresAt;
    
    // Initialize OAuth2 client
    this.oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/auth/google/callback'
    );

    // Set credentials
    this.oauth2Client.setCredentials({
      access_token: this.accessToken,
      refresh_token: this.refreshToken,
      expiry_date: this.expiresAt.getTime()
    });

    // Initialize calendar API
    this.calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });
  }

  /**
   * Authenticate with Google Calendar API
   */
  async authenticate(): Promise<boolean> {
    try {
      // Check if token is expired and refresh if needed
      if (this.isTokenExpired()) {
        await this.refreshAccessToken();
      }

      // Test the connection by getting calendar list
      await this.calendar.calendarList.list({ maxResults: 1 });
      return true;
    } catch (error) {
      console.error('Google Calendar authentication failed:', error);
      return false;
    }
  }

  /**
   * Create a calendar event
   */
  async createEvent(event: CalendarEvent): Promise<string> {
    try {
      if (this.isTokenExpired()) {
        await this.refreshAccessToken();
      }

      const googleEvent: calendar_v3.Schema$Event = {
        summary: event.title,
        description: event.description,
        start: {
          dateTime: event.start.toISOString(),
          timeZone: 'UTC'
        },
        end: {
          dateTime: event.end.toISOString(),
          timeZone: 'UTC'
        },
        reminders: {
          useDefault: false,
          overrides: [
            { method: 'email', minutes: 24 * 60 }, // 1 day before
            { method: 'popup', minutes: 30 } // 30 minutes before
          ]
        }
      };

      const response = await this.calendar.events.insert({
        calendarId: 'primary',
        requestBody: googleEvent
      });

      if (!response.data.id) {
        throw new Error('Failed to create calendar event - no ID returned');
      }

      return response.data.id;
    } catch (error) {
      console.error('Failed to create Google Calendar event:', error);
      throw new Error(`Failed to create calendar event: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Update a calendar event
   */
  async updateEvent(id: string, event: CalendarEvent): Promise<boolean> {
    try {
      if (this.isTokenExpired()) {
        await this.refreshAccessToken();
      }

      const googleEvent: calendar_v3.Schema$Event = {
        summary: event.title,
        description: event.description,
        start: {
          dateTime: event.start.toISOString(),
          timeZone: 'UTC'
        },
        end: {
          dateTime: event.end.toISOString(),
          timeZone: 'UTC'
        }
      };

      await this.calendar.events.update({
        calendarId: 'primary',
        eventId: id,
        requestBody: googleEvent
      });

      return true;
    } catch (error) {
      console.error('Failed to update Google Calendar event:', error);
      return false;
    }
  }

  /**
   * Delete a calendar event
   */
  async deleteEvent(id: string): Promise<boolean> {
    try {
      if (this.isTokenExpired()) {
        await this.refreshAccessToken();
      }

      await this.calendar.events.delete({
        calendarId: 'primary',
        eventId: id
      });

      return true;
    } catch (error) {
      console.error('Failed to delete Google Calendar event:', error);
      return false;
    }
  }

  /**
   * Check if the access token is expired
   */
  protected isTokenExpired(): boolean {
    return new Date() >= this.expiresAt;
  }

  /**
   * Refresh the access token using the refresh token
   */
  protected async refreshAccessToken(): Promise<void> {
    try {
      const { credentials } = await this.oauth2Client.refreshAccessToken();
      
      if (credentials.access_token && credentials.expiry_date) {
        this.accessToken = credentials.access_token;
        this.expiresAt = new Date(credentials.expiry_date);
        
        // Update the OAuth2 client credentials
        this.oauth2Client.setCredentials(credentials);
      } else {
        throw new Error('Failed to refresh access token - invalid response');
      }
    } catch (error) {
      console.error('Failed to refresh Google access token:', error);
      throw new Error('Failed to refresh access token');
    }
  }

  /**
   * Get the updated token information after refresh
   */
  getUpdatedTokenInfo(): { accessToken: string; expiresAt: Date } {
    return {
      accessToken: this.accessToken,
      expiresAt: this.expiresAt
    };
  }
}