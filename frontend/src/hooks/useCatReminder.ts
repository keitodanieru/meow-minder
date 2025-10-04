import { useMemo } from 'react';
import { Task, UrgencyLevel } from '../types';

interface CatReminderState {
  shouldShowCat: boolean;
  urgencyLevel: UrgencyLevel | null;
  urgentTask: Task | null;
}

/**
 * Custom hook to manage cat reminder logic
 * Shows cat based on incomplete urgent tasks with priority system
 */
export const useCatReminder = (tasks: Task[]): CatReminderState => {
  return useMemo(() => {
    // Filter incomplete tasks
    const incompleteTasks = tasks.filter(task => !task.completed);
    
    // Find Code Red tasks (highest priority)
    const codeRedTasks = incompleteTasks.filter(task => task.urgencyLevel === 'codered');
    
    if (codeRedTasks.length > 0) {
      // Show cat for Code Red tasks (highest priority)
      return {
        shouldShowCat: true,
        urgencyLevel: 'codered',
        urgentTask: codeRedTasks[0] // Get the first Code Red task
      };
    }
    
    // Find Stare Down tasks (medium-high priority)
    const stareDownTasks = incompleteTasks.filter(task => task.urgencyLevel === 'staredown');
    
    if (stareDownTasks.length > 0) {
      // Show cat for Stare Down tasks only if no Code Red tasks exist
      return {
        shouldShowCat: true,
        urgencyLevel: 'staredown',
        urgentTask: stareDownTasks[0] // Get the first Stare Down task
      };
    }
    
    // No urgent tasks found, hide cat
    return {
      shouldShowCat: false,
      urgencyLevel: null,
      urgentTask: null
    };
  }, [tasks]);
};

/**
 * Utility function to get the most urgent incomplete task
 * Used for navigation when cat is clicked
 */
export const getMostUrgentTask = (tasks: Task[]): Task | null => {
  const incompleteTasks = tasks.filter(task => !task.completed);
  
  // Priority order: codered > staredown > radar > catnap
  const urgencyOrder: UrgencyLevel[] = ['codered', 'staredown', 'radar', 'catnap'];
  
  for (const urgencyLevel of urgencyOrder) {
    const tasksAtLevel = incompleteTasks.filter(task => task.urgencyLevel === urgencyLevel);
    if (tasksAtLevel.length > 0) {
      // Return the task with the earliest deadline at this urgency level
      return tasksAtLevel.sort((a, b) => 
        new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
      )[0];
    }
  }
  
  return null;
};

/**
 * Utility function to check if there are any urgent incomplete tasks
 * Urgent tasks are Code Red or Stare Down level
 */
export const hasUrgentIncompleteTasks = (tasks: Task[]): boolean => {
  return tasks.some(task => 
    !task.completed && (task.urgencyLevel === 'codered' || task.urgencyLevel === 'staredown')
  );
};

/**
 * Utility function to get count of urgent incomplete tasks by level
 */
export const getUrgentTaskCounts = (tasks: Task[]): { codeRed: number; stareDown: number } => {
  const incompleteTasks = tasks.filter(task => !task.completed);
  
  return {
    codeRed: incompleteTasks.filter(task => task.urgencyLevel === 'codered').length,
    stareDown: incompleteTasks.filter(task => task.urgencyLevel === 'staredown').length
  };
};