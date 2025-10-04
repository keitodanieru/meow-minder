import React from 'react';
import styles from './EmptyState.module.css';

interface EmptyStateProps {
  onAddTask: () => void;
}

const EmptyState: React.FC<EmptyStateProps> = ({ onAddTask }) => {
  return (
    <div className={styles.emptyState}>
      <div className={styles.content}>
        <div className={styles.illustration}>
          <span className={styles.catEmoji}>🐱</span>
        </div>
        <h2 className={styles.title}>No tasks yet!</h2>
        <p className={styles.description}>
          Start organizing your tasks with a purr-fect system. 
          Create your first task to get started.
        </p>
        <button 
          className={styles.addButton}
          onClick={onAddTask}
          type="button"
        >
          <span className={styles.buttonIcon}>➕</span>
          Add Task
        </button>
      </div>
    </div>
  );
};

export default EmptyState;