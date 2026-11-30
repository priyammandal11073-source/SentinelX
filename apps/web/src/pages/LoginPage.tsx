import React, { useState, useEffect, useCallback } from 'react';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  Loader2,
  Sun,
  Moon,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { cn } from '../lib/utils';
import { BrandLogo } from '../components/common/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { usePlatformSettings } from '../context/PlatformSettingsContext';
import { useRouter } from '../context/RouterContext';
import { useTheme } from '../context/ThemeContext';
import { FoxHead3D } from '../components/character/FoxHead3D';
import { useLiquidGlassRef } from '../components/glass/LiquidGlassProvider';

interface LoginPageProps {
  returnTo?: string;
}

export const LoginPage: React.FC<LoginPageProps> = ({ returnTo }) => {
  const { login, error, clearError, isAuthenticated, isInitializing, refreshSession } = useAuth();
  const { config } = usePlatformSettings();
  const { navigate } = useRouter();
  const { theme, toggleTheme } = useTheme();

  const backBtnRef = useLiquidGlassRef<HTMLButtonElement>('ios');
  const themeBtnRef = useLiquidGlassRef<HTMLButtonElement>('ios');
  const cardRef = useLiquidGlassRef<HTMLDivElement>('ios');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [oauthLoadingProvider, setOauthLoadingProvider] = useState<'google' | 'github' | null>(null);
  const [formValidation, setFormValidation] = useState<string | null>(null);

  const defaultLanding = `/${(config.system_default_landing_page || 'dashboard').replace(/^\//, '')}`;
  const isTimeoutRedirect =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('reason') === 'timeout';

  const getDestination = useCallback(() => {
    if (returnTo && returnTo !== '/login' && returnTo !== '/') {
      return returnTo;
    }
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const queryReturn = params.get('returnTo');
      if (queryReturn && queryReturn !== '/login') {
        return queryReturn;
      }
    }
    return defaultLanding;
  }, [returnTo, defaultLanding]);

  useEffect(() => {
    document.title = `Sign in — ${config.system_platform_title?.trim() || 'SentinelX'}`;
    if (!isInitializing && isAuthenticated) {
      navigate(getDestination());
    }
  }, [isAuthenticated, isInitializing, navigate, getDestination, config.system_platform_title]);

  // Handle OAuth callback redirect parameters
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthStatus = params.get('oauth');
    const oauthError = params.get('oauth_error');

    if (oauthStatus === 'success') {
      setIsSubmitting(true);
      refreshSession()
        .then((token) => {
          window.history.replaceState({}, document.title, window.location.pathname);
          if (token) {
            navigate(getDestination());
          } else {
            setFormValidation('Authentication failed: No active session established.');
          }
        })
        .catch(() => {
          window.history.replaceState({}, document.title, window.location.pathname);
          setFormValidation('Authentication failed: Unable to verify provider session.');
        })
        .finally(() => {
          setIsSubmitting(false);
        });
    } else if (oauthError) {
      setFormValidation(`OAuth authentication error: ${decodeURIComponent(oauthError)}`);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [navigate, refreshSession, getDestination]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setFormValidation(null);

    // Exact validation messages from design.md
    if (!username.trim()) {
      setFormValidation('Enter your email or username.');
      return;
    }
    if (!password) {
      setFormValidation('Enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const success = await login(username.trim(), password);
      if (success) {
        navigate(getDestination());
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOAuthClick = async (provider: 'google' | 'github') => {
    clearError();
    setFormValidation(null);
    setOauthLoadingProvider(provider);
    setIsSubmitting(true);

    const providerDisplayNames: Record<string, string> = {
      google: 'Google',
      github: 'GitHub',
    };
    const providerName = providerDisplayNames[provider] || provider;

    try {
      const configuredApiBase = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      // 1. Primary request: use relative URL (for Nginx/Vite reverse proxy) or explicit configured VITE_API_URL
      let effectiveBase = configuredApiBase;
      let checkRes: Response | null = null;

      try {
        checkRes = await fetch(`${effectiveBase}/api/v1/auth/oauth/providers`, {
          signal: controller.signal,
          credentials: 'include',
        });
      } catch {
        checkRes = null;
      }

      // 2. Direct fallback to http://localhost:3000 if relative request failed in dev/localhost environment
      if (!checkRes && !configuredApiBase && typeof window !== 'undefined' && window.location.hostname === 'localhost') {
        try {
          const directRes = await fetch('http://localhost:3000/api/v1/auth/oauth/providers', {
            signal: controller.signal,
            credentials: 'include',
          });
          if (directRes && directRes.ok) {
            checkRes = directRes;
            effectiveBase = 'http://localhost:3000';
          }
        } catch {
          // Both paths unreachable
        }
      }
      clearTimeout(timeoutId);

      if (!checkRes) {
        setFormValidation('Unable to connect to SentinelX authentication service.');
        return;
      }

      if (checkRes.ok) {
        const json = await checkRes.json();
        if (json.data?.[provider]?.configured) {
          // Redirect browser to provider authorization endpoint
          window.location.href = `${effectiveBase}/api/v1/auth/oauth/${provider}`;
          return;
        } else {
          setFormValidation(`${providerName} authentication is not configured on this server.`);
          return;
        }
      }

      setFormValidation(`Unable to initialize ${providerName} login. Please try again.`);
    } catch {
      setFormValidation(`Failed to connect to authentication server for ${providerName}.`);
    } finally {
      setIsSubmitting(false);
      setOauthLoadingProvider(null);
    }
  };

  if (isInitializing) {
    return (
      <div
        data-sx-scene="core"
        className="flex h-screen w-screen items-center justify-center select-none"
        style={{ backgroundColor: 'transparent', color: 'var(--text)' }}
        role="status"
        aria-live="polite"
        aria-label="Resolving security session"
      >
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--card)] border border-[var(--line)] shadow-sm">
            <BrandLogo variant="icon" size={26} className="shrink-0" priority />
          </div>
          <div className="flex items-center gap-2 text-[13px] font-['Manrope',sans-serif] text-[var(--mute)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--text)]" strokeWidth={1.75} />
            <span>Resolving security session...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-sx-scene="core"
      className="relative min-h-screen w-full flex flex-col justify-between selection:bg-zinc-900 dark:selection:bg-zinc-200 selection:text-white dark:selection:text-zinc-950 transition-colors duration-150 overflow-x-hidden"
      style={{
        backgroundColor: 'transparent',
        color: 'var(--text)',
        padding: '24px clamp(16px, 5vw, 96px)',
      }}
    >
      {/* 1. TOP BAR */}
      <header className="relative z-10 w-full flex items-center justify-between gap-3 shrink-0 select-none">
        {/* Back Button */}
        <button
          ref={backBtnRef}
          type="button"
          onClick={() => navigate('/')}
          className={cn(
            "min-h-[44px] h-11 px-4 rounded-lg bg-[var(--card)] border border-[var(--line)] hover:bg-[var(--card-subtle)] transition-colors duration-150",
            "text-[14px] font-['Manrope',sans-serif] font-medium text-[var(--text)]",
            "cursor-pointer inline-flex items-center gap-2",
            "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
          )}
        >
          <span>&larr; Back to SentinelX</span>
        </button>

        {/* Theme Toggle */}
        <button
          ref={themeBtnRef}
          type="button"
          onClick={toggleTheme}
          className={cn(
            "min-h-[44px] min-w-[44px] h-11 w-11 rounded-lg bg-[var(--card)] border border-[var(--line)] hover:bg-[var(--card-subtle)] transition-colors duration-150",
            "text-[var(--text)]",
            "cursor-pointer flex items-center justify-center",
            "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
          )}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {theme === 'dark' ? (
            <Sun className="h-[18px] w-[18px] text-[var(--text)]" strokeWidth={1.75} />
          ) : (
            <Moon className="h-[18px] w-[18px] text-[var(--text)]" strokeWidth={1.75} />
          )}
        </button>
      </header>

      {/* 2. MAIN TWO-COLUMN GRID */}
      <main
        className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-[minmax(320px,480px)_1fr] items-center w-full my-6 gap-8 lg:gap-14"
        role="region"
        aria-label="Sign in workspace"
      >
        {/* LEFT COLUMN: RESTRAINED SIGN-IN CARD */}
        <div
          ref={cardRef}
          className={cn(
            "bg-[var(--card)] border border-[var(--line)] shadow-sm rounded-2xl",
            "w-full max-w-[480px] mx-auto lg:mx-0 p-6 sm:p-[36px_34px_30px] flex flex-col justify-center"
          )}
        >
          {/* Brand: Logo mark + SentinelX (X in red) */}
          <div className="flex items-center justify-between gap-2.5 mb-6 select-none">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandLogo variant="icon" size={24} priority />
              <span className="font-['Bricolage_Grotesque',sans-serif] font-bold text-[20px] tracking-[-0.01em] text-[var(--text)]">
                Sentinel<span style={{ color: 'var(--red)' }}>X</span>
              </span>
            </div>
            {config.mfa_enforced && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 shrink-0">
                <ShieldCheck className="h-3 w-3" />
                MFA Enforced
              </span>
            )}
          </div>

          {/* Heading */}
          <h1 className="font-['Bricolage_Grotesque',sans-serif] font-bold text-[34px] leading-[1.1] text-[var(--text)] mb-2 tracking-tight">
            Sign in
          </h1>

          {/* Subtitle */}
          <p className="font-['Manrope',sans-serif] text-[15px] text-[var(--mute)] leading-relaxed mb-5">
            Enter your credentials to access{' '}
            <span className="font-medium text-[var(--text)]">{config.system_organization_name}</span>.
          </p>

          {/* Session Timeout Notice */}
          {isTimeoutRedirect && (
            <div
              role="status"
              className="mb-4 px-3.5 py-2.5 rounded-[12px] glass-subtle border border-amber-500/35 bg-amber-500/10 text-[12.5px] text-amber-700 dark:text-amber-300 flex items-start gap-2.5 font-['Manrope',sans-serif]"
            >
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <span>Your session expired due to inactivity. Sign in again to resume monitoring.</span>
            </div>
          )}

          {/* System Security Compliance Banner */}
          {config.system_banner_message && config.system_banner_message.trim() && (
            <div
              role="note"
              data-testid="login-system-banner"
              className="mb-5 px-3.5 py-2.5 rounded-[12px] glass-subtle border border-[var(--line)] text-[12px] leading-relaxed text-[var(--mute)] font-['Manrope',sans-serif]"
            >
              {config.system_banner_message}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate>
            {/* Email / Username Field */}
            <div className="mb-4">
              <label
                htmlFor="login-email"
                className="block font-['Manrope',sans-serif] text-[13px] font-semibold text-[var(--text)] mb-2 select-none"
              >
                Email or username
              </label>
              <div className="relative flex items-center h-[48px]">
                <User
                  className="h-[18px] w-[18px] absolute left-[14px] pointer-events-none text-[var(--mute)]"
                  strokeWidth={1.75}
                />
                <input
                  id="login-email"
                  type="text"
                  autoComplete="username"
                  disabled={isSubmitting}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (formValidation) setFormValidation(null);
                  }}
                  placeholder="analyst@sentinelx.local"
                  className={cn(
                    "h-[48px] w-full rounded-lg bg-[var(--field)] text-[var(--text)] placeholder:text-[var(--mute)]",
                    "font-['Manrope',sans-serif] text-[15px] pl-[44px] pr-[44px] border border-[var(--line)]",
                    "focus:outline-none focus:border-[var(--fg)] focus:ring-2 focus:ring-[var(--fg)]/10",
                    "transition-[border-color,box-shadow,background-color] duration-150 disabled:opacity-50"
                  )}
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="mb-3.5">
              <label
                htmlFor="login-password"
                className="block font-['Manrope',sans-serif] text-[13px] font-semibold text-[var(--text)] mb-2 select-none"
              >
                Password
              </label>
              <div className="relative flex items-center h-[48px]">
                <Lock
                  className="h-[18px] w-[18px] absolute left-[14px] pointer-events-none text-[var(--mute)]"
                  strokeWidth={1.75}
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  disabled={isSubmitting}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (formValidation) setFormValidation(null);
                  }}
                  placeholder="••••••••••••"
                  className={cn(
                    "h-[48px] w-full rounded-lg bg-[var(--field)] text-[var(--text)] placeholder:text-[var(--mute)]",
                    "font-['Manrope',sans-serif] text-[15px] pl-[44px] pr-[44px] border border-[var(--line)]",
                    "focus:outline-none focus:border-[var(--fg)] focus:ring-2 focus:ring-[var(--fg)]/10",
                    "transition-[border-color,box-shadow,background-color] duration-150 disabled:opacity-50"
                  )}
                />
                {/* 36px square eye toggle button inside field, right side */}
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-[6px] top-[6px] h-9 w-9 flex items-center justify-center rounded-lg text-[var(--mute)] hover:text-[var(--text)] transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="h-[18px] w-[18px]" strokeWidth={1.75} />
                  ) : (
                    <Eye className="h-[18px] w-[18px]" strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>

            {/* Row: Keep signed in / Forgot password? */}
            <div className="flex items-center justify-between mb-2 font-['Manrope',sans-serif]">
              <label className="flex items-center gap-2 cursor-pointer select-none text-[13px] font-medium text-[var(--mute)] hover:text-[var(--text)] transition-colors">
                <input
                  type="checkbox"
                  checked={keepSignedIn}
                  onChange={(e) => setKeepSignedIn(e.target.checked)}
                  className="h-4 w-4 rounded border border-[var(--line)] bg-[var(--field)] accent-primary cursor-pointer focus:ring-1 focus:ring-[var(--fg)]"
                />
                <span>Keep me signed in</span>
              </label>

              <button
                type="button"
                onClick={() => setFormValidation('Please contact your SentinelX SOC administrator to reset credentials.')}
                className="text-[13px] font-semibold text-[var(--mute)] hover:text-[var(--text)] transition-colors cursor-pointer focus:outline-none focus-visible:underline"
              >
                Forgot password?
              </button>
            </div>

            {/* Error Line (Reserved height: layout does not jump) */}
            <div
              className="min-h-[22px] my-1 text-[13px] font-['Manrope',sans-serif] font-medium text-[var(--red)] flex items-center"
              role="alert"
              aria-live="polite"
            >
              {(formValidation || error) && (
                <span>{formValidation || error}</span>
              )}
            </div>

            {/* Primary Button (Solid primary dark accent) */}
            <button
              type="submit"
              disabled={isSubmitting}
              className={cn(
                "h-[50px] w-full rounded-lg font-['Manrope',sans-serif] font-semibold text-[15px]",
                "bg-primary text-primary-foreground hover:bg-primary/90",
                "active:scale-[0.98] transition-all duration-150 ease-out",
                "cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--card)]",
                "flex items-center justify-center gap-2 select-none"
              )}
            >
              {isSubmitting && !oauthLoadingProvider ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-primary-foreground" strokeWidth={1.75} />
                  <span>Signing in…</span>
                </>
              ) : (
                <span>Sign in &rarr;</span>
              )}
            </button>
          </form>

          {/* Divider: "or continue with" */}
          <div className="relative flex items-center justify-center my-5">
            <div className="grow h-px bg-[var(--line)]" />
            <span className="px-3 text-[12px] uppercase font-['Manrope',sans-serif] tracking-wider text-[var(--mute)] font-medium select-none">
              or continue with
            </span>
            <div className="grow h-px bg-[var(--line)]" />
          </div>

          {/* SSO Buttons: Google and GitHub */}
          <div className="grid grid-cols-2 gap-3">
            {/* Google Button */}
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleOAuthClick('google')}
              className={cn(
                "h-[46px] w-full rounded-lg bg-[var(--field)] border border-[var(--line)] hover:bg-[var(--card-subtle)] transition-colors duration-150",
                "flex items-center justify-center gap-2 text-[14px] font-['Manrope',sans-serif] font-medium text-[var(--text)]",
                "cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none select-none",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              )}
              title="Continue with Google"
              aria-label="Continue with Google"
            >
              {oauthLoadingProvider === 'google' ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#4285F4]" strokeWidth={1.75} />
              ) : (
                <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
              )}
              <span>Google</span>
            </button>

            {/* GitHub Button */}
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleOAuthClick('github')}
              className={cn(
                "h-[46px] w-full rounded-lg bg-[var(--field)] border border-[var(--line)] hover:bg-[var(--card-subtle)] transition-colors duration-150",
                "flex items-center justify-center gap-2 text-[14px] font-['Manrope',sans-serif] font-medium text-[var(--text)]",
                "cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none select-none",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              )}
              title="Continue with GitHub"
              aria-label="Continue with GitHub"
            >
              {oauthLoadingProvider === 'github' ? (
                <Loader2 className="h-4 w-4 animate-spin text-[var(--text)]" strokeWidth={1.75} />
              ) : (
                <svg
                  className="h-[18px] w-[18px] shrink-0 fill-current text-[var(--text)]"
                  viewBox="0 0 24 24"
                >
                  <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                  />
                </svg>
              )}
              <span>GitHub</span>
            </button>
          </div>

          {/* Encrypted connection note */}
          <div className="mt-5 flex items-center justify-center gap-1.5 text-[12px] font-['Manrope',sans-serif] text-[var(--mute)] select-none">
            <Lock className="h-3.5 w-3.5 text-[var(--mute)]" strokeWidth={1.75} />
            <span>Encrypted connection</span>
          </div>
        </div>

        {/* RIGHT COLUMN: 3D CYBER FOX GUARDIAN (UNTOUCHED FOREGROUND CANVAS) */}
        <div
          id="fox-stage"
          className="relative w-full h-full min-h-[280px] sm:min-h-[380px] lg:min-h-[520px] flex items-center justify-center pointer-events-auto"
        >
          <FoxHead3D theme={theme} className="w-full h-full" />
        </div>
      </main>

      {/* 3. FOOTER */}
      <footer className="relative z-10 w-full flex items-center justify-between text-[13px] font-['Manrope',sans-serif] text-[var(--mute)] select-none pt-4 shrink-0">
        <div className="flex items-center gap-2">
          <BrandLogo variant="icon" size="xs" priority={false} className="shrink-0" />
          <span className="font-semibold text-[var(--text)]">SentinelX</span>
        </div>
        <span>Enterprise Threat Defense</span>
      </footer>
    </div>
  );
};
