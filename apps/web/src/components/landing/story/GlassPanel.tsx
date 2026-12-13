import React from 'react';
import { cn } from '../../../lib/utils';

export type GlassPanelVariant = 'default' | 'subtle' | 'burgundy' | 'frame';

export interface GlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: GlassPanelVariant;
  padded?: boolean;
  children: React.ReactNode;
}

const VARIANT_CLASSES: Record<GlassPanelVariant, string> = {
  default:
    'bg-[var(--sx-landing-glass)] border-0 shadow-[var(--sx-landing-shadow)]',
  subtle:
    'bg-[var(--sx-landing-glass-subtle)] border-0 shadow-[var(--sx-landing-shadow)]',
  burgundy:
    'bg-[var(--sx-landing-glass-burgundy)] border-0 shadow-[var(--sx-landing-shadow)]',
  frame:
    'bg-[var(--sx-landing-glass-frame)] border-0 shadow-[var(--sx-landing-shadow-frame)]',
};

/**
 * GlassPanel — Borderless theme-adaptive glassmorphism surface driven strictly
 * by --sx-landing-* custom properties for seamless Dark & Light modes.
 */
export const GlassPanel: React.FC<GlassPanelProps> = ({
  variant = 'default',
  padded = true,
  className,
  children,
  ...rest
}) => {
  return (
    <div
      className={cn(
        'relative rounded-2xl backdrop-blur-2xl transition-colors duration-200',
        VARIANT_CLASSES[variant],
        padded && 'p-5 sm:p-6',
        className
      )}
      {...rest}
    >
      {children}
    </div>
  );
};
