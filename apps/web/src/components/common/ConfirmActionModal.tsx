import React from 'react';
import { AlertTriangle, ShieldAlert, Loader2, X } from '../icons';
import { MotionModal } from './MotionModal';
import { cn } from '../../lib/utils';

export interface ConfirmActionModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'default';
  isLoading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

/** Accessible in-app replacement for native window.confirm() dialogs. */
export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  isLoading = false,
  onConfirm,
  onCancel,
}) => {
  const Icon = variant === 'danger' ? ShieldAlert : AlertTriangle;

  return (
    <MotionModal
      isOpen={isOpen}
      onClose={isLoading ? () => {} : onCancel}
      maxWidthClassName="max-w-md"
      zIndexClassName="z-[70]"
      ariaLabel={title}
      closeOnBackdropClick={!isLoading}
      closeOnEscape={!isLoading}
    >
      <div className="p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
                variant === 'danger'
                  ? 'bg-severity-critical/10 text-severity-critical border-severity-critical/25'
                  : variant === 'warning'
                    ? 'bg-severity-medium/10 text-severity-medium border-severity-medium/25'
                    : 'bg-[var(--card-subtle)] text-foreground border-[var(--line)]'
              )}
            >
              <Icon className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div className="space-y-1 min-w-0">
              <h3 className="text-sm font-semibold text-foreground leading-snug">{title}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            aria-label="Close confirmation dialog"
            className="rounded-lg p-1 text-muted-foreground hover:text-foreground hover:bg-[var(--card-subtle)] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--line)]">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="h-9 px-3.5 rounded-lg border border-[var(--line)] bg-[var(--card-elevated)] hover:bg-[var(--card-subtle)] text-xs font-medium text-foreground transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={cn(
              'h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer',
              variant === 'danger'
                ? 'bg-[var(--red)] text-[#FFF0DC] hover:opacity-90'
                : 'bg-primary text-primary-foreground hover:bg-primary/90'
            )}
          >
            {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </MotionModal>
  );
};
