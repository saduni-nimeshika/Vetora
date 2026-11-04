import React, { createContext, useState, useContext, useEffect } from 'react';
import api from '../api/axios';
import toast from 'react-hot-toast';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (token && userData) {
      setUser(JSON.parse(userData));
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    }
    // Message left by the axios interceptor (session expired / account suspended)
    const notice = sessionStorage.getItem('authNotice');
    if (notice) {
      sessionStorage.removeItem('authNotice');
      toast.error(notice, { duration: 8000 });
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    try {
      const res = await api.post('/api/v1/users/login', { email, password });
      const { token, id, name, email: userEmail, role } = res.data;
      
      localStorage.setItem('token', token);
      const userData = { id, name, email: userEmail, role };
      localStorage.setItem('user', JSON.stringify(userData));
      
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      setUser(userData);
      toast.success('✅ Login successful!');
      return { success: true, user: userData };
    } catch (error) {
      // Backend error responses use the "error" key (see GlobalExceptionHandler
      // and UserController) — "message" was never actually populated here, so
      // specific reasons like "Email not verified!" were silently swallowed
      // and replaced with a generic "Login failed" toast.
      const errorMessage = error.response?.data?.error || error.response?.data?.message || 'Login failed';
      // Long explanations (suspension / rejected registration with a reason) stay on screen longer
      toast.error(errorMessage, { duration: errorMessage.length > 70 ? 9000 : 4000 });
      return { success: false, error: errorMessage };
    }
  };

  const register = async (userData) => {
    try {
      await api.post('/api/v1/users/register', userData);
      toast.success('✅ Registration successful! Please verify your email.');
      return { success: true };
    } catch (error) {
      toast.error(error.response?.data?.error || error.response?.data?.message || 'Registration failed');
      return { success: false };
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    delete api.defaults.headers.common['Authorization'];
    setUser(null);
    toast.success('Logged out successfully');
    window.location.href = '/login';
  };

  // Merge extra fields (e.g. a freshly-uploaded profileImage) into the
  // logged-in user without a full re-login — keeps localStorage in sync too
  // so a page refresh doesn't lose it.
  const updateUser = (partial) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...partial };
      localStorage.setItem('user', JSON.stringify(next));
      return next;
    });
  };

  return (
    <AuthContext.Provider value={{ 
      user, login, register, logout, loading, updateUser,
      isAuthenticated: !!user,
      isAdmin: user?.role === 'ADMIN',
      isDoctor: user?.role === 'DOCTOR',
      isPetOwner: user?.role === 'PET_OWNER',
    }}>
      {children}
    </AuthContext.Provider>
  );
};