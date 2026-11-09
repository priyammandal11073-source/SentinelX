import React from 'react';
import { cn } from '../../lib/utils';

export type GlassBadgeVariant =
  | 'default'
  | 'primary'
  | 'critical'
  | 'high'
  | 'medium'
  | 'low'
  | 'info'
  | 'online'
  | 'offline'
  | 'degraded';

export interface GlassBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: GlassBadgeVariant;
  dot?: boolean;
  pulse?: boolean;
}

const BADGE_STYLES: Record<GlassBadgeVariant, { bg: string; text: string; dot: string }> = {
  default: {
    bg: 'bg-muted/60 border-glass-border',
    text: 'text-foreground',
    dot: 'bg-muted-foreground',
  },
  primary: {
    bg: 'bg-primary/15 border-primary/30',
    text: 'text-primary',
    dot: 'bg-primary',
  },
  critical: {
    bg: 'bg-severity-critical/15 border-severity-critical/30',
    text: 'text-severity-critical',
    dot: 'bg-severity-critical',
  },
  high: {
    bg: 'bg-severity-high/15 border-severity-high/30',
    text: 'text-severity-high',
    dot: 'bg-severity-high',
  },
  medium: {
    bg: 'bg-severity-medium/15 border-severity-medium/30',
    text: 'text-severity-medium',
    dot: 'bg-severity-medium',
  },
  low: {
    bg: 'bg-severity-low/15 border-severity-low/30',
    text: 'text-severity-low',
    dot: 'bg-severity-low',
  },
  info: {
    bg: 'bg-severity-info/15 border-severity-info/30',
    text: 'text-severity-info',
    dot: 'bg-severity-info',
  },
  online: {
    bg: 'bg-status-online/15 border-status-online/30',
    text: 'text-status-online',
    dot: 'bg-status-online',
  },
  offline: {
    bg: 'bg-status-offline/15 border-status-offline/30',
    text: 'text-status-offline',
    dot: 'bg-status-offline',
  },
  degraded: {
    bg: 'bg-status-degraded/15 border-status-degraded/30',
    text: 'text-status-degraded',
    dot: 'bg-status-degraded',
  },
};

export const GlassBadge: React.FC<GlassBadgeProps> = ({
  variant = 'default',
  dot = false,
  pulse = false,
  className,
  children,
  ...props
}) => {
  const style = BADGE_STYLES[variant];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-mono select-none border',
        style.bg,
        style.text,
        className
      )}
      {...props}
    >
      {dot && (
        <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', style.dot)} />
      )}
      {children}
    </span>
  );
};

