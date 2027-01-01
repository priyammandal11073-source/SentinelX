import React, { useState, useEffect } from 'react';
import { getApiBaseUrl } from '../../config/runtimeConfig';
import { KeyRound, ShieldCheck, X, CheckCircle2 } from '../icons';
import { MotionModal } from '../common/MotionModal';
import { getAuthThemeStyle } from './authTheme';

interface PasswordRecoveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultIdentifier?: string;
  theme: 'light' | 'dark';
}

/**
 * Accessible glassmorphic modal for SOC operator passphrase recovery guidance.
 */
export const PasswordRecoveryModal: React.FC<PasswordRecoveryModalProps> = ({
  isOpen,
  onClose,
  defaultIdentifier = '',
  theme,
}) => {
  const [identifier, setIdentifier] = useState(defaultIdentifier);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setIdentifier(defaultIdentifier);
      setSubmitted(false);
      setIsSubmitting(false);
      setSubmitError(null);
    }
  }, [isOpen, defaultIdentifier]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = identifier.trim();
    if (!clean || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const apiBase = getApiBaseUrl();
      const res = await fetch(`${apiBase}/api/v1/auth/recovery-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ identifier: clean }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setSubmitError(body?.error?.message || 'Unable to log recovery escalation right now.');
        return;
      }

      setSubmitted(true);
    } catch {
      setSubmitError('Unable to reach SentinelX authentication service. Verify connectivity and retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <MotionModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClassName="max-w-md"
      backdropClassName="bg-[#0B090A]/55 backdrop-blur-md"
    >
      <div
        style={{
          ...getAuthThemeStyle(theme),
          background: 'var(--auth-glass-card-bg)',
          borderColor: 'var(--auth-glass-card-border)',
          boxShadow: 'var(--auth-glass-card-shadow)',
        }}
        className="rounded-3xl border text-[var(--auth-text)] p-6 backdrop-blur-[36px] backdrop-saturate-[200%] relative"
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[var(--auth-card-border,rgba(255, 240, 220, 0.92))]">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#790B13]/15 border border-[#790B13]/30 flex items-center justify-center text-[#790B13] dark:text-[#FFF0DC] shrink-0">
              <KeyRound className="h-4 w-4" strokeWidth={1.85} />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight">
                Operator Key Recovery
              </h2>
              <p className="text-xs font-mono text-[var(--auth-muted,#4A111A)]">
                SOC Zero-Trust Credential Reset
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recovery modal"
            className="h-10 w-10 rounded-full flex items-center justify-center text-[var(--auth-muted,#4A111A)] hover:text-[var(--auth-text,#171416)] hover:bg-[#0B090A]/5 dark:hover:bg-[#FFF0DC]/10 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="py-5 space-y-4">
            <div className="rounded-2xl border border-[#4A111A]/30 bg-[#4A111A]/10 p-4 flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-[#4A111A] dark:text-[#FFF0DC] shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs leading-relaxed">
                <p className="font-semibold text-[#4A111A] dark:text-[#FFF0DC]">
                  Recovery Request Logged Locally
                </p>
                <p className="text-[var(--auth-muted,#4A111A)]">
                  For Sovereign local deployments, passphrases are rotated by your SOC Administrator via{' '}
                  <span className="font-mono text-[var(--auth-text,#171416)]">System Administration → Users</span>{' '}
                  for operator{' '}
                  <span className="font-mono font-semibold text-[var(--auth-text,#171416)]">
                    {identifier.trim()}
                  </span>.
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-6 rounded-full bg-[#790B13] hover:bg-[#790B13] text-[#FFF0DC] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13]"
              >
                Return to Sign In
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="pt-4 space-y-4">
            <p className="text-xs text-[var(--auth-muted,#4A111A)] leading-relaxed">
              Enter your Operator Email or SentinelX ID to display local key rotation steps or generate an administrator escalation notice.
            </p>

            <div>
              <label
                htmlFor="recovery-operator-id"
                className="block text-xs font-semibold mb-1.5"
              >
                Email or Operator ID
              </label>
              <input
                id="recovery-operator-id"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="analyst@sentinelx.local"
                className="h-11 w-full rounded-full px-4 text-sm caret-[var(--auth-accent)] bg-[var(--auth-input-bg,rgba(11, 9, 10, 0.75))] border border-[var(--auth-card-border,rgba(255, 240, 220, 0.1))] text-[var(--auth-text,#FFF0DC)] placeholder:text-[var(--auth-muted,#4A111A)] focus:outline-none focus:border-[#790B13] focus:ring-2 focus:ring-[#790B13]/30"
              />
            </div>

            <div className="rounded-xl border border-[var(--auth-card-border)] bg-[var(--auth-input-bg)] px-3 py-2 flex items-center gap-2 text-[11px] font-mono text-[var(--auth-muted)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#4A111A] dark:text-[#FFF0DC] shrink-0" />
              <span>Hardware FIDO2 resets require physical enclave verification.</span>
            </div>

            {submitError && (
              <p role="alert" className="text-xs font-medium text-[#790B13]">
                {submitError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="h-10 px-4 rounded-full border border-[var(--auth-card-border,rgba(255, 240, 220, 0.12))] text-xs font-medium text-[var(--auth-muted,#4A111A)] hover:text-[var(--auth-text,#FFF0DC)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-10 px-6 rounded-full bg-[#790B13] hover:bg-[#790B13] text-[#FFF0DC] text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13] disabled:opacity-60"
              >
                {isSubmitting ? 'Submitting…' : 'Continue'}
              </button>
            </div>
          </form>
        )}
      </div>
    </MotionModal>
  );
};
