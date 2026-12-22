import { createContext, useContext, useState } from 'react';
import { setAuthToken } from '../services/api';
import { loginUser, registerUser } from '../services/bloomtimeApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // Keep the Bearer access token strictly in memory rather than browser storage.
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);

  const register = async (displayName, email, password) => {
    setAuthLoading(true);
    try {
      const data = await registerUser(displayName, email, password);
      setAuthToken(data.token);
      setToken(data.token);
      setUser(data.user);
      return data.user;
    } finally {
      setAuthLoading(false);
    }
  };

  const login = async (email, password) => {
    setAuthLoading(true);
    try {
      const data = await loginUser(email, password);
      setAuthToken(data.token);
      setToken(data.token);
      setUser(data.user);
      return data.user;
    } finally {
      setAuthLoading(false);
    }
  };

  const logout = () => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isAuthenticated: Boolean(token && user),
        authLoading,
        register,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
