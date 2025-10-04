import { TaskCreateRequest, TaskUpdateRequest, UrgencyLevel } from '../types';

export interface ValidationError {
  field: string;
  message: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
}

// URL validation regex
const URL_REGEX = /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)$/;

// Validate URL format
export const isValidUrl = (url: string): boolean => {
  if (!url || url.trim() === '') return true; // Optional field
  return URL_REGEX.test(url.trim());
};

// Validate urgency level
export const isValidUrgencyLevel = (level: string): level is UrgencyLevel => {
  return ['catnap', 'radar', 'staredown', 'codered'].includes(level);
};

// Validate task creation request
export const validateTaskCreate = (data: Partial<TaskCreateRequest> & { deadline?: string | Date }): ValidationResult => {
  const errors: ValidationError[] = [];

  // Validate name
  if (!data.name || data.name.trim().length === 0) {
    errors.push({ field: 'name', message: 'Task name is required' });
  } else if (data.name.trim().length > 200) {
    errors.push({ field: 'name', message: 'Task name must be 200 characters or less' });
  }

  // Validate deadline
  if (!data.deadline) {
    errors.push({ field: 'deadline', message: 'Deadline is required' });
  } else {
    const deadlineDate = new Date(data.deadline);
    if (isNaN(deadlineDate.getTime())) {
      errors.push({ field: 'deadline', message: 'Invalid deadline format' });
    } else if (deadlineDate <= new Date()) {
      errors.push({ field: 'deadline', message: 'Deadline must be in the future' });
    }
  }

  // Validate breakdown
  if (!data.breakdown || !Array.isArray(data.breakdown)) {
    errors.push({ field: 'breakdown', message: 'Task breakdown is required' });
  } else if (data.breakdown.length < 3) {
    errors.push({ field: 'breakdown', message: 'Task breakdown must have at least 3 steps' });
  } else {
    data.breakdown.forEach((step, index) => {
      if (!step || step.trim().length === 0) {
        errors.push({ field: `breakdown[${index}]`, message: `Breakdown step ${index + 1} cannot be empty` });
      } else if (step.trim().length > 500) {
        errors.push({ field: `breakdown[${index}]`, message: `Breakdown step ${index + 1} must be 500 characters or less` });
      }
    });
  }

  // Validate relevant info
  if (!data.relevantInfo || !Array.isArray(data.relevantInfo)) {
    errors.push({ field: 'relevantInfo', message: 'Relevant information is required' });
  } else if (data.relevantInfo.length < 3) {
    errors.push({ field: 'relevantInfo', message: 'Task must have at least 3 relevant information fields' });
  } else {
    data.relevantInfo.forEach((info, index) => {
      if (!info || info.trim().length === 0) {
        errors.push({ field: `relevantInfo[${index}]`, message: `Relevant info field ${index + 1} cannot be empty` });
      } else if (info.trim().length > 1000) {
        errors.push({ field: `relevantInfo[${index}]`, message: `Relevant info field ${index + 1} must be 1000 characters or less` });
      }
    });
  }

  // Validate link (optional)
  if (data.link && !isValidUrl(data.link)) {
    errors.push({ field: 'link', message: 'Link must be a valid URL' });
  }

  // Validate urgency level
  if (!data.urgencyLevel) {
    errors.push({ field: 'urgencyLevel', message: 'Urgency level is required' });
  } else if (!isValidUrgencyLevel(data.urgencyLevel)) {
    errors.push({ field: 'urgencyLevel', message: 'Invalid urgency level' });
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

// Validate task update request
export const validateTaskUpdate = (data: Partial<TaskUpdateRequest>): ValidationResult => {
  const errors: ValidationError[] = [];

  // Validate name (optional)
  if (data.name !== undefined) {
    if (data.name.trim().length === 0) {
      errors.push({ field: 'name', message: 'Task name cannot be empty' });
    } else if (data.name.trim().length > 200) {
      errors.push({ field: 'name', message: 'Task name must be 200 characters or less' });
    }
  }

  // Validate deadline (optional)
  if (data.deadline !== undefined) {
    if (new Date(data.deadline) <= new Date()) {
      errors.push({ field: 'deadline', message: 'Deadline must be in the future' });
    }
  }

  // Validate breakdown (optional)
  if (data.breakdown !== undefined) {
    if (!Array.isArray(data.breakdown)) {
      errors.push({ field: 'breakdown', message: 'Breakdown must be an array' });
    } else if (data.breakdown.length < 3) {
      errors.push({ field: 'breakdown', message: 'Task breakdown must have at least 3 steps' });
    } else {
      data.breakdown.forEach((step, index) => {
        if (!step || step.trim().length === 0) {
          errors.push({ field: `breakdown[${index}]`, message: `Breakdown step ${index + 1} cannot be empty` });
        } else if (step.trim().length > 500) {
          errors.push({ field: `breakdown[${index}]`, message: `Breakdown step ${index + 1} must be 500 characters or less` });
        }
      });
    }
  }

  // Validate relevant info (optional)
  if (data.relevantInfo !== undefined) {
    if (!Array.isArray(data.relevantInfo)) {
      errors.push({ field: 'relevantInfo', message: 'Relevant info must be an array' });
    } else if (data.relevantInfo.length < 3) {
      errors.push({ field: 'relevantInfo', message: 'Task must have at least 3 relevant information fields' });
    } else {
      data.relevantInfo.forEach((info, index) => {
        if (!info || info.trim().length === 0) {
          errors.push({ field: `relevantInfo[${index}]`, message: `Relevant info field ${index + 1} cannot be empty` });
        } else if (info.trim().length > 1000) {
          errors.push({ field: `relevantInfo[${index}]`, message: `Relevant info field ${index + 1} must be 1000 characters or less` });
        }
      });
    }
  }

  // Validate link (optional)
  if (data.link !== undefined && data.link !== null && !isValidUrl(data.link)) {
    errors.push({ field: 'link', message: 'Link must be a valid URL' });
  }

  // Validate urgency level (optional)
  if (data.urgencyLevel !== undefined && !isValidUrgencyLevel(data.urgencyLevel)) {
    errors.push({ field: 'urgencyLevel', message: 'Invalid urgency level' });
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};