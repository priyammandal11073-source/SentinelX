import React, { useState, useEffect } from 'react';
import { X, AlertCircle, Loader2 } from '../icons';
import { MotionModal } from '../common';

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

  return (
    <MotionModal
      isOpen={isOpen && Boolean(proposalId)}
      onClose={onClose}
      maxWidthClassName="max-w-lg"
      ariaLabelledBy="reject-modal-title"
      className="p-6 space-y-4"
    >
      {proposalId && (
        <>
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-[#790B13]/10 text-[#790B13] border border-[var(--line)]">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 id="reject-modal-title" className="text-sm font-semibold text-[#0B090A] dark:text-[#FFF0DC]">
                  Reject Repair Proposal
                </h3>
                <p className="text-xs text-[#4A111A]/80 dark:text-[#FFF0DC]/70 font-mono">
                  {proposalId}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              disabled={isSubmitting}
              className="p-1 rounded-lg text-[#4A111A]/60 hover:text-[#4A111A]/80 dark:hover:text-[#FFF0DC] active:scale-95 transition-all inline-flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              aria-label="Close reject modal"
            >
              <X className="w-4 h-4 shrink-0" />
            </button>
          </div>

          {proposalTitle && (
            <p className="text-xs text-[#171416] dark:text-[#FFF0DC]/70 bg-[#FFF0DC] dark:bg-[#171416]/60 p-3 rounded-xl border border-[#4A111A]/25 dark:border-[#4A111A]/50">
              {proposalTitle}
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="reject-reason"
                className="block text-xs font-medium text-[#171416] dark:text-[#FFF0DC]/70 mb-1"
              >
                Rejection Rationale <span className="text-[#790B13]">*</span>
              </label>
              <textarea
                id="reject-reason"
                rows={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain why this proposal is unsuitable (e.g., design team prefers dropdown, architectural refactoring in progress, false positive)..."
                maxLength={500}
                required
                className="w-full rounded-xl border border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#FFF0DC] dark:bg-[#171416]/80 p-3 text-xs text-[#0B090A] dark:text-[#FFF0DC] focus:outline-none focus:ring-2 focus:ring-foreground/30 transition-all font-mono"
              />
              <div className="flex justify-between items-center text-[10px] text-[#4A111A]/60 mt-1">
                <span>{reason.length}/500 characters</span>
                {error && <span className="text-[#790B13]">{error}</span>}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl text-xs font-medium border border-[#4A111A]/25 dark:border-[#4A111A]/50 text-[#171416] dark:text-[#FFF0DC]/70 hover:bg-[#FFF0DC] dark:hover:bg-[#171416] inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !reason.trim()}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#790B13] hover:bg-[#790B13] disabled:opacity-50 text-[#FFF0DC] inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] disabled:pointer-events-none disabled:cursor-not-allowed transition-all flex items-center gap-1.5 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] focus-visible:ring-offset-1"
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
        </>
      )}
    </MotionModal>
  );
};

