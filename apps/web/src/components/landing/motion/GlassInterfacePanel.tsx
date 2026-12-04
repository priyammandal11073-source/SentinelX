import React from 'react';
import { motion, HTMLMotionProps } from 'motion/react';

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
  className = '',
  children,
  ...props
}) => {
  const variantStyles = {
    subtle: 'bg-[var(--card)] border border-[var(--line)]',
    prominent: 'bg-[var(--card)] border border-[var(--line)] shadow-sm',
    highlight: 'bg-[var(--card)] border border-[var(--line)]',
    danger: 'bg-[var(--card)] border border-[var(--line)]',
    accent: 'bg-[var(--card)] border border-[var(--line)]',
  };

  return (
    <motion.div
      className={`relative rounded-2xl ${variantStyles[variant]} overflow-hidden ${interactive ? 'cursor-pointer transition-colors duration-150 hover:bg-[var(--card-subtle)]' : ''
        } ${className}`}
      {...props}
    >
      {children}
    </motion.div>
  );
};

