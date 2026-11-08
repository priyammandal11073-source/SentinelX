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
    'glass-interactive text-foreground hover:text-foreground font-bold border-glass-border hover:border-glass-highlight focus-visible:ring-primary/50',
  glassProminent:
    'bg-primary text-white font-bold shadow-md shadow-primary/30 border border-primary/50 hover:bg-primary/90 backdrop-blur-md focus-visible:ring-primary',
  pill:
    'glass-pill text-foreground hover:text-foreground font-bold focus-visible:ring-primary/50',
  pillProminent:
    'bg-primary text-white font-bold border border-primary/50 hover:bg-primary/90 shadow-md shadow-primary/30 focus-visible:ring-primary',
  subtle:
    'bg-transparent hover:bg-glass-interactive text-muted-foreground hover:text-foreground border border-transparent hover:border-glass-border focus-visible:ring-ring font-bold',
  destructive:
    'bg-severity-critical/20 hover:bg-severity-critical/30 text-rose-600 dark:text-rose-400 font-bold border border-severity-critical/40 hover:border-severity-critical/60 shadow-glass-glow-critical backdrop-blur-md focus-visible:ring-severity-critical',
};

const SIZE_STYLES: Record<GlassButtonSize, string> = {
  xs: 'px-2 py-1 text-[11px] gap-1.5 rounded-md',
  sm: 'px-2.5 py-1.5 text-xs gap-1.5 rounded-lg',
  md: 'px-3.5 py-2 text-xs gap-2 rounded-lg',
  lg: 'px-4.5 py-2.5 text-sm gap-2.5 rounded-xl',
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
          'inline-flex items-center justify-center select-none transition-all duration-150 active:scale-[0.98]',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-offset-background',
          'disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed',
          VARIANT_STYLES[variant],
          SIZE_STYLES[size],
          isPill && 'rounded-full px-3.5',
          className
        )}
        {...props}
      >
        {loading ? (
          <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          icon && iconPosition === 'left' && <span className="shrink-0">{icon}</span>
        )}
        {children}
        {!loading && icon && iconPosition === 'right' && (
          <span className="shrink-0">{icon}</span>
        )}
      </button>
    );
  }
);

GlassButton.displayName = 'GlassButton';

