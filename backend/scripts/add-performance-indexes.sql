-- Additional performance indexes for MeowMinder
-- Run this script to add composite indexes for common query patterns

-- Composite index for filtering tasks by user and urgency level
CREATE INDEX IF NOT EXISTS idx_tasks_user_urgency ON tasks(user_id, urgency_level);

-- Composite index for filtering tasks by user and completion status
CREATE INDEX IF NOT EXISTS idx_tasks_user_completed ON tasks(user_id, completed);

-- Composite index for urgent incomplete tasks query (most common)
CREATE INDEX IF NOT EXISTS idx_tasks_user_completed_urgency ON tasks(user_id, completed, urgency_level);

-- Composite index for tasks ordered by deadline
CREATE INDEX IF NOT EXISTS idx_tasks_user_deadline ON tasks(user_id, deadline);

-- Index for calendar event lookups
CREATE INDEX IF NOT EXISTS idx_tasks_calendar_event ON tasks(calendar_event_id) WHERE calendar_event_id IS NOT NULL;

-- Index for calendar integrations by provider
CREATE INDEX IF NOT EXISTS idx_calendar_integrations_user_provider ON calendar_integrations(user_id, provider);

-- Partial index for incomplete tasks (most frequently queried)
CREATE INDEX IF NOT EXISTS idx_tasks_incomplete ON tasks(user_id, deadline) WHERE completed = false;

-- Partial index for urgent incomplete tasks (for cat reminder)
CREATE INDEX IF NOT EXISTS idx_tasks_urgent_incomplete ON tasks(user_id, urgency_level, deadline) 
  WHERE completed = false AND urgency_level IN ('codered', 'staredown');

-- Add updated_at index for sync operations
CREATE INDEX IF NOT EXISTS idx_tasks_updated_at ON tasks(updated_at);
