import React, { useState, useEffect } from 'react';
import Header from './Header';
import Sidebar from './Sidebar';
import MainContent from './MainContent';
import { Task, UrgencyLevel } from '../../types';
import styles from './Layout.module.css';

interface LayoutProps {
  children: React.ReactNode;
  userEmail?: string;
  tasks?: Task[];
  activeFilter?: UrgencyLevel | 'all';
  onFilterChange?: (filter: UrgencyLevel | 'all') => void;
}

const Layout: React.FC<LayoutProps> = ({ 
  children, 
  userEmail, 
  tasks = [],
  activeFilter = 'all',
  onFilterChange 
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth <= 768;
      setIsMobile(mobile);
      if (mobile) {
        setSidebarOpen(false);
      }
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  return (
    <div className={styles.layout}>
      <Header userEmail={userEmail} onMenuToggle={toggleSidebar} />
      <div className={styles.body}>
        <Sidebar 
          isOpen={sidebarOpen} 
          onToggle={toggleSidebar}
          tasks={tasks}
          activeFilter={activeFilter}
          onFilterChange={onFilterChange}
        />
        <MainContent>
          {children}
        </MainContent>
        {isMobile && sidebarOpen && (
          <div 
            className={styles.overlay} 
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </div>
    </div>
  );
};

export default Layout;