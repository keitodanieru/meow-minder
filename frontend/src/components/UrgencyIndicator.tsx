import React from 'react';
import { UrgencyLevel, URGENCY_LEVELS } from '../types';
import styles from './UrgencyIndicator.module.css';

interface UrgencyIndicatorProps {
  urgencyLevel: UrgencyLevel;
  size?: 'small' | 'medium' | 'large';
  showLabel?: boolean;
  className?: string;
}

export const UrgencyIndicator: React.FC<UrgencyIndicatorProps> = ({
  urgencyLevel,
  size = 'medium',
  showLabel = true,
  className = ''
}) => {
  const urgencyInfo = URGENCY_LEVELS[urgencyLevel];
  
  return (
    <div 
      className={`${styles.urgencyIndicator} ${styles[size]} ${styles[urgencyLevel]} ${className}`}
      title={urgencyInfo.description}
    >
      <span className={styles.emoji}>{urgencyInfo.emoji}</span>
      {showLabel && (
        <span className={styles.label}>{urgencyInfo.label}</span>
      )}
    </div>
  );
};

export default UrgencyIndicator;