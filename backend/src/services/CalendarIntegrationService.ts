import { UserModel, UserDocument } from '../models/User';
import { CalendarServiceFactory } from './CalendarService';
import { CalendarEvent } from '../types';

export class CalendarIntegrationService {
    /**
     * Create a calendar event for a user across all their integrated calendars
     */
    static async createEventForUser(userId: string, event: CalendarEvent): Promise<string[]> {
        const user = await UserModel.findById(userId);
        if (!user) {
            throw new Error('User not found');
        }

        const eventIds: string[] = [];

        for (const integration of user.calendarIntegrations) {
            try {
                const calendarService = CalendarServiceFactory.createService(
                    integration.provider,
                    integration.accessToken,
                    integration.refreshToken,
                    integration.expiresAt
                );

                // Authenticate first
                const isAuthenticated = await calendarService.authenticate();
                if (!isAuthenticated) {
                    console.warn(`Failed to authenticate with ${integration.provider} calendar for user ${userId}`);
                    continue;
                }

                // Create the event
                const eventId = await calendarService.createEvent(event);
                eventIds.push(eventId);

                // Update tokens if they were refreshed (for Google Calendar)
                if (integration.provider === 'google') {
                    const googleService = calendarService as any;
                    if (googleService.getUpdatedTokenInfo) {
                        const updatedTokens = googleService.getUpdatedTokenInfo();
                        integration.accessToken = updatedTokens.accessToken;
                        integration.expiresAt = updatedTokens.expiresAt;
                    }
                }

            } catch (error) {
                console.error(`Failed to create event in ${integration.provider} calendar:`, error);
                // Continue with other integrations even if one fails
            }
        }

        // Save any token updates
        if (user.isModified()) {
            await user.save();
        }

        return eventIds;
    }

    /**
     * Update a calendar event for a user
     */
    static async updateEventForUser(userId: string, eventId: string, event: CalendarEvent): Promise<boolean> {
        const user = await UserModel.findById(userId);
        if (!user) {
            throw new Error('User not found');
        }

        let success = false;

        for (const integration of user.calendarIntegrations) {
            try {
                const calendarService = CalendarServiceFactory.createService(
                    integration.provider,
                    integration.accessToken,
                    integration.refreshToken,
                    integration.expiresAt
                );

                const isAuthenticated = await calendarService.authenticate();
                if (!isAuthenticated) {
                    console.warn(`Failed to authenticate with ${integration.provider} calendar for user ${userId}`);
                    continue;
                }

                const updated = await calendarService.updateEvent(eventId, event);
                if (updated) {
                    success = true;
                }

                // Update tokens if they were refreshed
                if (integration.provider === 'google') {
                    const googleService = calendarService as any;
                    if (googleService.getUpdatedTokenInfo) {
                        const updatedTokens = googleService.getUpdatedTokenInfo();
                        integration.accessToken = updatedTokens.accessToken;
                        integration.expiresAt = updatedTokens.expiresAt;
                    }
                }

            } catch (error) {
                console.error(`Failed to update event in ${integration.provider} calendar:`, error);
            }
        }

        // Save any token updates
        if (user.isModified()) {
            await user.save();
        }

        return success;
    }

    /**
     * Delete a calendar event for a user
     */
    static async deleteEventForUser(userId: string, eventId: string): Promise<boolean> {
        const user = await UserModel.findById(userId);
        if (!user) {
            throw new Error('User not found');
        }

        let success = false;

        for (const integration of user.calendarIntegrations) {
            try {
                const calendarService = CalendarServiceFactory.createService(
                    integration.provider,
                    integration.accessToken,
                    integration.refreshToken,
                    integration.expiresAt
                );

                const isAuthenticated = await calendarService.authenticate();
                if (!isAuthenticated) {
                    console.warn(`Failed to authenticate with ${integration.provider} calendar for user ${userId}`);
                    continue;
                }

                const deleted = await calendarService.deleteEvent(eventId);
                if (deleted) {
                    success = true;
                }

                // Update tokens if they were refreshed
                if (integration.provider === 'google') {
                    const googleService = calendarService as any;
                    if (googleService.getUpdatedTokenInfo) {
                        const updatedTokens = googleService.getUpdatedTokenInfo();
                        integration.accessToken = updatedTokens.accessToken;
                        integration.expiresAt = updatedTokens.expiresAt;
                    }
                }

            } catch (error) {
                console.error(`Failed to delete event in ${integration.provider} calendar:`, error);
            }
        }

        // Save any token updates
        if (user.isModified()) {
            await user.save();
        }

        return success;
    }

    /**
     * Test calendar integration for a user
     */
    static async testIntegration(userId: string, provider: 'google' | 'outlook' | 'apple'): Promise<boolean> {
        const user = await UserModel.findById(userId);
        if (!user) {
            throw new Error('User not found');
        }

        const integration = user.calendarIntegrations.find(int => int.provider === provider);
        if (!integration) {
            throw new Error(`No ${provider} calendar integration found`);
        }

        try {
            const calendarService = CalendarServiceFactory.createService(
                integration.provider,
                integration.accessToken,
                integration.refreshToken,
                integration.expiresAt
            );

            const isAuthenticated = await calendarService.authenticate();

            // Update tokens if they were refreshed
            if (integration.provider === 'google' && isAuthenticated) {
                const googleService = calendarService as any;
                if (googleService.getUpdatedTokenInfo) {
                    const updatedTokens = googleService.getUpdatedTokenInfo();
                    integration.accessToken = updatedTokens.accessToken;
                    integration.expiresAt = updatedTokens.expiresAt;
                    await user.save();
                }
            }

            return isAuthenticated;
        } catch (error) {
            console.error(`Failed to test ${provider} calendar integration:`, error);
            return false;
        }
    }
}