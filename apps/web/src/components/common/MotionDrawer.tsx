import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  drawerBackdropVariants,
  drawerPanelVariants,
  useReducedMotionPreference,
  getAccessibleVariants,
} from '../../lib/motion';
import { cn } from '../../lib/utils';

export interface MotionDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClassName?: string;
  className?: string;
  zIndexClassName?: string;
  ariaLabel?: string;
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
  portal?: boolean;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const MotionDrawer: React.FC<MotionDrawerProps> = ({
  isOpen,
  onClose,
  children,
  maxWidthClassName = 'max-w-2xl',
  className,
  zIndexClassName = 'z-50',
  ariaLabel,
  closeOnBackdropClick = true,
  closeOnEscape = true,
  portal = true,
}) => {
  const isReduced = useReducedMotionPreference();
  const backdropVars = getAccessibleVariants(drawerBackdropVariants, isReduced);
  const panelVars = getAccessibleVariants(drawerPanelVariants, isReduced);
  const drawerRef = useRef<HTMLDivElement>(null);

  // Move focus into drawer on open and restore previous focus on close
  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    const rafId = requestAnimationFrame(() => {
      const drawerEl = drawerRef.current;
      if (!drawerEl) return;
      if (drawerEl.contains(document.activeElement)) return;
      const firstFocusable = drawerEl.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      if (firstFocusable) {
        firstFocusable.focus({ preventScroll: true });
      } else {
        drawerEl.focus({ preventScroll: true });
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
      const drawerEl = drawerRef.current;
      if (!drawerEl) return;

      const openDialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      const topmostDialog = openDialogs[openDialogs.length - 1];
      if (topmostDialog && topmostDialog !== drawerEl) return;

      if (e.key === 'Escape' && closeOnEscape) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }

      if (e.key === 'Tab') {
        const focusables = Array.from(drawerEl.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
          (el) => el.offsetParent !== null
        );
        if (focusables.length === 0) {
          e.preventDefault();
          drawerEl.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && (document.activeElement === first || !drawerEl.contains(document.activeElement))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !drawerEl.contains(document.activeElement))) {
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
            'fixed inset-0 flex justify-end bg-[#0B090A]/50 dark:bg-[#0B090A]/70 backdrop-blur-[2px]',
            zIndexClassName
          )}
        >
          <motion.div
            ref={drawerRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            variants={panelVars}
            initial={isReduced ? false : 'initial'}
            animate="animate"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'h-full w-full glass-prominent bg-[var(--card)] text-foreground shadow-[-12px_0_36px_rgba(11,9,10,0.35)] flex flex-col overflow-hidden focus:outline-none',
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
