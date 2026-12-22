import React, { useEffect } from 'react';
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

  useEffect(() => {
    if (!isOpen || !closeOnEscape) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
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
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            variants={panelVars}
            initial={isReduced ? false : 'initial'}
            animate="animate"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'h-full w-full glass-prominent bg-[var(--card)] text-foreground shadow-[-12px_0_36px_rgba(11,9,10,0.35)] flex flex-col overflow-hidden',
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
