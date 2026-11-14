import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export interface UserProfile {
  first_name: string;
  last_name: string;
  title?: string;
  department?: string;
}

export interface User {
  id: string;
  username: string;
  email: string;
  role: 'ADMIN' | 'SOC_MANAGER' | 'INCIDENT_RESPONDER' | 'SECURITY_ANALYST';
  status?: string;
  profile: UserProfile;
}

export interface Permission {
  module: string;
  actions: string[];
}

interface AuthContextType {
  user: User | null;
  role: string | null;
  permissions: Permission[];
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isDevSession =
    typeof window !== 'undefined' &&
    (import.meta.env.DEV ? localStorage.getItem('sentinelx_dev_session') === 'true' : false);

  console.log('[AUTH PROVIDER RENDER] isDevSession:', isDevSession, 'user is set:', isDevSession);

  const [user, setUser] = useState<User | null>(() => {
    if (isDevSession) {
      return {
        id: 'usr-admin-01',
        username: 'admin',
        email: 'admin@sentinelx.local',
        role: 'ADMIN',
        status: 'ACTIVE',
        profile: {
          first_name: 'Priyam',
          last_name: 'Mandal',
          title: 'Platform Lead',
          department: 'SecOps',
        },
      };
    }
    return null;
  });
  const [permissions, setPermissions] = useState<Permission[]>(() => {
    if (isDevSession) {
      return [{ module: 'all', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] }];
    }
    return [];
  });
  // Memory-only access token: never stored in localStorage or sessionStorage
  const [accessToken, setAccessToken] = useState<string | null>(() => {
    if (isDevSession) {
      return 'dev-token-local';
    }
    return null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(() => !isDevSession);
  const [error, setError] = useState<string | null>(null);

  const clearError = () => setError(null);

  // Silent session refresh using httpOnly cookie
  const refreshSession = useCallback(async (): Promise<string | null> => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include', // Send httpOnly refresh cookie
      });

      if (!res.ok) {
        if (import.meta.env.DEV && localStorage.getItem('sentinelx_dev_session') === 'true') {
          return 'dev-token-local';
        }
        setAccessToken(null);
        setUser(null);
        setPermissions([]);
        return null;
      }

      const data = await res.json();
      const newAccessToken = data.data.access_token;
      setAccessToken(newAccessToken);

      // Fetch user profile and permissions
      const meRes = await fetch(`${API_BASE}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${newAccessToken}` },
      });

      if (meRes.ok) {
        const meData = await meRes.json();
        setUser(meData.data.user);
        setPermissions(meData.data.permissions || []);
      }

      return newAccessToken;
    } catch (err) {
      if (import.meta.env.DEV && localStorage.getItem('sentinelx_dev_session') === 'true') {
        return 'dev-token-local';
      }
      setAccessToken(null);
      setUser(null);
      setPermissions([]);
      return null;
    }
  }, []);

  // Initialize session on app boot
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (import.meta.env.DEV && localStorage.getItem('sentinelx_dev_session') === 'true') {
          setAccessToken('dev-token-local');
          setUser({
            id: 'usr-admin-01',
            username: 'admin',
            email: 'admin@sentinelx.local',
            role: 'ADMIN',
            status: 'ACTIVE',
            profile: {
              first_name: 'Priyam',
              last_name: 'Mandal',
              title: 'Platform Lead',
              department: 'SecOps',
            },
          });
          setPermissions([
            { module: 'all', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
          ]);
          setIsLoading(false);
          return;
        }

        const token = await refreshSession();
        if (!token && import.meta.env.DEV && localStorage.getItem('sentinelx_dev_session') === 'true') {
          setAccessToken('dev-token-local');
          setUser({
            id: 'usr-admin-01',
            username: 'admin',
            email: 'admin@sentinelx.local',
            role: 'ADMIN',
            status: 'ACTIVE',
            profile: {
              first_name: 'Priyam',
              last_name: 'Mandal',
              title: 'Platform Lead',
              department: 'SecOps',
            },
          });
          setPermissions([
            { module: 'all', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
          ]);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [refreshSession]);

  // Login handler
  const login = async (username: string, password: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, password }),
      });

      const body = await res.json();

      if (!res.ok) {
        const message = body.error?.message || 'Authentication failed. Please verify credentials.';
        setError(message);
        return false;
      }

      setAccessToken(body.data.access_token);
      setUser(body.data.user);

      // Fetch complete permissions
      const meRes = await fetch(`${API_BASE}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${body.data.access_token}` },
      });
      if (meRes.ok) {
        const meData = await meRes.json();
        setPermissions(meData.data.permissions || []);
      }

      return true;
    } catch (err: any) {
      if (import.meta.env.DEV && username === 'admin') {
        setAccessToken('dev-token-local');
        setUser({
          id: 'usr-admin-01',
          username: 'admin',
          email: 'admin@sentinelx.local',
          role: 'ADMIN',
          status: 'ACTIVE',
          profile: {
            first_name: 'Priyam',
            last_name: 'Mandal',
            title: 'Platform Lead',
            department: 'SecOps',
          },
        });
        setPermissions([
          { module: 'all', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
        ]);
        localStorage.setItem('sentinelx_dev_session', 'true');
        return true;
      }
      setError(err.message || 'Unable to connect to SentinelX API service.');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  // Logout handler
  const logout = async (): Promise<void> => {
    setIsLoading(true);
    if (import.meta.env.DEV) {
      localStorage.removeItem('sentinelx_dev_session');
    }
    try {
      await fetch(`${API_BASE}/api/v1/auth/logout`, {
        method: 'POST',
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
        credentials: 'include',
      });
    } catch (err) {
      console.warn('Logout network error:', err);
    } finally {
      setAccessToken(null);
      setUser(null);
      setPermissions([]);
      setIsLoading(false);
    }
  };

  // Authenticated fetch wrapper with automatic token refresh on 401
  const authFetch = async (url: string, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers || {});
    if (accessToken) {
      headers.set('Authorization', `Bearer ${accessToken}`);
    }

    let response = await fetch(url, { ...init, headers, credentials: 'include' });

    // If access token expired, attempt one silent refresh and replay
    if (response.status === 401) {
      if (import.meta.env.DEV && localStorage.getItem('sentinelx_dev_session') === 'true') {
        return response;
      }
      const newAccessToken = await refreshSession();
      if (newAccessToken) {
        headers.set('Authorization', `Bearer ${newAccessToken}`);
        response = await fetch(url, { ...init, headers, credentials: 'include' });
      }
    }

    return response;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || null,
        permissions,
        accessToken,
        isAuthenticated: !!user && !!accessToken,
        isLoading,
        error,
        login,
        logout,
        authFetch,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

