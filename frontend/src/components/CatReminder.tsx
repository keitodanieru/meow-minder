import React from 'react';
import { UrgencyLevel } from '../types';
import styles from './CatReminder.module.css';

interface CatReminderProps {
  urgencyLevel: UrgencyLevel;
  onClick: () => void;
  className?: string;
}

/**
 * CatReminder component displays an animated cat that reminds users about urgent tasks
 * Different animations are shown based on the urgency level of incomplete tasks
 */
export const CatReminder: React.FC<CatReminderProps> = ({
  urgencyLevel,
  onClick,
  className
}) => {
  const getCatEmoji = (level: UrgencyLevel): string => {
    switch (level) {
      case 'codered':
        return '🐱🔥';
      case 'staredown':
        return '👁️👁️';
      default:
        return '🐱';
    }
  };

  const getAnimationClass = (level: UrgencyLevel): string => {
    switch (level) {
      case 'codered':
        return styles.codeRedAnimation;
      case 'staredown':
        return styles.stareDownAnimation;
      default:
        return styles.defaultAnimation;
    }
  };

  const getAriaLabel = (level: UrgencyLevel): string => {
    switch (level) {
      case 'codered':
        return 'Code Red urgent tasks need attention! Click to view.';
      case 'staredown':
        return 'Stare Down tasks need attention! Click to view.';
      default:
        return 'Urgent tasks need attention! Click to view.';
    }
  };

  return (
    <button
      className={`${styles.catReminder} ${getAnimationClass(urgencyLevel)} ${className || ''}`}
      onClick={onClick}
      aria-label={getAriaLabel(urgencyLevel)}
      title={getAriaLabel(urgencyLevel)}
      type="button"
    >
      <span className={styles.catEmoji} role="img" aria-hidden="true">
        {getCatEmoji(urgencyLevel)}
      </span>
      <span className={styles.reminderText}>
        {urgencyLevel === 'codered' ? 'Code Red!' : 'Pay Attention!'}
      </span>
    </button>
  );
};

export default CatReminder;