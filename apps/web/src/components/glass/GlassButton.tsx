import React from 'react';
import { cn } from '../../lib/utils';

export type GlassButtonVariant = 'glass' | 'glassProminent' | 'subtle' | 'destructive' | 'pill' | 'pillProminent';
export type GlassButtonSize = 'xs' | 'sm' | 'md' | 'lg';

export interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: GlassButtonVariant;
  size?: GlassButtonSize;
  pill?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
}

const VARIANT_STYLES: Record<GlassButtonVariant, string> = {
  glass:
    'bg-surface hover:bg-surface-muted text-foreground font-medium border border-[var(--line)] focus-visible:ring-ring',
  glassProminent:
    'bg-primary text-primary-foreground font-medium border border-transparent hover:bg-primary/90 focus-visible:ring-ring',
  pill:
    'bg-surface hover:bg-surface-muted text-foreground font-medium border border-[var(--line)] focus-visible:ring-ring',
  pillProminent:
    'bg-primary text-primary-foreground font-medium border border-transparent hover:bg-primary/90 focus-visible:ring-ring',
  subtle:
    'bg-transparent hover:bg-surface-muted text-muted-foreground hover:text-foreground border border-transparent hover:border-[var(--line)] focus-visible:ring-ring font-medium',
  destructive:
    'bg-severity-critical/10 hover:bg-severity-critical/20 text-severity-critical font-medium border border-severity-critical/25 focus-visible:ring-ring',
};

const SIZE_STYLES: Record<GlassButtonSize, string> = {
  xs: 'h-7 px-2.5 text-xs gap-1.5 rounded-md',
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-9 px-3.5 text-xs gap-2 rounded-lg',
  lg: 'h-10 px-4 text-sm gap-2 rounded-lg',
};

export const GlassButton = React.forwardRef<HTMLButtonElement, GlassButtonProps>(
  (
    {
      variant = 'glass',
      size = 'md',
      pill = false,
      icon,
      iconPosition = 'left',
      loading = false,
      disabled,
      className,
      children,
      ...props
    },
    ref
  ) => {
    const isPill = pill || variant === 'pill' || variant === 'pillProminent';

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          'relative inline-flex items-center justify-center select-none overflow-hidden whitespace-nowrap transition-[transform,background-color,border-color,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98]',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background',
          'disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed cursor-pointer',
          VARIANT_STYLES[variant],
          SIZE_STYLES[size],
          isPill && 'rounded-lg px-3',
          className
        )}
        {...props}
      >
        {loading ? (
          <span className="inline-block h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          icon && iconPosition === 'left' && <span className="shrink-0 relative z-10 flex items-center justify-center">{icon}</span>
        )}
        {children && <span className="relative z-10 inline-flex items-center leading-none">{children}</span>}
        {!loading && icon && iconPosition === 'right' && (
          <span className="shrink-0 relative z-10 flex items-center justify-center">{icon}</span>
        )}
      </button>
    );
  }
);

GlassButton.displayName = 'GlassButton';

