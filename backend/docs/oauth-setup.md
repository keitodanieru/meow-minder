# OAuth Integration Setup Guide

## Overview

MeowMinder supports OAuth 2.0 integration with calendar services to sync task deadlines with user calendars. Currently, Google Calendar is fully implemented with a framework for adding other providers.

## Google Calendar Integration

### Prerequisites

1. **Google Cloud Console Setup**:
   - Create a project in [Google Cloud Console](https://console.cloud.google.com/)
   - Enable the Google Calendar API
   - Create OAuth 2.0 credentials (Web application)
   - Add authorized redirect URIs

2. **Environment Variables**:
   ```bash
   GOOGLE_CLIENT_ID=your-google-client-id
   GOOGLE_CLIENT_SECRET=your-google-client-secret
   GOOGLE_REDIRECT_URI=http://localhost:3000/auth/google/callback
   ```

### OAuth Flow

1. **Initiate OAuth**: `GET /api/oauth/google/initiate`
   - Returns authorization URL for user to visit
   - User grants calendar permissions on Google

2. **Handle Callback**: `GET /api/oauth/google/callback`
   - Processes authorization code from Google
   - Exchanges code for access/refresh tokens
   - Stores tokens in user's calendar integrations

3. **Manage Integrations**:
   - `GET /api/oauth/integrations` - List user's integrations
   - `DELETE /api/oauth/integrations/:provider` - Remove integration
   - `POST /api/oauth/integrations/:provider/test` - Test integration

### Calendar Service Architecture

```
CalendarIntegrationService
├── CalendarServiceFactory
│   └── GoogleCalendarService (implements CalendarService)
└── User Calendar Integrations (stored in MongoDB)
```

### Features

- **Automatic Token Refresh**: Handles expired access tokens automatically
- **Multi-Calendar Support**: Users can integrate multiple calendar providers
- **Error Handling**: Graceful degradation when calendar sync fails
- **Event Management**: Create, update, and delete calendar events for tasks

### API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/oauth/google/initiate` | Start Google OAuth flow |
| GET | `/api/oauth/google/callback` | Handle OAuth callback |
| GET | `/api/oauth/integrations` | List user integrations |
| DELETE | `/api/oauth/integrations/:provider` | Remove integration |
| POST | `/api/oauth/integrations/:provider/test` | Test integration |

### Usage Example

```typescript
// Create calendar event for task deadline
const event: CalendarEvent = {
  id: 'task-123',
  title: 'Complete project proposal',
  start: new Date('2024-01-15T09:00:00Z'),
  end: new Date('2024-01-15T10:00:00Z'),
  description: 'Task deadline reminder'
};

const eventIds = await CalendarIntegrationService.createEventForUser(userId, event);
```

## Future Providers

The architecture supports adding additional calendar providers:

1. **Outlook Calendar**: Microsoft Graph API integration
2. **Apple Calendar**: CalDAV protocol integration
3. **Other CalDAV Providers**: Generic CalDAV support

### Adding New Providers

1. Implement the `CalendarService` interface
2. Add provider to `CalendarServiceFactory`
3. Update OAuth controller for provider-specific flow
4. Add environment variables for credentials

## Security Considerations

- **Token Storage**: Refresh tokens are encrypted in database
- **Scope Limitation**: Only requests necessary calendar permissions
- **Token Expiration**: Automatic refresh prevents stale tokens
- **Error Handling**: No sensitive data exposed in error messages

## Testing

Run OAuth integration tests:
```bash
npm test oauth
```

Test specific calendar integration:
```bash
curl -X POST http://localhost:5000/api/oauth/integrations/google/test \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```