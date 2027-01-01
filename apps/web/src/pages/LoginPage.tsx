import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Lock,
  User,
  Mail,
  Eye,
  EyeOff,
  Loader2,
  Sun,
  Moon,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Check,
  ArrowLeft,
  KeyRound,
  Clock,
} from '../components/icons';
import { cn } from '../lib/utils';
import { BrandLogo } from '../components/common/BrandLogo';
import { TopProgressBar } from '../components/common/SocLoadingMotion';
import { useAuth, type Permission, type User as AuthUser } from '../context/AuthContext';
import { usePlatformSettings } from '../context/PlatformSettingsContext';
import { useRouter } from '../context/RouterContext';
import { useTheme } from '../context/ThemeContext';
import { DURATION, EASING, useReducedMotionPreference } from '../lib/motion';
import { EnterpriseSsoRow, type SsoProviderId } from '../components/auth/EnterpriseSsoRow';
import { PasswordRecoveryModal } from '../components/auth/PasswordRecoveryModal';
import { getAuthThemeStyle, type HandshakeStage } from '../components/auth/authTheme';

interface LoginPageProps {
  returnTo?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeIdentifier(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

const ROUTE_PERMISSION_MAP: Record<string, string> = {
  dashboard: 'dashboard',
  alerts: 'alerts',
  incidents: 'incidents',
  events: 'events',
  endpoints: 'endpoints',
  'log-sources': 'endpoints',
  'threat-intel': 'iocs',
  'mitre-attack': 'rules',
  'detection-rules': 'rules',
  playbooks: 'playbooks',
  reports: 'reports',
};

function isRouteAuthorized(
  routePath: string,
  userRole?: string | null,
  permissions: Permission[] = []
): boolean {
  const clean = routePath.split('?')[0].replace(/^\//, '');
  if (!clean || clean === 'settings') return true;
  if (userRole === 'ADMIN') return true;
  if (clean === 'admin') return false;
  if (clean === 'ui-audit') return userRole === 'SOC_MANAGER';

  const requiredModule = ROUTE_PERMISSION_MAP[clean];
  if (!requiredModule || permissions.length === 0) return true;
  const mod = permissions.find((p) => p.module.toLowerCase() === requiredModule);
  return !mod || mod.actions.includes('READ');
}

export const LoginPage: React.FC<LoginPageProps> = ({ returnTo }) => {
  const {
    login,
    verifyMfa,
    loginWithPasskey,
    error,
    clearError,
    isAuthenticated,
    isInitializing,
    refreshSession,
    user: authUser,
    permissions: authPermissions,
  } = useAuth();
  const { config } = usePlatformSettings();
  const { navigate } = useRouter();
  const { theme, toggleTheme } = useTheme();
  const isReduced = useReducedMotionPreference();

  const evaluatePassphraseStrength = (pw: string) => {
    if (!pw) return { score: 0, label: 'Minimum 10 characters', color: 'var(--auth-card-border)' };
    let score = 0;
    if (pw.length >= 10) score += 1;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
    if (/\d/.test(pw)) score += 1;
    if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 16) score += 1;
    const tiers = [
      { label: 'Too short', color: 'var(--sx-red-text)' },
      { label: 'Weak', color: theme === 'dark' ? '#FB923C' : '#C2410C' },
      { label: 'Fair', color: 'var(--sx-amber)' },
      { label: 'Strong', color: 'var(--sx-blue)' },
      { label: 'Enclave-grade', color: 'var(--sx-green)' },
    ];
    return { score, ...tiers[score] };
  };

  // Slider mode: false = Sign In (Guardian on right), true = Sign Up (Guardian slides left)
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>(() => {
    if (typeof window !== 'undefined') {
      const searchMode = new URLSearchParams(window.location.search).get('mode');
      if (window.location.pathname === '/signup' || searchMode === 'signup') {
        return 'signup';
      }
    }
    return 'signin';
  });
  const isSignUp = authMode === 'signup';

  // Sign In form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [capsLockOn, setCapsLockOn] = useState(false);

  // MFA challenge state (in-panel step inside existing Sign In slot)
  const [mfaChallenge, setMfaChallenge] = useState<{
    mfaToken: string;
    expiresAt: number;
    userHint?: string;
  } | null>(null);
  const [mfaMode, setMfaMode] = useState<'totp' | 'recovery_code'>('totp');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [mfaRemainingSec, setMfaRemainingSec] = useState<number>(0);
  const [mfaNotice, setMfaNotice] = useState<string | null>(null);
  const otpInputRefs = useRef<Record<string, Array<HTMLInputElement | null>>>({});

  // Sign Up / Analyst Request form state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassphrase, setRegPassphrase] = useState('');
  const [showRegPassphrase, setShowRegPassphrase] = useState(false);

  // Feedback & Handshake state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const [handshakeStage, setHandshakeStage] = useState<HandshakeStage>('idle');
  const [oauthLoadingProvider, setOauthLoadingProvider] = useState<SsoProviderId | null>(null);
  const [signInValidation, setSignInValidation] = useState<string | null>(null);
  const [signUpValidation, setSignUpValidation] = useState<string | null>(null);
  const [signUpNotice, setSignUpNotice] = useState<string | null>(null);
  const [isRecoveryOpen, setIsRecoveryOpen] = useState(false);

  const timersRef = useRef<number[]>([]);
  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  // Countdown timer for active MFA challenge expiration
  useEffect(() => {
    if (!mfaChallenge) {
      setMfaRemainingSec(0);
      return;
    }

    let intervalId: number | null = null;
    const updateRemaining = () => {
      const left = Math.max(0, Math.ceil((mfaChallenge.expiresAt - Date.now()) / 1000));
      setMfaRemainingSec(left);
      if (left === 0) {
        if (intervalId !== null) {
          window.clearInterval(intervalId);
          intervalId = null;
        }
        setHandshakeStage('error');
        setSignInValidation('OTP verification window expired. Return to Sign In to restart.');
      }
    };

    updateRemaining();
    intervalId = window.setInterval(updateRemaining, 1000);
    return () => {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
    };
  }, [mfaChallenge]);

  // Auto-focus first visible OTP box when entering MFA verification view
  useEffect(() => {
    if (mfaChallenge && mfaMode === 'totp') {
      const t = window.setTimeout(() => {
        const candidates = [
          otpInputRefs.current['signin']?.[0],
          otpInputRefs.current['desktop-signin']?.[0],
          otpInputRefs.current['mobile-signin']?.[0],
        ];
        const visible = candidates.find((el) => el && el.offsetParent !== null);
        visible?.focus();
      }, 60);
      return () => window.clearTimeout(t);
    }
  }, [mfaChallenge, mfaMode]);

  const defaultLanding = `/${(config.system_default_landing_page || 'dashboard').replace(/^\//, '')}`;
  const isTimeoutRedirect =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('reason') === 'timeout';

  const getDestination = useCallback(
    (resolvedUser?: AuthUser | null, resolvedPerms?: Permission[]) => {
      const targetRole = resolvedUser?.role || authUser?.role;
      const targetPerms = resolvedPerms || authPermissions;

      const trySafeCandidate = (raw?: string | null): string | null => {
        if (!raw) return null;
        const trimmed = raw.trim();
        // Prevent open redirects (must start with single '/', no backslashes, same-origin URL)
        if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) return null;
        if (typeof window !== 'undefined') {
          try {
            const parsed = new URL(trimmed, window.location.origin);
            if (parsed.origin !== window.location.origin) return null;
          } catch {
            return null;
          }
        }
        if (trimmed === '/' || trimmed === '/login') return null;
        if (!isRouteAuthorized(trimmed, targetRole, targetPerms)) return null;
        return trimmed;
      };

      const fromProp = trySafeCandidate(returnTo);
      if (fromProp) return fromProp;

      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const fromQuery = trySafeCandidate(params.get('returnTo'));
        if (fromQuery) return fromQuery;
      }

      if (isRouteAuthorized(defaultLanding, targetRole, targetPerms)) {
        return defaultLanding;
      }
      return '/dashboard';
    },
    [returnTo, defaultLanding, authUser?.role, authPermissions]
  );

  useEffect(() => {
    const titlePrefix = mfaChallenge
      ? 'Two-Factor Verification'
      : isSignUp
        ? 'Create Analyst Account'
        : 'Sign In';
    document.title = `${titlePrefix} — ${config.system_platform_title?.trim() || 'SentinelX'}`;
    if (!isInitializing && isAuthenticated && handshakeStage !== 'granted') {
      navigate(getDestination());
    }
  }, [
    isAuthenticated,
    isInitializing,
    isSignUp,
    mfaChallenge,
    handshakeStage,
    navigate,
    getDestination,
    config.system_platform_title,
  ]);

  // Handle OAuth callback redirect parameters (including OAuth -> MFA challenge delivered via URL fragment)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const oauthStatus = hashParams.get('oauth') || params.get('oauth');
    const oauthError = params.get('oauth_error');
    const oauthMfaToken = hashParams.get('mfa_token');
    const oauthUserHint = hashParams.get('user_hint') || params.get('user_hint') || undefined;

    if (oauthStatus === 'mfa' && oauthMfaToken) {
      window.history.replaceState({}, document.title, window.location.pathname);
      setMfaChallenge({
        mfaToken: oauthMfaToken,
        expiresAt: Date.now() + 300_000,
        userHint: oauthUserHint,
      });
      setMfaMode('totp');
      setOtpDigits(['', '', '', '', '', '']);
      setRecoveryCode('');
      setMfaNotice('Identity verified. Enter your 6-digit authenticator code to complete sign-in.');
      setHandshakeStage('mfa-required');
      return;
    }

    if (oauthStatus === 'success') {
      setIsSubmitting(true);
      setHandshakeStage('establishing-session');
      refreshSession()
        .then((token) => {
          window.history.replaceState({}, document.title, window.location.pathname);
          if (token) {
            setHandshakeStage('granted');
            const navTimer = window.setTimeout(() => {
              navigate(getDestination());
            }, isReduced ? 60 : 320);
            timersRef.current.push(navTimer);
          } else {
            setHandshakeStage('error');
            setSignInValidation('Authentication failed: No active session established.');
          }
        })
        .catch(() => {
          window.history.replaceState({}, document.title, window.location.pathname);
          setHandshakeStage('error');
          setSignInValidation('Authentication failed: Unable to verify provider session.');
        })
        .finally(() => {
          setIsSubmitting(false);
        });
    } else if (oauthError) {
      setHandshakeStage('error');
      setSignInValidation(`OAuth authentication error: ${oauthError}`);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [navigate, refreshSession, getDestination, isReduced]);

  const handleToggleMode = () => {
    if (isSubmitting) return;
    clearError();
    clearAllTimers();
    setHandshakeStage('idle');
    setSignInValidation(null);
    setSignUpValidation(null);
    setSignUpNotice(null);
    setMfaChallenge(null);
    setMfaNotice(null);
    setAuthMode((prev) => (prev === 'signin' ? 'signup' : 'signin'));
  };

  const completeAuthenticatedTransition = useCallback(
    async (startedAt: number, resolvedUser?: AuthUser, resolvedPerms?: Permission[]) => {
      const elapsed = Date.now() - startedAt;
      const minVisualMs = isReduced ? 0 : 620;
      const waitMs = Math.max(0, minVisualMs - elapsed);

      if (waitMs > 0) {
        setHandshakeStage('establishing-session');
        await new Promise<void>((resolve) => {
          const t = window.setTimeout(resolve, waitMs);
          timersRef.current.push(t);
        });
      }

      clearAllTimers();
      setHandshakeStage('granted');
      const navTimer = window.setTimeout(() => {
        navigate(getDestination(resolvedUser, resolvedPerms));
      }, isReduced ? 60 : 340);
      timersRef.current.push(navTimer);
    },
    [clearAllTimers, getDestination, isReduced, navigate]
  );

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) return;

    clearError();
    clearAllTimers();
    setSignInValidation(null);
    setMfaNotice(null);

    const cleanIdentifier = sanitizeIdentifier(username);
    if (!cleanIdentifier) {
      setHandshakeStage('error');
      setSignInValidation('Enter your operator email or ID.');
      return;
    }
    if (cleanIdentifier.includes('@') && !EMAIL_REGEX.test(cleanIdentifier)) {
      setHandshakeStage('error');
      setSignInValidation('Enter a valid work email address (e.g. analyst@sentinelx.local).');
      return;
    }
    if (!password) {
      setHandshakeStage('error');
      setSignInValidation('Enter your passphrase to verify operator keys.');
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    setHandshakeStage('verifying-keys');

    const stage2Timer = window.setTimeout(() => {
      setHandshakeStage((curr) => (curr === 'verifying-keys' ? 'establishing-session' : curr));
    }, 360);
    timersRef.current.push(stage2Timer);

    const startedAt = Date.now();
    try {
      const result = await login(cleanIdentifier, password, { rememberMe: keepSignedIn });
      if (result.status === 'authenticated') {
        await completeAuthenticatedTransition(startedAt, result.user, result.permissions);
        return;
      }

      clearAllTimers();
      if (result.status === 'mfa_required') {
        setMfaChallenge({
          mfaToken: result.mfaToken,
          expiresAt: Date.now() + result.expiresIn * 1000,
          userHint: result.userHint || cleanIdentifier,
        });
        setMfaMode('totp');
        setOtpDigits(['', '', '', '', '', '']);
        setRecoveryCode('');
        setMfaNotice('Credentials verified. Enter your 6-digit authenticator code.');
        setHandshakeStage('mfa-required');
        setIsSubmitting(false);
        return;
      }

      setHandshakeStage('error');
      setIsSubmitting(false);
    } catch {
      clearAllTimers();
      setHandshakeStage('error');
      setIsSubmitting(false);
    } finally {
      submitLockRef.current = false;
    }
  };

  const submitMfaVerification = async (overrideCode?: string) => {
    if (!mfaChallenge || submitLockRef.current || isSubmitting) return;

    if (mfaRemainingSec <= 0 || mfaChallenge.expiresAt <= Date.now()) {
      setHandshakeStage('error');
      setSignInValidation('OTP verification window expired. Return to Sign In to restart.');
      return;
    }

    const codeToVerify =
      overrideCode ?? (mfaMode === 'totp' ? otpDigits.join('') : recoveryCode.trim());

    if (mfaMode === 'totp' && !/^\d{6}$/.test(codeToVerify)) {
      setHandshakeStage('error');
      setSignInValidation('Enter all 6 digits from your authenticator app.');
      return;
    }
    if (mfaMode === 'recovery_code' && codeToVerify.replace(/[^a-zA-Z0-9]/g, '').length < 8) {
      setHandshakeStage('error');
      setSignInValidation('Enter a valid MFA recovery code (e.g. XXXX-XXXX-XXXX).');
      return;
    }

    clearError();
    setSignInValidation(null);
    submitLockRef.current = true;
    setIsSubmitting(true);
    setHandshakeStage('verifying-keys');

    const startedAt = Date.now();
    try {
      const result = await verifyMfa(mfaChallenge.mfaToken, codeToVerify, mfaMode);
      if (result.status === 'authenticated') {
        setMfaChallenge(null);
        await completeAuthenticatedTransition(startedAt, result.user, result.permissions);
        return;
      }

      setHandshakeStage('error');
      setIsSubmitting(false);
      if (result.status === 'error' && (result.code === 'MFA_CHALLENGE_EXPIRED' || result.code === 'MFA_MAX_ATTEMPTS')) {
        setSignInValidation(result.message);
      }
    } catch {
      setHandshakeStage('error');
      setIsSubmitting(false);
    } finally {
      submitLockRef.current = false;
    }
  };

  const handleOtpDigitChange = (prefixId: string, index: number, rawValue: string) => {
    if (isSubmitting) return;
    if (signInValidation) setSignInValidation(null);
    if (error) clearError();
    if (handshakeStage === 'error') setHandshakeStage('mfa-required');

    const digitsOnly = rawValue.replace(/\D/g, '');
    if (!digitsOnly) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }

    // Handle multi-character input / autofill / paste inside onChange
    if (digitsOnly.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < 6 && index + i < 6; i++) {
        next[index + i] = digitsOnly[i] || '';
      }
      setOtpDigits(next);
      const nextFocus = Math.min(5, index + digitsOnly.length);
      otpInputRefs.current[prefixId]?.[nextFocus]?.focus();
      if (next.every((d) => /^\d$/.test(d))) {
        submitMfaVerification(next.join(''));
      }
      return;
    }

    const next = [...otpDigits];
    next[index] = digitsOnly;
    setOtpDigits(next);

    if (index < 5) {
      otpInputRefs.current[prefixId]?.[index + 1]?.focus();
    }
    if (next.every((d) => /^\d$/.test(d))) {
      submitMfaVerification(next.join(''));
    }
  };

  const handleOtpKeyDown = (
    prefixId: string,
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === 'Backspace') {
      if (otpDigits[index]) {
        const next = [...otpDigits];
        next[index] = '';
        setOtpDigits(next);
      } else if (index > 0) {
        const next = [...otpDigits];
        next[index - 1] = '';
        setOtpDigits(next);
        otpInputRefs.current[prefixId]?.[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      otpInputRefs.current[prefixId]?.[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      otpInputRefs.current[prefixId]?.[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (prefixId: string, e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    if (signInValidation) setSignInValidation(null);
    if (error) clearError();

    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    const focusIdx = Math.min(5, pasted.length);
    otpInputRefs.current[prefixId]?.[focusIdx]?.focus();
    if (pasted.length === 6) {
      submitMfaVerification(next.join(''));
    }
  };

  const handlePasskeySignIn = async () => {
    if (submitLockRef.current || isSubmitting) return;
    clearError();
    clearAllTimers();
    setSignInValidation(null);
    setSignUpValidation(null);
    setSignUpNotice(null);

    submitLockRef.current = true;
    setOauthLoadingProvider('fido2');
    setIsSubmitting(true);
    setHandshakeStage('verifying-keys');
    const startedAt = Date.now();

    try {
      const result = await loginWithPasskey(sanitizeIdentifier(username) || undefined, keepSignedIn);
      if (result.status === 'authenticated') {
        await completeAuthenticatedTransition(startedAt, result.user, result.permissions);
        return;
      }
      setHandshakeStage('error');
      setSignInValidation(result.status === 'error' ? result.message : 'Passkey authentication failed.');
    } finally {
      setOauthLoadingProvider(null);
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setSignUpValidation(null);
    setSignUpNotice(null);

    if (!sanitizeIdentifier(regName)) {
      setHandshakeStage('error');
      setSignUpValidation('Enter your full operator name.');
      return;
    }
    const cleanRegEmail = sanitizeIdentifier(regEmail);
    if (!cleanRegEmail || !EMAIL_REGEX.test(cleanRegEmail)) {
      setHandshakeStage('error');
      setSignUpValidation('Enter a valid work email (e.g. analyst@sentinelx.local).');
      return;
    }
    if (regPassphrase.length < 10) {
      setHandshakeStage('error');
      setSignUpValidation('Passphrase must be at least 10 characters for SOC clearance.');
      return;
    }
    if (
      !/[A-Z]/.test(regPassphrase) ||
      !/[a-z]/.test(regPassphrase) ||
      !/[0-9]/.test(regPassphrase) ||
      !/[^A-Za-z0-9]/.test(regPassphrase)
    ) {
      setHandshakeStage('error');
      setSignUpValidation(
        'Passphrase must include uppercase, lowercase, a number, and a special character.'
      );
      return;
    }

    if (submitLockRef.current || isSubmitting) return;
    submitLockRef.current = true;
    setIsSubmitting(true);
    setHandshakeStage('verifying-keys');
    const startedAt = Date.now();

    try {
      const configuredApiBase = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 8000);

      let res: Response | null = null;
      try {
        res = await fetch(`${configuredApiBase}/api/v1/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          signal: controller.signal,
          body: JSON.stringify({
            name: sanitizeIdentifier(regName),
            email: cleanRegEmail,
            password: regPassphrase,
            remember_me: keepSignedIn,
          }),
        });
      } catch {
        res = null;
      } finally {
        window.clearTimeout(timeoutId);
      }

      if (res && res.ok) {
        const body = await res.json().catch(() => null);
        if (body?.data?.access_token) {
          await refreshSession();
          await completeAuthenticatedTransition(startedAt, body.data.user);
          return;
        }
        setHandshakeStage('granted');
        setSignUpNotice(
          body?.data?.message ||
            'Enrollment request received. If eligible, your SOC Administrator will review and activate this account.'
        );
        setUsername(cleanRegEmail);
        setRegPassphrase('');
      } else if (res && res.status !== 404 && res.status !== 405) {
        const body = await res.json().catch(() => null);
        setHandshakeStage('error');
        setSignUpValidation(
          body?.error?.message || 'Unable to register analyst account on this enclave.'
        );
      } else {
        // Sovereign SOC nodes restrict self-registration unless provisioned by an admin
        setHandshakeStage('idle');
        setSignUpNotice(
          `Zero-trust request prepared for ${cleanRegEmail}. Ask your SOC Administrator to activate this operator in System Administration → Users.`
        );
      }
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const handleOAuthClick = async (provider: SsoProviderId) => {
    if (submitLockRef.current || isSubmitting) return;
    clearError();
    setSignInValidation(null);
    setSignUpValidation(null);
    setSignUpNotice(null);

    const setActiveError = (msg: string) => {
      if (isSignUp) setSignUpValidation(msg);
      else setSignInValidation(msg);
    };

    if (provider === 'fido2') {
      await handlePasskeySignIn();
      return;
    }

    setOauthLoadingProvider(provider);
    setIsSubmitting(true);
    setHandshakeStage('verifying-keys');

    const providerDisplayNames: Record<'google' | 'github' | 'entra', string> = {
      google: 'Google',
      github: 'GitHub',
      entra: 'Microsoft Entra ID',
    };
    const providerKeyMap: Record<'google' | 'github' | 'entra', string> = {
      google: 'google',
      github: 'github',
      entra: 'microsoft',
    };
    const providerName = providerDisplayNames[provider];
    const backendProvider = providerKeyMap[provider];

    try {
      const configuredApiBase = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 4000);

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

      if (
        !checkRes &&
        !configuredApiBase &&
        typeof window !== 'undefined' &&
        window.location.hostname === 'localhost'
      ) {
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
      window.clearTimeout(timeoutId);

      if (!checkRes) {
        setHandshakeStage('error');
        setActiveError('Unable to connect to SentinelX authentication service.');
        return;
      }

      if (checkRes.ok) {
        const json = await checkRes.json();
        const isConfigured =
          Boolean(json.data?.[provider]?.configured) ||
          Boolean(json.data?.[backendProvider]?.configured);
        if (isConfigured) {
          setHandshakeStage('establishing-session');
          window.location.href = `${effectiveBase}/api/v1/auth/oauth/${backendProvider}?remember=${keepSignedIn ? '1' : '0'}`;
          return;
        } else {
          setHandshakeStage('idle');
          setActiveError(`${providerName} authentication is not configured on this server.`);
          return;
        }
      }

      setHandshakeStage('error');
      setActiveError(`Unable to initialize ${providerName} login. Please try again.`);
    } catch {
      setHandshakeStage('error');
      setActiveError(`Failed to connect to authentication server for ${providerName}.`);
    } finally {
      setIsSubmitting(false);
      setOauthLoadingProvider(null);
    }
  };

  const pillInputClass = cn(
    'h-9 w-full rounded-[10px] pl-9 pr-9 text-[13.5px] font-sans caret-[var(--auth-accent)]',
    'bg-[var(--auth-input-bg)] backdrop-blur-[10px] text-[var(--auth-text)] placeholder:text-[var(--auth-placeholder)]',
    'border border-[var(--auth-card-border)]',
    'focus:outline-none focus:bg-[var(--auth-input-focus)] focus:ring-2 focus:ring-[var(--auth-accent)]/45',
    'transition-[background-color,color,box-shadow,border-color] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] disabled:opacity-50'
  );

  const primaryCtaClass = cn(
    'h-10 w-full rounded-[8px] font-sans font-medium text-[14px]',
    'border border-transparent inline-flex items-center justify-center gap-2 select-none cursor-pointer',
    'transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98]',
    'disabled:opacity-70 disabled:cursor-not-allowed',
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--auth-accent)] focus-visible:ring-offset-2',
    handshakeStage === 'granted'
      ? 'bg-[#4A111A] text-[#FFF0DC] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[#4A111A]'
      : 'bg-[var(--auth-cta-bg)] text-[var(--auth-cta-text)] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[var(--auth-cta-hover)]'
  );

  const activeSignInError = signInValidation || error;

  const formatCountdown = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const handlePasswordKeyEvent = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };



  const strengthMeta = evaluatePassphraseStrength(regPassphrase);

  const renderMfaVerificationContent = (prefixId: string) => (
    <div className="w-full max-w-[390px] mx-auto flex flex-col justify-center">
      <div className="flex items-center justify-between gap-2 mb-4 select-none">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => {
            clearError();
            setSignInValidation(null);
            setMfaChallenge(null);
            setMfaNotice(null);
            setHandshakeStage('idle');
          }}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--auth-muted)] hover:text-[var(--auth-text)] cursor-pointer focus:outline-none focus-visible:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to sign in</span>
        </button>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--auth-card-border)] bg-[var(--auth-input-bg)] px-2.5 py-0.5 text-[11px] font-mono tabular-nums text-[var(--auth-muted)]">
          <Clock className="h-3 w-3 text-[var(--auth-rose)]" />
          {mfaRemainingSec > 0 ? formatCountdown(mfaRemainingSec) : 'Expired'}
        </span>
      </div>

      <div className="mb-5">
        <h1 className="font-sans font-semibold text-[24px] leading-tight tracking-[-0.025em] text-[var(--auth-text)]">
          {mfaMode === 'totp' ? 'Two-factor check' : 'Recovery code'}
        </h1>
        <p className="mt-1 text-[13.5px] text-[var(--auth-muted)]">
          {mfaMode === 'totp' ? (
            <>
              Enter the 6-digit code from your authenticator app
              {mfaChallenge?.userHint ? ` for ${mfaChallenge.userHint}` : ''}.
            </>
          ) : (
            'Enter an unused single-use recovery code to verify access.'
          )}
        </p>
      </div>

      {mfaNotice && !activeSignInError && (
        <div
          role="status"
          className="mb-4 rounded-[10px] border border-[var(--auth-card-border)] bg-[var(--auth-input-bg)] px-3 py-2 text-[12px] text-[var(--auth-muted)] flex items-center gap-2"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 dark:text-[#2BD48D] shrink-0" />
          <span>{mfaNotice}</span>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitMfaVerification();
        }}
        noValidate
        className="space-y-4"
      >
        {mfaMode === 'totp' ? (
          <div>
            <label
              htmlFor={`${prefixId}-otp-0`}
              className="block text-[13px] font-medium text-[var(--auth-text-secondary)] mb-2 select-none"
            >
              6-digit authenticator code
            </label>
            <div className="grid grid-cols-6 gap-2" role="group" aria-label="6-digit verification code">
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    if (!otpInputRefs.current[prefixId]) {
                      otpInputRefs.current[prefixId] = [];
                    }
                    otpInputRefs.current[prefixId][idx] = el;
                  }}
                  id={`${prefixId}-otp-${idx}`}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                  maxLength={6}
                  disabled={isSubmitting || mfaRemainingSec === 0}
                  aria-label={`Verification digit ${idx + 1}`}
                  aria-invalid={Boolean(activeSignInError)}
                  aria-describedby={activeSignInError ? `${prefixId}-mfa-error` : undefined}
                  value={digit}
                  onChange={(e) => handleOtpDigitChange(prefixId, idx, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(prefixId, idx, e)}
                  onPaste={(e) => handleOtpPaste(prefixId, e)}
                  onFocus={(e) => e.target.select()}
                  className={cn(
                    'h-12 w-full rounded-[10px] text-center font-mono text-[18px] font-semibold tabular-nums caret-[var(--auth-accent)]',
                    'bg-[var(--auth-input-bg)] text-[var(--auth-text)]',
                    'border border-[var(--auth-card-border)]',
                    'focus:outline-none focus:bg-[var(--auth-input-focus)] focus:border-[var(--auth-accent)] focus:ring-[3px] focus:ring-[var(--auth-glow)]',
                    'transition-[border-color,box-shadow,background-color] duration-150 disabled:opacity-50'
                  )}
                />
              ))}
            </div>
          </div>
        ) : (
          <div>
            <label
              htmlFor={`${prefixId}-recovery-code`}
              className="block text-[13px] font-medium text-[var(--auth-text-secondary)] mb-1.5 select-none"
            >
              Single-use recovery code
            </label>
            <div className="relative flex items-center">
              <KeyRound
                className="h-4 w-4 absolute left-3.5 pointer-events-none text-[var(--auth-muted)]"
                strokeWidth={1.75}
              />
              <input
                id={`${prefixId}-recovery-code`}
                type="text"
                autoComplete="off"
                disabled={isSubmitting || mfaRemainingSec === 0}
                aria-invalid={Boolean(activeSignInError)}
                aria-describedby={activeSignInError ? `${prefixId}-mfa-error` : undefined}
                value={recoveryCode}
                onChange={(e) => {
                  setRecoveryCode(e.target.value.toUpperCase());
                  if (signInValidation) setSignInValidation(null);
                  if (error) clearError();
                }}
                placeholder="XXXX-XXXX-XXXX"
                className={cn(pillInputClass, 'font-mono tracking-wider uppercase')}
              />
            </div>
          </div>
        )}

        {activeSignInError && (
          <span
            id={`${prefixId}-mfa-error`}
            role="alert"
            aria-live="polite"
            className="block text-[12.5px] font-medium text-[#790B13] dark:text-[#FFF0DC]"
          >
            {activeSignInError}
          </span>
        )}

        <button
          type="submit"
          disabled={isSubmitting || mfaRemainingSec === 0}
          className={primaryCtaClass}
        >
          {handshakeStage === 'granted' ? (
            <>
              <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={2} />
              <span>SOC access granted</span>
            </>
          ) : isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin shrink-0" strokeWidth={2} />
              <span>Verifying token…</span>
            </>
          ) : (
            <span>Verify and sign in</span>
          )}
        </button>

        <div className="text-center pt-1">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              clearError();
              setSignInValidation(null);
              setHandshakeStage('mfa-required');
              setMfaMode((prev) => (prev === 'totp' ? 'recovery_code' : 'totp'));
            }}
            className="text-[13px] font-medium text-[var(--auth-muted)] hover:text-[var(--auth-text)] cursor-pointer transition-colors duration-150 focus:outline-none focus-visible:underline"
          >
            {mfaMode === 'totp' ? 'Use a recovery code instead' : 'Use authenticator code instead'}
          </button>
        </div>
      </form>
    </div>
  );

  const editorialHeadingStyle: React.CSSProperties = {
    fontFamily: "'Cormorant Garamond', 'Instrument Serif', 'Playfair Display', Georgia, 'Times New Roman', serif",
  };

  const renderSignInContent = (prefixId: string) => {
    if (mfaChallenge) {
      return renderMfaVerificationContent(prefixId);
    }

    return (
      <div className="w-full max-w-[400px] mx-auto flex flex-col justify-center">
        <div className="mb-4 text-center">
          <h1
            style={editorialHeadingStyle}
            className="font-semibold text-[30px] sm:text-[32px] leading-[1.08] tracking-[-0.02em] text-[var(--auth-text)] transition-colors duration-300"
          >
            Operator sign in
          </h1>
        </div>

        {isTimeoutRedirect && (
          <div
            role="status"
            className="mb-3 rounded-[8px] border border-[#4A111A]/30 bg-[#4A111A]/10 px-3 py-1.5 text-[12px] text-[#4A111A] dark:text-[#FFF0DC] flex items-center gap-2"
          >
            <ShieldAlert className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>Session expired due to inactivity. Sign in again to resume</span>
          </div>
        )}

        {/* Passkey / FIDO2 + Labeled SSO Row */}
        <EnterpriseSsoRow
          disabled={isSubmitting || Boolean(oauthLoadingProvider)}
          loadingProvider={oauthLoadingProvider}
          onSelectProvider={handleOAuthClick}
        />

        {/* Quiet Sentence-Case Divider */}
        <div className="relative flex items-center justify-center my-3.5">
          <div className="grow h-px bg-[var(--auth-divider)] transition-colors duration-300" />
          <span className="px-3 text-[12px] text-[var(--auth-muted)] select-none transition-colors duration-300">
            or sign in with
          </span>
          <div className="grow h-px bg-[var(--auth-divider)] transition-colors duration-300" />
        </div>

        {/* Sign In Form */}
        <form onSubmit={handleSignInSubmit} noValidate className="space-y-2.5">
          <div>
            <label
              htmlFor={`${prefixId}-email`}
              className="block text-[12.5px] font-medium text-[var(--auth-text-secondary)] mb-1 select-none transition-colors duration-300"
            >
              Email or operator ID
            </label>
            <div className="relative flex items-center">
              <User
                className="h-4 w-4 absolute left-2.5 pointer-events-none text-[var(--auth-muted)]"
                strokeWidth={1.5}
              />
              <input
                id={`${prefixId}-email`}
                type="text"
                required
                autoComplete="username"
                disabled={isSubmitting}
                aria-invalid={Boolean(activeSignInError)}
                aria-describedby={activeSignInError ? `${prefixId}-error` : undefined}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (signInValidation) setSignInValidation(null);
                  if (error) clearError();
                  if (handshakeStage === 'error') setHandshakeStage('idle');
                }}
                placeholder="analyst@sentinelx.local"
                className={pillInputClass}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor={`${prefixId}-password`}
                className="block text-[12.5px] font-medium text-[var(--auth-text-secondary)] select-none transition-colors duration-300"
              >
                Password
              </label>
              {capsLockOn && (
                <span
                  role="status"
                  aria-live="polite"
                  className="text-[12px] font-medium text-[#4A111A] dark:text-[#FFF0DC] select-none"
                >
                  Caps Lock on
                </span>
              )}
            </div>
            <div className="relative flex items-center">
              <Lock
                className="h-4 w-4 absolute left-2.5 pointer-events-none text-[var(--auth-muted)]"
                strokeWidth={1.5}
              />
              <input
                id={`${prefixId}-password`}
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                disabled={isSubmitting}
                aria-invalid={Boolean(activeSignInError)}
                aria-describedby={activeSignInError ? `${prefixId}-error` : undefined}
                value={password}
                onKeyDown={handlePasswordKeyEvent}
                onKeyUp={handlePasswordKeyEvent}
                onBlur={() => setCapsLockOn(false)}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (signInValidation) setSignInValidation(null);
                  if (error) clearError();
                  if (handshakeStage === 'error') setHandshakeStage('idle');
                }}
                placeholder="••••••••••••"
                className={pillInputClass}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-1.5 h-8 w-8 rounded-[6px] flex items-center justify-center text-[var(--auth-muted)] hover:text-[var(--auth-text)] cursor-pointer transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--auth-accent)]"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                <AnimatePresence mode="wait" initial={false}>
                  {showPassword ? (
                    <motion.span
                      key="eye-off"
                      initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
                      animate={isReduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                      exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
                      transition={{ duration: 0.12, ease: EASING.enter }}
                      className="inline-flex items-center justify-center"
                    >
                      <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="eye"
                      initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
                      animate={isReduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                      exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
                      transition={{ duration: 0.12, ease: EASING.enter }}
                      className="inline-flex items-center justify-center"
                    >
                      <Eye className="h-4 w-4" strokeWidth={1.5} />
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </div>
          </div>

          {/* Keep session active + Forgot password? */}
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 py-1 cursor-pointer select-none text-[13px] text-[var(--auth-text-secondary)]">
              <span className="relative inline-flex items-center justify-center">
                <input
                  type="checkbox"
                  checked={keepSignedIn}
                  onChange={(e) => setKeepSignedIn(e.target.checked)}
                  aria-label="Keep session active"
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    'h-4 w-4 rounded-[4px] border-0 flex items-center justify-center transition-[background-color] duration-150',
                    'peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--auth-accent)] peer-focus-visible:ring-offset-2',
                    keepSignedIn
                      ? 'bg-[var(--auth-checkbox-bg)] text-[var(--auth-checkbox-text)]'
                      : 'bg-[var(--auth-track-bg)]'
                  )}
                >
                  <AnimatePresence initial={false}>
                    {keepSignedIn && (
                      <motion.span
                        key="keep-signed-check"
                        initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                        animate={isReduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                        exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
                        transition={{ duration: 0.14, ease: EASING.enter }}
                        className="inline-flex items-center justify-center"
                      >
                        <Check className="h-3 w-3" strokeWidth={2} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
              </span>
              <span>Keep session active</span>
            </label>

            <button
              type="button"
              onClick={() => {
                clearError();
                setSignInValidation(null);
                setIsRecoveryOpen(true);
              }}
              className="py-1 text-[13px] font-normal text-[var(--auth-muted)] hover:text-[var(--auth-text)] cursor-pointer transition-colors duration-150 focus:outline-none focus-visible:underline"
            >
              Forgot password?
            </button>
          </div>

          <AnimatePresence initial={false}>
            {activeSignInError && (
              <motion.span
                key="signin-error"
                id={`${prefixId}-error`}
                role="alert"
                aria-live="polite"
                initial={isReduced ? { opacity: 0 } : { opacity: 0, y: -3 }}
                animate={isReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={isReduced ? { opacity: 0 } : { opacity: 0, y: -3 }}
                transition={{ duration: 0.15, ease: EASING.enter }}
                className="block text-[13px] font-medium text-[#790B13] dark:text-[#FFF0DC]"
              >
                {activeSignInError}
              </motion.span>
            )}
          </AnimatePresence>

          <button
            type="submit"
            disabled={isSubmitting || Boolean(oauthLoadingProvider)}
            className={primaryCtaClass}
          >
            {handshakeStage === 'granted' ? (
              <>
                <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>Access granted</span>
              </>
            ) : isSubmitting && !oauthLoadingProvider ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin shrink-0" strokeWidth={1.5} />
                <span>
                  {handshakeStage === 'establishing-session'
                    ? 'Establishing session…'
                    : 'Verifying operator keys…'}
                </span>
              </>
            ) : (
              <span>Sign in to SentinelX</span>
            )}
          </button>
        </form>

        <div className="mt-3.5 pt-2.5 space-y-1.5 transition-colors duration-300">
          <p className="text-[13px] text-[var(--auth-muted)]">
            New to SentinelX?{' '}
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                if (!isSignUp) handleToggleMode();
              }}
              className="font-medium text-[var(--auth-rose)] underline underline-offset-4 decoration-[var(--auth-accent)] hover:decoration-current cursor-pointer focus:outline-none focus-visible:underline"
            >
              Create an operator account
            </button>
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-mono tabular-nums text-[var(--auth-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 dark:text-[#2BD48D]" strokeWidth={1.5} />
              <span>{config.mfa_enforced ? 'MFA enforced' : 'Local-first IAM'}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>AES-GCM-256</span>
            <span aria-hidden="true">·</span>
            <span>Zero egress</span>
          </div>
        </div>
      </div>
    );
  };

  const renderSignUpContent = (prefixId: string) => (
    <div className="w-full max-w-[400px] mx-auto flex flex-col justify-center">
      <div className="mb-3.5 text-center">
        <h1
          style={editorialHeadingStyle}
          className="font-semibold text-[28px] sm:text-[30px] leading-[1.08] tracking-[-0.02em] text-[var(--auth-text)] transition-colors duration-300"
        >
          Create operator account
        </h1>
      </div>

      {/* Passkey / FIDO2 + Labeled SSO Row */}
      <EnterpriseSsoRow
        disabled={isSubmitting || Boolean(oauthLoadingProvider)}
        loadingProvider={oauthLoadingProvider}
        onSelectProvider={handleOAuthClick}
      />

      {/* Quiet Sentence-Case Divider */}
      <div className="relative flex items-center justify-center my-3">
        <div className="grow h-px bg-[var(--auth-divider)] transition-colors duration-300" />
        <span className="px-3 text-[12px] text-[var(--auth-muted)] select-none transition-colors duration-300">
          or create with
        </span>
        <div className="grow h-px bg-[var(--auth-divider)] transition-colors duration-300" />
      </div>

      <form onSubmit={handleSignUpSubmit} noValidate className="space-y-2">
        <div>
          <label
            htmlFor={`${prefixId}-name`}
            className="block text-[12.5px] font-medium text-[var(--auth-text-secondary)] mb-1 select-none transition-colors duration-300"
          >
            Full name
          </label>
          <div className="relative flex items-center">
            <User
              className="h-4 w-4 absolute left-2.5 pointer-events-none text-[var(--auth-muted)]"
              strokeWidth={1.5}
            />
            <input
              id={`${prefixId}-name`}
              type="text"
              required
              autoComplete="name"
              disabled={isSubmitting}
              aria-invalid={Boolean(signUpValidation)}
              aria-describedby={signUpValidation ? `${prefixId}-error` : undefined}
              value={regName}
              onChange={(e) => {
                setRegName(e.target.value);
                if (signUpValidation) setSignUpValidation(null);
              }}
              placeholder="Alex Rivera"
              className={pillInputClass}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor={`${prefixId}-email`}
            className="block text-[12.5px] font-medium text-[var(--auth-text-secondary)] mb-1 select-none transition-colors duration-300"
          >
            Operator email
          </label>
          <div className="relative flex items-center">
            <Mail
              className="h-4 w-4 absolute left-2.5 pointer-events-none text-[var(--auth-muted)]"
              strokeWidth={1.5}
            />
            <input
              id={`${prefixId}-email`}
              type="email"
              required
              autoComplete="email"
              disabled={isSubmitting}
              aria-invalid={Boolean(signUpValidation)}
              aria-describedby={signUpValidation ? `${prefixId}-error` : undefined}
              value={regEmail}
              onChange={(e) => {
                setRegEmail(e.target.value);
                if (signUpValidation) setSignUpValidation(null);
              }}
              placeholder="analyst@sentinelx.local"
              className={pillInputClass}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor={`${prefixId}-passphrase`}
              className="block text-[12.5px] font-medium text-[var(--auth-text-secondary)] select-none transition-colors duration-300"
            >
              Passphrase
            </label>
            <span
              className="text-[12px] font-normal select-none"
              style={{ color: strengthMeta.score === 0 ? 'var(--auth-muted)' : strengthMeta.color }}
            >
              {capsLockOn
                ? 'Caps Lock on'
                : strengthMeta.score >= 3
                  ? `${strengthMeta.label} · Local Argon2id`
                  : strengthMeta.label}
            </span>
          </div>
          <div className="relative flex items-center">
            <Lock
              className="h-4 w-4 absolute left-2.5 pointer-events-none text-[var(--auth-muted)]"
              strokeWidth={1.5}
            />
            <input
              id={`${prefixId}-passphrase`}
              type={showRegPassphrase ? 'text' : 'password'}
              required
              autoComplete="new-password"
              disabled={isSubmitting}
              aria-invalid={Boolean(signUpValidation)}
              aria-describedby={signUpValidation ? `${prefixId}-error` : undefined}
              value={regPassphrase}
              onKeyDown={handlePasswordKeyEvent}
              onKeyUp={handlePasswordKeyEvent}
              onBlur={() => setCapsLockOn(false)}
              onChange={(e) => {
                setRegPassphrase(e.target.value);
                if (signUpValidation) setSignUpValidation(null);
              }}
              placeholder="Create a strong passphrase"
              className={pillInputClass}
            />
            <button
              type="button"
              onClick={() => setShowRegPassphrase((prev) => !prev)}
              className="absolute right-1.5 h-8 w-8 rounded-[6px] flex items-center justify-center text-[var(--auth-muted)] hover:text-[var(--auth-text)] cursor-pointer transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--auth-accent)]"
              aria-label={showRegPassphrase ? 'Hide passphrase' : 'Show passphrase'}
            >
              <AnimatePresence mode="wait" initial={false}>
                {showRegPassphrase ? (
                  <motion.span
                    key="reg-eye-off"
                    initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
                    animate={isReduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                    exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
                    transition={{ duration: 0.12, ease: EASING.enter }}
                    className="inline-flex items-center justify-center"
                  >
                    <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                  </motion.span>
                ) : (
                  <motion.span
                    key="reg-eye"
                    initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
                    animate={isReduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                    exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
                    transition={{ duration: 0.12, ease: EASING.enter }}
                    className="inline-flex items-center justify-center"
                  >
                    <Eye className="h-4 w-4" strokeWidth={1.5} />
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>
          {/* Live 4-segment passphrase strength meter */}
          <div className="mt-1.5 grid grid-cols-4 gap-1.5" aria-hidden="true">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-1 rounded-full transition-colors duration-200"
                style={{
                  backgroundColor:
                    idx < strengthMeta.score ? strengthMeta.color : 'var(--auth-card-border)',
                }}
              />
            ))}
          </div>
        </div>

        {(signUpValidation || signUpNotice) && (
          <div className="pt-0.5">
            {signUpValidation ? (
              <span
                id={`${prefixId}-error`}
                role="alert"
                aria-live="polite"
                className="block text-[12.5px] font-medium text-[#790B13] dark:text-[#FFF0DC]"
              >
                {signUpValidation}
              </span>
            ) : (
              <span
                role="status"
                aria-live="polite"
                className="block text-[12.5px] font-medium text-[#4A111A] dark:text-[#FFF0DC] leading-snug"
              >
                {signUpNotice}
              </span>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting || Boolean(oauthLoadingProvider)}
          className={cn(primaryCtaClass, 'mt-1')}
        >
          {isSubmitting && isSignUp ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin shrink-0" strokeWidth={1.5} />
              <span>Verifying operator keys…</span>
            </>
          ) : (
            <span>Create account</span>
          )}
        </button>
      </form>

      <div className="mt-3 pt-2 space-y-1.5 transition-colors duration-300">
        <p className="text-[13px] text-[var(--auth-muted)]">
          Already have an account?{' '}
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              if (isSignUp) handleToggleMode();
            }}
            className="font-medium text-[var(--auth-rose)] underline underline-offset-4 decoration-[var(--auth-accent)] hover:decoration-current cursor-pointer focus:outline-none focus-visible:underline"
          >
            Sign in
          </button>
        </p>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-mono tabular-nums text-[var(--auth-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 dark:text-[#2BD48D]" strokeWidth={1.5} />
            <span>Local enclave provisioning</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>AES-GCM-256</span>
          <span aria-hidden="true">·</span>
          <span>TLS 1.3</span>
        </div>
      </div>
    </div>
  );

  return (
    <motion.div
      data-sx-scene="core"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{
        duration: isReduced ? DURATION.fast : 0.16,
        ease: EASING.enter,
      }}
      style={{ ...getAuthThemeStyle(theme), backgroundColor: 'var(--auth-canvas)' }}
      className="relative min-h-[100svh] lg:h-[100dvh] lg:max-h-[100dvh] lg:overflow-hidden w-full grid grid-cols-1 lg:grid-cols-12 text-[var(--auth-text)] selection:bg-[var(--auth-accent)] selection:text-[#FFF0DC] transition-[background-color,color] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] overflow-x-hidden"
    >
      <TopProgressBar
        active={
          isSubmitting ||
          Boolean(oauthLoadingProvider) ||
          handshakeStage === 'granted'
        }
      />

      {/* Unified Full-Screen Atmospheric Glow (Spans Seamlessly Behind Both Columns) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{ background: 'var(--auth-ambient-glow)' }}
      />

      {/* Left Editorial Auth Workspace (50/50 Split, Zero-Scroll Desktop) */}
      <main
        role="region"
        aria-label="SentinelX SOC authentication portal"
        className="relative z-10 lg:col-span-6 lg:h-full lg:min-h-0 lg:overflow-y-auto w-full flex flex-col justify-between bg-transparent px-5 py-4 sm:px-8 lg:px-10 lg:py-4 xl:px-12 transition-colors duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
      >
        {/* Subtle Architectural Radar, Grid & Network Node Vector Graphics (Zero Load Cost) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden select-none"
        >
          <svg
            className="h-full w-full transition-opacity duration-[420ms]"
            viewBox="0 0 640 900"
            fill="none"
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              <pattern
                id="sx-auth-grid"
                width="64"
                height="64"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 64 0 L 0 0 0 64"
                  stroke="#790B13"
                  strokeWidth="0.7"
                  strokeOpacity={theme === 'dark' ? '0.16' : '0.07'}
                />
              </pattern>
              <radialGradient id="sx-auth-fade" cx="50%" cy="50%" r="48%">
                <stop offset="0%" stopColor="white" stopOpacity="1" />
                <stop offset="65%" stopColor="white" stopOpacity="0.55" />
                <stop offset="100%" stopColor="white" stopOpacity="0" />
              </radialGradient>
              <mask id="sx-auth-mask">
                <rect width="640" height="900" fill="url(#sx-auth-fade)" />
              </mask>
            </defs>

            <g mask="url(#sx-auth-mask)">
              {/* Architectural Hairline Blueprint Grid */}
              <rect width="640" height="900" fill="url(#sx-auth-grid)" />

              {/* Concentric Radar Rings Centered Behind Auth Card */}
              <circle cx="320" cy="460" r="195" stroke="#790B13" strokeWidth="1" strokeOpacity={theme === 'dark' ? '0.28' : '0.14'} />
              <circle cx="320" cy="460" r="265" stroke="#790B13" strokeWidth="0.9" strokeDasharray="5 7" strokeOpacity={theme === 'dark' ? '0.24' : '0.12'} />
              <circle cx="320" cy="460" r="345" stroke="#790B13" strokeWidth="0.8" strokeOpacity={theme === 'dark' ? '0.18' : '0.09'} />

              {/* Crosshair & Diagonal Radial Guides */}
              <line x1="320" y1="60" x2="320" y2="860" stroke="#790B13" strokeWidth="0.7" strokeOpacity={theme === 'dark' ? '0.18' : '0.09'} />
              <line x1="20" y1="460" x2="620" y2="460" stroke="#790B13" strokeWidth="0.7" strokeOpacity={theme === 'dark' ? '0.18' : '0.09'} />
              <line x1="70" y1="210" x2="570" y2="710" stroke="#4A111A" strokeWidth="0.65" strokeOpacity={theme === 'dark' ? '0.2' : '0.08'} />
              <line x1="570" y1="210" x2="70" y2="710" stroke="#4A111A" strokeWidth="0.65" strokeOpacity={theme === 'dark' ? '0.2' : '0.08'} />

              {/* Delicate Outer Telemetry Network Mesh */}
              <g stroke="#790B13" strokeWidth="0.75" strokeOpacity={theme === 'dark' ? '0.26' : '0.11'}>
                <path d="M56 300 L118 256 L176 312 L104 378 Z" />
                <path d="M118 256 L82 184 L164 196 L176 312" />
                <path d="M492 224 L564 188 L596 276 L516 322 Z" />
                <path d="M516 322 L584 398 L544 468" />
                <path d="M72 620 L132 584 L178 654 L106 712 Z" />
                <path d="M482 612 L560 572 L592 662 L512 706 Z" />
              </g>
              <g fill="#790B13" fillOpacity={theme === 'dark' ? '0.45' : '0.2'}>
                <circle cx="56" cy="300" r="2.5" />
                <circle cx="118" cy="256" r="3" />
                <circle cx="176" cy="312" r="2.2" />
                <circle cx="104" cy="378" r="2.4" />
                <circle cx="82" cy="184" r="2" />
                <circle cx="164" cy="196" r="2.2" />
                <circle cx="492" cy="224" r="2.4" />
                <circle cx="564" cy="188" r="3" />
                <circle cx="596" cy="276" r="2.2" />
                <circle cx="516" cy="322" r="2.6" />
                <circle cx="584" cy="398" r="2.2" />
                <circle cx="544" cy="468" r="2" />
                <circle cx="72" cy="620" r="2.5" />
                <circle cx="132" cy="584" r="2.2" />
                <circle cx="178" cy="654" r="2.8" />
                <circle cx="106" cy="712" r="2.2" />
                <circle cx="482" cy="612" r="2.6" />
                <circle cx="560" cy="572" r="3" />
                <circle cx="592" cy="662" r="2.2" />
                <circle cx="512" cy="706" r="2.4" />
              </g>
            </g>
          </svg>
        </div>

        {/* Top Header: Brand Lockup + Sliding Dark/Light Theme Switch */}
        <div className="relative z-10 w-full max-w-[448px] mx-auto flex items-center justify-between gap-4 shrink-0 select-none">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex flex-col items-start text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--auth-accent)] rounded-[8px] py-0.5 pr-2"
            title="Back to SentinelX"
          >
            <BrandLogo variant="horizontal" size="md" priority className="h-9" />
          </button>

          {/* Sliding Dual-Icon Frosted Theme Switch (Symmetric Grid + GPU-composited thumb) */}
          <button
            type="button"
            onClick={toggleTheme}
            className={cn(
              'relative box-border h-8 w-[64px] shrink-0 rounded-full border border-[var(--auth-glass-card-border)] bg-[var(--auth-track-bg)] backdrop-blur-[10px] p-1',
              'grid grid-cols-2 items-center cursor-pointer active:scale-[0.97]',
              'transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--auth-accent)]'
            )}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            <span
              aria-hidden="true"
              className={cn(
                'absolute left-1 top-1 bottom-1 w-[calc(50%-4px)] rounded-full border-0 bg-[var(--auth-surface)]',
                'transition-[transform,background-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
              )}
              style={{
                transform: theme === 'light' ? 'translateX(100%)' : 'translateX(0%)',
                boxShadow: 'var(--auth-pill-shadow)',
              }}
            />
            <span
              className={cn(
                'relative z-10 flex h-full w-full items-center justify-center transition-colors duration-200',
                theme === 'dark' ? 'text-[var(--auth-text)]' : 'text-[var(--auth-muted)]'
              )}
            >
              <Moon className="h-3.5 w-3.5" strokeWidth={1.5} />
            </span>
            <span
              className={cn(
                'relative z-10 flex h-full w-full items-center justify-center transition-colors duration-200',
                theme === 'light' ? 'text-[var(--auth-text)]' : 'text-[var(--auth-muted)]'
              )}
            >
              <Sun className="h-3.5 w-3.5" strokeWidth={1.5} />
            </span>
          </button>
        </div>

        {/* Centered Frosted Glass Auth Card */}
        <motion.div
          layout={!isReduced}
          transition={{
            layout: { duration: isReduced ? 0 : 0.28, ease: [0.23, 1, 0.32, 1] },
          }}
          className="relative z-10 my-auto w-full max-w-[448px] mx-auto overflow-hidden rounded-[24px] px-6 py-6 sm:px-7 sm:py-7 backdrop-blur-[16px] backdrop-saturate-[145%] transition-[background,border-color,box-shadow] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            background: 'var(--auth-glass-card-bg)',
            border: '1px solid var(--auth-glass-card-border)',
            boxShadow: 'var(--auth-glass-card-shadow)',
          }}
        >
          {!mfaChallenge && (
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="relative w-full max-w-[400px] mx-auto mb-4 grid grid-cols-2 rounded-full border border-[var(--auth-glass-card-border)] bg-[var(--auth-track-bg)] backdrop-blur-[10px] p-1 transition-[background-color] duration-300"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!isSignUp}
                disabled={isSubmitting}
                onClick={() => {
                  if (isSignUp) handleToggleMode();
                }}
                className={cn(
                  'relative z-10 h-8 rounded-full text-[13px] font-medium cursor-pointer select-none border-0 bg-transparent',
                  'transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
                  !isSignUp
                    ? 'text-[var(--auth-tab-active-text)]'
                    : 'text-[var(--auth-muted)] hover:text-[var(--auth-text)]'
                )}
              >
                {!isSignUp && (
                  <motion.span
                    layoutId="auth-mode-active-pill"
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-[var(--auth-tab-active-bg)]"
                    style={{ boxShadow: 'var(--auth-pill-shadow)' }}
                    transition={
                      isReduced
                        ? { duration: 0.12 }
                        : { type: 'spring', stiffness: 420, damping: 36, mass: 0.9 }
                    }
                  />
                )}
                <span className="relative z-10">Sign in</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isSignUp}
                disabled={isSubmitting}
                onClick={() => {
                  if (!isSignUp) handleToggleMode();
                }}
                className={cn(
                  'relative z-10 h-8 rounded-full text-[13px] font-medium cursor-pointer select-none border-0 bg-transparent',
                  'transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
                  isSignUp
                    ? 'text-[var(--auth-tab-active-text)]'
                    : 'text-[var(--auth-muted)] hover:text-[var(--auth-text)]'
                )}
              >
                {isSignUp && (
                  <motion.span
                    layoutId="auth-mode-active-pill"
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-[var(--auth-tab-active-bg)]"
                    style={{ boxShadow: 'var(--auth-pill-shadow)' }}
                    transition={
                      isReduced
                        ? { duration: 0.12 }
                        : { type: 'spring', stiffness: 420, damping: 36, mass: 0.9 }
                    }
                  />
                )}
                <span className="relative z-10">Create account</span>
              </button>
            </div>
          )}

          <AnimatePresence mode="wait" initial={false} custom={isSignUp ? 1 : -1}>
            {isSignUp ? (
              <motion.div
                key="auth-signup"
                custom={1}
                initial={isReduced ? { opacity: 0 } : { opacity: 0, x: 20, scale: 0.985 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={isReduced ? { opacity: 0 } : { opacity: 0, x: -14, scale: 0.988 }}
                transition={{
                  duration: isReduced ? 0.14 : 0.24,
                  ease: [0.23, 1, 0.32, 1],
                }}
                className="w-full will-change-transform"
              >
                {renderSignUpContent('signup')}
              </motion.div>
            ) : (
              <motion.div
                key="auth-signin"
                custom={-1}
                initial={isReduced ? { opacity: 0 } : { opacity: 0, x: -20, scale: 0.985 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={isReduced ? { opacity: 0 } : { opacity: 0, x: 14, scale: 0.988 }}
                transition={{
                  duration: isReduced ? 0.14 : 0.24,
                  ease: [0.23, 1, 0.32, 1],
                }}
                className="w-full will-change-transform"
              >
                {renderSignInContent('signin')}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        <div className="h-1 shrink-0" aria-hidden="true" />
      </main>

      {/* Right Framed Architectural Server Vault — Viewport-Locked Single Screen */}
      <aside
        aria-label="SentinelX architectural server vault"
        className="relative z-10 lg:col-span-6 min-h-[320px] lg:h-full lg:min-h-0 w-full p-3 lg:p-4 flex"
      >
        <div
          style={{ backgroundColor: 'var(--auth-panel-bg)', boxShadow: 'var(--auth-panel-shadow)' }}
          className="relative w-full h-full flex-1 rounded-[20px] overflow-hidden border-0 flex flex-col justify-between transition-[background-color,box-shadow] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
        >
          {/* Stacked Pixel-Aligned Dark & Light Mode Artwork Layers (GPU Opacity Crossfade) */}
          <img
            src="/auth/server-vault-dark.webp"
            alt="SentinelX architectural server vault in dark mode with warm ivory sunlight shafts and crimson telemetry strips"
            aria-hidden={theme === 'light'}
            decoding="async"
            loading={theme === 'dark' ? 'eager' : 'lazy'}
            {...({ fetchpriority: theme === 'dark' ? 'high' : 'low' } as React.ImgHTMLAttributes<HTMLImageElement>)}
            className={cn(
              'absolute inset-0 h-full w-full object-cover object-center transition-opacity ease-[cubic-bezier(0.22,1,0.36,1)]',
              isReduced ? 'duration-150' : 'duration-[450ms]',
              theme === 'dark' ? 'opacity-100' : 'opacity-0'
            )}
          />
          <img
            src="/auth/server-vault-light.webp"
            alt="SentinelX architectural server vault in light mode with warm ivory stone walls and crimson telemetry strips"
            aria-hidden={theme === 'dark'}
            decoding="async"
            loading={theme === 'light' ? 'eager' : 'lazy'}
            {...({ fetchpriority: theme === 'light' ? 'high' : 'low' } as React.ImgHTMLAttributes<HTMLImageElement>)}
            className={cn(
              'absolute inset-0 h-full w-full object-cover object-center transition-opacity ease-[cubic-bezier(0.22,1,0.36,1)]',
              isReduced ? 'duration-150' : 'duration-[450ms]',
              theme === 'light' ? 'opacity-100' : 'opacity-0'
            )}
          />

          {/* Top-Right Frosted Glass Back Navigation Control */}
          <div className="relative z-10 flex items-center justify-end p-4 select-none">
            <button
              type="button"
              onClick={() => navigate('/')}
              style={{
                backgroundColor: 'var(--auth-panel-chip-bg)',
                borderColor: 'var(--auth-panel-chip-border)',
                boxShadow: 'var(--auth-pill-shadow)',
                color: 'var(--auth-panel-text)',
              }}
              className={cn(
                'h-8 px-3.5 rounded-[10px] border backdrop-blur-[24px] backdrop-saturate-[190%] text-[12.5px] font-medium',
                'inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98]',
                'transition-[background-color,color,transform,box-shadow] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--auth-accent)]'
              )}
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0 opacity-80" strokeWidth={1.5} />
              <span>Back to SentinelX</span>
            </button>
          </div>


        </div>
      </aside>

      {/* Password Recovery Modal */}
      <PasswordRecoveryModal
        isOpen={isRecoveryOpen}
        onClose={() => setIsRecoveryOpen(false)}
        defaultIdentifier={username}
        theme={theme}
      />
    </motion.div>
  );
};
