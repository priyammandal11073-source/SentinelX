import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Sun,
  Moon,
} from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { useTheme } from '../context/ThemeContext';
import { useReducedMotionPreference } from '../lib/motion';
import { SocAmbientBackdrop } from '../components/dashboard/SocAmbientBackdrop';
import { FoxHead3D } from '../components/character/FoxHead3D';

interface LoginPageProps {
  returnTo?: string;
}

export const LoginPage: React.FC<LoginPageProps> = ({ returnTo }) => {
  const { login, error, clearError, isAuthenticated, isInitializing, refreshSession } = useAuth();
  const { navigate } = useRouter();
  const { theme, toggleTheme } = useTheme();
  const isReduced = useReducedMotionPreference();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [oauthLoadingProvider, setOauthLoadingProvider] = useState<'google' | 'github' | null>(null);
  const [formValidation, setFormValidation] = useState<string | null>(null);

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
    return '/dashboard';
  }, [returnTo]);

  useEffect(() => {
    document.title = 'SentinelX — Sign In';
    if (!isInitializing && isAuthenticated) {
      navigate(getDestination());
    }
  }, [isAuthenticated, isInitializing, navigate, getDestination]);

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

    if (!username.trim()) {
      setFormValidation('Email or username is required');
      return;
    }
    if (!password) {
      setFormValidation('Password is required');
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
        className="flex h-screen w-screen items-center justify-center bg-[#F7F6F2] dark:bg-[#08090D] text-foreground"
        role="status"
        aria-live="polite"
        aria-label="Resolving security session"
      >
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-elevated border border-border text-primary shadow-sm">
            <BrandLogo variant="icon" size={24} className="animate-pulse shrink-0" priority />
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Resolving security session...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-screen max-h-screen w-full bg-[#F7F6F2] dark:bg-[#08090D] text-[#121418] dark:text-[#FFFFFF] overflow-hidden selection:bg-[#F43F5E] selection:text-white flex flex-col justify-between transition-colors duration-200">
      
      {/* 1. AMBIENT BACKDROP */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
        <SocAmbientBackdrop scrollProgress={0.08} scrollY={30} />
      </div>

      {/* 2. MISTY RIDGE SILHOUETTES */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden opacity-35 dark:opacity-40" aria-hidden="true">
        <svg
          viewBox="0 0 1440 900"
          className="w-full h-full object-cover"
          preserveAspectRatio="none"
          fill="none"
        >
          <path
            d="M 0 520 Q 180 340, 360 440 T 720 380 T 1080 460 T 1440 370 L 1440 900 L 0 900 Z"
            fill="currentColor"
            className="text-black/[0.12] dark:text-white/[0.03]"
          />
          <path
            d="M 0 610 Q 220 480, 440 560 T 880 510 T 1200 580 T 1440 520 L 1440 900 L 0 900 Z"
            fill="currentColor"
            className="text-black/[0.18] dark:text-white/[0.04]"
          />
          <path
            d="M 0 710 Q 280 620, 560 680 T 1020 640 T 1440 690 L 1440 900 L 0 900 Z"
            fill="currentColor"
            className="text-black/[0.25] dark:text-black/60"
          />
        </svg>
      </div>

      {/* 3. SOFT AMBIENT GLOW */}
      <motion.div
        animate={
          isReduced
            ? undefined
            : {
                scale: [1, 1.08, 1],
                opacity: [0.2, 0.32, 0.2],
              }
        }
        transition={{
          duration: 7,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[720px] h-[720px] rounded-full bg-rose-500/10 dark:bg-rose-600/15 blur-3xl pointer-events-none"
        aria-hidden="true"
      />

      {/* 4. TOP BAR */}
      <motion.header
        initial={isReduced ? { opacity: 1 } : { opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
        className="relative z-20 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 shrink-0 flex items-center justify-between"
      >
        <motion.button
          whileHover={isReduced ? undefined : { x: -3 }}
          whileTap={isReduced ? undefined : { scale: 0.97 }}
          transition={{ duration: 0.15, ease: [0.23, 1, 0.32, 1] }}
          onClick={() => navigate('/')}
          className="group inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-xl border border-slate-300/80 dark:border-white/[0.09] bg-white/70 dark:bg-[#11141C]/70 backdrop-blur-md text-xs font-medium text-slate-700 dark:text-[#D4DAE8] hover:text-slate-900 dark:hover:text-white hover:border-slate-400 dark:hover:border-white/20 transition-all shadow-xs cursor-pointer focus:outline-none"
        >
          <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />
          <span>Back to SentinelX</span>
        </motion.button>

        <motion.button
          whileHover={isReduced ? undefined : { scale: 1.08, rotate: 12 }}
          whileTap={isReduced ? undefined : { scale: 0.92, rotate: -12 }}
          transition={{ duration: 0.15, ease: [0.23, 1, 0.32, 1] }}
          onClick={toggleTheme}
          className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-300/80 dark:border-white/[0.09] bg-white/70 dark:bg-[#11141C]/70 hover:bg-white dark:hover:bg-[#181D28] shadow-xs transition-colors cursor-pointer text-slate-700 dark:text-[#D4DAE8] focus:outline-none"
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
          aria-label={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-slate-700" />
          )}
        </motion.button>
      </motion.header>

      {/* 5. SINGLE-SCREEN LOGIN TILE */}
      <main
        className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 py-4 overflow-y-auto max-h-full focus:outline-none"
        tabIndex={0}
        role="region"
        aria-label="Sign in page content"
      >
        <motion.div
          initial={isReduced ? { opacity: 1 } : { opacity: 0, scale: 0.985, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-[940px] min-h-[480px] sm:min-h-[560px] max-h-[calc(100vh-6rem)] rounded-3xl backdrop-blur-[2px] bg-white/[0.05] dark:bg-black/[0.14] border border-slate-900/10 dark:border-white/[0.12] shadow-[0_24px_64px_rgba(0,0,0,0.06)] dark:shadow-[0_24px_64px_rgba(0,0,0,0.5)] overflow-hidden flex items-center"
        >
          {/* RIGHT SIDE: 3D CYBER FOX GUARDIAN */}
          <div className="absolute right-0 top-0 bottom-0 w-full md:w-[50%] overflow-hidden flex items-center justify-center pointer-events-none opacity-25 sm:opacity-35 md:opacity-100 transition-opacity">
            <div className="absolute inset-0 bg-gradient-to-l from-[#08090D]/50 via-transparent to-transparent pointer-events-none dark:block hidden" />
            <div className="absolute inset-0 bg-gradient-to-l from-white/40 via-transparent to-transparent pointer-events-none block dark:hidden" />
            <div className="relative w-full h-full pointer-events-auto">
              <FoxHead3D theme={theme} className="w-full h-full" />
            </div>
          </div>

          {/* LEFT SIDE: CLEAN AUTHENTICATION FORM */}
          <div
            className="relative z-10 w-full md:w-[50%] p-7 sm:p-9 lg:p-10 flex flex-col justify-center overflow-y-auto max-h-[calc(100vh-8rem)] focus:outline-none"
            tabIndex={0}
            role="region"
            aria-label="Sign in form"
          >
            {/* Brand Logo & Title */}
            <div className="mb-4">
              <BrandLogo variant="horizontal" size="lg" priority />
            </div>
            <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-white leading-tight mb-2">
              Sign in
            </h1>
            <p className="text-xs sm:text-[13px] text-slate-600 dark:text-[#9CA3AF] mb-6 leading-relaxed">
              Enter your credentials to access your security workspace.
            </p>

            {/* Error Banner */}
            <AnimatePresence>
              {(error || formValidation) && (
                <motion.div
                  initial={{ opacity: 0, height: 0, scale: 0.97, y: -4 }}
                  animate={{ opacity: 1, height: 'auto', scale: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0, scale: 0.97, y: -4 }}
                  transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                  className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-[#F43F5E]/30 bg-rose-50/90 dark:bg-[#F43F5E]/10 p-3 text-xs text-rose-700 dark:text-[#F43F5E] font-medium"
                  role="alert"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div className="flex-1 leading-relaxed">
                    {formValidation || error}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Login Form */}
            <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-4.5">
              {/* Email / Username Input */}
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-slate-700 dark:text-[#D4DAE8] mb-2"
                >
                  Email or username
                </label>
                <div className="relative flex items-center">
                  <div className="absolute left-3.5 text-slate-400 dark:text-[#A6AFBF] pointer-events-none">
                    <User className="h-4 w-4" />
                  </div>
                  <input
                    id="login-email"
                    type="text"
                    autoComplete="username"
                    required
                    disabled={isSubmitting}
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (formValidation) setFormValidation(null);
                    }}
                    placeholder="analyst@sentinelx.local"
                    className="h-10.5 sm:h-11 w-full rounded-xl border border-slate-300/80 dark:border-white/[0.10] bg-white/50 dark:bg-[#11141C]/60 pl-10 pr-3.5 text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#646C7B] focus:outline-none focus:border-[#F43F5E] focus:ring-2 focus:ring-[#F43F5E]/20 transition-all shadow-xs disabled:opacity-50"
                  />
                </div>
              </div>

              {/* Password Input */}
              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-slate-700 dark:text-[#D4DAE8] mb-2"
                >
                  Password
                </label>
                <div className="relative flex items-center">
                  <div className="absolute left-3.5 text-slate-400 dark:text-[#A6AFBF] pointer-events-none">
                    <Lock className="h-4 w-4" />
                  </div>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    disabled={isSubmitting}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (formValidation) setFormValidation(null);
                    }}
                    placeholder="••••••••••••"
                    className="h-10.5 sm:h-11 w-full rounded-xl border border-slate-300/80 dark:border-white/[0.10] bg-white/50 dark:bg-[#11141C]/60 pl-10 pr-10 text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#646C7B] focus:outline-none focus:border-[#F43F5E] focus:ring-2 focus:ring-[#F43F5E]/20 transition-all shadow-xs disabled:opacity-50"
                  />
                  <motion.button
                    whileHover={isReduced ? undefined : { scale: 1.15 }}
                    whileTap={isReduced ? undefined : { scale: 0.9 }}
                    transition={{ duration: 0.15 }}
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2 p-2 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-[#646C7B] dark:hover:text-[#A6AFBF] transition-colors cursor-pointer focus:outline-none"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </motion.button>
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-2 sm:pt-2.5">
                <motion.button
                  whileHover={isReduced ? undefined : { scale: 1.015, y: -1 }}
                  whileTap={isReduced ? undefined : { scale: 0.985 }}
                  transition={{ duration: 0.15, ease: [0.23, 1, 0.32, 1] }}
                  type="submit"
                  disabled={isSubmitting}
                  className="group h-11 min-h-[44px] w-full flex items-center justify-center gap-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-[13px] font-semibold transition-colors shadow-xs hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer focus:outline-none"
                >
                  {isSubmitting && !oauthLoadingProvider ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign in</span>
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                    </>
                  )}
                </motion.button>
              </div>
            </form>

            {/* DIVIDER */}
            <div className="relative flex items-center justify-center my-5 sm:my-6">
              <div className="grow h-px bg-slate-200/90 dark:bg-white/[0.10]" />
              <span className="px-3.5 text-[10.5px] uppercase tracking-widest font-semibold text-slate-600 dark:text-[#7A8394] select-none">
                or
              </span>
              <div className="grow h-px bg-slate-200/90 dark:bg-white/[0.10]" />
            </div>

            {/* OAUTH PROVIDER BUTTONS: GOOGLE, GITHUB */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              {/* Google Button */}
              <motion.button
                whileHover={isReduced ? undefined : { scale: 1.02, y: -1 }}
                whileTap={isReduced ? undefined : { scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                type="button"
                disabled={isSubmitting}
                onClick={() => handleOAuthClick('google')}
                className="group relative h-11 min-h-[44px] w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200/90 dark:border-white/[0.10] bg-white dark:bg-[#11151F] hover:bg-slate-50 dark:hover:bg-[#171D2B] hover:border-slate-300 dark:hover:border-white/[0.20] text-slate-800 dark:text-slate-200 text-xs sm:text-[13px] font-medium shadow-xs hover:shadow-sm dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none"
                title="Continue with Google"
                aria-label="Continue with Google"
              >
                {oauthLoadingProvider === 'google' ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#4285F4]" />
                ) : (
                  <svg className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:scale-110" viewBox="0 0 24 24">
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
              </motion.button>

              {/* GitHub Button */}
              <motion.button
                whileHover={isReduced ? undefined : { scale: 1.02, y: -1 }}
                whileTap={isReduced ? undefined : { scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                type="button"
                disabled={isSubmitting}
                onClick={() => handleOAuthClick('github')}
                className="group relative h-11 min-h-[44px] w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200/90 dark:border-white/[0.10] bg-white dark:bg-[#11151F] hover:bg-slate-50 dark:hover:bg-[#171D2B] hover:border-slate-300 dark:hover:border-white/[0.20] text-slate-800 dark:text-slate-200 text-xs sm:text-[13px] font-medium shadow-xs hover:shadow-sm dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none"
                title="Continue with GitHub"
                aria-label="Continue with GitHub"
              >
                {oauthLoadingProvider === 'github' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <svg className="h-4 w-4 shrink-0 fill-current text-slate-900 dark:text-white transition-transform duration-200 group-hover:scale-110" viewBox="0 0 24 24">
                    <path
                      fillRule="evenodd"
                      clipRule="evenodd"
                      d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                    />
                  </svg>
                )}
                <span>GitHub</span>
              </motion.button>
            </div>
          </div>
        </motion.div>
      </main>

      {/* 6. CLEAN MINIMAL FOOTER */}
      <motion.footer
        initial={isReduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1], delay: 0.1 }}
        className="relative z-20 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-10 sm:h-12 shrink-0 flex items-center justify-between text-xs text-slate-600 dark:text-[#A6AFBF] border-t border-slate-200/80 dark:border-white/[0.06]"
      >
        <div className="flex items-center gap-2">
          <BrandLogo variant="icon" size="xs" priority={false} className="shrink-0" />
          <span>SentinelX</span>
        </div>
        <span>Enterprise Threat Defense</span>
      </motion.footer>
    </div>
  );
};
