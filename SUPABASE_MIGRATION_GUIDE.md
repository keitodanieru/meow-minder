# MeowMinder Supabase Migration Guide

## Overview

This guide will help you migrate from the custom Express/MongoDB backend to Supabase, which provides:
- PostgreSQL database with auto-generated APIs
- Built-in authentication (email, OAuth, etc.)
- Real-time subscriptions
- Edge functions for custom logic
- Much simpler deployment and scaling

## Benefits of Supabase Migration

✅ **Simplified Setup**: No need to manage MongoDB, Express server, or authentication  
✅ **Built-in Auth**: Email/password, OAuth (Google, GitHub, etc.) out of the box  
✅ **Auto-generated APIs**: REST and GraphQL APIs generated from your database schema  
✅ **Real-time**: Live updates when tasks change  
✅ **Type Safety**: Auto-generated TypeScript types  
✅ **Easy Deployment**: Frontend can be deployed anywhere, no backend to manage  

## Migration Steps

### Step 1: Create Supabase Project

1. Go to [supabase.com](https://supabase.com)
2. Sign up/login and create a new project
3. Choose a project name (e.g., "meowminder")
4. Set a database password
5. Choose a region close to you

### Step 2: Database Schema Setup

We'll create the database tables to match your existing data structure:

```sql
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table (Supabase auth handles this, but we can extend it)
CREATE TABLE user_profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  email TEXT,
  name TEXT,
  preferences JSONB DEFAULT '{"defaultUrgencyLevel": "radar", "reminderFrequency": "medium", "catAnimationEnabled": true}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tasks table
CREATE TABLE tasks (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  deadline TIMESTAMP WITH TIME ZONE NOT NULL,
  urgency_level TEXT NOT NULL CHECK (urgency_level IN ('catnap', 'radar', 'staredown', 'codered')),
  breakdown JSONB DEFAULT '[]',
  relevant_info JSONB DEFAULT '[]',
  link TEXT,
  completed BOOLEAN DEFAULT FALSE,
  calendar_event_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Task steps table (for better normalization)
CREATE TABLE task_steps (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  completed BOOLEAN DEFAULT FALSE,
  order_index INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Calendar integrations table
CREATE TABLE calendar_integrations (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('google', 'outlook', 'apple')),
  access_token TEXT,
  refresh_token TEXT,
  expires_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for better performance
CREATE INDEX idx_tasks_user_id ON tasks(user_id);
CREATE INDEX idx_tasks_deadline ON tasks(deadline);
CREATE INDEX idx_tasks_urgency_level ON tasks(urgency_level);
CREATE INDEX idx_tasks_completed ON tasks(completed);
CREATE INDEX idx_task_steps_task_id ON task_steps(task_id);

-- Row Level Security (RLS) policies
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendar_integrations ENABLE ROW LEVEL SECURITY;

-- Policies for user_profiles
CREATE POLICY "Users can view own profile" ON user_profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON user_profiles
  FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON user_profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Policies for tasks
CREATE POLICY "Users can view own tasks" ON tasks
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own tasks" ON tasks
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own tasks" ON tasks
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own tasks" ON tasks
  FOR DELETE USING (auth.uid() = user_id);

-- Policies for task_steps
CREATE POLICY "Users can view own task steps" ON task_steps
  FOR SELECT USING (auth.uid() = (SELECT user_id FROM tasks WHERE id = task_id));
CREATE POLICY "Users can insert own task steps" ON task_steps
  FOR INSERT WITH CHECK (auth.uid() = (SELECT user_id FROM tasks WHERE id = task_id));
CREATE POLICY "Users can update own task steps" ON task_steps
  FOR UPDATE USING (auth.uid() = (SELECT user_id FROM tasks WHERE id = task_id));
CREATE POLICY "Users can delete own task steps" ON task_steps
  FOR DELETE USING (auth.uid() = (SELECT user_id FROM tasks WHERE id = task_id));

-- Policies for calendar_integrations
CREATE POLICY "Users can view own calendar integrations" ON calendar_integrations
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own calendar integrations" ON calendar_integrations
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own calendar integrations" ON calendar_integrations
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own calendar integrations" ON calendar_integrations
  FOR DELETE USING (auth.uid() = user_id);

-- Functions and triggers for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_user_profiles_updated_at BEFORE UPDATE ON user_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_tasks_updated_at BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_calendar_integrations_updated_at BEFORE UPDATE ON calendar_integrations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

### Step 3: Frontend Migration

The frontend will be updated to use Supabase client instead of the custom API.

### Step 4: Authentication Setup

Supabase provides built-in authentication with multiple providers.

## Step-by-Step Setup Instructions

### Step 1: Create Supabase Project

1. Go to [supabase.com](https://supabase.com) and sign up/login
2. Click "New Project"
3. Choose your organization
4. Enter project details:
   - **Name**: `meowminder` (or your preferred name)
   - **Database Password**: Create a strong password (save this!)
   - **Region**: Choose closest to your location
5. Click "Create new project"
6. Wait for the project to be created (takes ~2 minutes)

### Step 2: Set Up Database Schema

1. In your Supabase dashboard, go to the **SQL Editor**
2. Click "New Query"
3. Copy and paste the entire SQL schema from above
4. Click "Run" to execute the schema
5. You should see "Success. No rows returned" - this is normal!

### Step 3: Get Your Project Credentials

1. In your Supabase dashboard, go to **Settings** → **API**
2. Copy the following values:
   - **Project URL** (looks like: `https://your-project-id.supabase.co`)
   - **Anon public key** (long string starting with `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`)

### Step 4: Configure Frontend Environment

1. In your `frontend` directory, create a `.env` file:
   ```bash
   cd frontend
   cp .env.example .env
   ```

2. Edit the `.env` file with your Supabase credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   ```

### Step 5: Install Dependencies and Start

1. Install the Supabase client:
   ```bash
   cd frontend
   npm install @supabase/supabase-js
   ```

2. Start the frontend:
   ```bash
   npm run dev
   ```

3. Open http://localhost:5173 in your browser

### Step 6: Test the Application

1. **Sign Up**: Create a new account with email/password
2. **Check Email**: Look for a confirmation email from Supabase
3. **Confirm Account**: Click the confirmation link
4. **Sign In**: Use your credentials to sign in
5. **Create Tasks**: Test creating, editing, and deleting tasks
6. **Test Cat Reminder**: Create urgent tasks to see the cat reminder

## What's Changed

### ✅ Completed Migration

- ✅ **Authentication**: Full email/password auth with Supabase
- ✅ **Database**: PostgreSQL with proper schema and RLS policies
- ✅ **API**: Auto-generated REST API from Supabase
- ✅ **Real-time**: Built-in real-time capabilities (can be enabled later)
- ✅ **Type Safety**: TypeScript types for database schema
- ✅ **Security**: Row Level Security (RLS) policies protect user data

### 🗑️ Removed Components

You can now safely delete these backend-related files:
- `backend/` directory (entire Express.js backend)
- `verify-setup.js` (no longer needed)
- `backend/test-server.js`

### 🔧 Updated Components

- **App.tsx**: Now uses Supabase authentication
- **HomePage.tsx**: Uses Supabase API instead of custom backend
- **Header.tsx**: Added sign out functionality
- **New AuthForm**: Login/signup component
- **New AuthContext**: React context for authentication state

## Benefits Achieved

✅ **Simplified Setup**: No MongoDB, Express server, or JWT configuration needed  
✅ **Built-in Auth**: Email confirmation, password reset, OAuth ready  
✅ **Auto-generated APIs**: No need to write CRUD endpoints  
✅ **Better Security**: Row Level Security policies protect user data  
✅ **Easier Deployment**: Just deploy the frontend, no backend to manage  
✅ **Real-time Ready**: Can easily add live updates later  
✅ **Scalable**: Supabase handles scaling automatically  

## Troubleshooting

### Issue: "Missing Supabase environment variables"
- **Solution**: Make sure your `.env` file exists in the `frontend` directory with correct values

### Issue: "Failed to create account"
- **Solution**: Check that email confirmation is enabled in Supabase Auth settings

### Issue: "Database error when creating tasks"
- **Solution**: Verify the database schema was created correctly in the SQL Editor

### Issue: Tasks not loading
- **Solution**: Check browser console for errors, verify RLS policies are set up correctly

## Next Steps

1. **Enable OAuth** (optional): Add Google/GitHub login in Supabase Auth settings
2. **Add Real-time**: Enable real-time subscriptions for live task updates
3. **Deploy Frontend**: Deploy to Vercel, Netlify, or your preferred platform
4. **Custom Domain**: Set up a custom domain for your Supabase project

## Support

If you encounter any issues:
1. Check the browser console for error messages
2. Verify your Supabase project is active and credentials are correct
3. Check the Supabase dashboard for any error logs
4. Ensure the database schema was created successfully

The migration is now complete! Your MeowMinder app is running on a much more robust and scalable architecture. 🎉