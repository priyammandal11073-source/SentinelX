import React, { useState, useEffect, useCallback } from 'react';
import { startRegistration, browserSupportsWebAuthn } from '@simplewebauthn/browser';
import QRCode from 'qrcode';
import {
  ShieldCheck,
  ShieldAlert,
  KeyRound,
  Fingerprint,
  Smartphone,
  Laptop,
  Monitor,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Copy,
  Download,
  RefreshCw,
  Trash2,
  LogOut,
  Lock,
  Loader2,
  CheckCheck,
} from '../icons';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import { usePlatformSettings } from '../../context/PlatformSettingsContext';
import { MotionModal } from '../common';
import { cn } from '../../lib/utils';
import {
  getMfaStatus,
  setupTotpMfa,
  enableTotpMfa,
  disableTotpMfa,
  regenerateMfaRecoveryCodes,
  listPasskeys,
  getPasskeyRegistrationOptions,
  verifyPasskeyRegistration,
  revokePasskey,
  listActiveSessions,
  revokeUserSession,
  revokeOtherUserSessions,
  getLoginActivity,
  getSecurityAlerts,
  markSecurityAlertRead,
  markAllSecurityAlertsRead,
  changeOwnPassword,
  type MfaStatusData,
  type MfaSetupData,
  type PasskeyItem,
  type ActiveSessionItem,
  type LoginActivityItem,
  type AccountSecurityAlertItem,
} from '../../services/api';

const AUTH_METHOD_LABELS: Record<string, string> = {
  password: 'Password',
  totp: 'TOTP MFA',
  mfa_totp: 'Password + TOTP',
  recovery_code: 'Recovery Code',
  mfa_recovery: 'Recovery Code',
  passkey: 'Passkey (WebAuthn)',
  oauth: 'Enterprise OAuth',
  system: 'System',
};

export const AccountSecuritySection: React.FC = () => {
  const { authFetch, user, logout, refreshSession } = useAuth();
  const { toast } = useToast();
  const { formatTimestamp } = usePlatformSettings();

  const [isLoading, setIsLoading] = useState(true);
  const [mfaStatus, setMfaStatus] = useState<MfaStatusData | null>(null);
  const [passkeys, setPasskeys] = useState<PasskeyItem[]>([]);
  const [sessions, setSessions] = useState<ActiveSessionItem[]>([]);
  const [loginActivity, setLoginActivity] = useState<LoginActivityItem[]>([]);
  const [securityAlerts, setSecurityAlerts] = useState<AccountSecurityAlertItem[]>([]);
  const [activityFilter, setActivityFilter] = useState<'ALL' | 'SUCCESS' | 'FAILURE'>('ALL');

  // MFA Setup Modal State
  const [isMfaSetupOpen, setIsMfaSetupOpen] = useState(false);
  const [mfaSetupData, setMfaSetupData] = useState<MfaSetupData | null>(null);
  const [mfaQrDataUrl, setMfaQrDataUrl] = useState<string>('');
  const [mfaVerifyCode, setMfaVerifyCode] = useState('');
  const [isMfaBusy, setIsMfaBusy] = useState(false);

  // Recovery Codes Display Modal
  const [issuedRecoveryCodes, setIssuedRecoveryCodes] = useState<string[] | null>(null);

  // Confirm MFA Action Modal (disable or regenerate)
  const [mfaConfirmAction, setMfaConfirmAction] = useState<'disable' | 'regenerate' | null>(null);
  const [confirmCode, setConfirmCode] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Passkey registration state
  const [passkeyName, setPasskeyName] = useState('');
  const [isPasskeyBusy, setIsPasskeyBusy] = useState(false);

  // Change Password Modal
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isPasswordBusy, setIsPasswordBusy] = useState(false);

  const webAuthnSupported = typeof window !== 'undefined' && browserSupportsWebAuthn();

  const loadAccountSecurity = useCallback(async () => {
    try {
      setIsLoading(true);
      const [mfaRes, passkeyRes, sessionRes, activityRes, alertRes] = await Promise.all([
        getMfaStatus(authFetch),
        listPasskeys(authFetch),
        listActiveSessions(authFetch),
        getLoginActivity(authFetch, 35),
        getSecurityAlerts(authFetch, 20),
      ]);
      setMfaStatus(mfaRes);
      setPasskeys(passkeyRes);
      setSessions(sessionRes);
      setLoginActivity(activityRes);
      setSecurityAlerts(alertRes.alerts);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load account security details', 'Security Load Error');
    } finally {
      setIsLoading(false);
    }
  }, [authFetch, toast]);

  useEffect(() => {
    loadAccountSecurity();
  }, [loadAccountSecurity]);

  // 1. TOTP Setup & Enable
  const handleStartMfaSetup = async () => {
    try {
      setIsMfaBusy(true);
      const setup = await setupTotpMfa(authFetch);
      const qrUrl = await QRCode.toDataURL(setup.otpauth_uri, {
        width: 200,
        margin: 1,
        color: { dark: '#171416', light: '#FFF0DC' },
      });
      setMfaSetupData(setup);
      setMfaQrDataUrl(qrUrl);
      setMfaVerifyCode('');
      setIsMfaSetupOpen(true);
    } catch (err: any) {
      toast.error(err.message || 'Unable to start MFA enrollment', 'MFA Setup Error');
    } finally {
      setIsMfaBusy(false);
    }
  };

  const handleEnableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = mfaVerifyCode.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(clean)) {
      toast.warning('Enter the 6-digit code shown in your authenticator app', 'Invalid Code');
      return;
    }
    try {
      setIsMfaBusy(true);
      const res = await enableTotpMfa(authFetch, clean);
      setIsMfaSetupOpen(false);
      setIssuedRecoveryCodes(res.recovery_codes);
      toast.success('Two-factor authentication is now active on your account', 'MFA Enabled');
      await refreshSession();
      await loadAccountSecurity();
    } catch (err: any) {
      toast.error(err.message || 'Verification failed', 'MFA Verification Error');
    } finally {
      setIsMfaBusy(false);
    }
  };

  const handleConfirmMfaAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaConfirmAction) return;
    const payload = confirmCode.trim()
      ? { code: confirmCode.trim() }
      : confirmPassword
        ? { password: confirmPassword }
        : null;

    if (!payload) {
      toast.warning('Enter your 6-digit authenticator code or current password', 'Confirmation Required');
      return;
    }

    try {
      setIsMfaBusy(true);
      if (mfaConfirmAction === 'disable') {
        await disableTotpMfa(authFetch, payload);
        toast.info('Two-factor authentication has been disabled', 'MFA Disabled');
      } else {
        const res = await regenerateMfaRecoveryCodes(authFetch, payload);
        setIssuedRecoveryCodes(res.recovery_codes);
        toast.success('New single-use recovery codes generated', 'Recovery Codes Updated');
      }
      setMfaConfirmAction(null);
      setConfirmCode('');
      setConfirmPassword('');
      await refreshSession();
      await loadAccountSecurity();
    } catch (err: any) {
      toast.error(err.message || 'Unable to complete MFA action', 'MFA Action Failed');
    } finally {
      setIsMfaBusy(false);
    }
  };

  // 2. Passkey Registration & Revocation
  const handleRegisterPasskey = async () => {
    if (!webAuthnSupported) {
      toast.error('This browser does not support WebAuthn passkeys', 'Unsupported');
      return;
    }
    try {
      setIsPasskeyBusy(true);
      const { options, challenge_token } = await getPasskeyRegistrationOptions(authFetch);
      const attestation = await startRegistration({ optionsJSON: options });
      await verifyPasskeyRegistration(authFetch, {
        challenge_token,
        response: attestation,
        name: passkeyName.trim() || undefined,
      });
      setPasskeyName('');
      toast.success('Passkey registered and bound to your SentinelX operator account', 'Passkey Added');
      await loadAccountSecurity();
    } catch (err: any) {
      const cancelled = err?.name === 'NotAllowedError' || err?.code === 'ERROR_CEREMONY_ABORTED';
      toast.error(
        cancelled ? 'Passkey registration prompt was cancelled.' : err?.message || 'Passkey registration failed',
        'Passkey Error'
      );
    } finally {
      setIsPasskeyBusy(false);
    }
  };

  const handleRevokePasskey = async (id: string, name: string) => {
    try {
      await revokePasskey(authFetch, id);
      toast.info(`Removed passkey "${name}"`, 'Passkey Revoked');
      await loadAccountSecurity();
    } catch (err: any) {
      toast.error(err.message || 'Failed to revoke passkey', 'Error');
    }
  };

  // 3. Sessions Management
  const handleRevokeSession = async (sessionId: string, isCurrent: boolean) => {
    try {
      await revokeUserSession(authFetch, sessionId);
      if (isCurrent) {
        await logout();
        return;
      }
      toast.success('Session terminated immediately', 'Session Revoked');
      await loadAccountSecurity();
    } catch (err: any) {
      toast.error(err.message || 'Failed to revoke session', 'Error');
    }
  };

  const handleRevokeOtherSessions = async () => {
    try {
      const res = await revokeOtherUserSessions(authFetch);
      toast.success(
        res.revoked_count > 0 ? 'All other active sessions were signed out' : 'No other active sessions found',
        'Sessions Updated'
      );
      await loadAccountSecurity();
    } catch (err: any) {
      toast.error(err.message || 'Failed to revoke other sessions', 'Error');
    }
  };

  // 4. Password Rotation
  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmNewPassword) {
      toast.warning('New password and confirmation do not match', 'Validation Error');
      return;
    }
    try {
      setIsPasswordBusy(true);
      await changeOwnPassword(authFetch, currentPassword, newPassword);
      await refreshSession();
      setIsPasswordModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      toast.success('Password updated. Other active sessions were revoked.', 'Password Updated');
      await loadAccountSecurity();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update password', 'Password Error');
    } finally {
      setIsPasswordBusy(false);
    }
  };

  const copyRecoveryCodes = () => {
    if (!issuedRecoveryCodes) return;
    navigator.clipboard.writeText(issuedRecoveryCodes.join('\n')).then(() => {
      toast.success('Recovery codes copied to clipboard', 'Copied');
    });
  };

  const downloadRecoveryCodes = () => {
    if (!issuedRecoveryCodes) return;
    const content = [
      `SentinelX SOC — MFA Recovery Codes (${user?.email || user?.username || 'operator'})`,
      `Generated: ${new Date().toISOString()}`,
      'Each code can be used once if your authenticator device is unavailable.',
      '',
      ...issuedRecoveryCodes,
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sentinelx-recovery-codes-${user?.username || 'operator'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredActivity = loginActivity.filter((item) =>
    activityFilter === 'ALL' ? true : item.status === activityFilter
  );

  const unreadAlertsCount = securityAlerts.filter((a) => !a.read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-foreground flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Account Security &amp; Access Activity
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage your multi-factor authentication, WebAuthn passkeys, active workstation sessions, and login history.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAccountSecurity}
          disabled={isLoading}
          className="h-8 px-3 rounded-lg border border-border bg-[var(--card-subtle)] hover:bg-[var(--card)] text-xs font-mono font-medium text-foreground inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')} />
          <span>Refresh</span>
        </button>
      </div>

      {/* 1. MFA + Password Summary Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* TOTP MFA Card */}
        <div className="rounded-xl border border-border bg-[var(--card-subtle)]/50 p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                <Smartphone className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-foreground">Authenticator App (TOTP MFA)</div>
                <div className="text-[11px] text-muted-foreground">
                  6-digit rotating verification codes via Google Authenticator, Authy, or 1Password
                </div>
              </div>
            </div>
            <span
              className={cn(
                'px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold uppercase shrink-0',
                mfaStatus?.enabled
                  ? 'bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30'
                  : 'bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30'
              )}
            >
              {mfaStatus?.enabled ? 'Enabled' : 'Disabled'}
            </span>
          </div>

          {mfaStatus?.mfa_enforced && !mfaStatus.enabled && (
            <div className="rounded-lg border border-[#4A111A]/30 bg-[#4A111A]/10 px-3 py-2 text-[11px] text-[#4A111A] dark:text-[#FFF0DC] flex items-center gap-2">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>Platform MFA policy is enforced. Enroll an authenticator app now.</span>
            </div>
          )}

          {mfaStatus?.enabled ? (
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground font-mono bg-background/60 rounded-lg px-3 py-2 border border-border">
                <span>
                  Recovery codes remaining:{' '}
                  <strong className="text-foreground">{mfaStatus.recovery_codes_remaining}</strong>
                </span>
                {mfaStatus.enabled_at && (
                  <span>Active since {formatTimestamp(mfaStatus.enabled_at)}</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmCode('');
                    setConfirmPassword('');
                    setMfaConfirmAction('regenerate');
                  }}
                  className="h-8 px-3 rounded-lg border border-border bg-background hover:bg-[var(--card)] text-xs font-medium text-foreground inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Regenerate Recovery Codes</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmCode('');
                    setConfirmPassword('');
                    setMfaConfirmAction('disable');
                  }}
                  className="h-8 px-3 rounded-lg border border-[#790B13]/30 bg-[#790B13]/10 hover:bg-[#790B13]/15 text-xs font-medium text-[#790B13] dark:text-[#FFF0DC] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Disable MFA</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="pt-1">
              <button
                type="button"
                disabled={isMfaBusy || isLoading}
                onClick={handleStartMfaSetup}
                className="h-9 px-4 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isMfaBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                <span>Set Up Authenticator App</span>
              </button>
            </div>
          )}
        </div>

        {/* Password & Credential Card */}
        <div className="rounded-xl border border-border bg-[var(--card-subtle)]/50 p-4 space-y-3 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                <Lock className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-foreground">Operator Passphrase</div>
                <div className="text-[11px] text-muted-foreground">
                  Argon2id protected credentials. Updating rotates your keys and revokes other sessions.
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold bg-[var(--card)] border border-border text-muted-foreground shrink-0">
              {user?.has_password === false ? 'SSO Linked' : 'Argon2id'}
            </span>
          </div>

          <div className="pt-1 flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground font-mono">
              Operator: <strong className="text-foreground">{user?.email}</strong>
            </span>
            <button
              type="button"
              onClick={() => setIsPasswordModalOpen(true)}
              className="h-8 px-3 rounded-lg border border-border bg-background hover:bg-[var(--card)] text-xs font-medium text-foreground inline-flex items-center gap-1.5 cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{user?.has_password === false ? 'Set Passphrase' : 'Change Password'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. WebAuthn Passkeys */}
      <div className="rounded-xl border border-border bg-[var(--card-subtle)]/50 p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
              <Fingerprint className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-semibold text-foreground">
                Passkeys &amp; Hardware Security Keys (WebAuthn / FIDO2)
              </div>
              <div className="text-[11px] text-muted-foreground">
                Sign in passwordlessly using Windows Hello, Touch ID, Face ID, or a hardware FIDO2 security key.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={passkeyName}
              onChange={(e) => setPasskeyName(e.target.value)}
              placeholder="Device name (e.g. Windows Hello)"
              maxLength={80}
              disabled={!webAuthnSupported || isPasskeyBusy}
              className="h-8 w-48 px-2.5 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
            />
            <button
              type="button"
              disabled={!webAuthnSupported || isPasskeyBusy}
              onClick={handleRegisterPasskey}
              className="h-8 px-3 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isPasskeyBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
              <span>Register Passkey</span>
            </button>
          </div>
        </div>

        {!webAuthnSupported && (
          <div className="text-[11px] text-[#4A111A] dark:text-[#FFF0DC]">
            WebAuthn is unavailable in this browser context. Use HTTPS or localhost in a modern browser.
          </div>
        )}

        {passkeys.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
            No passkeys registered yet. Register Windows Hello, biometrics, or a FIDO2 key to enable key-icon sign-in.
          </div>
        ) : (
          <div className="divide-y divide-border rounded-lg border border-border bg-background/60">
            {passkeys.map((pk) => (
              <div key={pk.id} className="p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <KeyRound className="h-4 w-4 text-primary shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-foreground flex items-center gap-2 flex-wrap">
                      <span>{pk.name}</span>
                      <span className="px-1.5 py-0.5 rounded bg-[var(--card-subtle)] border border-border font-mono text-[10px] text-muted-foreground">
                        {pk.device_type === 'multiDevice' ? 'Synced Passkey' : 'Device-Bound'}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-muted-foreground mt-0.5">
                      Added {formatTimestamp(pk.created_at)}
                      {pk.last_used_at ? ` · Last used ${formatTimestamp(pk.last_used_at)}` : ' · Never used'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRevokePasskey(pk.id, pk.name)}
                  className="h-7 px-2.5 rounded-lg border border-[#790B13]/30 bg-[#790B13]/10 hover:bg-[#790B13]/15 text-[11px] font-medium text-[#790B13] dark:text-[#FFF0DC] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Revoke</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Active Sessions */}
      <div className="rounded-xl border border-border bg-[var(--card-subtle)]/50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Laptop className="h-4 w-4 text-primary" />
            <div>
              <div className="text-xs font-semibold text-foreground">
                Active Sessions ({sessions.length})
              </div>
              <div className="text-[11px] text-muted-foreground">
                Recognized workstations and browsers currently holding an active session token
              </div>
            </div>
          </div>

          {sessions.length > 1 && (
            <button
              type="button"
              onClick={handleRevokeOtherSessions}
              className="h-8 px-3 rounded-lg border border-[#790B13]/30 bg-[#790B13]/10 hover:bg-[#790B13]/15 text-xs font-medium text-[#790B13] dark:text-[#FFF0DC] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Revoke All Other Sessions</span>
            </button>
          )}
        </div>

        <div className="divide-y divide-border rounded-lg border border-border bg-background/60">
          {sessions.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">
              No active refresh sessions recorded.
            </div>
          ) : (
            sessions.map((s) => (
              <div key={s.session_id} className="p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <Monitor className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-foreground flex items-center gap-2 flex-wrap">
                      <span>{s.device_name}</span>
                      {s.is_current && (
                        <span className="px-1.5 py-0.5 rounded bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30 font-mono text-[10px]">
                          Current Session
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded bg-[var(--card-subtle)] border border-border font-mono text-[10px] text-muted-foreground">
                        {AUTH_METHOD_LABELS[s.auth_method] || s.auth_method}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[var(--card-subtle)] border border-border font-mono text-[10px] text-muted-foreground">
                        {s.remember_me ? 'Persistent (7d)' : 'Browser Session'}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-muted-foreground mt-0.5">
                      IP: {s.ip_address} · Last active {formatTimestamp(s.last_used_at)} · Expires {formatTimestamp(s.expires_at)}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleRevokeSession(s.session_id, s.is_current)}
                  className="h-7 px-2.5 rounded-lg border border-border hover:border-[#790B13]/40 hover:bg-[#790B13]/10 hover:text-[#790B13] text-[11px] font-medium text-muted-foreground inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <LogOut className="h-3 w-3" />
                  <span>{s.is_current ? 'Sign Out' : 'Revoke'}</span>
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 4. Security Alerts */}
      <div className="rounded-xl border border-border bg-[var(--card-subtle)]/50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-primary" />
            <div>
              <div className="text-xs font-semibold text-foreground flex items-center gap-2">
                <span>Account Security Alerts</span>
                {unreadAlertsCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-[#790B13]/15 text-[#790B13] font-mono text-[10px]">
                    {unreadAlertsCount} unread
                  </span>
                )}
              </div>
              <div className="text-[11px] text-muted-foreground">
                Real-time notifications for new devices, failed attempts, MFA, passkey, and session events
              </div>
            </div>
          </div>

          {unreadAlertsCount > 0 && (
            <button
              type="button"
              onClick={async () => {
                await markAllSecurityAlertsRead(authFetch);
                await loadAccountSecurity();
              }}
              className="h-7 px-2.5 rounded-lg border border-border bg-background hover:bg-[var(--card)] text-[11px] font-medium text-foreground inline-flex items-center gap-1 cursor-pointer"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Mark All Read</span>
            </button>
          )}
        </div>

        <div className="divide-y divide-border rounded-lg border border-border bg-background/60 max-h-64 overflow-y-auto">
          {securityAlerts.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">
              No suspicious login or security events recorded for your account.
            </div>
          ) : (
            securityAlerts.map((alert) => (
              <div
                key={alert._id}
                className={cn(
                  'p-3 flex items-start justify-between gap-3 text-xs',
                  !alert.read && 'bg-primary/5'
                )}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={cn(
                        'h-2 w-2 rounded-full shrink-0',
                        alert.severity === 'critical'
                          ? 'bg-[#790B13]'
                          : alert.severity === 'high'
                            ? 'bg-[#790B13]'
                            : alert.severity === 'warning'
                              ? 'bg-[#4A111A]'
                              : 'bg-[#4A111A]'
                      )}
                    />
                    <span className="font-semibold text-foreground">{alert.title}</span>
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {formatTimestamp(alert.created_at)}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground pl-4">{alert.description}</p>
                </div>

                {!alert.read && (
                  <button
                    type="button"
                    onClick={async () => {
                      await markSecurityAlertRead(authFetch, alert._id);
                      setSecurityAlerts((prev) =>
                        prev.map((a) => (a._id === alert._id ? { ...a, read: true } : a))
                      );
                    }}
                    className="shrink-0 text-[11px] font-medium text-primary hover:underline cursor-pointer"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* 5. Recent Login History */}
      <div className="rounded-xl border border-border bg-[var(--card-subtle)]/50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" />
            <div>
              <div className="text-xs font-semibold text-foreground">Recent Login Activity</div>
              <div className="text-[11px] text-muted-foreground">
                Successful logins, failed attempts, MFA challenges, and device/browser telemetry
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-0.5">
            {(['ALL', 'SUCCESS', 'FAILURE'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActivityFilter(tab)}
                className={cn(
                  'px-2.5 py-1 rounded-md text-[11px] font-mono font-medium cursor-pointer transition-colors',
                  activityFilter === tab
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {tab === 'ALL' ? 'All' : tab === 'SUCCESS' ? 'Successful' : 'Failed'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border bg-background/60">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-[var(--card-subtle)]/70 font-mono text-[10px] uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Timestamp</th>
                <th className="px-3 py-2">Event</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Method</th>
                <th className="px-3 py-2">Device &amp; Browser</th>
                <th className="px-3 py-2">IP Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredActivity.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">
                    No matching login activity entries found.
                  </td>
                </tr>
              ) : (
                filteredActivity.map((item) => (
                  <tr key={item._id} className="hover:bg-[var(--card-subtle)]/40">
                    <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                      {formatTimestamp(item.created_at)}
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-medium text-foreground flex items-center gap-1.5">
                        <span>{item.event_type.replace(/_/g, ' ')}</span>
                        {item.is_new_device && (
                          <span className="px-1.5 py-0.5 rounded bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC] font-mono text-[10px]">
                            New Device
                          </span>
                        )}
                      </div>
                      {item.failure_reason && (
                        <div className="text-[11px] text-[#790B13]">{item.failure_reason}</div>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold',
                          item.status === 'SUCCESS'
                            ? 'bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC]'
                            : item.status === 'FAILURE'
                              ? 'bg-[#790B13]/15 text-[#790B13] dark:text-[#FFF0DC]'
                              : 'bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC]'
                        )}
                      >
                        {item.status === 'SUCCESS' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : item.status === 'FAILURE' ? (
                          <XCircle className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {item.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">
                      {AUTH_METHOD_LABELS[item.auth_method] || item.auth_method}
                    </td>
                    <td className="px-3 py-2 text-[11px] text-foreground">
                      {item.browser} / {item.os}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">
                      {item.ip_address}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Enable TOTP MFA */}
      <MotionModal
        isOpen={isMfaSetupOpen}
        onClose={() => setIsMfaSetupOpen(false)}
        maxWidthClassName="max-w-md"
        ariaLabel="Set up Two-Factor Authentication"
        className="p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-primary/10 text-primary">
            <Smartphone className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Set Up Authenticator App</h3>
            <p className="text-[11px] text-muted-foreground">
              Scan this QR code or enter the setup key manually
            </p>
          </div>
        </div>

        {mfaQrDataUrl && (
          <div className="flex flex-col items-center gap-3 py-2">
            <div className="p-3 rounded-xl bg-[#FFF0DC] border border-border shadow-xs">
              <img src={mfaQrDataUrl} alt="SentinelX TOTP QR Code" className="w-40 h-40" />
            </div>
            {mfaSetupData?.manual_secret && (
              <div className="w-full rounded-lg border border-border bg-[var(--card-subtle)] px-3 py-2 flex items-center justify-between gap-2">
                <code className="text-[11px] font-mono text-foreground break-all">
                  {mfaSetupData.manual_secret}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(mfaSetupData.manual_secret);
                    toast.info('Secret key copied', 'Copied');
                  }}
                  className="shrink-0 p-1.5 rounded hover:bg-[var(--card)] text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label="Copy secret key"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleEnableMfa} className="space-y-3">
          <div>
            <label htmlFor="mfa-enable-code" className="block text-xs font-semibold text-foreground mb-1.5">
              Enter 6-Digit Verification Code
            </label>
            <input
              id="mfa-enable-code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={mfaVerifyCode}
              onChange={(e) => setMfaVerifyCode(e.target.value.replace(/\D/g, ''))}
              placeholder="123456"
              className="w-full h-10 px-3 rounded-lg border border-border bg-background text-sm font-mono tracking-widest text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsMfaSetupOpen(false)}
              className="h-9 px-4 rounded-lg glass-pill text-xs font-semibold text-foreground cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isMfaBusy}
              className="h-9 px-4 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {isMfaBusy ? 'Verifying…' : 'Verify & Enable'}
            </button>
          </div>
        </form>
      </MotionModal>

      {/* Modal: Display Issued Recovery Codes */}
      <MotionModal
        isOpen={Boolean(issuedRecoveryCodes)}
        onClose={() => setIssuedRecoveryCodes(null)}
        maxWidthClassName="max-w-md"
        ariaLabel="Save MFA Recovery Codes"
        className="p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-[#4A111A]/15 text-[#4A111A]">
            <KeyRound className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Save Your Recovery Codes</h3>
            <p className="text-[11px] text-muted-foreground">
              Shown only once. Store these single-use codes in a secure vault.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 p-3 rounded-xl border border-border bg-[var(--card-subtle)] font-mono text-xs text-foreground">
          {(issuedRecoveryCodes || []).map((code) => (
            <div key={code} className="px-2 py-1 rounded bg-background/70 text-center">
              {code}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={copyRecoveryCodes}
              className="h-9 px-3 rounded-lg border border-border bg-[var(--card-subtle)] text-xs font-medium text-foreground inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </button>
            <button
              type="button"
              onClick={downloadRecoveryCodes}
              className="h-9 px-3 rounded-lg border border-border bg-[var(--card-subtle)] text-xs font-medium text-foreground inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIssuedRecoveryCodes(null)}
            className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </MotionModal>

      {/* Modal: Confirm Disable MFA or Regenerate Recovery Codes */}
      <MotionModal
        isOpen={Boolean(mfaConfirmAction)}
        onClose={() => setMfaConfirmAction(null)}
        maxWidthClassName="max-w-md"
        ariaLabel="Confirm MFA Action"
        className="p-6 space-y-4"
      >
        <div>
          <h3 className="text-sm font-bold text-foreground">
            {mfaConfirmAction === 'disable'
              ? 'Disable Two-Factor Authentication'
              : 'Regenerate Recovery Codes'}
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            {mfaConfirmAction === 'disable'
              ? 'Confirm with your current 6-digit authenticator code or password.'
              : 'Generating new codes will invalidate all remaining unused recovery codes.'}
          </p>
        </div>

        <form onSubmit={handleConfirmMfaAction} className="space-y-3">
          <div>
            <label htmlFor="mfa-confirm-totp" className="block text-xs font-semibold text-foreground mb-1">
              6-Digit Authenticator Code
            </label>
            <input
              id="mfa-confirm-totp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={confirmCode}
              onChange={(e) => setConfirmCode(e.target.value.replace(/\D/g, ''))}
              placeholder="123456"
              className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs font-mono text-foreground"
            />
          </div>

          <div className="text-[11px] text-center text-muted-foreground font-mono">OR</div>

          <div>
            <label htmlFor="mfa-confirm-pwd" className="block text-xs font-semibold text-foreground mb-1">
              Current Password
            </label>
            <input
              id="mfa-confirm-pwd"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMfaConfirmAction(null)}
              className="h-9 px-4 rounded-lg glass-pill text-xs font-semibold text-foreground cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isMfaBusy}
              className={cn(
                'h-9 px-4 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50',
                mfaConfirmAction === 'disable'
                  ? 'bg-[#790B13] text-[#FFF0DC] hover:bg-[#790B13]'
                  : 'bg-primary text-primary-foreground hover:bg-primary/90'
              )}
            >
              {isMfaBusy ? 'Processing…' : 'Confirm'}
            </button>
          </div>
        </form>
      </MotionModal>

      {/* Modal: Change Password */}
      <MotionModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
        maxWidthClassName="max-w-md"
        ariaLabel="Change Account Password"
        className="p-6 space-y-4"
      >
        <div>
          <h3 className="text-sm font-bold text-foreground">Update Operator Passphrase</h3>
          <p className="text-xs text-muted-foreground mt-1">
            Must include uppercase, lowercase, number, and special character. Other active sessions will be signed out.
          </p>
        </div>

        <form onSubmit={handlePasswordChange} className="space-y-3">
          {user?.has_password !== false && (
            <div>
              <label htmlFor="sec-cur-pwd" className="block text-xs font-semibold text-foreground mb-1">
                Current Password
              </label>
              <input
                id="sec-cur-pwd"
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground"
              />
            </div>
          )}

          <div>
            <label htmlFor="sec-new-pwd" className="block text-xs font-semibold text-foreground mb-1">
              New Password
            </label>
            <input
              id="sec-new-pwd"
              type="password"
              required
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground"
            />
          </div>

          <div>
            <label htmlFor="sec-confirm-pwd" className="block text-xs font-semibold text-foreground mb-1">
              Confirm New Password
            </label>
            <input
              id="sec-confirm-pwd"
              type="password"
              required
              autoComplete="new-password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsPasswordModalOpen(false)}
              className="h-9 px-4 rounded-lg glass-pill text-xs font-semibold text-foreground cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPasswordBusy}
              className="h-9 px-4 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {isPasswordBusy ? 'Updating…' : 'Update Password'}
            </button>
          </div>
        </form>
      </MotionModal>
    </div>
  );
};
