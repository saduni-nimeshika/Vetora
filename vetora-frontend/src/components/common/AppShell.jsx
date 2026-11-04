import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

// Pages that keep the public top navbar even when logged in
const PUBLIC_PATHS = ['/', '/login', '/register', '/verify-email', '/forgot-password', '/reset-password'];
const COLLAPSE_KEY = 'vetora.sidebar.collapsed';

const AppShell = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  });

  // Close the mobile drawer whenever the route changes
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const toggleCollapse = () => {
    setCollapsed((c) => {
      const next = !c;
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      } catch {
        /* ignore storage errors */
      }
      return next;
    });
  };

  const useSidebar = isAuthenticated && !PUBLIC_PATHS.includes(pathname);

  // Public / landing pages: original top navbar layout
  if (!useSidebar) {
    return (
      <div className="min-h-screen flex flex-col bg-ink-50">
        <Navbar />
        <main className="page-container py-6 sm:py-8 flex-1 w-full animate-fadeIn">{children}</main>
      </div>
    );
  }

  // Logged-in app pages: left sidebar + top bar
  return (
    <div className="min-h-screen bg-ink-50">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className={`min-h-screen flex flex-col transition-[padding] duration-300 print:!pl-0 ${collapsed ? 'lg:pl-[76px]' : 'lg:pl-64'}`}>
        <Topbar onOpenMobile={() => setMobileOpen(true)} />
        <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 animate-fadeIn">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AppShell;

