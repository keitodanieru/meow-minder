import React, { useMemo } from 'react';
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
export const CatReminder: React.FC<CatReminderProps> = React.memo(({
  urgencyLevel,
  onClick,
  className
}) => {
  // Memoize computed values to avoid recalculation on every render
  const catEmoji = useMemo(() => {
    switch (urgencyLevel) {
      case 'codered':
        return '🐱🔥';
      case 'staredown':
        return '👁️👁️';
      default:
        return '🐱';
    }
  }, [urgencyLevel]);

  const animationClass = useMemo(() => {
    switch (urgencyLevel) {
      case 'codered':
        return styles.codeRedAnimation;
      case 'staredown':
        return styles.stareDownAnimation;
      default:
        return styles.defaultAnimation;
    }
  }, [urgencyLevel]);

  const ariaLabel = useMemo(() => {
    switch (urgencyLevel) {
      case 'codered':
        return 'Code Red urgent tasks need attention! Click to view.';
      case 'staredown':
        return 'Stare Down tasks need attention! Click to view.';
      default:
        return 'Urgent tasks need attention! Click to view.';
    }
  }, [urgencyLevel]);

  const reminderText = useMemo(() => {
    return urgencyLevel === 'codered' ? 'Code Red!' : 'Pay Attention!';
  }, [urgencyLevel]);

  return (
    <button
      className={`${styles.catReminder} ${animationClass} ${className || ''}`}
      onClick={onClick}
      aria-label={ariaLabel}
      title={ariaLabel}
      type="button"
    >
      <span className={styles.catEmoji} role="img" aria-hidden="true">
        {catEmoji}
      </span>
      <span className={styles.reminderText}>
        {reminderText}
      </span>
    </button>
  );
});

CatReminder.displayName = 'CatReminder';

export default CatReminder;