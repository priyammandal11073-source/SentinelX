import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { startAuthentication, browserSupportsWebAuthn } from '@simplewebauthn/browser';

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
  mfa_enabled?: boolean;
  has_password?: boolean;
  profile: UserProfile;
}

export interface Permission {
  module: string;
  actions: string[];
}

export type LoginAttemptResult =
  | { status: 'authenticated'; user: User; permissions: Permission[] }
  | { status: 'mfa_required'; mfaToken: string; expiresIn: number; userHint?: string }
  | { status: 'error'; code?: string; message: string; retryAfter?: number };

interface AuthContextType {
  user: User | null;
  role: string | null;
  permissions: Permission[];
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitializing: boolean;
  error: string | null;
  login: (
    username: string,
    password: string,
    options?: { rememberMe?: boolean }
  ) => Promise<LoginAttemptResult>;
  verifyMfa: (
    mfaToken: string,
    code: string,
    mode: 'totp' | 'recovery_code'
  ) => Promise<LoginAttemptResult>;
  loginWithPasskey: (username?: string, rememberMe?: boolean) => Promise<LoginAttemptResult>;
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

  const clearError = useCallback(() => setError(null), []);

  const hydrateAuthenticatedSession = useCallback(
    async (newAccessToken: string, fallbackUser?: User): Promise<{ user: User | null; permissions: Permission[] }> => {
      setAccessToken(newAccessToken);
      if (fallbackUser) {
        setUser(fallbackUser);
      }

      try {
        const meRes = await fetch(`${API_BASE}/api/v1/auth/me`, {
          headers: { Authorization: `Bearer ${newAccessToken}` },
          credentials: 'include',
        });

        if (meRes.ok) {
          const meData = await meRes.json();
          const resolvedUser = meData.data?.user || fallbackUser || null;
          const resolvedPermissions = meData.data?.permissions || [];
          setUser(resolvedUser);
          setPermissions(resolvedPermissions);
          return { user: resolvedUser, permissions: resolvedPermissions };
        }
      } catch {
        // Fallback to user payload returned at login if /me briefly fails
      }

      if (fallbackUser) {
        return { user: fallbackUser, permissions: [] };
      }

      setUser(null);
      setPermissions([]);
      return { user: null, permissions: [] };
    },
    []
  );

  // Silent session refresh using httpOnly cookie with mutex deduplication
  const refreshSession = useCallback(async (): Promise<string | null> => {
    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }

    const refreshPromise = (async (): Promise<string | null> => {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 2500);
      try {
        const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          signal: controller.signal,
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

        await hydrateAuthenticatedSession(newAccessToken);
        return newAccessToken;
      } catch {
        setAccessToken(null);
        setUser(null);
        setPermissions([]);
        return null;
      } finally {
        window.clearTimeout(timeoutId);
        refreshPromiseRef.current = null;
      }
    })();

    refreshPromiseRef.current = refreshPromise;
    return refreshPromise;
  }, [hydrateAuthenticatedSession]);

  // Initialize session on app boot only if a session hint cookie exists
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (typeof document !== 'undefined' && document.cookie.includes('sx_has_session=1')) {
          await refreshSession();
        }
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

  // Primary credential login handler
  const login = async (
    username: string,
    password: string,
    options?: { rememberMe?: boolean }
  ): Promise<LoginAttemptResult> => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          username,
          password,
          remember_me: options?.rememberMe !== false,
        }),
      });

      const body = await res.json().catch(() => null);

      if (!res.ok) {
        const code = body?.error?.code;
        const retryAfter = body?.error?.retry_after;
        const message =
          body?.error?.message ||
          (res.status >= 500
            ? 'Authentication service unavailable. Please retry in a moment.'
            : 'Invalid credentials. Please check your operator ID and password.');
        setError(message);
        return { status: 'error', code, message, retryAfter };
      }

      if (body?.data?.mfa_required && body?.data?.mfa_token) {
        return {
          status: 'mfa_required',
          mfaToken: body.data.mfa_token,
          expiresIn: Number(body.data.expires_in) || 300,
          userHint: body.data.user_hint?.username,
        };
      }

      const { user: hydratedUser, permissions: hydratedPerms } = await hydrateAuthenticatedSession(
        body.data.access_token,
        body.data.user
      );

      return {
        status: 'authenticated',
        user: hydratedUser || body.data.user,
        permissions: hydratedPerms,
      };
    } catch {
      const message = 'Network error: unable to reach SentinelX authentication service.';
      setError(message);
      return { status: 'error', code: 'NETWORK_ERROR', message };
    } finally {
      setIsLoading(false);
    }
  };

  // TOTP / Recovery code MFA verification handler
  const verifyMfa = async (
    mfaToken: string,
    code: string,
    mode: 'totp' | 'recovery_code'
  ): Promise<LoginAttemptResult> => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/mfa/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          mfa_token: mfaToken,
          code,
          mode,
        }),
      });

      const body = await res.json().catch(() => null);

      if (!res.ok) {
        const codeErr = body?.error?.code;
        const message =
          body?.error?.message || 'Unable to verify MFA code. Please check and retry.';
        setError(message);
        return {
          status: 'error',
          code: codeErr,
          message,
          retryAfter: body?.error?.retry_after,
        };
      }

      const { user: hydratedUser, permissions: hydratedPerms } = await hydrateAuthenticatedSession(
        body.data.access_token,
        body.data.user
      );

      return {
        status: 'authenticated',
        user: hydratedUser || body.data.user,
        permissions: hydratedPerms,
      };
    } catch {
      const message = 'Network error during MFA verification. Please try again.';
      setError(message);
      return { status: 'error', code: 'NETWORK_ERROR', message };
    } finally {
      setIsLoading(false);
    }
  };

  // WebAuthn / Passkey passwordless authentication
  const loginWithPasskey = async (
    username?: string,
    rememberMe = true
  ): Promise<LoginAttemptResult> => {
    setIsLoading(true);
    setError(null);

    if (typeof window === 'undefined' || !browserSupportsWebAuthn()) {
      const message = 'WebAuthn passkeys are not supported in this browser or context.';
      setError(message);
      setIsLoading(false);
      return { status: 'error', code: 'WEBAUTHN_UNSUPPORTED', message };
    }

    try {
      const optsRes = await fetch(`${API_BASE}/api/v1/auth/passkeys/authenticate/options`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          username: username?.trim() || undefined,
          remember_me: rememberMe,
        }),
      });

      const optsBody = await optsRes.json().catch(() => null);
      if (!optsRes.ok || !optsBody?.data?.options || !optsBody?.data?.challenge_token) {
        const message =
          optsBody?.error?.message || 'Unable to initialize passkey authentication challenge.';
        setError(message);
        return { status: 'error', code: optsBody?.error?.code, message };
      }

      const assertion = await startAuthentication({
        optionsJSON: optsBody.data.options,
      });

      const verifyRes = await fetch(`${API_BASE}/api/v1/auth/passkeys/authenticate/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          challenge_token: optsBody.data.challenge_token,
          response: assertion,
        }),
      });

      const verifyBody = await verifyRes.json().catch(() => null);
      if (!verifyRes.ok) {
        const message =
          verifyBody?.error?.message || 'Passkey verification failed.';
        setError(message);
        return {
          status: 'error',
          code: verifyBody?.error?.code,
          message,
          retryAfter: verifyBody?.error?.retry_after,
        };
      }

      const { user: hydratedUser, permissions: hydratedPerms } = await hydrateAuthenticatedSession(
        verifyBody.data.access_token,
        verifyBody.data.user
      );

      return {
        status: 'authenticated',
        user: hydratedUser || verifyBody.data.user,
        permissions: hydratedPerms,
      };
    } catch (err: any) {
      const isCancelled =
        err?.name === 'NotAllowedError' || err?.code === 'ERROR_CEREMONY_ABORTED';
      const message = isCancelled
        ? 'Passkey prompt was cancelled or timed out.'
        : err?.message || 'Unable to authenticate with passkey.';
      setError(message);
      return {
        status: 'error',
        code: isCancelled ? 'PASSKEY_CANCELLED' : 'PASSKEY_ERROR',
        message,
      };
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
  const authFetch = useCallback(
    async (url: string, init?: RequestInit): Promise<Response> => {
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
    },
    [accessToken, refreshSession]
  );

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
        verifyMfa,
        loginWithPasskey,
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
