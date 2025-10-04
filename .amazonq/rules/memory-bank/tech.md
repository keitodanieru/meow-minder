# MeowMinder Technology Stack

## Programming Languages
- **TypeScript**: Primary language for both frontend and backend
- **JavaScript**: Build scripts and configuration files
- **CSS**: Styling with CSS Modules approach

## Frontend Technology Stack
- **React 18**: Component-based UI library
- **TypeScript**: Type-safe development
- **Vite**: Fast build tool and development server
- **CSS Modules**: Scoped styling approach
- **Jest**: Testing framework
- **ESLint**: Code linting and quality

### Frontend Dependencies
```json
"react": "^18.2.0"
"react-dom": "^18.2.0"
"@testing-library/react": "^14.0.0"
"@testing-library/jest-dom": "^6.0.0"
```

## Backend Technology Stack
- **Node.js**: JavaScript runtime environment
- **Express**: Web application framework
- **MongoDB**: NoSQL database with Mongoose ODM
- **JWT**: Authentication tokens
- **Google APIs**: Calendar integration
- **Joi**: Schema validation
- **bcryptjs**: Password hashing

### Backend Dependencies
```json
"express": "^4.18.2"
"mongoose": "^8.0.0"
"jsonwebtoken": "^9.0.2"
"googleapis": "^160.0.0"
"joi": "^17.11.0"
"bcryptjs": "^2.4.3"
```

## Development Tools
- **TypeScript Compiler**: Type checking and compilation
- **Nodemon**: Backend development server with hot reload
- **Jest**: Unit testing for both frontend and backend
- **Concurrently**: Run multiple development servers
- **ESLint**: Code quality and style enforcement

## Build Systems
- **Vite**: Frontend bundling and development server
- **TypeScript Compiler**: Backend compilation to JavaScript
- **npm scripts**: Orchestrated build and development workflows

## Development Commands

### Root Level Commands
```bash
npm run dev              # Start both frontend and backend
npm run build            # Build both applications
npm run test             # Run all tests
npm run install:all      # Install all dependencies
```

### Frontend Commands
```bash
npm run dev              # Start Vite development server (port 3000)
npm run build            # Build for production
npm run lint             # Run ESLint
npm run test             # Run Jest tests
```

### Backend Commands
```bash
npm run dev              # Start nodemon development server (port 5000)
npm run build            # Compile TypeScript to JavaScript
npm run start            # Run production server
npm run test             # Run Jest tests
```

## Environment Configuration
- **Frontend**: `.env.example` with VITE_API_URL configuration
- **Backend**: `.env.example` with MongoDB URI and JWT secrets
- **Development**: Separate environment files for local development
- **Production**: Environment variables for deployment

## Database
- **MongoDB**: Document-based NoSQL database
- **Mongoose**: ODM for schema definition and validation
- **MongoDB Memory Server**: In-memory database for testing

## External Integrations
- **Google Calendar API**: Task deadline integration
- **Google OAuth 2.0**: User authentication and authorization
- **JWT Tokens**: Stateless authentication mechanism