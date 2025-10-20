import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { Task, UrgencyLevel } from '../../types';
import { getUrgencyLevelCounts } from '../../utils/urgencyUtils';
import styles from './Sidebar.module.css';

interface SidebarProps {
  isOpen?: boolean;
  onToggle?: () => void;
  tasks?: Task[];
  activeFilter?: UrgencyLevel | 'all';
  onFilterChange?: (filter: UrgencyLevel | 'all') => void;
}

const Sidebar: React.FC<SidebarProps> = ({ 
  isOpen = true, 
  onToggle, 
  tasks = [],
  activeFilter = 'all',
  onFilterChange 
}) => {
  const { theme, toggleTheme } = useTheme();
  
  // Calculate task counts by urgency level
  const urgencyCounts = getUrgencyLevelCounts(tasks);
  const totalCount = tasks.length;

  const urgencyLevels = [
    { key: 'all' as const, label: 'All Tasks', emoji: '📋', count: totalCount },
    { key: 'catnap' as const, label: 'Catnap', emoji: '😴', count: urgencyCounts.catnap },
    { key: 'radar' as const, label: 'On your Radar', emoji: '🐈‍⬛', count: urgencyCounts.radar },
    { key: 'staredown' as const, label: 'Stare Down', emoji: '👁️👁️', count: urgencyCounts.staredown },
    { key: 'codered' as const, label: 'Code Red', emoji: '🐱🔥', count: urgencyCounts.codered },
  ];

  const handleFilterClick = (filter: UrgencyLevel | 'all') => {
    if (onFilterChange) {
      onFilterChange(filter);
    }
  };

  return (
    <aside className={`${styles.sidebar} ${isOpen ? styles.open : styles.closed}`}>
      <div className={styles.sidebarContent}>
        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>Urgency Levels</h3>
          <nav className={styles.nav}>
            {urgencyLevels.map((level) => (
              <button
                key={level.key}
                className={`${styles.navItem} ${activeFilter === level.key ? styles.active : ''}`}
                type="button"
                aria-label={`Filter by ${level.label}`}
                onClick={() => handleFilterClick(level.key)}
              >
                <span className={styles.emoji}>{level.emoji}</span>
                <span className={styles.label}>{level.label}</span>
                <span className={styles.count}>{level.count}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className={styles.section}>
          <button
            className={styles.themeToggle}
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            type="button"
          >
            <span className={styles.themeIcon}>
              {theme === 'light' ? '🌙' : '☀️'}
            </span>
            <span className={styles.themeLabel}>
              {theme === 'light' ? 'Night Mode' : 'Day Mode'}
            </span>
          </button>
        </div>
      </div>
      
      {onToggle && (
        <button
          className={styles.toggleButton}
          onClick={onToggle}
          aria-label={isOpen ? 'Close sidebar' : 'Open sidebar'}
          type="button"
        >
          {isOpen ? '◀' : '▶'}
        </button>
      )}
    </aside>
  );
};

export default Sidebar;