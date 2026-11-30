import React from 'react';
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
    'bg-primary text-primary-foreground hover:bg-primary/90 font-medium border border-transparent',
  secondary:
    'border border-border bg-surface text-foreground hover:bg-surface-muted font-medium',
  outline:
    'border border-border text-foreground hover:bg-surface-muted font-medium',
  ghost:
    'text-muted-foreground hover:text-foreground hover:bg-surface-muted font-medium',
  destructive:
    'bg-severity-critical/10 text-severity-critical border border-severity-critical/25 hover:bg-severity-critical/20 font-medium',
  dark:
    'bg-primary text-primary-foreground hover:bg-primary/90 font-medium border border-transparent',
  custom: '',
};

const SIZE_STYLES: Record<MotionButtonSize, string> = {
  xs: 'h-7 px-2.5 text-xs gap-1.5 rounded-md',
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-9 px-3.5 text-xs gap-2 rounded-lg',
  lg: 'h-10 px-4 text-sm gap-2 rounded-lg',
  none: '',
};

export const MotionButton = React.forwardRef<HTMLButtonElement, MotionButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      sweep: _sweep = false,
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
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        onClick={onClick}
        className={cn(
          'relative inline-flex items-center justify-center select-none overflow-hidden cursor-pointer whitespace-nowrap',
          'transition-[transform,background-color,border-color,color,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98]',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background',
          'disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed',
          VARIANT_STYLES[variant],
          SIZE_STYLES[size],
          className
        )}
        {...props}
      >
        {loading ? (
          <span className="inline-block h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          icon && iconPosition === 'left' && <span className="shrink-0 flex items-center justify-center">{icon}</span>
        )}

        {children && <span className="relative z-10 inline-flex items-center leading-none">{children}</span>}

        {!loading && icon && iconPosition === 'right' && (
          <span className="shrink-0 relative z-10 flex items-center justify-center">{icon}</span>
        )}
      </button>
    );
  }
);

MotionButton.displayName = 'MotionButton';
