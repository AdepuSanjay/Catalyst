import React, { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('accred_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('accred_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.user);
        localStorage.setItem('accred_user', JSON.stringify(res.data.user));
      })
      .catch(() => {
        localStorage.removeItem('accred_token');
        localStorage.removeItem('accred_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('accred_token', res.data.token);
    localStorage.setItem('accred_user', JSON.stringify(res.data.user));
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = () => {
    localStorage.removeItem('accred_token');
    localStorage.removeItem('accred_user');
    setUser(null);
  };

  const canReview = ['IQAC_COORDINATOR', 'NBA_COORDINATOR', 'ADMIN'].includes(
    user?.role
  );
  const isAdmin = user?.role === 'ADMIN';
  const canEditChecklists = ['ADMIN', 'IQAC_COORDINATOR'].includes(user?.role);

  return (
    <AuthContext.Provider
      value={{ user, loading, login, logout, canReview, isAdmin, canEditChecklists }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
