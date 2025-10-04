import mongoose, { Document, Schema } from 'mongoose';
import { Task, TaskStep, UrgencyLevel } from '../types';

// Extend the Task interface to include MongoDB document properties
export interface TaskDocument extends Omit<Task, 'id'>, Document {
  _id: mongoose.Types.ObjectId;
}

// Task Step Schema
const taskStepSchema = new Schema<TaskStep>({
  id: {
    type: String,
    required: true
  },
  description: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 500
  },
  completed: {
    type: Boolean,
    default: false
  },
  order: {
    type: Number,
    required: true,
    min: 0
  }
}, { _id: false });

// Task Schema
const taskSchema = new Schema<TaskDocument>({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 200
  },
  deadline: {
    type: Date,
    required: true,
    validate: {
      validator: function(value: Date) {
        return value > new Date();
      },
      message: 'Deadline must be in the future'
    }
  },
  urgencyLevel: {
    type: String,
    enum: ['catnap', 'radar', 'staredown', 'codered'],
    required: true
  },
  breakdown: {
    type: [taskStepSchema],
    required: true,
    validate: {
      validator: function(value: TaskStep[]) {
        return value.length >= 3;
      },
      message: 'Task breakdown must have at least 3 steps'
    }
  },
  relevantInfo: {
    type: [String],
    required: true,
    validate: {
      validator: function(value: string[]) {
        return value.length >= 3 && value.every(info => info.trim().length > 0 && info.length <= 1000);
      },
      message: 'Task must have at least 3 relevant information fields, each non-empty and max 1000 characters'
    }
  },
  link: {
    type: String,
    trim: true,
    validate: {
      validator: function(value: string) {
        if (!value || value.trim() === '') return true; // Optional field
        const urlRegex = /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)$/;
        return urlRegex.test(value);
      },
      message: 'Link must be a valid URL'
    }
  },
  completed: {
    type: Boolean,
    default: false
  },
  userId: {
    type: String,
    required: true,
    ref: 'User'
  },
  calendarEventId: {
    type: String,
    sparse: true // Allow multiple null values but unique non-null values
  }
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc, ret) {
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      return ret;
    }
  }
});

// Indexes for better query performance
taskSchema.index({ userId: 1 });
taskSchema.index({ deadline: 1 });
taskSchema.index({ urgencyLevel: 1 });
taskSchema.index({ completed: 1 });
taskSchema.index({ userId: 1, completed: 1 });
taskSchema.index({ userId: 1, urgencyLevel: 1 });
taskSchema.index({ userId: 1, deadline: 1 });
taskSchema.index({ calendarEventId: 1 }, { sparse: true });

// Pre-save middleware to generate task step IDs if not provided
taskSchema.pre('save', function(next) {
  if (this.breakdown) {
    this.breakdown.forEach((step, index) => {
      if (!step.id) {
        step.id = new mongoose.Types.ObjectId().toString();
      }
      if (step.order === undefined) {
        step.order = index;
      }
    });
  }
  next();
});

// Export the model
export const TaskModel = mongoose.model<TaskDocument>('Task', taskSchema);