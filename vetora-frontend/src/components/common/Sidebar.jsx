import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { FaSignOutAlt, FaAngleDoubleLeft, FaAngleDoubleRight, FaTimes } from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext';
import VetoraLogo from './VetoraLogo';
import { sidebarSections, roleLabels } from './sidebarConfig';

const Sidebar = ({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) => {
  const { user, logout } = useAuth();
  const sections = sidebarSections[user?.role] || [];

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  // Text labels hide only on desktop when collapsed (the mobile drawer is always full width)
  const hideWhenCollapsed = collapsed ? 'lg:hidden' : '';

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-ink-950/50 backdrop-blur-sm lg:hidden animate-fadeIn"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col print:hidden w-64 ${collapsed ? 'lg:w-[76px]' : 'lg:w-64'}
          bg-gradient-to-b from-primary-900 to-primary-950 text-white shadow-elevated
          transition-all duration-300 ease-in-out
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}
      >
        {/* Brand header */}
        <div className="h-16 flex items-center justify-between gap-2 px-4 border-b border-white/10 shrink-0">
          <Link to="/" className={`flex items-center gap-3 min-w-0 ${collapsed ? 'lg:mx-auto' : ''}`}>
            <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <VetoraLogo className="w-5 h-5 text-white" />
            </span>
            <span className={`min-w-0 ${hideWhenCollapsed}`}>
              <span className="block font-display font-extrabold text-lg leading-none tracking-wide">VETORA</span>
              <span className="block text-[11px] text-white/60 mt-1 truncate">
                {roleLabels[user?.role] || 'Pet care'}
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-2 -mr-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
            aria-label="Close menu"
          >
            <FaTimes />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto scrollbar-hide px-3 py-4">
          {sections.map((section, idx) => (
            <div key={section.label} className={idx > 0 ? 'mt-6' : ''}>
              <p
                className={`px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40 ${hideWhenCollapsed}`}
              >
                {section.label}
              </p>
              {collapsed && idx > 0 && <div className="hidden lg:block mx-2 mb-3 border-t border-white/10" />}
              <div className="space-y-1">
                {section.items.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    title={collapsed ? item.name : undefined}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-200
                       ${collapsed ? 'lg:justify-center lg:px-0' : ''}
                       ${isActive
                         ? 'bg-white/15 text-white shadow-soft ring-1 ring-white/10'
                         : 'text-white/70 hover:bg-white/10 hover:text-white'}`
                    }
                  >
                    <span className="w-5 flex justify-center text-base shrink-0">{item.icon}</span>
                    <span className={`truncate ${hideWhenCollapsed}`}>{item.name}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Collapse toggle (desktop only) */}
        <div className="hidden lg:block px-3 pb-3 shrink-0">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="w-full h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white
                       flex items-center justify-center transition-colors"
          >
            {collapsed ? <FaAngleDoubleRight /> : <FaAngleDoubleLeft />}
          </button>
        </div>

        {/* User card */}
        <div className="p-3 border-t border-white/10 shrink-0">
          <div className={`flex items-center gap-3 rounded-xl p-2 ${collapsed ? 'lg:flex-col lg:gap-2' : ''}`}>
            <span className="avatar w-9 h-9 bg-white/90 text-primary-700 text-xs overflow-hidden">
              {user?.profileImage && user.profileImage !== 'default-avatar.png' ? (
                <img src={user.profileImage} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                initials
              )}
            </span>
            <div className={`min-w-0 flex-1 ${hideWhenCollapsed}`}>
              <p className="text-sm font-semibold text-white truncate">{user?.name}</p>
              <p className="text-[11px] text-white/60 truncate">{roleLabels[user?.role]}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Logout"
              aria-label="Logout"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            >
              <FaSignOutAlt />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;

