import React, { useState } from 'react';
import { motion } from 'motion/react';
import { X, KeyRound, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { AdminUser } from '../../types/admin';

interface ResetPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onReset: (password: string) => Promise<void>;
  user: AdminUser | null;
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({
  isOpen,
  onClose,
  onReset,
  user,
}) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !user) return null;

  const hasLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const isMatch = password === confirmPassword && password.length > 0;
  const isValid = hasLength && hasUpper && hasLower && hasNumber && hasSpecial && isMatch;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isValid) {
      setError('Please satisfy all password complexity and matching requirements.');
      return;
    }

    try {
      setIsSubmitting(true);
      await onReset(password);
      setPassword('');
      setConfirmPassword('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to reset password');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 animate-in fade-in duration-200">
      <div className="bg-card border border-border w-full max-w-md rounded-xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/40">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">Reset Password</h2>
              <p className="text-xs text-muted-foreground">Target account: {user.username}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted active:scale-[0.94] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="Close modal"
          >
            <X className="h-5 w-5 shrink-0" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs font-medium">
              {error}
            </div>
          )}

          {user.status === 'LOCKED' && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Resetting password will automatically unlock this account and clear failed attempts.</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">New Password *</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full h-9 px-3 rounded-lg border border-border bg-background text-foreground text-xs font-mono focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="••••••••••••"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Confirm New Password *</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="w-full h-9 px-3 rounded-lg border border-border bg-background text-foreground text-xs font-mono focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="••••••••••••"
            />
          </div>

          {/* Password Policy Checklist */}
          <div className="p-3 rounded-lg border border-border bg-muted/20 space-y-1.5 text-[11px]">
            <p className="font-semibold text-muted-foreground mb-1">Password Complexity Rules:</p>
            <div className={`flex items-center gap-1.5 ${hasLength ? 'text-emerald-500 font-semibold' : 'text-muted-foreground'}`}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>At least 8 characters long</span>
            </div>
            <div className={`flex items-center gap-1.5 ${hasUpper && hasLower ? 'text-emerald-500 font-semibold' : 'text-muted-foreground'}`}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Contains uppercase & lowercase letters</span>
            </div>
            <div className={`flex items-center gap-1.5 ${hasNumber ? 'text-emerald-500 font-semibold' : 'text-muted-foreground'}`}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Contains at least one number</span>
            </div>
            <div className={`flex items-center gap-1.5 ${hasSpecial ? 'text-emerald-500 font-semibold' : 'text-muted-foreground'}`}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Contains at least one special character</span>
            </div>
            <div className={`flex items-center gap-1.5 ${isMatch ? 'text-emerald-500 font-semibold' : 'text-muted-foreground'}`}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Passwords match</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <motion.button
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.975 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="group relative overflow-hidden px-3.5 py-2 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-muted-foreground hover:text-foreground inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="relative z-10">Cancel</span>
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.975 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              type="submit"
              disabled={isSubmitting || !isValid}
              className="group relative overflow-hidden px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors shadow-sm disabled:opacity-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="relative z-10">{isSubmitting ? 'Resetting...' : 'Reset Password'}</span>
            </motion.button>
          </div>
        </form>
      </div>
    </div>
  );
};
