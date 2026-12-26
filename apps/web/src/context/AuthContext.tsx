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
  const [user, setUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  // Memory-only access token: never stored in localStorage or sessionStorage
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Clear any legacy dev session bypass tokens once on mount (never during render)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('sentinelx_dev_session');
        localStorage.removeItem('sentinelx_oauth_provider');
      } catch {
        // Ignore storage errors in restricted contexts
      }
    }
  }, []);

  // In-flight refresh promise mutex + generation epoch to prevent logout/refresh race conditions
  const refreshPromiseRef = useRef<Promise<string | null> | null>(null);
  const refreshAbortRef = useRef<AbortController | null>(null);
  const sessionEpochRef = useRef<number>(0);
  const accessTokenRef = useRef<string | null>(null);
  const userRef = useRef<User | null>(null);

  accessTokenRef.current = accessToken;
  userRef.current = user;

  const getAvatarStorageKey = (userId?: string | null) =>
    userId ? `sentinelx_user_avatar_${userId}` : null;

  const applySavedAvatar = (targetUser: User | null): User | null => {
    if (!targetUser || typeof window === 'undefined') return targetUser;
    if (targetUser.profile?.avatar_url) return targetUser;
    const key = getAvatarStorageKey(targetUser.id);
    if (!key) return targetUser;
    try {
      const saved = localStorage.getItem(key);
      if (saved && /^data:image\/(png|jpeg|webp);base64,/i.test(saved)) {
        return {
          ...targetUser,
          profile: {
            ...targetUser.profile,
            avatar_url: saved,
          },
        };
      }
    } catch {
      // Ignore storage read errors in restricted contexts
    }
    return targetUser;
  };

  const clearError = useCallback(() => setError(null), []);

  const hydrateAuthenticatedSession = useCallback(
    async (
      newAccessToken: string,
      fallbackUser?: User,
      expectedEpoch?: number
    ): Promise<{ user: User | null; permissions: Permission[] }> => {
      const epoch = expectedEpoch ?? sessionEpochRef.current;
      if (epoch !== sessionEpochRef.current) {
        return { user: null, permissions: [] };
      }
      accessTokenRef.current = newAccessToken;
      setAccessToken(newAccessToken);
      if (fallbackUser) {
        setUser(applySavedAvatar(fallbackUser));
      }

      try {
        const meRes = await fetch(`${API_BASE}/api/v1/auth/me`, {
          headers: { Authorization: `Bearer ${newAccessToken}` },
          credentials: 'include',
        });

        if (meRes.ok) {
          const meData = await meRes.json();
          if (epoch !== sessionEpochRef.current) {
            return { user: null, permissions: [] };
          }
          const resolvedUser = applySavedAvatar(meData.data?.user || fallbackUser || null);
          const resolvedPermissions = meData.data?.permissions || [];
          setUser(resolvedUser);
          setPermissions(resolvedPermissions);
          return { user: resolvedUser, permissions: resolvedPermissions };
        }
      } catch {
        // Fallback to user payload returned at login if /me briefly fails
      }

      if (epoch !== sessionEpochRef.current) {
        return { user: null, permissions: [] };
      }

      if (fallbackUser) {
        return { user: applySavedAvatar(fallbackUser), permissions: [] };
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

    const refreshEpoch = sessionEpochRef.current;
    const refreshPromise = (async (): Promise<string | null> => {
      const controller = new AbortController();
      refreshAbortRef.current = controller;
      const timeoutId = window.setTimeout(() => controller.abort(), 10000);
      try {
        const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          signal: controller.signal,
        });

        if (refreshEpoch !== sessionEpochRef.current) {
          return null;
        }

        // Only 401/403 confirm an expired, invalid, or revoked session.
        // Transient 5xx, 429 rate-limits, or other non-auth HTTP errors must NOT wipe a valid local session.
        if (!res.ok) {
          if (res.status === 401 || res.status === 403) {
            setAccessToken(null);
            setUser(null);
            setPermissions([]);
          }
          return null;
        }

        let data: { data?: { access_token?: string } } | null = null;
        try {
          data = await res.json();
        } catch {
          return null;
        }
        if (refreshEpoch !== sessionEpochRef.current) {
          return null;
        }

        const newAccessToken = data?.data?.access_token;
        if (!newAccessToken) {
          setAccessToken(null);
          setUser(null);
          setPermissions([]);
          return null;
        }

        await hydrateAuthenticatedSession(newAccessToken, undefined, refreshEpoch);
        return refreshEpoch === sessionEpochRef.current ? newAccessToken : null;
      } catch {
        // Network failures / request timeouts are transient; preserve existing session state.
        return null;
      } finally {
        window.clearTimeout(timeoutId);
        if (refreshAbortRef.current === controller) {
          refreshAbortRef.current = null;
        }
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

  // Logout handler (memoized so consumers like AppShell inactivity timer don't reset on every render)
  const logout = useCallback(async (): Promise<void> => {
    sessionEpochRef.current += 1;
    refreshAbortRef.current?.abort();
    refreshAbortRef.current = null;
    refreshPromiseRef.current = null;
    const tokenSnapshot = accessTokenRef.current;
    const currentUserId = userRef.current?.id;
    accessTokenRef.current = null;
    setAccessToken(null);
    setUser(null);
    setPermissions([]);
    try {
      if (typeof window !== 'undefined') {
        if (currentUserId) {
          localStorage.removeItem(`sentinelx_user_avatar_${currentUserId}`);
        }
        localStorage.removeItem('sentinelx_user_avatar');
      }
    } catch {
      // Ignore storage cleanup errors
    }
    setIsLoading(true);
    try {
      await fetch(`${API_BASE}/api/v1/auth/logout`, {
        method: 'POST',
        headers: tokenSnapshot ? { Authorization: `Bearer ${tokenSnapshot}` } : {},
        credentials: 'include',
      });
    } catch (err) {
      console.warn('Logout network error:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Authenticated fetch wrapper with strict origin validation and automatic token refresh on 401
  const authFetch = useCallback(
    async (url: string, init?: RequestInit): Promise<Response> => {
      if (typeof window !== 'undefined') {
        const resolvedUrl = new URL(url, window.location.origin);
        const allowedOrigins = new Set<string>([window.location.origin]);
        if (API_BASE) {
          try {
            allowedOrigins.add(new URL(API_BASE, window.location.origin).origin);
          } catch {
            // Ignore malformed API_BASE
          }
        }
        if (!allowedOrigins.has(resolvedUrl.origin)) {
          throw new Error('Blocked authenticated request to untrusted origin');
        }
      }

      const headers = new Headers(init?.headers || {});
      const token = accessTokenRef.current || accessToken;
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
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
    const userId = userRef.current?.id;
    const key = userId ? `sentinelx_user_avatar_${userId}` : null;
    try {
      if (key) {
        if (avatarUrl) {
          localStorage.setItem(key, avatarUrl);
        } else {
          localStorage.removeItem(key);
        }
      }
      localStorage.removeItem('sentinelx_user_avatar');
    } catch {
      // Ignore storage quota or security errors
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

  // Expose auth debug state only in local development builds (never in production)
  useEffect(() => {
    if (import.meta.env.DEV && typeof window !== 'undefined') {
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
