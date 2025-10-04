import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import SyncStatusIndicator from '../sync/SyncStatusIndicator';
import styles from './Header.module.css';

interface HeaderProps {
  userEmail?: string;
  onMenuToggle?: () => void;
}

const Header: React.FC<HeaderProps> = ({ userEmail, onMenuToggle }) => {
  const { signOut } = useAuth();
  const [showUserMenu, setShowUserMenu] = useState(false);

  const handleConnectCalendar = () => {
    // TODO: Implement calendar connection in future tasks
    console.log('Connect calendar clicked - will be implemented in future tasks');
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  return (
    <header className={styles.header}>
      <div className={styles.container}>
        <div className={styles.leftSection}>
          <button 
            className={styles.menuButton}
            onClick={onMenuToggle}
            type="button"
            aria-label="Toggle menu"
          >
            ☰
          </button>
          <div className={styles.logo}>
            <h1 className={styles.title}>🐱 MeowMinder</h1>
          </div>
        </div>
        <nav className={styles.nav}>
          <SyncStatusIndicator />
          <button 
            className={styles.connectButton}
            onClick={handleConnectCalendar}
            type="button"
          >
            📅 Connect Calendar
          </button>
          {userEmail && (
            <div className={styles.userInfo}>
              <span className={styles.userEmail}>{userEmail}</span>
              <div className={styles.userMenu}>
                <button
                  className={styles.avatar}
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  type="button"
                  aria-label="User menu"
                >
                  {userEmail.charAt(0).toUpperCase()}
                </button>
                {showUserMenu && (
                  <div className={styles.userDropdown}>
                    <button
                      className={styles.signOutButton}
                      onClick={handleSignOut}
                      type="button"
                    >
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
};

export default Header;