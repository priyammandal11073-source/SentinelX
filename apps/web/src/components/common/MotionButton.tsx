import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../../lib/utils';

export type MotionButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'destructive'
  | 'dark'
  | 'custom';

export type MotionButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'none';

export interface MotionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: MotionButtonVariant;
  size?: MotionButtonSize;
  sweep?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
}

const VARIANT_STYLES: Record<MotionButtonVariant, string> = {
  primary:
    'bg-[#D72517] dark:bg-[#DC2626] text-white hover:bg-[#c92115] dark:hover:bg-[#b91c1c] shadow-sm font-semibold border border-transparent',
  secondary:
    'border border-border bg-white dark:bg-[#11141C]/80 text-foreground hover:bg-slate-50 dark:hover:bg-[#181D28] shadow-xs font-medium',
  outline:
    'border border-border text-foreground hover:bg-muted/70 font-medium',
  ghost:
    'text-muted-foreground hover:text-foreground hover:bg-muted/50 font-medium',
  destructive:
    'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30 hover:bg-red-500/25 font-semibold',
  dark:
    'bg-slate-950 text-white dark:bg-sky-500 dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 font-semibold shadow-md',
  custom: '',
};

const SIZE_STYLES: Record<MotionButtonSize, string> = {
  xs: 'h-7 px-2.5 text-[11px] gap-1.5 rounded-md',
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-9 px-3.5 sm:px-4 text-xs gap-2 rounded-lg',
  lg: 'h-10 px-4 text-sm gap-2.5 rounded-xl',
  none: '',
};

export const MotionButton = React.forwardRef<HTMLButtonElement, MotionButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      sweep = true,
      icon,
      iconPosition = 'left',
      loading = false,
      disabled,
      className,
      children,
      onClick,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const isReduced = useReducedMotion();

    return (
      <motion.button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        onClick={onClick}
        whileHover={
          disabled || loading
            ? undefined
            : isReduced
            ? { opacity: 0.9 }
            : { scale: 1.03, y: -1 }
        }
        whileTap={
          disabled || loading
            ? undefined
            : isReduced
            ? { opacity: 0.7 }
            : { scale: 0.95, y: 1 }
        }
        transition={{ type: 'spring', stiffness: 420, damping: 25 }}
        className={cn(
          'group relative inline-flex items-center justify-center select-none overflow-hidden cursor-pointer transition-colors duration-150',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 focus-visible:ring-offset-background',
          'disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed',
          VARIANT_STYLES[variant],
          SIZE_STYLES[size],
          className
        )}
        {...(props as any)}
      >
        {/* Subtle sliding light sweep on hover */}
        {sweep && !disabled && (
          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
        )}

        {loading ? (
          <span className="inline-block h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          icon && iconPosition === 'left' && <span className="shrink-0">{icon}</span>
        )}

        {children && <span className="relative z-10">{children}</span>}

        {!loading && icon && iconPosition === 'right' && (
          <span className="shrink-0 relative z-10">{icon}</span>
        )}
      </motion.button>
    );
  }
);

MotionButton.displayName = 'MotionButton';
