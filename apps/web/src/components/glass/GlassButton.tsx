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
    'glass-interactive text-foreground hover:text-foreground font-medium border border-border hover:border-border/80 focus-visible:ring-primary/50',
  glassProminent:
    'bg-primary text-primary-foreground font-medium border border-primary/40 hover:bg-primary/90 focus-visible:ring-primary',
  pill:
    'glass-pill text-foreground hover:text-foreground font-medium focus-visible:ring-primary/50',
  pillProminent:
    'bg-primary text-primary-foreground font-medium border border-primary/40 hover:bg-primary/90 focus-visible:ring-primary',
  subtle:
    'bg-transparent hover:bg-surface-elevated text-muted-foreground hover:text-foreground border border-transparent hover:border-border focus-visible:ring-ring font-medium',
  destructive:
    'bg-severity-critical/15 hover:bg-severity-critical/25 text-severity-critical font-medium border border-severity-critical/30 focus-visible:ring-severity-critical',
};

const SIZE_STYLES: Record<GlassButtonSize, string> = {
  xs: 'h-7 px-2.5 text-[11px] gap-1.5 rounded-md',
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
          'group relative inline-flex items-center justify-center select-none overflow-hidden transition-[transform,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:-translate-y-0.5 active:scale-[0.96] active:translate-y-0.5',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-offset-background',
          'disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed cursor-pointer',
          VARIANT_STYLES[variant],
          SIZE_STYLES[size],
          isPill && 'rounded-lg px-3',
          className
        )}
        {...props}
      >
        {/* Sliding light sweep effect matching SOC Dashboard */}
        {!disabled && (
          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
        )}
        {loading ? (
          <span className="inline-block h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          icon && iconPosition === 'left' && <span className="shrink-0 relative z-10">{icon}</span>
        )}
        {children && <span className="relative z-10">{children}</span>}
        {!loading && icon && iconPosition === 'right' && (
          <span className="shrink-0 relative z-10">{icon}</span>
        )}
      </button>
    );
  }
);

GlassButton.displayName = 'GlassButton';

