# MeowMinder Project Structure

## Root Directory Organization
```
meow-minder/
├── frontend/          # React TypeScript client application
├── backend/           # Node.js Express API server
├── .kiro/            # Spec-driven development files
├── .amazonq/         # AI assistant rules and memory bank
└── package.json      # Root workspace configuration
```

## Frontend Architecture (`frontend/`)
```
src/
├── components/       # Reusable UI components
│   ├── layout/      # Layout components (Header, Sidebar, Layout)
│   ├── __tests__/   # Component unit tests
│   └── *.tsx        # Core components (TaskForm, TaskList, CatReminder)
├── hooks/           # Custom React hooks
├── services/        # API communication layer
├── types/           # TypeScript type definitions
├── utils/           # Utility functions and validation
└── App.tsx          # Main application component
```

## Backend Architecture (`backend/`)
```
src/
├── controllers/     # Request handlers and business logic
├── models/          # MongoDB schema definitions
├── repositories/    # Data access layer abstraction
├── routes/          # API endpoint definitions
├── services/        # External service integrations (Google Calendar)
├── middleware/      # Authentication and request processing
├── validation/      # Input validation schemas
├── config/          # Database and environment configuration
├── types/           # TypeScript interfaces
└── utils/           # Utility functions (JWT handling)
```

## Core Components and Relationships

### Frontend Components
- **Layout System**: Header, Sidebar, MainContent for consistent UI structure
- **Task Management**: TaskForm, TaskList, TaskCard for CRUD operations
- **Interactive Elements**: CatReminder, UrgencyIndicator for engagement
- **Filtering**: UrgencyFilter for task organization

### Backend Services
- **TaskController**: Handles task CRUD operations
- **AuthController**: Manages user authentication and registration
- **OAuthController**: Google OAuth integration for calendar access
- **CalendarIntegrationService**: Google Calendar API integration
- **Repositories**: Data access abstraction for Tasks and Users

## Architectural Patterns

### Frontend Patterns
- **Component-Based Architecture**: Modular React components with CSS Modules
- **Custom Hooks**: Reusable logic extraction (useCatReminder)
- **Service Layer**: Centralized API communication
- **Type Safety**: Comprehensive TypeScript interfaces

### Backend Patterns
- **MVC Architecture**: Controllers, Models, and Routes separation
- **Repository Pattern**: Data access abstraction layer
- **Service Layer**: Business logic and external integrations
- **Middleware Chain**: Authentication and request processing
- **Schema Validation**: Joi-based input validation

### Cross-Cutting Concerns
- **Authentication**: JWT tokens with OAuth integration
- **Testing**: Jest unit tests for both frontend and backend
- **Type Safety**: Shared TypeScript interfaces
- **Environment Configuration**: Separate development and production settings