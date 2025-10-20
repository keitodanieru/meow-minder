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
    <header className={styles.header} role="banner">
      <div className={styles.container}>
        <div className={styles.leftSection}>
          <button 
            className={styles.menuButton}
            onClick={onMenuToggle}
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={false}
          >
            <span aria-hidden="true">☰</span>
          </button>
          <div className={styles.logo}>
            <h1 className={styles.title}>
              <span aria-hidden="true">🐱</span> MeowMinder
            </h1>
          </div>
        </div>
        <nav className={styles.nav} aria-label="Main navigation">
          <SyncStatusIndicator />
          <button 
            className={styles.connectButton}
            onClick={handleConnectCalendar}
            type="button"
            aria-label="Connect calendar application"
          >
            <span aria-hidden="true">📅</span> Connect Calendar
          </button>
          {userEmail && (
            <div className={styles.userInfo}>
              <span className={styles.userEmail} aria-label={`Logged in as ${userEmail}`}>
                {userEmail}
              </span>
              <div className={styles.userMenu}>
                <button
                  className={styles.avatar}
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  type="button"
                  aria-label="User menu"
                  aria-expanded={showUserMenu}
                  aria-haspopup="true"
                >
                  {userEmail.charAt(0).toUpperCase()}
                </button>
                {showUserMenu && (
                  <div 
                    className={styles.userDropdown}
                    role="menu"
                    aria-label="User menu options"
                  >
                    <button
                      className={styles.signOutButton}
                      onClick={handleSignOut}
                      type="button"
                      role="menuitem"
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