import React from 'react';
import { UrgencyLevel, URGENCY_LEVELS } from '../types';
import styles from './UrgencyFilter.module.css';

interface UrgencyFilterProps {
  selectedUrgency: UrgencyLevel | 'all';
  onUrgencyChange: (urgency: UrgencyLevel | 'all') => void;
}

export const UrgencyFilter: React.FC<UrgencyFilterProps> = React.memo(({
  selectedUrgency,
  onUrgencyChange
}) => {
  return (
    <div className={styles.urgencyFilter}>
      <h3 className={styles.title}>Filter by Urgency</h3>
      <div className={styles.filterButtons}>
        <button
          className={`${styles.filterButton} ${selectedUrgency === 'all' ? styles.active : ''}`}
          onClick={() => onUrgencyChange('all')}
          aria-pressed={selectedUrgency === 'all'}
        >
          All Tasks
        </button>
        
        {Object.values(URGENCY_LEVELS).map((urgencyInfo) => (
          <button
            key={urgencyInfo.level}
            className={`${styles.filterButton} ${styles[urgencyInfo.level]} ${
              selectedUrgency === urgencyInfo.level ? styles.active : ''
            }`}
            onClick={() => onUrgencyChange(urgencyInfo.level)}
            aria-pressed={selectedUrgency === urgencyInfo.level}
            title={urgencyInfo.description}
          >
            <span className={styles.emoji}>{urgencyInfo.emoji}</span>
            <span className={styles.label}>{urgencyInfo.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
});

UrgencyFilter.displayName = 'UrgencyFilter';

export default UrgencyFilter;