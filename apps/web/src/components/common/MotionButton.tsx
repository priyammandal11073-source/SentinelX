import React, { useRef, useImperativeHandle } from 'react';
import { cn } from '../../lib/utils';
import { useMagnetic } from '../../lib/gsap';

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
  /** Enable subtle GSAP magnetic pull on desktop pointer devices */
  magnetic?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
}

const VARIANT_STYLES: Record<MotionButtonVariant, string> = {
  primary:
    'bg-primary text-primary-foreground hover:bg-primary/90 font-medium',
  secondary:
    'glass-pill bg-surface text-foreground hover:bg-surface-muted font-medium',
  outline:
    'glass-pill bg-surface/60 text-foreground hover:bg-surface-muted font-medium',
  ghost:
    'text-muted-foreground hover:text-foreground hover:bg-surface-muted font-medium',
  destructive:
    'bg-severity-critical/12 text-severity-critical hover:bg-severity-critical/20 font-medium',
  dark:
    'bg-primary text-primary-foreground hover:bg-primary/90 font-medium',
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
      magnetic = false,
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
    const internalRef = useRef<HTMLButtonElement | null>(null);
    useImperativeHandle(ref, () => internalRef.current as HTMLButtonElement);

    const isDisabled = Boolean(disabled || loading);
    useMagnetic(internalRef, { disabled: !magnetic || isDisabled });

    const isPrimary = variant === 'primary' || variant === 'dark';

    return (
      <button
        ref={internalRef}
        type={type}
        disabled={isDisabled}
        onClick={onClick}
        className={cn(
          'sx-btn group relative inline-flex items-center justify-center select-none overflow-hidden cursor-pointer whitespace-nowrap',
          isPrimary && 'sx-btn-primary',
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
