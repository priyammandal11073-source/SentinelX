import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Loader2, Check, AlertTriangle } from '../icons';
import { EASING, useReducedMotionPreference } from '../../lib/motion';
import { cn } from '../../lib/utils';

export type MotionButtonVariant =
  | 'primary'
  | 'secondary'
  | 'card'
  | 'table'
  | 'danger'
  | 'success'
  | 'ghost'
  | 'icon';

export type MotionButtonStatus = 'idle' | 'loading' | 'success' | 'error';

export interface MotionButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: MotionButtonVariant;
  status?: MotionButtonStatus;
  isLoading?: boolean;
  loadingLabel?: string;
  successLabel?: string;
  errorLabel?: string;
}

const VARIANT_CLASSES: Record<MotionButtonVariant, string> = {
  primary: 'sx-btn-primary',
  secondary: 'sx-btn-secondary',
  card: 'sx-btn-card',
  table: 'sx-btn-table',
  danger: 'sx-btn-danger',
  success: 'sx-btn-success',
  ghost:
    'h-8 px-2.5 rounded-lg text-xs font-mono font-medium text-muted-foreground hover:text-foreground hover:bg-[var(--card-elevated)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-[transform,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] disabled:opacity-40 disabled:pointer-events-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]',
  icon:
    'h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-[var(--card-elevated)] inline-flex items-center justify-center select-none transition-[transform,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] disabled:opacity-40 disabled:pointer-events-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]',
};

/**
 * MotionButton — Dimension-preserving, accessible button with smooth
 * idle / loading / success / error state transitions and zero layout shift.
 */
export const MotionButton = React.forwardRef<HTMLButtonElement, MotionButtonProps>(
  (
    {
      variant = 'primary',
      status = 'idle',
      isLoading = false,
      loadingLabel,
      successLabel,
      errorLabel,
      disabled,
      className,
      children,
      type = 'button',
      ...rest
    },
    ref
  ) => {
    const isReduced = useReducedMotionPreference();
    const effectiveStatus: MotionButtonStatus = isLoading ? 'loading' : status;
    const isBusy = effectiveStatus === 'loading';
    const isBlocked = Boolean(disabled || isBusy);

    const enterVars = isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95 };
    const activeVars = isReduced ? { opacity: 1 } : { opacity: 1, scale: 1 };

    return (
      <button
        ref={ref}
        type={type}
        disabled={isBlocked}
        aria-busy={isBusy || undefined}
        data-icon-only={variant === 'icon' ? 'true' : undefined}
        className={cn('relative overflow-hidden', VARIANT_CLASSES[variant], className)}
        {...rest}
      >
        <AnimatePresence mode="wait" initial={false}>
          {effectiveStatus === 'loading' ? (
            <motion.span
              key="loading"
              initial={enterVars}
              animate={activeVars}
              exit={enterVars}
              transition={{ duration: 0.14, ease: EASING.enter }}
              className="inline-flex items-center justify-center gap-1.5"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" strokeWidth={2} />
              {variant !== 'icon' && <span>{loadingLabel ?? children}</span>}
            </motion.span>
          ) : effectiveStatus === 'success' ? (
            <motion.span
              key="success"
              initial={enterVars}
              animate={activeVars}
              exit={enterVars}
              transition={{ duration: 0.16, ease: EASING.enter }}
              className="inline-flex items-center justify-center gap-1.5"
            >
              <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} />
              {variant !== 'icon' && <span>{successLabel ?? children}</span>}
            </motion.span>
          ) : effectiveStatus === 'error' ? (
            <motion.span
              key="error"
              initial={enterVars}
              animate={activeVars}
              exit={enterVars}
              transition={{ duration: 0.16, ease: EASING.enter }}
              className="inline-flex items-center justify-center gap-1.5"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              {variant !== 'icon' && <span>{errorLabel ?? children}</span>}
            </motion.span>
          ) : (
            <motion.span
              key="idle"
              initial={enterVars}
              animate={activeVars}
              exit={enterVars}
              transition={{ duration: 0.14, ease: EASING.enter }}
              className="inline-flex items-center justify-center gap-1.5"
            >
              {children}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
    );
  }
);

MotionButton.displayName = 'MotionButton';
