import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Mail, Settings, LogOut, User as UserIcon } from 'lucide-react';

interface NavbarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentTab, setCurrentTab }) => {
  const { user, logout } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!user) return null;

  return (
    <nav className="navbar">
      <a href="/" className="nav-brand" onClick={(e) => { e.preventDefault(); setCurrentTab('compose'); }}>
        <Mail size={24} color="#3b82f6" />
        <span>Bulk Email Sender</span>
      </a>

      <div className="nav-links">
        <button
          className={`nav-link ${currentTab === 'compose' ? 'active' : ''}`}
          onClick={() => setCurrentTab('compose')}
        >
          Compose
        </button>
        <button
          className={`nav-link ${currentTab === 'report' ? 'active' : ''}`}
          onClick={() => setCurrentTab('report')}
        >
          Reports
        </button>
        <button
          className={`nav-link ${currentTab === 'configs' ? 'active' : ''}`}
          onClick={() => setCurrentTab('configs')}
        >
          My Configs
        </button>
      </div>

      <div className={`user-menu ${dropdownOpen ? 'open' : ''}`} ref={dropdownRef}>
        <button className="user-button" onClick={() => setDropdownOpen(!dropdownOpen)}>
          <UserIcon size={18} />
          <span>{user.name}</span>
        </button>
        
        <div className="user-dropdown">
          <div style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid var(--border-color)' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Signed in as</div>
            <div style={{ fontWeight: 600, fontSize: '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</div>
          </div>
          
          <button className="dropdown-item" onClick={() => { setCurrentTab('configs'); setDropdownOpen(false); }}>
            <Settings size={16} />
            <span>SMTP Configurations</span>
          </button>
          
          <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '0' }} />
          
          <button className="dropdown-item danger" onClick={() => logout()}>
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </nav>
  );
};
