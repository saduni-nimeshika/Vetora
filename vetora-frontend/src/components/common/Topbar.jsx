import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FaBars, FaChevronRight } from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext';
import NotificationBell from './NotificationBell';
import LiveClock from './LiveClock';
import { sidebarSections } from './sidebarConfig';

const titleize = (s) =>
  s.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

// Build breadcrumb labels from the current URL, using sidebar names where possible
const buildCrumbs = (pathname, role) => {
  const items = (sidebarSections[role] || []).flatMap((s) => s.items).filter((i) => i.path !== '/');
  const match = items
    .filter((i) => pathname === i.path || pathname.startsWith(`${i.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];

  const clean = (segments) => segments.filter((s) => s && !/^\d+$/.test(s)).map(titleize);

  if (match) {
    const rest = clean(pathname.slice(match.path.length).split('/'));
    return [match.name, ...rest];
  }
  // Fallback: drop the role prefix (admin / doctor / owner)
  const segs = pathname.split('/').filter(Boolean);
  if (['admin', 'doctor', 'owner'].includes(segs[0])) segs.shift();
  return clean(segs);
};

const Topbar = ({ onOpenMobile }) => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const crumbs = buildCrumbs(pathname, user?.role);

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="print:hidden sticky top-0 z-30 h-16 bg-white/90 backdrop-blur border-b border-ink-100 flex items-center gap-3 px-4 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onOpenMobile}
        className="lg:hidden btn-icon -ml-2"
        aria-label="Open menu"
      >
        <FaBars />
      </button>

      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm min-w-0" aria-label="Breadcrumb">
        <Link to="/" className="text-ink-400 hover:text-ink-700 transition-colors">Vetora</Link>
        {crumbs.map((c, i) => (
          <React.Fragment key={`${c}-${i}`}>
            <FaChevronRight className="text-[10px] text-ink-300 shrink-0" />
            <span className={`truncate ${i === crumbs.length - 1 ? 'font-semibold text-ink-800' : 'text-ink-400'}`}>
              {c}
            </span>
          </React.Fragment>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <LiveClock />
        <span className="h-6 w-px bg-ink-200" />
        <NotificationBell tone="onWhite" />
        <span className="hidden sm:block h-6 w-px bg-ink-200" />
        <div className="hidden sm:flex items-center gap-2.5">
          <span className="avatar w-8 h-8 text-xs overflow-hidden">
            {user?.profileImage && user.profileImage !== 'default-avatar.png' ? (
              <img src={user.profileImage} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              initials
            )}
          </span>
          <span className="text-sm font-medium text-ink-700 max-w-[140px] truncate">{user?.name}</span>
        </div>
      </div>
    </header>
  );
};

export default Topbar;

