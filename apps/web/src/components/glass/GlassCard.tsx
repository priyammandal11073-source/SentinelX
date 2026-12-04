import React from 'react';
import { GlassSurface, GlassVariant, GlassTint } from './GlassSurface';
import { cn } from '../../lib/utils';

export interface GlassCardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  variant?: GlassVariant;
  tint?: GlassTint;
  glow?: boolean;
  specular?: boolean;
  interactive?: boolean;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  headerAction?: React.ReactNode;
  footer?: React.ReactNode;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const PADDING_CLASSES = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export const GlassCard = React.forwardRef<HTMLDivElement, GlassCardProps>(
  (
    {
      variant = 'regular',
      tint = 'none',
      glow = false,
      specular = true,
      interactive = false,
      title,
      subtitle,
      headerAction,
      footer,
      padding = 'md',
      className,
      children,
      ...props
    },
    ref
  ) => {
    const isInteractive = interactive || Boolean(props.onClick);

    return (
      <GlassSurface
        ref={ref}
        variant={variant}
        tint={tint}
        glow={glow}
        specular={specular}
        className={cn(
          'flex flex-col rounded-2xl',
          isInteractive &&
          'cursor-pointer hover:shadow-[var(--glass-shadow-prominent)] active:scale-[0.985] transition-[box-shadow,background-color,transform] duration-[110ms] active:duration-[160ms] ease-[cubic-bezier(0.23,1,0.32,1)]',
          className
        )}
        {...props}
      >
        {(title || subtitle || headerAction) && (
          <div className="flex items-center justify-between border-b border-glass-border px-5 py-3.5">
            <div className="space-y-0.5">
              {title && (
                <h3 className="text-sm font-semibold tracking-tight text-foreground">
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="text-xs text-muted-foreground">{subtitle}</p>
              )}
            </div>
            {headerAction && <div>{headerAction}</div>}
          </div>
        )}
        <div className={cn('flex-1', PADDING_CLASSES[padding])}>{children}</div>
        {footer && (
          <div className="border-t border-glass-border px-5 py-3 bg-glass-subtle/50 rounded-b-xl">
            {footer}
          </div>
        )}
      </GlassSurface>
    );
  }
);

GlassCard.displayName = 'GlassCard';
