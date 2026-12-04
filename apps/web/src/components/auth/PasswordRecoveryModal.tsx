import React, { useState, useEffect } from 'react';
import { KeyRound, ShieldCheck, X, CheckCircle2 } from 'lucide-react';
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
      const apiBase = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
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
      backdropClassName="bg-black/65"
    >
      <div
        style={getAuthThemeStyle(theme)}
        className="rounded-3xl border border-[var(--auth-card-border)] bg-[var(--auth-card-bg)] text-[var(--auth-text)] p-6 shadow-2xl backdrop-blur-xl relative"
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[var(--auth-card-border,rgba(226,232,240,0.92))]">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
              <KeyRound className="h-4 w-4" strokeWidth={1.85} />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight">
                Operator Key Recovery
              </h2>
              <p className="text-xs font-mono text-[var(--auth-muted,#64748B)]">
                SOC Zero-Trust Credential Reset
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recovery modal"
            className="h-10 w-10 rounded-full flex items-center justify-center text-[var(--auth-muted,#64748B)] hover:text-[var(--auth-text,#0F172A)] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="py-5 space-y-4">
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs leading-relaxed">
                <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                  Recovery Request Logged Locally
                </p>
                <p className="text-[var(--auth-muted,#64748B)]">
                  For Sovereign local deployments, passphrases are rotated by your SOC Administrator via{' '}
                  <span className="font-mono text-[var(--auth-text,#0F172A)]">System Administration → Users</span>{' '}
                  for operator{' '}
                  <span className="font-mono font-semibold text-[var(--auth-text,#0F172A)]">
                    {identifier.trim()}
                  </span>.
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-6 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                Return to Sign In
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="pt-4 space-y-4">
            <p className="text-xs text-[var(--auth-muted,#94A3B8)] leading-relaxed">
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
                className="h-11 w-full rounded-full px-4 text-sm caret-[var(--auth-accent)] bg-[var(--auth-input-bg,rgba(10,12,18,0.75))] border border-[var(--auth-card-border,rgba(255,255,255,0.1))] text-[var(--auth-text,#F8FAFC)] placeholder:text-[var(--auth-muted,#94A3B8)] focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/30"
              />
            </div>

            <div className="rounded-xl border border-[var(--auth-card-border)] bg-[var(--auth-input-bg)] px-3 py-2 flex items-center gap-2 text-[11px] font-mono text-[var(--auth-muted)]">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Hardware FIDO2 resets require physical enclave verification.</span>
            </div>

            {submitError && (
              <p role="alert" className="text-xs font-medium text-rose-500">
                {submitError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="h-10 px-4 rounded-full border border-[var(--auth-card-border,rgba(255,255,255,0.12))] text-xs font-medium text-[var(--auth-muted,#94A3B8)] hover:text-[var(--auth-text,#F8FAFC)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-10 px-6 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-mono font-semibold uppercase tracking-wider cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-60"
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
