import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { NotificationProvider } from './components/notifications/NotificationProvider';
import NotificationContainer from './components/notifications/NotificationContainer';
import ErrorBoundary from './components/ErrorBoundary';
import { AuthForm } from './components/auth/AuthForm';
import { Layout } from './components/layout';
import HomePage from './components/HomePage';
import { supabaseTaskApi } from './services/supabaseApi';
import { Task } from './types';
import './App.css';

const AppContent: React.FC = () => {
  const { user, loading } = useAuth();
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);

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
      <AuthForm 
        mode={authMode} 
        onToggleMode={handleToggleAuthMode} 
      />
    );
  }

  // Show main app if user is authenticated
  return (
    <Layout userEmail={user.email || undefined}>
      <HomePage 
        tasks={tasks} 
        onTasksChange={loadTasks}
        loading={tasksLoading}
      />
      <NotificationContainer />
    </Layout>
  );
};

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <NotificationProvider>
          <AppContent />
        </NotificationProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;