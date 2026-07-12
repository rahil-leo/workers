import React, { createContext, useState, useEffect, useContext } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Initialize Auth state from localStorage
  useEffect(() => {
    const initializeAuth = () => {
      const storedUser = localStorage.getItem('user');
      const token = localStorage.getItem('accessToken');
      if (storedUser && token) {
        setUser(JSON.parse(storedUser));
      }
      setLoading(false);
    };

    initializeAuth();

    // Listen to global logout events from axios interceptors
    const handleLogoutEvent = () => {
      logout();
    };

    window.addEventListener('auth-logout', handleLogoutEvent);
    return () => window.removeEventListener('auth-logout', handleLogoutEvent);
  }, []);

  // Login with Email/Password
  const login = async (email, password) => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      storeSession(data);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.response?.data?.error || 'Login failed' };
    } finally {
      setLoading(false);
    }
  };

  // Login / Verify with OTP (Currently email)
  const loginOTP = async (email, otp, name, role, additionalFields = {}) => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/verify-otp', {
        email,
        otp,
        name,
        role,
        ...additionalFields
      });

      if (data.newUser) {
        // Returns status verifying OTP is valid but registration fields are needed
        return { success: true, newUser: true, mobile: data.mobile };
      }

      storeSession(data);
      return { success: true, user: data.user };
    } catch (err) {
      return { success: false, error: err.response?.data?.error || 'Verification failed' };
    } finally {
      setLoading(false);
    }
  };

  // Register with credentials
  const register = async (fields) => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/register', fields);
      storeSession(data);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.response?.data?.error || 'Registration failed' };
    } finally {
      setLoading(false);
    }
  };

  // Logout action
  const logout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setUser(null);
  };

  // Helper to store session tokens
  const storeSession = (data) => {
    localStorage.setItem('accessToken', data.accessToken);
    localStorage.setItem('refreshToken', data.refreshToken);
    localStorage.setItem('user', JSON.stringify(data.user));
    setUser(data.user);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, loginOTP, register, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
