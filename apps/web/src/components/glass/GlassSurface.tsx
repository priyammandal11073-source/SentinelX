import React from 'react';
import { cn } from '../../lib/utils';

export type GlassVariant = 'subtle' | 'regular' | 'prominent' | 'interactive' | 'pill' | 'floating' | 'solidBacking';
export type GlassTint = 'none' | 'primary' | 'critical' | 'warning' | 'online';

export interface GlassSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: GlassVariant;
  tint?: GlassTint;
  specular?: boolean;
  glow?: boolean;
  interactive?: boolean;
  as?: React.ElementType;
}

const TINT_CLASSES: Record<GlassTint, string> = {
  none: '',
  primary: 'bg-primary/[0.06]',
  critical: 'bg-severity-critical/[0.06]',
  warning: 'bg-severity-medium/[0.06]',
  online: 'bg-status-online/[0.06]',
};


const VARIANT_CLASSES: Record<GlassVariant, string> = {
  subtle: 'glass-subtle',
  regular: 'glass-regular',
  prominent: 'glass-prominent',
  interactive: 'glass-interactive',
  pill: 'glass-pill rounded-lg',
  floating: 'glass-floating',
  solidBacking: 'glass-solid-backing',
};

export const GlassSurface = React.forwardRef<HTMLDivElement, GlassSurfaceProps>(
  (
    {
      variant = 'regular',
      tint = 'none',
      specular: _specular = false,
      glow: _glow = false,
      interactive = false,
      as: Component = 'div',
      className,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <Component
        ref={ref}
        className={cn(
          'relative rounded-2xl transition-[border-color,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]',
          VARIANT_CLASSES[variant],
          TINT_CLASSES[tint],
          interactive && 'cursor-pointer hover:border-[var(--line-strong)] active:scale-[0.99]',
          className
        )}
        {...props}
      >
        {children}
      </Component>
    );
  }
);

GlassSurface.displayName = 'GlassSurface';

