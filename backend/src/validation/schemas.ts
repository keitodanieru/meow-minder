import Joi from 'joi';
import { UrgencyLevel } from '../types';

// Request interfaces for authentication
export interface UserRegistrationRequest {
  email: string;
  password: string;
  name: string;
}

export interface UserLoginRequest {
  email: string;
  password: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

// Validation schema for urgency levels
export const urgencyLevelSchema = Joi.string().valid('catnap', 'radar', 'staredown', 'codered');

// Validation schema for task steps
export const taskStepSchema = Joi.object({
  id: Joi.string().required(),
  description: Joi.string().min(1).max(500).required(),
  completed: Joi.boolean().required(),
  order: Joi.number().integer().min(0).required()
});

// Validation schema for calendar integration
export const calendarIntegrationSchema = Joi.object({
  provider: Joi.string().valid('google', 'outlook', 'apple').required(),
  accessToken: Joi.string().required(),
  refreshToken: Joi.string().required(),
  expiresAt: Joi.date().required()
});

// Validation schema for user preferences
export const userPreferencesSchema = Joi.object({
  defaultUrgencyLevel: urgencyLevelSchema.required(),
  reminderFrequency: Joi.string().valid('high', 'medium', 'low').required(),
  catAnimationEnabled: Joi.boolean().required()
});

// Validation schema for user registration
export const userRegistrationSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(6).max(128).required(),
  name: Joi.string().min(1).max(100).required()
});

// Validation schema for user login
export const userLoginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required()
});

// Validation schema for refresh token
export const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string().required()
});

// Validation schema for user creation/update
export const userSchema = Joi.object({
  email: Joi.string().email().required(),
  name: Joi.string().min(1).max(100).required(),
  calendarIntegrations: Joi.array().items(calendarIntegrationSchema).default([]),
  preferences: userPreferencesSchema.default({
    defaultUrgencyLevel: 'radar',
    reminderFrequency: 'medium',
    catAnimationEnabled: true
  })
});

// Validation schema for task creation
export const taskCreateSchema = Joi.object({
  name: Joi.string().min(1).max(200).required(),
  deadline: Joi.date().greater('now').required(),
  breakdown: Joi.array()
    .items(Joi.string().min(1).max(500))
    .min(3)
    .required()
    .messages({
      'array.min': 'Task breakdown must have at least 3 steps'
    }),
  relevantInfo: Joi.array()
    .items(Joi.string().min(1).max(1000))
    .min(3)
    .required()
    .messages({
      'array.min': 'Task must have at least 3 relevant information fields'
    }),
  link: Joi.string().uri().optional().allow(''),
  urgencyLevel: urgencyLevelSchema.required()
});

// Validation schema for task updates
export const taskUpdateSchema = Joi.object({
  name: Joi.string().min(1).max(200).optional(),
  deadline: Joi.date().greater('now').optional(),
  breakdown: Joi.array()
    .items(Joi.string().min(1).max(500))
    .min(3)
    .optional()
    .messages({
      'array.min': 'Task breakdown must have at least 3 steps'
    }),
  relevantInfo: Joi.array()
    .items(Joi.string().min(1).max(1000))
    .min(3)
    .optional()
    .messages({
      'array.min': 'Task must have at least 3 relevant information fields'
    }),
  link: Joi.string().uri().optional().allow(''),
  urgencyLevel: urgencyLevelSchema.optional(),
  completed: Joi.boolean().optional()
});

// Validation schema for calendar events
export const calendarEventSchema = Joi.object({
  id: Joi.string().required(),
  title: Joi.string().min(1).max(200).required(),
  start: Joi.date().required(),
  end: Joi.date().greater(Joi.ref('start')).required(),
  description: Joi.string().max(1000).optional()
});

// Helper function to validate data against schema
export const validateData = <T>(schema: Joi.ObjectSchema, data: any): { value: T; error?: Joi.ValidationError } => {
  const result = schema.validate(data, { abortEarly: false });
  return {
    value: result.value as T,
    error: result.error
  };
};