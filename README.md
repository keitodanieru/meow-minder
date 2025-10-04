# MeowMinder 🐱

A cat-themed task management application that combines productivity with playful interactions.

## Features

- Task creation with breakdown and urgency levels
- Calendar integration for deadline management
- Interactive cat reminder system
- Four-tier urgency system with cat-themed levels
- Responsive web design

## Project Structure

```
meow-minder/
├── frontend/          # React TypeScript frontend
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── types/
│   │   └── utils/
│   └── package.json
├── backend/           # Node.js Express backend
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   └── services/
│   └── package.json
└── package.json       # Root package.json for scripts
```

## Development Setup

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```

2. **Set up environment variables:**
   ```bash
   cp backend/.env.example backend/.env
   # Edit backend/.env with your MongoDB URI and other settings
   ```

3. **Start development servers:**
   ```bash
   npm run dev
   ```

   This will start both the frontend (http://localhost:3000) and backend (http://localhost:5000) servers.

## Available Scripts

- `npm run dev` - Start both frontend and backend in development mode
- `npm run build` - Build both frontend and backend for production
- `npm run test` - Run tests for both frontend and backend
- `npm run install:all` - Install dependencies for all packages

## Technology Stack

### Frontend
- React 18 with TypeScript
- Vite for build tooling
- CSS Modules for styling
- Jest for testing

### Backend
- Node.js with Express
- TypeScript
- MongoDB with Mongoose
- JWT for authentication
- Jest for testing

## Requirements

- Node.js 18+
- MongoDB (local or cloud instance)
- npm or yarn

## Getting Started

1. Clone the repository
2. Follow the development setup steps above
3. Open http://localhost:3000 to view the application
4. The API will be available at http://localhost:5000

## Contributing

This project follows the spec-driven development methodology. See the `.kiro/specs/meow-minder/` directory for detailed requirements, design, and implementation tasks.