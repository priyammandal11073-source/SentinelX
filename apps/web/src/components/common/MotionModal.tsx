import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  modalBackdropVariants,
  modalDialogVariants,
  useReducedMotionPreference,
  getAccessibleVariants,
} from '../../lib/motion';
import { cn } from '../../lib/utils';

export interface MotionModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClassName?: string;
  className?: string;
  backdropClassName?: string;
  zIndexClassName?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
  portal?: boolean;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const MotionModal: React.FC<MotionModalProps> = ({
  isOpen,
  onClose,
  children,
  maxWidthClassName = 'max-w-lg',
  className,
  backdropClassName,
  zIndexClassName = 'z-50',
  ariaLabel,
  ariaLabelledBy,
  closeOnBackdropClick = true,
  closeOnEscape = true,
  portal = true,
}) => {
  const isReduced = useReducedMotionPreference();
  const backdropVars = getAccessibleVariants(modalBackdropVariants, isReduced);
  const dialogVars = getAccessibleVariants(modalDialogVariants, isReduced);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Move focus into dialog on open and restore previous focus on close
  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    const rafId = requestAnimationFrame(() => {
      const dialogEl = dialogRef.current;
      if (!dialogEl) return;
      if (dialogEl.contains(document.activeElement)) return;
      const firstFocusable = dialogEl.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      if (firstFocusable) {
        firstFocusable.focus({ preventScroll: true });
      } else {
        dialogEl.focus({ preventScroll: true });
      }
    });

    return () => {
      cancelAnimationFrame(rafId);
      if (previouslyFocused && typeof previouslyFocused.focus === 'function' && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  // Topmost Escape dismissal + Tab focus trap
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const dialogEl = dialogRef.current;
      if (!dialogEl) return;

      // Only handle keys if this dialog is the topmost open modal dialog
      const openDialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      const topmostDialog = openDialogs[openDialogs.length - 1];
      if (topmostDialog && topmostDialog !== dialogEl) return;

      if (e.key === 'Escape' && closeOnEscape) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }

      if (e.key === 'Tab') {
        const focusables = Array.from(dialogEl.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
          (el) => el.offsetParent !== null
        );
        if (focusables.length === 0) {
          e.preventDefault();
          dialogEl.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && (document.activeElement === first || !dialogEl.contains(document.activeElement))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !dialogEl.contains(document.activeElement))) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, closeOnEscape, onClose]);

  const content = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          variants={backdropVars}
          initial={isReduced ? false : 'initial'}
          animate="animate"
          exit="exit"
          onClick={() => {
            if (closeOnBackdropClick) onClose();
          }}
          className={cn(
            'fixed inset-0 flex items-center justify-center p-4 bg-[#0B090A]/50 dark:bg-[#0B090A]/70 backdrop-blur-[2px]',
            zIndexClassName,
            backdropClassName
          )}
        >
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            variants={dialogVars}
            initial={isReduced ? false : 'initial'}
            animate="animate"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            style={{ transformOrigin: 'center center' }}
            className={cn(
              'w-full rounded-2xl glass-prominent border border-[var(--line-strong)] bg-[var(--card)] text-foreground shadow-[var(--glass-shadow-prominent)] overflow-hidden focus:outline-none',
              maxWidthClassName,
              className
            )}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (portal && typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }
  return content;
};
