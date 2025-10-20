import React, { useState, useEffect, lazy, Suspense } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { NotificationProvider } from './components/notifications/NotificationProvider';
import ErrorBoundary from './components/ErrorBoundary';
import { supabaseTaskApi } from './services/supabaseApi';
import { Task, UrgencyLevel } from './types';
import './App.css';

// Lazy load components that are not immediately needed
const NotificationContainer = lazy(() => import('./components/notifications/NotificationContainer'));
const AuthForm = lazy(() => import('./components/auth/AuthForm').then(module => ({ default: module.AuthForm })));
const Layout = lazy(() => import('./components/layout').then(module => ({ default: module.Layout })));
const HomePage = lazy(() => import('./components/HomePage'));

const AppContent: React.FC = () => {
  const { user, loading } = useAuth();
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyLevel | 'all'>('all');

  // Load tasks when user is authenticated
  useEffect(() => {
    if (user) {
      loadTasks();
    } else {
      setTasks([]);
    }
  }, [user]);

  const loadTasks = async () => {
    setTasksLoading(true);
    try {
      const result = await supabaseTaskApi.getAll();
      if (result.success && result.data) {
        setTasks(result.data);
      } else {
        console.error('Failed to load tasks:', result.error);
      }
    } catch (error) {
      console.error('Error loading tasks:', error);
    } finally {
      setTasksLoading(false);
    }
  };

  const handleToggleAuthMode = () => {
    setAuthMode(authMode === 'signin' ? 'signup' : 'signin');
  };

  // Show loading spinner while checking authentication
  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        fontSize: '1.2rem',
        color: '#6b7280'
      }}>
        🐱 Loading MeowMinder...
      </div>
    );
  }

  // Show auth form if user is not authenticated
  if (!user) {
    return (
      <Suspense fallback={<div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        fontSize: '1.2rem',
        color: '#6b7280'
      }}>Loading...</div>}>
        <AuthForm 
          mode={authMode} 
          onToggleMode={handleToggleAuthMode} 
        />
      </Suspense>
    );
  }

  // Show main app if user is authenticated
  return (
    <Suspense fallback={<div style={{ 
      display: 'flex', 
      justifyContent: 'center', 
      alignItems: 'center', 
      height: '100vh',
      fontSize: '1.2rem',
      color: '#6b7280'
    }}>🐱 Loading MeowMinder...</div>}>
      <Layout 
        userEmail={user.email || undefined}
        tasks={tasks}
        activeFilter={urgencyFilter}
        onFilterChange={setUrgencyFilter}
      >
        <HomePage 
          tasks={tasks} 
          onTasksChange={loadTasks}
          loading={tasksLoading}
          urgencyFilter={urgencyFilter}
        />
        <NotificationContainer />
      </Layout>
    </Suspense>
  );
};

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <NotificationProvider>
            <a href="#main-content" className="skip-link">
              Skip to main content
            </a>
            <AppContent />
          </NotificationProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;