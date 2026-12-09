import { NavLink } from 'react-router-dom';
import { Home, ScanSearch, History, PhoneCall, Settings } from 'lucide-react';
import { useLang } from '../context/LangContext';

export default function NavBar() {
  const { t } = useLang();

  return (
    <nav className="nav-bar" role="navigation" aria-label="Main Android navigation">
      <NavLink
        to="/"
        end
        className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        aria-label={t('home') as string}
      >
        <div className="nav-icon-container">
          <Home size={22} aria-hidden="true" />
        </div>
        <span>{t('home')}</span>
      </NavLink>

      <NavLink
        to="/check/call"
        className={({ isActive }) => `nav-item nav-item-call ${isActive ? 'active' : ''}`}
        aria-label="Call Guard"
      >
        <div className="nav-icon-container call-guard-icon">
          <PhoneCall size={22} aria-hidden="true" />
        </div>
        <span>Call Guard</span>
      </NavLink>

      <NavLink
        to="/check/message"
        className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        aria-label={t('check') as string}
      >
        <div className="nav-icon-container">
          <ScanSearch size={22} aria-hidden="true" />
        </div>
        <span>{t('check')}</span>
      </NavLink>

      <NavLink
        to="/history"
        className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        aria-label={t('myChecks') as string}
      >
        <div className="nav-icon-container">
          <History size={22} aria-hidden="true" />
        </div>
        <span>{t('myChecks')}</span>
      </NavLink>

      <NavLink
        to="/settings"
        className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        aria-label="Settings"
      >
        <div className="nav-icon-container">
          <Settings size={22} aria-hidden="true" />
        </div>
        <span>Settings</span>
      </NavLink>
    </nav>
  );
}
