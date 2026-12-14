import { NavLink, Outlet, useLocation } from 'react-router';
import { motion } from 'motion/react';
import { useAuth } from '../auth.jsx';

const LINKS = [
  ['/', 'Home', 'M4 11 12 4l8 7v9h-5v-6H9v6H4z'],
  ['/interview', 'Interview', 'M4 5h16v11H9l-5 4z'],
  ['/roadmap', 'Roadmap', 'M6 4v16M6 6h11l-3 3.5 3 3.5H6'],
  ['/aptitude', 'Aptitude', 'M12 8v5l3 2M12 4a9 9 0 1 0 0 18 9 9 0 0 0 0-18M9 2h6'],
  ['/cs', 'CS core', 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4'],
  ['/content', 'Content', 'M4 5h16v14H4zM10 9l5 3-5 3z'],
  ['/profile', 'Profile', 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c0-4 4-6 8-6s8 2 8 6'],
];

export function Logo() {
  return (
    <span className="logo">
      <span className="logo-mark" aria-hidden="true" />
      Fluke
    </span>
  );
}

export default function Layout() {
  const { logout } = useAuth();
  const { pathname } = useLocation();

  return (
    <div className="shell">
      <nav className="rail" aria-label="Main">
        <Logo />
        <div className="rail-links">
          {LINKS.map(([to, name, icon]) => (
            <NavLink key={to} to={to} end={to === '/'} className="rail-link">
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="rail-glow" className="rail-glow" />}
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d={icon} />
                  </svg>
                  <span>{name}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
        <button type="button" className="rail-out" onClick={logout}>
          Log out
        </button>
      </nav>
      <motion.main key={pathname} className="main" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
        <Outlet />
      </motion.main>
    </div>
  );
}
