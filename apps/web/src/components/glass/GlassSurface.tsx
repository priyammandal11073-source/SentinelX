import React from 'react';
import { cn } from '../../lib/utils';

export type GlassVariant = 'subtle' | 'regular' | 'prominent' | 'interactive' | 'pill' | 'floating' | 'solidBacking';
export type GlassTint = 'none' | 'primary' | 'critical' | 'warning' | 'online';

export interface GlassSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: GlassVariant;
  tint?: GlassTint;
  specular?: boolean;
  glow?: boolean;
  as?: React.ElementType;
}

const TINT_CLASSES: Record<GlassTint, string> = {
  none: '',
  primary: 'border-primary/25 bg-primary/[0.04]',
  critical: 'border-severity-critical/30 bg-severity-critical/[0.05]',
  warning: 'border-severity-medium/30 bg-severity-medium/[0.05]',
  online: 'border-status-online/30 bg-status-online/[0.05]',
};

const GLOW_CLASSES: Record<GlassTint, string> = {
  none: '',
  primary: 'shadow-glass-glow-primary',
  critical: 'shadow-glass-glow-critical',
  warning: 'shadow-[0_0_20px_-5px_rgba(245,158,11,0.35)]',
  online: 'shadow-glass-glow-online',
};

const VARIANT_CLASSES: Record<GlassVariant, string> = {
  subtle: 'glass-subtle',
  regular: 'glass-regular',
  prominent: 'glass-prominent',
  interactive: 'glass-interactive',
  pill: 'glass-pill rounded-full',
  floating: 'glass-floating',
  solidBacking: 'glass-solid-backing',
};

export const GlassSurface = React.forwardRef<HTMLDivElement, GlassSurfaceProps>(
  (
    {
      variant = 'regular',
      tint = 'none',
      specular = true,
      glow = false,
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
          'relative rounded-xl transition-all duration-200',
          VARIANT_CLASSES[variant],
          TINT_CLASSES[tint],
          glow && GLOW_CLASSES[tint],
          specular && 'glass-specular',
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

