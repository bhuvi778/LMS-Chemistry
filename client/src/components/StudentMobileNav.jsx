import { createPortal } from 'react-dom';
import { NavLink } from 'react-router-dom';
import { Home, BookOpen, ListChecks, Layers, Clock, Menu, X } from 'lucide-react';
import './StudentMobileNav.css';

const quickLinks = [
  { to: '/student/dashboard', label: 'Home', icon: Home },
  { to: '/student/courses?tab=all', label: 'All Courses', icon: BookOpen },
  { to: '/student/practice', label: 'Practice', icon: ListChecks },
  { to: '/student/test-series', label: 'Test Series', icon: Layers },
  { to: '/student/focus', label: 'Pomodoro', icon: Clock },
];

const itemClass = 'student-dock-item';
const activeClass = 'student-dock-active';
const inactiveClass = '';
const iconClass = 'student-dock-icon';

export default function StudentMobileNav({ menuOpen, onToggleMenu }) {
  const MenuIcon = menuOpen ? X : Menu;

  return createPortal(
    <nav
      aria-label="Student quick navigation"
      className="student-mobile-dock"
    >
      {quickLinks.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/student/dashboard'}
          className={({ isActive }) => `${itemClass} ${isActive ? activeClass : inactiveClass}`}
        >
          {({ isActive }) => (
            <>
              <span className={iconClass}>
                <Icon size={21} strokeWidth={isActive ? 2.5 : 1.8} aria-hidden="true" />
              </span>
              <span className="student-dock-label">{label}</span>
            </>
          )}
        </NavLink>
      ))}
      <button
        type="button"
        aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={menuOpen}
        aria-controls="student-mobile-menu"
        onClick={onToggleMenu}
        className={`${itemClass} ${menuOpen ? activeClass : inactiveClass}`}
      >
        <span className={iconClass}>
          <MenuIcon size={21} strokeWidth={menuOpen ? 2.5 : 1.8} aria-hidden="true" />
        </span>
        <span className="student-dock-label">Menu</span>
      </button>
    </nav>, document.body
  );
}
