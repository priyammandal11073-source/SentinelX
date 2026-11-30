import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';

export interface UserProfile {
  first_name: string;
  last_name: string;
  title?: string;
  department?: string;
  avatar_url?: string;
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
  isInitializing: boolean;
  error: string | null;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  updateAvatar: (avatarUrl: string | null) => void;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
  clearError: () => void;
  refreshSession: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Clear any legacy dev session bypass tokens from previous sessions
  if (typeof window !== 'undefined') {
    localStorage.removeItem('sentinelx_dev_session');
    localStorage.removeItem('sentinelx_oauth_provider');
  }

  const [user, setUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  // Memory-only access token: never stored in localStorage or sessionStorage
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // In-flight refresh promise mutex to prevent concurrent refresh storms
  const refreshPromiseRef = useRef<Promise<string | null> | null>(null);

  const clearError = () => setError(null);

  // Silent session refresh using httpOnly cookie with mutex deduplication
  const refreshSession = useCallback(async (): Promise<string | null> => {
    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }

    const refreshPromise = (async (): Promise<string | null> => {
      try {
        const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include', // Send httpOnly refresh cookie
        });

        // 401 is the expected response for an unauthenticated visitor or expired session
        if (!res.ok) {
          setAccessToken(null);
          setUser(null);
          setPermissions([]);
          return null;
        }

        const data = await res.json();
        const newAccessToken = data.data?.access_token;
        if (!newAccessToken) {
          setAccessToken(null);
          setUser(null);
          setPermissions([]);
          return null;
        }

        setAccessToken(newAccessToken);

        // Fetch user profile and permissions
        try {
          const meRes = await fetch(`${API_BASE}/api/v1/auth/me`, {
            headers: { Authorization: `Bearer ${newAccessToken}` },
            credentials: 'include',
          });

          if (meRes.ok) {
            const meData = await meRes.json();
            setUser(meData.data?.user || null);
            setPermissions(meData.data?.permissions || []);
          } else {
            setUser(null);
            setPermissions([]);
          }
        } catch {
          setUser(null);
          setPermissions([]);
        }

        return newAccessToken;
      } catch {
        setAccessToken(null);
        setUser(null);
        setPermissions([]);
        return null;
      } finally {
        refreshPromiseRef.current = null;
      }
    })();

    refreshPromiseRef.current = refreshPromise;
    return refreshPromise;
  }, []);

  // Initialize session on app boot
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await refreshSession();
      } finally {
        if (mounted) {
          setIsInitializing(false);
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
      setError(err.message || 'Unable to connect to SentinelX API service.');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  // Logout handler
  const logout = async (): Promise<void> => {
    setIsLoading(true);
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
      const newAccessToken = await refreshSession();
      if (newAccessToken) {
        headers.set('Authorization', `Bearer ${newAccessToken}`);
        response = await fetch(url, { ...init, headers, credentials: 'include' });
      }
    }

    return response;
  };

  const updateAvatar = useCallback((avatarUrl: string | null) => {
    if (avatarUrl) {
      localStorage.setItem('sentinelx_user_avatar', avatarUrl);
    } else {
      localStorage.removeItem('sentinelx_user_avatar');
    }
    setUser((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        profile: {
          ...prev.profile,
          avatar_url: avatarUrl || undefined,
        },
      };
    });
  }, []);

  // Synchronize global debug state for verification scripts
  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).__AUTH_DEBUG__ = {
        isAuthenticated: !isInitializing && !!user && !!accessToken,
        isInitializing,
        user,
        role: user?.role || null,
      };
    }
  }, [user, accessToken, isInitializing]);

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || null,
        permissions,
        accessToken,
        isAuthenticated: !isInitializing && !!user && !!accessToken,
        isLoading,
        isInitializing,
        error,
        login,
        logout,
        updateAvatar,
        authFetch,
        clearError,
        refreshSession,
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

