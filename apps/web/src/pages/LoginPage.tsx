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
} from 'lucide-react';
import { cn } from '../lib/utils';
import { BrandLogo } from '../components/common/BrandLogo';
import { TopProgressBar, SentinelLoadingEmblem } from '../components/common/SocLoadingMotion';
import { useAuth, type Permission, type User as AuthUser } from '../context/AuthContext';
import { usePlatformSettings } from '../context/PlatformSettingsContext';
import { useRouter } from '../context/RouterContext';
import { useTheme } from '../context/ThemeContext';
import { DURATION, EASING, useReducedMotionPreference } from '../lib/motion';
import { CyberFoxGuardian } from '../components/auth/CyberFoxGuardian';
import { EnterpriseSsoRow, type SsoProviderId } from '../components/auth/EnterpriseSsoRow';
import { PasswordRecoveryModal } from '../components/auth/PasswordRecoveryModal';
import { getAuthThemeStyle, type HandshakeStage } from '../components/auth/authTheme';
import { useLiquidGlassRef } from '../components/glass/LiquidGlassProvider';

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

  const backBtnRef = useLiquidGlassRef<HTMLButtonElement>('ios');
  const themeBtnRef = useLiquidGlassRef<HTMLButtonElement>('ios');
  const cardRef = useLiquidGlassRef<HTMLDivElement>('card');

  // Slider mode: false = Sign In (Guardian on right), true = Sign Up (Guardian slides left)
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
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

    const updateRemaining = () => {
      const left = Math.max(0, Math.ceil((mfaChallenge.expiresAt - Date.now()) / 1000));
      setMfaRemainingSec(left);
      if (left === 0) {
        setHandshakeStage('error');
        setSignInValidation('OTP verification window expired. Return to Sign In to restart.');
      }
    };

    updateRemaining();
    const id = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(id);
  }, [mfaChallenge]);

  // Auto-focus first visible OTP box when entering MFA verification view
  useEffect(() => {
    if (mfaChallenge && mfaMode === 'totp') {
      const t = window.setTimeout(() => {
        const candidates = [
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
        // Prevent open redirects (must start with single '/')
        if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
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

  // Handle OAuth callback redirect parameters (including OAuth -> MFA challenge)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthStatus = params.get('oauth');
    const oauthError = params.get('oauth_error');
    const oauthMfaToken = params.get('mfa_token');
    const oauthUserHint = params.get('user_hint') || undefined;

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
      setSignInValidation(`OAuth authentication error: ${decodeURIComponent(oauthError)}`);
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

    if (submitLockRef.current || isSubmitting) return;
    submitLockRef.current = true;
    setIsSubmitting(true);
    setHandshakeStage('verifying-keys');

    try {
      const configuredApiBase = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 3500);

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
          }),
        });
      } catch {
        res = null;
      } finally {
        window.clearTimeout(timeoutId);
      }

      if (res && res.ok) {
        setHandshakeStage('granted');
        setSignUpNotice(
          `Analyst enrollment submitted for ${cleanRegEmail}. Sign in once activated.`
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
    'h-11 w-full rounded-full pl-10 pr-11 text-[13.5px] font-sans caret-[var(--auth-accent)]',
    'bg-[var(--auth-input-bg)] text-[var(--auth-text)] placeholder:text-[var(--auth-muted)]/75',
    'border border-[var(--auth-card-border)]',
    'focus:outline-none focus:border-[var(--auth-accent)] focus:ring-2 focus:ring-[var(--auth-glow)]',
    'transition-[border-color,box-shadow,background-color] duration-150 disabled:opacity-50'
  );

  const primaryCtaClass = cn(
    'h-11 w-full rounded-full font-mono font-semibold text-xs uppercase tracking-[0.12em] text-white',
    'inline-flex items-center justify-center gap-2 select-none cursor-pointer',
    'transition-[background-color,box-shadow,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]',
    'disabled:opacity-70 disabled:cursor-not-allowed',
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2',
    handshakeStage === 'granted'
      ? 'bg-emerald-600 hover:bg-emerald-500 shadow-[0_10px_24px_-6px_rgba(16,185,129,0.5)]'
      : 'bg-[var(--auth-accent)] hover:bg-[var(--auth-accent-hover)] shadow-[0_10px_24px_-6px_var(--auth-glow)]'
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

  const renderMfaVerificationContent = (prefixId: string) => (
    <div className="w-full max-w-[380px] mx-auto flex flex-col justify-center">
      {/* Header: Fox Shield Mark + MFA Countdown Badge */}
      <div className="flex items-center justify-between gap-2 mb-3 select-none">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-8 w-8 rounded-xl bg-rose-500/12 border border-rose-500/25 flex items-center justify-center shrink-0">
            <BrandLogo variant="icon" size={18} priority />
          </div>
          <span className="font-sans font-bold text-base tracking-[-0.015em] text-[var(--auth-text)]">
            Sentinel<span style={{ color: 'var(--auth-accent)' }}>X</span>
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--auth-card-border)] bg-[var(--auth-input-bg)] px-2.5 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-[0.08em] text-[var(--auth-muted)]">
          <Clock className="h-3 w-3 text-[var(--auth-accent)]" />
          {mfaRemainingSec > 0 ? formatCountdown(mfaRemainingSec) : 'Expired'}
        </span>
      </div>

      <div className="mb-3.5">
        <h1 className="font-sans font-bold text-[24px] leading-tight tracking-[-0.02em] text-[var(--auth-text)]">
          {mfaMode === 'totp' ? 'Two-Factor Check' : 'Recovery Code'}
        </h1>
        <p className="mt-0.5 text-[12.5px] text-[var(--auth-muted)]">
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
          className="mb-3 rounded-2xl border border-[var(--auth-card-border)] bg-[var(--auth-input-bg)] px-3 py-1.5 text-[11px] text-[var(--auth-muted)] flex items-center gap-2"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
          <span>{mfaNotice}</span>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitMfaVerification();
        }}
        noValidate
        className="space-y-3"
      >
        {mfaMode === 'totp' ? (
          <div>
            <label
              htmlFor={`${prefixId}-otp-0`}
              className="block text-xs font-semibold text-[var(--auth-text)] mb-2 select-none"
            >
              6-Digit Authenticator Code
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
                  value={digit}
                  onChange={(e) => handleOtpDigitChange(prefixId, idx, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(prefixId, idx, e)}
                  onPaste={(e) => handleOtpPaste(prefixId, e)}
                  onFocus={(e) => e.target.select()}
                  className={cn(
                    'h-11 w-full rounded-xl text-center font-mono text-base font-bold caret-[var(--auth-accent)]',
                    'bg-[var(--auth-input-bg)] text-[var(--auth-text)]',
                    'border border-[var(--auth-card-border)]',
                    'focus:outline-none focus:border-[var(--auth-accent)] focus:ring-2 focus:ring-[var(--auth-glow)]',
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
              className="block text-xs font-semibold text-[var(--auth-text)] mb-1.5 select-none"
            >
              Single-Use Recovery Code
            </label>
            <div className="relative flex items-center">
              <KeyRound
                className="h-4 w-4 absolute left-4 pointer-events-none text-[var(--auth-muted)]"
                strokeWidth={1.75}
              />
              <input
                id={`${prefixId}-recovery-code`}
                type="text"
                autoComplete="off"
                disabled={isSubmitting || mfaRemainingSec === 0}
                aria-invalid={Boolean(activeSignInError)}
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

        {/* Mode switch & Back to Sign In */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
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
            className="min-h-[36px] py-1 px-1 rounded-md text-xs font-medium text-[var(--auth-muted)] hover:text-[var(--auth-text)] cursor-pointer inline-flex items-center gap-1 focus:outline-none focus-visible:underline"
          >
            <ArrowLeft className="h-3 w-3" />
            <span>Back to Sign In</span>
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              clearError();
              setSignInValidation(null);
              setHandshakeStage('mfa-required');
              setMfaMode((prev) => (prev === 'totp' ? 'recovery_code' : 'totp'));
            }}
            className="min-h-[36px] py-1 px-1.5 rounded-md text-xs font-semibold text-[var(--auth-muted)] hover:text-[var(--auth-accent)] cursor-pointer transition-colors duration-150 focus:outline-none focus-visible:underline"
          >
            {mfaMode === 'totp' ? 'Use a recovery code' : 'Use authenticator code'}
          </button>
        </div>

        {/* Status / Validation Error */}
        {activeSignInError && (
          <div className="pt-0.5">
            <span
              id={`${prefixId}-mfa-error`}
              role="alert"
              aria-live="polite"
              className="block text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              {activeSignInError}
            </span>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting || mfaRemainingSec === 0}
          className={primaryCtaClass}
        >
          {handshakeStage === 'granted' ? (
            <>
              <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={2} />
              <span>SOC Access Granted ✓</span>
            </>
          ) : isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin shrink-0" strokeWidth={2} />
              <span>Verifying MFA Token…</span>
            </>
          ) : (
            <span>VERIFY &amp; SIGN IN</span>
          )}
        </button>
      </form>
    </div>
  );

  const renderSignInContent = (prefixId: string) => {
    if (mfaChallenge) {
      return renderMfaVerificationContent(prefixId);
    }

    return (
    <div className="w-full max-w-[380px] mx-auto flex flex-col justify-center">
      {/* Header: Fox Shield Mark + MFA Indicator */}
      <div className="flex items-center justify-between gap-2 mb-3 select-none">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-8 w-8 rounded-xl bg-rose-500/12 border border-rose-500/25 flex items-center justify-center shrink-0">
            <BrandLogo variant="icon" size={18} priority />
          </div>
          <span className="font-sans font-bold text-base tracking-[-0.015em] text-[var(--auth-text)]">
            Sentinel<span style={{ color: 'var(--auth-accent)' }}>X</span>
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--auth-card-border)] bg-[var(--auth-input-bg)] px-2.5 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-[0.08em] text-[var(--auth-muted)]">
          {config.mfa_enforced ? (
            <>
              <ShieldCheck className="h-3 w-3 text-emerald-500" />
              MFA Enforced
            </>
          ) : (
            'SOC IAM'
          )}
        </span>
      </div>

      {/* Heading & SSO Triggers */}
      <motion.div
        initial={isReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
        animate={isReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
        transition={{
          duration: isReduced ? DURATION.fast : 0.42,
          delay: isReduced ? 0 : 0.12,
          ease: EASING.enter,
        }}
      >
        <div className="mb-3.5">
          {!isSignUp ? (
            <h1 className="font-sans font-bold text-[24px] leading-tight tracking-[-0.02em] text-[var(--auth-text)]">
              Sign In
            </h1>
          ) : (
            <h2 className="font-sans font-bold text-[24px] leading-tight tracking-[-0.02em] text-[var(--auth-text)]">
              Sign In
            </h2>
          )}
          <p className="mt-0.5 text-[12.5px] text-[var(--auth-muted)]">
            Authenticate operator access to{' '}
            <span className="font-medium text-[var(--auth-text)]">
              {config.system_organization_name || 'SentinelX SOC'}
            </span>
            .
          </p>
        </div>

        {isTimeoutRedirect && (
          <div
            role="status"
            className="mb-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-2"
          >
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            <span>Session expired due to inactivity. Re-authenticate to resume.</span>
          </div>
        )}

        {/* 4 Enterprise SSO Triggers */}
        <EnterpriseSsoRow
          disabled={isSubmitting || Boolean(oauthLoadingProvider)}
          loadingProvider={oauthLoadingProvider}
          onSelectProvider={handleOAuthClick}
        />

        {/* Divider */}
        <div className="relative flex items-center justify-center my-3">
          <div className="grow h-px bg-[var(--auth-card-border)]" />
          <span className="px-3 text-[10px] font-mono uppercase tracking-[0.08em] text-[var(--auth-muted)] select-none">
            or use operator credentials
          </span>
          <div className="grow h-px bg-[var(--auth-card-border)]" />
        </div>
      </motion.div>

      {/* Sign In Form */}
      <motion.form
        onSubmit={handleSignInSubmit}
        noValidate
        className="space-y-2.5"
        initial={isReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={isReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
        transition={{
          duration: isReduced ? DURATION.fast : 0.44,
          delay: isReduced ? 0 : 0.18,
          ease: EASING.enter,
        }}
      >
        <div>
          <label
            htmlFor={`${prefixId}-email`}
            className="block text-xs font-semibold text-[var(--auth-text)] mb-1.5 select-none"
          >
            Email or Operator ID
          </label>
          <div className="relative flex items-center">
            <User
              className="h-4 w-4 absolute left-4 pointer-events-none text-[var(--auth-muted)]"
              strokeWidth={1.75}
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
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor={`${prefixId}-password`}
              className="block text-xs font-semibold text-[var(--auth-text)] select-none"
            >
              Password
            </label>
            {capsLockOn && (
              <span
                role="status"
                aria-live="polite"
                className="text-[10px] font-mono font-semibold uppercase tracking-wider text-amber-500 dark:text-amber-400 select-none"
              >
                Caps Lock On
              </span>
            )}
          </div>
          <div className="relative flex items-center">
            <Lock
              className="h-4 w-4 absolute left-4 pointer-events-none text-[var(--auth-muted)]"
              strokeWidth={1.75}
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
              className="absolute right-1.5 h-10 w-10 rounded-full flex items-center justify-center text-[var(--auth-muted)] hover:text-[var(--auth-text)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <Eye className="h-4 w-4" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>

        {/* Keep Signed In + Forgot Your Password? */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <label className="inline-flex items-center gap-2 min-h-[36px] py-1 cursor-pointer select-none text-xs font-medium text-[var(--auth-muted)] hover:text-[var(--auth-text)]">
            <span className="relative inline-flex items-center justify-center">
              <input
                type="checkbox"
                checked={keepSignedIn}
                onChange={(e) => setKeepSignedIn(e.target.checked)}
                aria-label="Keep me signed in"
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className={cn(
                  'h-4 w-4 rounded border flex items-center justify-center transition-colors duration-150',
                  'peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--auth-accent)] peer-focus-visible:ring-offset-2',
                  keepSignedIn
                    ? 'bg-[var(--auth-accent)] border-[var(--auth-accent)] text-white'
                    : 'bg-[var(--auth-input-bg)] border-[var(--auth-card-border)]'
                )}
              >
                {keepSignedIn && <Check className="h-3 w-3" strokeWidth={2.5} />}
              </span>
            </span>
            <span>Keep me signed in</span>
          </label>

          <button
            type="button"
            onClick={() => {
              clearError();
              setSignInValidation(null);
              setIsRecoveryOpen(true);
            }}
            className="min-h-[36px] py-1 px-1.5 rounded-md text-xs font-semibold text-[var(--auth-muted)] hover:text-[var(--auth-accent)] cursor-pointer transition-colors duration-150 focus:outline-none focus-visible:underline"
          >
            Forgot Your Password?
          </button>
        </div>

        {/* Status / Validation Error */}
        {activeSignInError && (
          <div className="pt-0.5">
            <span
              id={`${prefixId}-error`}
              role="alert"
              aria-live="polite"
              className="block text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              {activeSignInError}
            </span>
          </div>
        )}

        {/* Full-Pill Crimson CTA with Multi-Stage Handshake Labels */}
        <button
          type="submit"
          disabled={isSubmitting || Boolean(oauthLoadingProvider)}
          className={primaryCtaClass}
        >
          {handshakeStage === 'granted' ? (
            <>
              <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={2} />
              <span>SOC Access Granted ✓</span>
            </>
          ) : isSubmitting && !oauthLoadingProvider ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin shrink-0" strokeWidth={2} />
              <span>
                {handshakeStage === 'establishing-session'
                  ? 'Establishing SOC Session…'
                  : 'Verifying Operator Keys…'}
              </span>
            </>
          ) : (
            <span>SIGN IN</span>
          )}
        </button>
      </motion.form>
    </div>
    );
  };

  const renderSignUpContent = (prefixId: string) => (
    <div className="w-full max-w-[380px] mx-auto flex flex-col justify-center">
      <div className="flex items-center justify-between gap-2 mb-2.5 select-none">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-8 w-8 rounded-xl bg-rose-500/12 border border-rose-500/25 flex items-center justify-center shrink-0">
            <BrandLogo variant="icon" size={18} priority />
          </div>
          <span className="font-sans font-bold text-base tracking-[-0.015em] text-[var(--auth-text)]">
            Sentinel<span style={{ color: 'var(--auth-accent)' }}>X</span>
          </span>
        </div>
        <span className="inline-flex items-center rounded-full border border-[var(--auth-card-border)] bg-[var(--auth-input-bg)] px-2.5 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-[0.08em] text-[var(--auth-muted)]">
          Operator Enrollment
        </span>
      </div>

      <div className="mb-3">
        {isSignUp ? (
          <h1 className="font-sans font-bold text-[22px] leading-tight tracking-[-0.02em] text-[var(--auth-text)]">
            Create Analyst Account
          </h1>
        ) : (
          <h2 className="font-sans font-bold text-[22px] leading-tight tracking-[-0.02em] text-[var(--auth-text)]">
            Create Analyst Account
          </h2>
        )}
        <p className="mt-0.5 text-[12.5px] text-[var(--auth-muted)]">
          Request zero-trust SOC clearance for your workstation.
        </p>
      </div>

      {/* 4 Enterprise SSO Triggers */}
      <EnterpriseSsoRow
        disabled={isSubmitting || Boolean(oauthLoadingProvider)}
        loadingProvider={oauthLoadingProvider}
        onSelectProvider={handleOAuthClick}
      />

      <div className="relative flex items-center justify-center my-2.5">
        <div className="grow h-px bg-[var(--auth-card-border)]" />
        <span className="px-3 text-[10px] font-mono uppercase tracking-[0.08em] text-[var(--auth-muted)] select-none">
          or enroll local operator key
        </span>
        <div className="grow h-px bg-[var(--auth-card-border)]" />
      </div>

      <form onSubmit={handleSignUpSubmit} noValidate className="space-y-2.5">
        <div>
          <label
            htmlFor={`${prefixId}-name`}
            className="block text-xs font-semibold text-[var(--auth-text)] mb-1.5 select-none"
          >
            Operator Name
          </label>
          <div className="relative flex items-center">
            <User
              className="h-4 w-4 absolute left-4 pointer-events-none text-[var(--auth-muted)]"
              strokeWidth={1.75}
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
            className="block text-xs font-semibold text-[var(--auth-text)] mb-1.5 select-none"
          >
            Work Email
          </label>
          <div className="relative flex items-center">
            <Mail
              className="h-4 w-4 absolute left-4 pointer-events-none text-[var(--auth-muted)]"
              strokeWidth={1.75}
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
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor={`${prefixId}-passphrase`}
              className="block text-xs font-semibold text-[var(--auth-text)] select-none"
            >
              Passphrase
            </label>
            {capsLockOn && (
              <span
                role="status"
                aria-live="polite"
                className="text-[10px] font-mono font-semibold uppercase tracking-wider text-amber-500 dark:text-amber-400 select-none"
              >
                Caps Lock On
              </span>
            )}
          </div>
          <div className="relative flex items-center">
            <Lock
              className="h-4 w-4 absolute left-4 pointer-events-none text-[var(--auth-muted)]"
              strokeWidth={1.75}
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
              placeholder="Minimum 10 characters"
              className={pillInputClass}
            />
            <button
              type="button"
              onClick={() => setShowRegPassphrase((prev) => !prev)}
              className="absolute right-1.5 h-10 w-10 rounded-full flex items-center justify-center text-[var(--auth-muted)] hover:text-[var(--auth-text)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              aria-label={showRegPassphrase ? 'Hide passphrase' : 'Show passphrase'}
            >
              {showRegPassphrase ? (
                <EyeOff className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <Eye className="h-4 w-4" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>

        <div className="min-h-[24px] flex items-center">
          {signUpValidation ? (
            <span
              id={`${prefixId}-error`}
              role="alert"
              aria-live="polite"
              className="text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              {signUpValidation}
            </span>
          ) : signUpNotice ? (
            <span
              role="status"
              aria-live="polite"
              className="text-[11.5px] font-medium text-emerald-600 dark:text-emerald-400 leading-snug"
            >
              {signUpNotice}
            </span>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={isSubmitting || Boolean(oauthLoadingProvider)}
          className={primaryCtaClass}
        >
          {isSubmitting && isSignUp ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin shrink-0" strokeWidth={2} />
              <span>Verifying Operator Keys…</span>
            </>
          ) : (
            <span>SIGN UP</span>
          )}
        </button>
      </form>
    </div>
  );

  if (isInitializing) {
    return (
      <SentinelLoadingEmblem
        label="Resolving security enclave…"
        style={{ ...getAuthThemeStyle(theme), backgroundColor: 'transparent' }}
      />
    );
  }

  return (
    <motion.div
      data-sx-scene="core"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{
        duration: isReduced ? DURATION.fast : 0.32,
        ease: EASING.enter,
      }}
      style={{ ...getAuthThemeStyle(theme), backgroundColor: 'transparent' }}
      className="relative min-h-screen w-full flex flex-col justify-between text-[var(--auth-text)] selection:bg-rose-600 selection:text-white transition-colors duration-200 overflow-x-hidden px-4 py-3 sm:px-7 sm:py-4"
    >
      <TopProgressBar
        active={
          isSubmitting ||
          Boolean(oauthLoadingProvider) ||
          handshakeStage === 'granted'
        }
      />
      {/* 1. Transparent viewport revealing SentinelXHudHost background graphics */}

      {/* 2. Top Navigation Bar */}
      <motion.header
        initial={isReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
        animate={isReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
        transition={{
          duration: isReduced ? DURATION.fast : 0.4,
          delay: isReduced ? 0 : 0.04,
          ease: EASING.enter,
        }}
        className="relative z-10 w-full max-w-[1440px] mx-auto flex items-center justify-between gap-3 shrink-0 select-none"
      >
        <button
          ref={backBtnRef}
          data-lg-adaptive="true"
          type="button"
          onClick={() => navigate('/')}
          className={cn(
            'lg lg-pressable h-11 min-h-[44px] px-4 rounded-full border border-[var(--auth-card-border)] bg-[var(--auth-card-bg)] backdrop-blur-md',
            'text-xs sm:text-[13px] font-medium text-[var(--auth-text)]',
            'inline-flex items-center gap-2 cursor-pointer transition-colors duration-150',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500'
          )}
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
          <span>Back to SentinelX</span>
        </button>

        <button
          ref={themeBtnRef}
          data-lg-adaptive="true"
          type="button"
          onClick={toggleTheme}
          className={cn(
            'lg lg-pressable h-11 w-11 min-h-[44px] min-w-[44px] rounded-full border border-[var(--auth-card-border)] bg-[var(--auth-card-bg)] backdrop-blur-md',
            'text-[var(--auth-text)] flex items-center justify-center cursor-pointer transition-colors duration-150',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500'
          )}
          title={
            theme === 'dark'
              ? 'Switch to Alabaster & Signal Red theme'
              : 'Switch to Obsidian & Crimson theme'
          }
          aria-label={
            theme === 'dark'
              ? 'Switch to Alabaster light theme'
              : 'Switch to Obsidian dark theme'
          }
        >
          {theme === 'dark' ? (
            <Sun className="h-[18px] w-[18px]" strokeWidth={1.8} />
          ) : (
            <Moon className="h-[18px] w-[18px]" strokeWidth={1.8} />
          )}
        </button>
      </motion.header>

      {/* 3. Main Stage: Sweeping Curved Double-Slider Card */}
      <main
        className="relative z-10 flex-1 flex items-center justify-center w-full my-2 sm:my-3"
        role="region"
        aria-label="SentinelX SOC authentication portal"
      >
        <motion.div
          ref={cardRef}
          data-lg-adaptive="true"
          initial={isReduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.99 }}
          animate={isReduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          transition={{
            duration: isReduced ? DURATION.fast : 0.48,
            delay: isReduced ? 0 : 0.06,
            ease: EASING.enter,
          }}
          style={{ '--lg-tintc': 'transparent' } as React.CSSProperties}
          className={cn(
            'lg relative w-full max-w-[960px] rounded-[28px] overflow-hidden',
            'border border-[var(--auth-card-border)] bg-[var(--auth-card-bg)] backdrop-blur-[10px] saturate-150',
            'shadow-[0_28px_72px_-16px_rgba(0,0,0,0.42)]'
          )}
        >
          {/* Top Crimson Hairline Accent */}
          <div
            aria-hidden="true"
            className="h-[2px] w-full bg-gradient-to-r from-transparent via-[var(--auth-accent)] to-transparent opacity-80"
          />

          {/* DESKTOP DOUBLE-SLIDER LAYOUT (>= 768px) — compact enough to fit inside a single laptop viewport without scrolling */}
          <div className="hidden md:grid md:grid-cols-2 relative min-h-[505px] w-full">
            {/* LEFT SLOT: Sign In Form Panel */}
            <section
              aria-hidden={isSignUp}
              className={cn(
                'px-8 py-6 flex items-center justify-center',
                isSignUp ? 'pointer-events-none' : 'pointer-events-auto z-10'
              )}
              style={{
                opacity: isSignUp ? 0 : 1,
                visibility: isSignUp ? 'hidden' : 'visible',
                transform: isReduced
                  ? undefined
                  : isSignUp
                    ? 'translate3d(-24px, 0, 0)'
                    : 'translate3d(0, 0, 0)',
                transition: isReduced
                  ? `opacity ${DURATION.fast * 1000}ms var(--motion-ease-out), visibility 0s linear ${isSignUp ? '150ms' : '0ms'}`
                  : `opacity 300ms var(--motion-ease-out), transform 480ms var(--motion-ease-drawer), visibility 0s linear ${isSignUp ? '300ms' : '0ms'}`,
              }}
            >
              {renderSignInContent('desktop-signin')}
            </section>

            {/* RIGHT SLOT: Sign Up Form Panel */}
            <section
              aria-hidden={!isSignUp}
              className={cn(
                'px-8 py-6 flex items-center justify-center',
                isSignUp ? 'pointer-events-auto z-10' : 'pointer-events-none'
              )}
              style={{
                opacity: isSignUp ? 1 : 0,
                visibility: isSignUp ? 'visible' : 'hidden',
                transform: isReduced
                  ? undefined
                  : isSignUp
                    ? 'translate3d(0, 0, 0)'
                    : 'translate3d(24px, 0, 0)',
                transition: isReduced
                  ? `opacity ${DURATION.fast * 1000}ms var(--motion-ease-out), visibility 0s linear ${isSignUp ? '0ms' : '150ms'}`
                  : `opacity 300ms var(--motion-ease-out), transform 480ms var(--motion-ease-drawer), visibility 0s linear ${isSignUp ? '0ms' : '300ms'}`,
              }}
            >
              {renderSignUpContent('desktop-signup')}
            </section>

            {/* SWEEPING 175px INWARD-CURVED CRIMSON GUARDIAN OVERLAY */}
            <aside
              aria-label="Cyber Fox Guardian panel"
              className="absolute top-0 left-1/2 w-1/2 h-full z-20 backdrop-blur-[12px] saturate-150 border border-white/20 shadow-[0_0_50px_rgba(0,0,0,0.42)] overflow-hidden"
              style={{
                background:
                  'linear-gradient(145deg, rgba(185, 28, 28, 0.88) 0%, rgba(153, 27, 27, 0.90) 55%, rgba(127, 29, 29, 0.94) 100%)',
                transform: isSignUp
                  ? 'translate3d(-100%, 0, 0)'
                  : 'translate3d(0%, 0, 0)',
                borderRadius: isSignUp ? '0 175px 175px 0' : '175px 0 0 175px',
                transition: isReduced
                  ? 'none'
                  : 'transform 480ms var(--motion-ease-drawer), border-radius 480ms var(--motion-ease-drawer)',
              }}
            >
              <motion.div
                initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
                animate={isReduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                transition={{
                  duration: isReduced ? DURATION.fast : 0.48,
                  delay: isReduced ? 0 : 0.1,
                  ease: EASING.enter,
                }}
                className="h-full w-full"
              >
                <CyberFoxGuardian
                  mode={authMode}
                  handshakeStage={handshakeStage}
                  onToggleMode={handleToggleMode}
                  disabled={isSubmitting}
                />
              </motion.div>
            </aside>
          </div>

          {/* MOBILE RESPONSIVE VERTICAL STACK (< 768px) */}
          <div className="block md:hidden w-full">
            <div
              className="backdrop-blur-[12px] saturate-150 rounded-b-[42px] border-b border-white/20 overflow-hidden"
              style={{
                background:
                  'linear-gradient(145deg, rgba(185, 28, 28, 0.88) 0%, rgba(153, 27, 27, 0.90) 55%, rgba(127, 29, 29, 0.94) 100%)',
              }}
            >
              <CyberFoxGuardian
                mode={authMode}
                handshakeStage={handshakeStage}
                onToggleMode={handleToggleMode}
                disabled={isSubmitting}
              />
            </div>

            <div className="px-5 py-7">
              <AnimatePresence mode="wait" initial={false}>
                {isSignUp ? (
                  <motion.div
                    key="mobile-signup"
                    initial={isReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={isReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: DURATION.fast, ease: EASING.enter }}
                  >
                    {renderSignUpContent('mobile-signup')}
                  </motion.div>
                ) : (
                  <motion.div
                    key="mobile-signin"
                    initial={isReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={isReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: DURATION.fast, ease: EASING.enter }}
                  >
                    {renderSignInContent('mobile-signin')}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </main>

      {/* 4. Bottom Telemetry Footer */}
      <motion.footer
        initial={isReduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
        animate={isReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
        transition={{
          duration: isReduced ? DURATION.fast : 0.4,
          delay: isReduced ? 0 : 0.18,
          ease: EASING.enter,
        }}
        className="relative z-10 w-full max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[var(--auth-muted)] select-none pt-1 shrink-0"
      >
        <div className="flex items-center gap-2 rounded-full border border-[var(--auth-card-border)] bg-[var(--auth-card-bg)] backdrop-blur-md px-3 py-0.5">
          <BrandLogo variant="icon" size="xs" priority={false} className="shrink-0" />
          <span className="font-semibold text-[var(--auth-text)]">SentinelX</span>
          <span>&bull; v2.4 SOC</span>
        </div>
        <span className="rounded-full border border-[var(--auth-card-border)] bg-[var(--auth-card-bg)] backdrop-blur-md px-3 py-0.5">
          Enterprise Threat Defense
        </span>
      </motion.footer>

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
