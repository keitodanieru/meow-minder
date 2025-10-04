import React from 'react';
import styles from './Sidebar.module.css';

interface SidebarProps {
  isOpen?: boolean;
  onToggle?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ isOpen = true, onToggle }) => {
  const urgencyLevels = [
    { key: 'all', label: 'All Tasks', emoji: '📋', count: 0, isActive: true },
    { key: 'catnap', label: 'Catnap', emoji: '😴', count: 0, isActive: false },
    { key: 'radar', label: 'On your Radar', emoji: '🐈‍⬛', count: 0, isActive: false },
    { key: 'staredown', label: 'Stare Down', emoji: '👁️👁️', count: 0, isActive: false },
    { key: 'codered', label: 'Code Red', emoji: '🐱🔥', count: 0, isActive: false },
  ];

  return (
    <aside className={`${styles.sidebar} ${isOpen ? styles.open : styles.closed}`}>
      <div className={styles.sidebarContent}>
        <div className={styles.section}>
          <h3 className={styles.sectionTitle}>Urgency Levels</h3>
          <nav className={styles.nav}>
            {urgencyLevels.map((level) => (
              <button
                key={level.key}
                className={`${styles.navItem} ${level.isActive ? styles.active : ''}`}
                type="button"
                aria-label={`Filter by ${level.label}`}
              >
                <span className={styles.emoji}>{level.emoji}</span>
                <span className={styles.label}>{level.label}</span>
                <span className={styles.count}>{level.count}</span>
              </button>
            ))}
          </nav>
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