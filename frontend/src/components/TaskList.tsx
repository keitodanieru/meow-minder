import React, { useState, useMemo, useCallback } from 'react';
import { Task, UrgencyLevel } from '../types';
import { UrgencyFilter } from './UrgencyFilter';
import { TaskCard } from './TaskCard';
import { filterTasksByUrgency } from '../utils/urgencyUtils';
import styles from './TaskList.module.css';

interface TaskListProps {
  tasks: Task[];
  onTaskToggle?: (taskId: string, completed: boolean) => void;
  onTaskEdit?: (task: Task) => void;
  onTaskDelete?: (taskId: string) => void;
  onStepToggle?: (taskId: string, stepId: string, completed: boolean) => void;
  highlightedTaskId?: string | null;
  className?: string;
}

export const TaskList: React.FC<TaskListProps> = React.memo(({
  tasks,
  onTaskToggle,
  onTaskEdit,
  onTaskDelete,
  onStepToggle,
  highlightedTaskId,
  className = ''
}) => {
  const [selectedUrgency, setSelectedUrgency] = useState<UrgencyLevel | 'all'>('all');

  // Filter tasks based on selected urgency level
  const filteredTasks = useMemo(() => {
    return filterTasksByUrgency(tasks, selectedUrgency);
  }, [tasks, selectedUrgency]);

  // Memoize handlers to prevent unnecessary re-renders
  const handleUrgencyChange = useCallback((urgency: UrgencyLevel | 'all') => {
    setSelectedUrgency(urgency);
  }, []);

  const handleTaskToggle = useCallback((taskId: string, completed: boolean) => {
    if (onTaskToggle) {
      onTaskToggle(taskId, completed);
    }
  }, [onTaskToggle]);

  const handleTaskEdit = useCallback((task: Task) => {
    if (onTaskEdit) {
      onTaskEdit(task);
    }
  }, [onTaskEdit]);

  const handleTaskDelete = useCallback((taskId: string) => {
    if (onTaskDelete) {
      onTaskDelete(taskId);
    }
  }, [onTaskDelete]);

  const handleStepToggle = useCallback((taskId: string, stepId: string, completed: boolean) => {
    if (onStepToggle) {
      onStepToggle(taskId, stepId, completed);
    }
  }, [onStepToggle]);

  return (
    <div className={`${styles.taskList} ${className}`} role="region" aria-label="Task management">
      {/* Urgency Filter */}
      <nav aria-label="Task urgency filter">
        <UrgencyFilter
          selectedUrgency={selectedUrgency}
          onUrgencyChange={handleUrgencyChange}
        />
      </nav>

      {/* Task List Content */}
      <div className={styles.taskListContent}>
        {filteredTasks.length === 0 ? (
          <div className={styles.noTasksFound} role="status" aria-live="polite">
            <div className={styles.noTasksIcon} aria-hidden="true">🔍</div>
            <h3 className={styles.noTasksTitle}>
              {selectedUrgency === 'all' ? 'No tasks yet!' : 'No tasks found'}
            </h3>
            <p className={styles.noTasksMessage}>
              {selectedUrgency === 'all' 
                ? 'Create your first task to get started!'
                : `No tasks found with ${selectedUrgency === 'catnap' ? 'Catnap 😴' : 
                    selectedUrgency === 'radar' ? 'On your Radar 🐈‍⬛' :
                    selectedUrgency === 'staredown' ? 'Stare Down 👁️👁️' :
                    'Code Red 🐱🔥'} urgency level.`
              }
            </p>
          </div>
        ) : (
          <ul 
            className={styles.tasks} 
            role="list" 
            aria-label={`${filteredTasks.length} ${filteredTasks.length === 1 ? 'task' : 'tasks'}`}
          >
            {filteredTasks.map((task) => (
              <li key={task.id} role="listitem">
                <TaskCard
                  task={task}
                  onEdit={onTaskEdit ? handleTaskEdit : undefined}
                  onDelete={onTaskDelete ? handleTaskDelete : undefined}
                  onToggleCompletion={onTaskToggle ? handleTaskToggle : undefined}
                  onToggleStep={onStepToggle ? handleStepToggle : undefined}
                  isHighlighted={highlightedTaskId === task.id}
                  id={`task-${task.id}`}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
});

TaskList.displayName = 'TaskList';

export default TaskList;