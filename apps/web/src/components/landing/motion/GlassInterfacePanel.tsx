import React from 'react';
import { motion, HTMLMotionProps } from 'motion/react';
import { useReducedMotionPreference } from '../../../lib/motion';

export interface GlassInterfacePanelProps extends HTMLMotionProps<'div'> {
  variant?: 'subtle' | 'prominent' | 'highlight' | 'danger' | 'accent';
  interactive?: boolean;
  intensity?: 'low' | 'medium' | 'high';
  children: React.ReactNode;
}

/**
 * GlassInterfacePanel — Apple/Liquid Glass-calibrated translucent surface
 * Features controlled specular reflection, multi-plane depth, and responsive motion.
 */
export const GlassInterfacePanel: React.FC<GlassInterfacePanelProps> = ({
  variant = 'subtle',
  interactive = false,
  intensity = 'medium',
  className = '',
  children,
  ...props
}) => {
  const isReduced = useReducedMotionPreference();

  const variantStyles = {
    subtle: 'border-white/10 dark:border-white/10 bg-white/[0.035] dark:bg-white/[0.025]',
    prominent: 'border-white/15 dark:border-white/15 bg-white/[0.06] dark:bg-white/[0.04] shadow-2xl',
    highlight: 'border-primary/30 dark:border-primary/25 bg-primary/[0.04] dark:bg-primary/[0.03] shadow-primary/5',
    danger: 'border-red-500/30 dark:border-red-500/25 bg-red-500/[0.04] dark:bg-red-500/[0.03] shadow-red-500/5',
    accent: 'border-indigo-500/30 dark:border-indigo-500/25 bg-indigo-500/[0.04] dark:bg-indigo-500/[0.03]',
  };

  const blurStyles = {
    low: 'backdrop-blur-sm',
    medium: 'backdrop-blur-md',
    high: 'backdrop-blur-xl',
  };

  return (
    <motion.div
      whileHover={
        interactive && !isReduced
          ? { y: -2, transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] } }
          : undefined
      }
      className={`relative rounded-xl border ${variantStyles[variant]} ${blurStyles[intensity]} shadow-xl overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent dark:before:via-white/10 ${
        interactive ? 'cursor-pointer transition-colors duration-200' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </motion.div>
  );
};

