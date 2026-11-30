import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, AlertCircle, Loader2 } from 'lucide-react';
import { useReducedMotionPreference } from '../../lib/motion';

interface UiAuditRejectModalProps {
  isOpen: boolean;
  proposalId: string | null;
  proposalTitle?: string;
  onClose: () => void;
  onConfirmReject: (proposalId: string, reason: string) => Promise<void>;
}

export const UiAuditRejectModal: React.FC<UiAuditRejectModalProps> = ({
  isOpen,
  proposalId,
  proposalTitle,
  onClose,
  onConfirmReject,
}) => {
  const isReduced = useReducedMotionPreference();
  const [reason, setReason] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setError(null);
      setIsSubmitting(false);
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposalId) return;

    if (!reason.trim()) {
      setError('Please provide an explanatory reason for rejecting this repair proposal.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await onConfirmReject(proposalId, reason.trim());
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to reject proposal');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || !proposalId) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: isReduced ? 0 : 0.2 }}
          onClick={onClose}
          className="fixed inset-0 bg-neutral-950/75"
        />

        {/* Modal Window */}
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-modal-title"
          initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
          animate={isReduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
          exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
          transition={{ duration: isReduced ? 0 : 0.2 }}
          className="relative w-full max-w-lg rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#11141C] shadow-2xl p-6 z-10 space-y-4"
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-rose-500/10 text-rose-500 border border-[var(--line)]">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 id="reject-modal-title" className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  Reject Repair Proposal
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono">
                  {proposalId}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              disabled={isSubmitting}
              className="p-1 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 active:scale-95 transition-all inline-flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              aria-label="Close reject modal"
            >
              <X className="w-4 h-4 shrink-0" />
            </button>
          </div>

          {proposalTitle && (
            <p className="text-xs text-neutral-700 dark:text-neutral-300 bg-neutral-50 dark:bg-neutral-900/60 p-3 rounded-xl border border-neutral-200 dark:border-neutral-800">
              {proposalTitle}
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="reject-reason"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1"
              >
                Rejection Rationale <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="reject-reason"
                rows={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain why this proposal is unsuitable (e.g., design team prefers dropdown, architectural refactoring in progress, false positive)..."
                maxLength={500}
                required
                className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900/80 p-3 text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-foreground/30 transition-all font-mono"
              />
              <div className="flex justify-between items-center text-[10px] text-neutral-400 mt-1">
                <span>{reason.length}/500 characters</span>
                {error && <span className="text-rose-500">{error}</span>}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl text-xs font-medium border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !reason.trim()}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] disabled:pointer-events-none disabled:cursor-not-allowed transition-all flex items-center gap-1.5 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] focus-visible:ring-offset-1"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>Rejecting...</span>
                  </>
                ) : (
                  'Confirm Rejection'
                )}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

