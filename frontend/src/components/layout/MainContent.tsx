import React from 'react';
import styles from './MainContent.module.css';

interface MainContentProps {
  children: React.ReactNode;
  className?: string;
}

const MainContent: React.FC<MainContentProps> = ({ children, className }) => {
  return (
    <main className={`${styles.mainContent} ${className || ''}`}>
      <div className={styles.container}>
        {children}
      </div>
    </main>
  );
};

export default MainContent;