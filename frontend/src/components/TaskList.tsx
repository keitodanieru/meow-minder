import React, { useState, useMemo } from 'react';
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

export const TaskList: React.FC<TaskListProps> = ({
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

  const handleUrgencyChange = (urgency: UrgencyLevel | 'all') => {
    setSelectedUrgency(urgency);
  };

  const handleTaskToggle = (taskId: string, completed: boolean) => {
    if (onTaskToggle) {
      onTaskToggle(taskId, completed);
    }
  };

  const handleTaskEdit = (task: Task) => {
    if (onTaskEdit) {
      onTaskEdit(task);
    }
  };

  const handleTaskDelete = (taskId: string) => {
    if (onTaskDelete) {
      onTaskDelete(taskId);
    }
  };

  const handleStepToggle = (taskId: string, stepId: string, completed: boolean) => {
    if (onStepToggle) {
      onStepToggle(taskId, stepId, completed);
    }
  };

  return (
    <div className={`${styles.taskList} ${className}`}>
      {/* Urgency Filter */}
      <UrgencyFilter
        selectedUrgency={selectedUrgency}
        onUrgencyChange={handleUrgencyChange}
      />

      {/* Task List Content */}
      <div className={styles.taskListContent}>
        {filteredTasks.length === 0 ? (
          <div className={styles.noTasksFound}>
            <div className={styles.noTasksIcon}>🔍</div>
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
          <div className={styles.tasks}>
            {filteredTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                onEdit={onTaskEdit ? handleTaskEdit : undefined}
                onDelete={onTaskDelete ? handleTaskDelete : undefined}
                onToggleCompletion={onTaskToggle ? handleTaskToggle : undefined}
                onToggleStep={onStepToggle ? handleStepToggle : undefined}
                isHighlighted={highlightedTaskId === task.id}
                id={`task-${task.id}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default TaskList;