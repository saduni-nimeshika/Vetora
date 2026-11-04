import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FaPaw, FaArrowLeft, FaHome } from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';

const dashboardByRole = {
  ADMIN: '/admin/dashboard',
  DOCTOR: '/doctor/dashboard',
  PET_OWNER: '/owner/dashboard',
};

const NotFound = () => {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const home = isAuthenticated ? dashboardByRole[user?.role] || '/' : '/';

  return (
    <div className="flex flex-col items-center justify-center text-center py-16 sm:py-24 animate-slideUp">
      <div className="w-20 h-20 rounded-3xl bg-primary-100 text-primary-600 flex items-center justify-center text-3xl mb-6">
        <FaPaw />
      </div>
      <p className="text-sm font-semibold uppercase tracking-widest text-primary-600 mb-2">Error 404</p>
      <h1 className="text-3xl sm:text-4xl font-extrabold text-ink-900 font-display mb-3">Page not found</h1>
      <p className="text-ink-500 max-w-md mb-8">
        We couldn&rsquo;t find the page you were looking for. It may have moved, or the link might be wrong.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={() => navigate(-1)} className="btn-secondary">
          <FaArrowLeft /> Go back
        </button>
        <Link to={home} className="btn-primary">
          <FaHome /> {isAuthenticated ? 'Go to dashboard' : 'Go to home'}
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
