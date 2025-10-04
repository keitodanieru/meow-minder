# MeowMinder Setup and Troubleshooting Guide

## Quick Setup Verification

Before starting, run the setup verification script to check your environment:

```bash
node verify-setup.js
```

This will check:
- Node.js version
- Required directories and files
- Dependencies installation
- Environment configuration
- Port availability
- MongoDB connection

## Quick Start Guide

### Prerequisites
- Node.js (v16 or higher)
- MongoDB (local installation or MongoDB Atlas)
- Git

### 1. Backend Setup

#### Step 1: Install Backend Dependencies
```bash
cd backend
npm install
```

#### Step 2: Environment Configuration
Create a `.env` file in the `backend` directory:

```env
# Database
MONGODB_URI=mongodb://localhost:27017/meowminder
# Or for MongoDB Atlas:
# MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/meowminder

# JWT Secret (generate a secure random string)
JWT_SECRET=your-super-secret-jwt-key-here

# Server Configuration
PORT=5000
NODE_ENV=development

# Google Calendar Integration (optional)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_REDIRECT_URI=http://localhost:5000/api/oauth/google/callback
```

#### Step 3: Start MongoDB
**Option A: Local MongoDB**
```bash
# Start MongoDB service (varies by OS)
# Windows: Start MongoDB service from Services
# macOS: brew services start mongodb/brew/mongodb-community
# Linux: sudo systemctl start mongod
```

**Option B: MongoDB Atlas**
- Create account at https://www.mongodb.com/atlas
- Create a cluster
- Get connection string and add to `.env`

#### Step 4: Start Backend Server
```bash
cd backend
npm run dev
```

You should see:
```
🐱 MeowMinder server running on port 5000
Connected to MongoDB
```

### 2. Frontend Setup

#### Step 1: Install Frontend Dependencies
```bash
cd frontend
npm install
```

#### Step 2: Environment Configuration (Optional)
Create a `.env` file in the `frontend` directory if you need to change the API URL:

```env
VITE_API_URL=http://localhost:5000/api
```

#### Step 3: Start Frontend Development Server
```bash
cd frontend
npm run dev
```

You should see:
```
Local:   http://localhost:5173/
Network: http://192.168.x.x:5173/
```

### 3. Verify Setup
1. Open http://localhost:5173 in your browser
2. Try creating a task
3. Check that the backend API is responding at http://localhost:5000/api/health

---

## Common Issues and Solutions

### Issue 1: "Failed to fetch" Error When Creating Tasks

**Symptoms:**
- Frontend shows "Failed to fetch" error
- Tasks don't get created
- Network errors in browser console

**Causes & Solutions:**

#### A. Backend Server Not Running
**Check:** Is the backend server running?
```bash
# In backend directory
npm run dev
```

**Expected Output:**
```
🐱 MeowMinder server running on port 5000
Connected to MongoDB
```

#### B. Wrong API URL
**Check:** Frontend is trying to connect to the right backend URL
- Default: `http://localhost:5000/api`
- Check browser Network tab for failed requests
- Verify `VITE_API_URL` in frontend `.env` file

#### C. CORS Issues
**Check:** Backend CORS configuration
- Backend should have `cors()` middleware enabled
- Check browser console for CORS errors

#### D. MongoDB Connection Issues
**Check:** MongoDB is running and accessible
```bash
# Test MongoDB connection
mongosh # or mongo for older versions
```

**Common MongoDB Issues:**
- MongoDB service not started
- Wrong connection string in `.env`
- Network access issues (for Atlas)

### Issue 2: Date/Time Display Issues

**Symptoms:**
- Date and time don't align properly in the UI
- Deadline shows wrong date/time
- Timezone issues

**Root Cause Analysis:**

#### A. Timezone Conversion Issues
The current TaskForm uses `datetime-local` input which can cause timezone issues.

**Current Code Issue:**
```typescript
// In TaskForm.tsx - this can cause timezone issues
deadline: new Date(initialTask.deadline).toISOString().slice(0, 16)
```

**Solution:** Fix the date formatting to handle timezones properly:

```typescript
const formatDateForInput = (date: Date | string) => {
  if (!date) return '';
  const d = new Date(date);
  // Adjust for local timezone offset
  const offset = d.getTimezoneOffset();
  const localDate = new Date(d.getTime() - (offset * 60 * 1000));
  return localDate.toISOString().slice(0, 16);
};
```

#### B. Date Display in TaskCard
The TaskCard component may show incorrect relative dates.

**Check:** TaskCard date formatting logic
- "Today", "Tomorrow", "Overdue" calculations
- Timezone handling in date comparisons

### Issue 3: Backend TypeScript Compilation Errors

**Symptoms:**
- Backend fails to start with TypeScript errors
- Errors about JWT token generation
- "No overload matches this call" errors

**Common Causes:**
- Missing JWT_SECRET in .env file
- TypeScript version conflicts with jsonwebtoken types

**Solution:**
1. **Ensure .env file exists in backend directory:**
   ```env
   JWT_SECRET=your-super-secret-jwt-key-here
   MONGODB_URI=mongodb://localhost:27017/meowminder
   PORT=5000
   ```

2. **If TypeScript errors persist, try:**
   ```bash
   cd backend
   npm install --save-dev @types/jsonwebtoken@^8.5.9
   ```

### Issue 4: Authentication Issues

**Symptoms:**
- API returns 401 Unauthorized
- Tasks don't load
- Authentication errors

**Current Status:**
The app currently doesn't have full authentication implemented. It's using mock data.

**Temporary Solution:**
For development, you can bypass authentication by:
1. Commenting out auth middleware in backend routes
2. Using mock user data

**Future Implementation:**
Authentication will be implemented in later tasks.

---

## Development Workflow

### Running Both Frontend and Backend
```bash
# Terminal 1 - Backend
cd backend
npm run dev

# Terminal 2 - Frontend  
cd frontend
npm run dev
```

### Running Tests
```bash
# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test
```

### Building for Production
```bash
# Backend
cd backend
npm run build
npm start

# Frontend
cd frontend
npm run build
npm run preview
```

---

## API Endpoints

### Health Check
- **GET** `/api/health` - Check if API is running

### Tasks
- **POST** `/api/tasks` - Create new task
- **GET** `/api/tasks` - Get all tasks
- **GET** `/api/tasks/:id` - Get specific task
- **PUT** `/api/tasks/:id` - Update task
- **DELETE** `/api/tasks/:id` - Delete task
- **PATCH** `/api/tasks/:id/toggle` - Toggle task completion

### Authentication (Future)
- **POST** `/api/auth/login` - User login
- **POST** `/api/auth/register` - User registration
- **GET** `/api/auth/me` - Get current user

---

## Debugging Tips

### 1. Check Browser Network Tab
- Look for failed API requests
- Check request/response details
- Verify correct URLs and methods

### 2. Check Backend Logs
- Look for error messages in terminal
- Check MongoDB connection status
- Verify route handling

### 3. Check Environment Variables
```bash
# Backend
cd backend
node -e "console.log(process.env.MONGODB_URI)"

# Frontend
cd frontend
echo $VITE_API_URL
```

### 4. Test API Directly
```bash
# Test health endpoint
curl http://localhost:5000/api/health

# Test task creation (with proper JSON)
curl -X POST http://localhost:5000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Task","deadline":"2024-12-31T23:59","breakdown":["Step 1","Step 2","Step 3"],"relevantInfo":["Info 1","Info 2","Info 3"],"urgencyLevel":"radar"}'
```

---

## Next Steps

1. **Fix Date/Time Issues:** Implement proper timezone handling
2. **Implement Authentication:** Add user registration/login
3. **Add Error Handling:** Better error messages and recovery
4. **Add Loading States:** Show loading indicators during API calls
5. **Add Offline Support:** Handle network connectivity issues

---

## Getting Help

If you're still experiencing issues:

1. Check the browser console for JavaScript errors
2. Check the backend terminal for server errors
3. Verify all environment variables are set correctly
4. Ensure MongoDB is running and accessible
5. Try restarting both frontend and backend servers

For specific error messages, please provide:
- Browser console errors
- Backend server logs
- Steps to reproduce the issue
- Your environment setup (OS, Node version, etc.)