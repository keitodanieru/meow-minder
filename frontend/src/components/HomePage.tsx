import React, { useState } from 'react';
import EmptyState from './EmptyState';
import TaskForm from './TaskForm';
import TaskList from './TaskList';
import CatReminder from './CatReminder';
import { TaskCreateRequest, Task, UrgencyLevel } from '../types';
import { supabaseTaskApi } from '../services/supabaseApi';
import { useCatReminder, getMostUrgentTask } from '../hooks/useCatReminder';
import { useNotifications } from './notifications/NotificationProvider';
import { filterTasksByUrgency } from '../utils/urgencyUtils';
import styles from './HomePage.module.css';

interface HomePageProps {
  tasks?: Task[];
  onTasksChange?: () => void;
  loading?: boolean;
  urgencyFilter?: UrgencyLevel | 'all';
}

const HomePage: React.FC<HomePageProps> = ({ tasks = [], onTasksChange, urgencyFilter = 'all' }) => {
  const [isTaskFormOpen, setIsTaskFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [highlightedTaskId, setHighlightedTaskId] = useState<string | null>(null);
  const { addNotification } = useNotifications();

  // Filter tasks based on urgency filter
  const filteredTasks = filterTasksByUrgency(tasks, urgencyFilter);

  // Cat reminder logic
  const { shouldShowCat, urgencyLevel } = useCatReminder(tasks);

  const handleAddTask = () => {
    setIsTaskFormOpen(true);
  };

  const handleCloseTaskForm = () => {
    setIsTaskFormOpen(false);
    setEditingTask(null);
  };

  const handleSubmitTask = async (taskData: TaskCreateRequest) => {
    setIsSubmitting(true);
    try {
      if (editingTask) {
        // Update existing task
        console.log('Updating task:', editingTask.id, taskData);
        
        const result = await supabaseTaskApi.update(editingTask.id, taskData);
        
        if (result.success) {
          setIsTaskFormOpen(false);
          setEditingTask(null);
          addNotification({
            type: 'success',
            message: 'Task updated successfully!'
          });
          console.log('Updated task:', result.data);
          if (onTasksChange) onTasksChange();
        } else {
          const errorMessage = result.error?.message || 'Failed to update task';
          addNotification({
            type: 'error',
            message: `Error updating task: ${errorMessage}`
          });
          console.error('Task update error:', result.error);
        }
      } else {
        // Create new task
        console.log('Creating task:', taskData);
        
        const result = await supabaseTaskApi.create(taskData);
        
        if (result.success) {
          setIsTaskFormOpen(false);
          addNotification({
            type: 'success',
            message: 'Task created successfully!'
          });
          console.log('Created task:', result.data);
          if (onTasksChange) onTasksChange();
        } else {
          const errorMessage = result.error?.message || 'Failed to create task';
          addNotification({
            type: 'error',
            message: `Error creating task: ${errorMessage}`
          });
          console.error('Task creation error:', result.error);
        }
      }
    } catch (error) {
      console.error('Error submitting task:', error);
      addNotification({
        type: 'error',
        message: 'Network error. Please check your connection and try again.'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditTask = (task: Task) => {
    setEditingTask(task);
    setIsTaskFormOpen(true);
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      const result = await supabaseTaskApi.delete(taskId);
      
      if (result.success) {
        addNotification({
          type: 'success',
          message: 'Task deleted successfully!'
        });
        console.log('Deleted task:', taskId);
        if (onTasksChange) onTasksChange();
      } else {
        const errorMessage = result.error?.message || 'Failed to delete task';
        addNotification({
          type: 'error',
          message: `Error deleting task: ${errorMessage}`
        });
        console.error('Task deletion error:', result.error);
      }
    } catch (error) {
      console.error('Error deleting task:', error);
      addNotification({
        type: 'error',
        message: 'Network error. Please check your connection and try again.'
      });
    }
  };

  const handleToggleTask = async (taskId: string, completed: boolean) => {
    try {
      const result = await supabaseTaskApi.update(taskId, { completed });
      
      if (result.success) {
        console.log('Task toggled:', taskId, completed);
        if (onTasksChange) onTasksChange();
      } else {
        const errorMessage = result.error?.message || 'Failed to update task';
        addNotification({
          type: 'error',
          message: `Error updating task: ${errorMessage}`
        });
        console.error('Task toggle error:', result.error);
      }
    } catch (error) {
      console.error('Error toggling task:', error);
      addNotification({
        type: 'error',
        message: 'Network error. Please check your connection and try again.'
      });
    }
  };

  const handleToggleStep = async (taskId: string, stepId: string, completed: boolean) => {
    try {
      // Find the task and update the specific step
      const task = tasks.find(t => t.id === taskId);
      if (!task) return;

      const updatedBreakdown = task.breakdown.map(step =>
        step.id === stepId ? { ...step, completed } : step
      );

      const result = await supabaseTaskApi.update(taskId, {
        breakdown: updatedBreakdown.map(step => step.description)
      });
      
      if (result.success) {
        console.log('Step toggled:', taskId, stepId, completed);
        if (onTasksChange) onTasksChange();
      } else {
        const errorMessage = result.error?.message || 'Failed to update step';
        addNotification({
          type: 'error',
          message: `Error updating step: ${errorMessage}`
        });
        console.error('Step toggle error:', result.error);
      }
    } catch (error) {
      console.error('Error toggling step:', error);
      addNotification({
        type: 'error',
        message: 'Network error. Please check your connection and try again.'
      });
    }
  };

  const handleCatClick = () => {
    const mostUrgentTask = getMostUrgentTask(tasks);
    if (mostUrgentTask) {
      // Highlight the most urgent task
      setHighlightedTaskId(mostUrgentTask.id);
      
      // Scroll to the task if it exists in the DOM
      setTimeout(() => {
        const taskElement = document.getElementById(`task-${mostUrgentTask.id}`);
        if (taskElement) {
          taskElement.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'center' 
          });
        }
      }, 100);
      
      // Clear highlight after 3 seconds
      setTimeout(() => {
        setHighlightedTaskId(null);
      }, 3000);
    }
  };

  const hasTasks = tasks.length > 0;

  return (
    <main className={styles.homePage} role="main" aria-label="Task management">
      {!hasTasks ? (
        <EmptyState onAddTask={handleAddTask} />
      ) : (
        <div className={styles.tasksView}>
          <header className={styles.header}>
            <div className={styles.titleSection}>
              <h1 className={styles.pageTitle}>Your Tasks</h1>
              <p className={styles.subtitle} aria-live="polite" aria-atomic="true">
                {tasks.length === 1 ? '1 task' : `${tasks.length} tasks`}
              </p>
            </div>
            <button 
              className={styles.addTaskButton}
              onClick={handleAddTask}
              type="button"
              aria-label="Add new task"
            >
              <span className={styles.buttonIcon} aria-hidden="true">➕</span>
              Add Task
            </button>
          </header>
          <section className={styles.tasksList} aria-label="Task list">
            <TaskList 
              tasks={filteredTasks}
              onTaskToggle={handleToggleTask}
              onTaskEdit={handleEditTask}
              onTaskDelete={handleDeleteTask}
              onStepToggle={handleToggleStep}
              highlightedTaskId={highlightedTaskId}
            />
          </section>
        </div>
      )}
      
      {/* Task Form Modal */}
      <TaskForm
        isOpen={isTaskFormOpen}
        onClose={handleCloseTaskForm}
        onSubmit={handleSubmitTask}
        isSubmitting={isSubmitting}
        initialTask={editingTask || undefined}
      />

      {/* Cat Reminder - shows for urgent incomplete tasks */}
      {shouldShowCat && urgencyLevel && (
        <aside aria-label="Urgent task reminder">
          <CatReminder
            urgencyLevel={urgencyLevel}
            onClick={handleCatClick}
          />
        </aside>
      )}
    </main>
  );
};

export default HomePage;