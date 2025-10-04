import React, { useState, useEffect } from 'react';
import Header from './Header';
import Sidebar from './Sidebar';
import MainContent from './MainContent';
import styles from './Layout.module.css';

interface LayoutProps {
  children: React.ReactNode;
  userEmail?: string;
}

const Layout: React.FC<LayoutProps> = ({ children, userEmail }) => {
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
        <Sidebar isOpen={sidebarOpen} onToggle={toggleSidebar} />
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