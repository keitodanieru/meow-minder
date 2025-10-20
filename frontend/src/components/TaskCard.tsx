import React, { useState, useMemo, useCallback } from 'react';
import { Task } from '../types';
import { UrgencyIndicator } from './UrgencyIndicator';
import styles from './TaskCard.module.css';

interface TaskCardProps {
  task: Task;
  onEdit?: (task: Task) => void;
  onDelete?: (taskId: string) => void;
  onToggleCompletion?: (taskId: string, completed: boolean) => void;
  onToggleStep?: (taskId: string, stepId: string, completed: boolean) => void;
  expanded?: boolean;
  onClick?: () => void;
  isHighlighted?: boolean;
  id?: string;
}

export const TaskCard: React.FC<TaskCardProps> = React.memo(({
  task,
  onEdit,
  onDelete,
  onToggleCompletion,
  onToggleStep,
  expanded = false,
  onClick,
  isHighlighted = false,
  id
}) => {
  const [isExpanded, setIsExpanded] = useState(expanded);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Memoize date formatting to avoid recalculation on every render
  const formatDate = useCallback((date: Date) => {
    const taskDate = new Date(date);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Reset time parts for comparison
    today.setHours(0, 0, 0, 0);
    tomorrow.setHours(0, 0, 0, 0);
    taskDate.setHours(0, 0, 0, 0);

    if (taskDate.getTime() === today.getTime()) {
      return 'Today';
    } else if (taskDate.getTime() === tomorrow.getTime()) {
      return 'Tomorrow';
    } else if (taskDate < today) {
      return `Overdue (${taskDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})`;
    } else {
      return taskDate.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: taskDate.getFullYear() !== today.getFullYear() ? 'numeric' : undefined
      });
    }
  }, []);

  const isOverdue = useCallback(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const deadline = new Date(task.deadline);
    deadline.setHours(0, 0, 0, 0);
    return deadline < today && !task.completed;
  }, [task.deadline, task.completed]);

  const handleToggleExpand = useCallback(() => {
    if (onClick) {
      onClick();
    } else {
      setIsExpanded(!isExpanded);
    }
  }, [onClick, isExpanded]);

  const handleToggleCompletion = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (onToggleCompletion) {
      onToggleCompletion(task.id, !task.completed);
    }
  }, [onToggleCompletion, task.id, task.completed]);

  const handleEdit = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (onEdit) {
      onEdit(task);
    }
  }, [onEdit, task]);

  const handleDeleteClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setShowDeleteConfirm(true);
  }, []);

  const handleConfirmDelete = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDelete) {
      onDelete(task.id);
    }
    setShowDeleteConfirm(false);
  }, [onDelete, task.id]);

  const handleCancelDelete = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setShowDeleteConfirm(false);
  }, []);

  const handleToggleStep = useCallback((stepId: string, completed: boolean) => {
    if (onToggleStep) {
      onToggleStep(task.id, stepId, completed);
    }
  }, [onToggleStep, task.id]);

  // Memoize expensive calculations
  const { completedSteps, totalSteps, progressPercentage } = useMemo(() => {
    const completed = task.breakdown.filter(step => step.completed).length;
    const total = task.breakdown.length;
    const percentage = total > 0 ? (completed / total) * 100 : 0;
    return { completedSteps: completed, totalSteps: total, progressPercentage: percentage };
  }, [task.breakdown]);

  return (
    <div
      id={id}
      className={`${styles.taskCard} ${task.completed ? styles.completed : ''} ${isOverdue() ? styles.overdue : ''} ${isExpanded ? styles.expanded : ''} ${isHighlighted ? styles.highlighted : ''}`}
      onClick={handleToggleExpand}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleToggleExpand();
        }
      }}
    >
      {/* Task Header */}
      <div className={styles.taskHeader}>
        <div className={styles.taskInfo}>
          <div className={styles.taskTitleRow}>
            <h3 className={styles.taskName}>{task.name}</h3>
            {task.completed && <span className={styles.completedBadge}>✓ Completed</span>}
          </div>
          <div className={styles.taskMeta}>
            <UrgencyIndicator urgencyLevel={task.urgencyLevel} size="small" />
            <span className={`${styles.deadline} ${isOverdue() ? styles.overdueText : ''}`}>
              {formatDate(task.deadline)}
            </span>
            {totalSteps > 0 && (
              <span className={styles.stepProgress}>
                {completedSteps}/{totalSteps} steps
              </span>
            )}
          </div>
        </div>

        <div className={styles.taskActions}>
          <button
            className={`${styles.toggleButton} ${task.completed ? styles.completedToggle : ''}`}
            onClick={handleToggleCompletion}
            aria-label={task.completed ? 'Mark as incomplete' : 'Mark as complete'}
            title={task.completed ? 'Mark as incomplete' : 'Mark as complete'}
          >
            {task.completed ? '✓' : '○'}
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      {totalSteps > 0 && !task.completed && (
        <div className={styles.progressBar}>
          <div
            className={styles.progressFill}
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
      )}

      {/* Expanded Content */}
      {isExpanded && (
        <div className={styles.expandedContent}>
          {/* Task Breakdown */}
          {task.breakdown && task.breakdown.length > 0 && (
            <div className={styles.breakdownSection}>
              <h4 className={styles.sectionTitle}>Task Breakdown</h4>
              <div className={styles.breakdownSteps}>
                {task.breakdown.map((step) => (
                  <div
                    key={step.id}
                    className={`${styles.step} ${step.completed ? styles.stepCompleted : ''}`}
                  >
                    <button
                      className={styles.stepToggle}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleStep(step.id, !step.completed);
                      }}
                      aria-label={step.completed ? 'Mark step as incomplete' : 'Mark step as complete'}
                    >
                      {step.completed ? '✓' : '○'}
                    </button>
                    <span className={styles.stepText}>{step.description}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Relevant Information */}
          {task.relevantInfo && task.relevantInfo.length > 0 && (
            <div className={styles.infoSection}>
              <h4 className={styles.sectionTitle}>Relevant Information</h4>
              <ul className={styles.infoList}>
                {task.relevantInfo.map((info, index) => (
                  <li key={index} className={styles.infoItem}>
                    {info}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Optional Link */}
          {task.link && (
            <div className={styles.linkSection}>
              <h4 className={styles.sectionTitle}>Resource Link</h4>
              <a
                href={task.link}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.linkButton}
                onClick={(e) => e.stopPropagation()}
              >
                🔗 Open Link
              </a>
            </div>
          )}

          {/* Action Buttons */}
          <div className={styles.actionButtons}>
            {!showDeleteConfirm ? (
              <>
                {onEdit && (
                  <button
                    className={`${styles.actionButton} ${styles.editButton}`}
                    onClick={handleEdit}
                  >
                    ✏️ Edit
                  </button>
                )}
                {onDelete && (
                  <button
                    className={`${styles.actionButton} ${styles.deleteButton}`}
                    onClick={handleDeleteClick}
                  >
                    🗑️ Delete
                  </button>
                )}
              </>
            ) : (
              <div className={styles.deleteConfirm}>
                <span className={styles.confirmText}>Delete this task?</span>
                <button
                  className={`${styles.actionButton} ${styles.confirmButton}`}
                  onClick={handleConfirmDelete}
                >
                  Yes, Delete
                </button>
                <button
                  className={`${styles.actionButton} ${styles.cancelButton}`}
                  onClick={handleCancelDelete}
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
});

TaskCard.displayName = 'TaskCard';

export default TaskCard;
