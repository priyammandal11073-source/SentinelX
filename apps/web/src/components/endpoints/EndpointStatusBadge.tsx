import React from 'react';
import { EndpointStatus } from '../../types/endpoint';
import { cn } from '../../lib/utils';

interface EndpointStatusBadgeProps {
  status: EndpointStatus | string;
  className?: string;
  size?: 'sm' | 'md';
}

export const EndpointStatusBadge: React.FC<EndpointStatusBadgeProps> = ({
  status,
  className,
  size = 'sm',
}) => {
  const norm = (status || 'OFFLINE').toUpperCase() as EndpointStatus;

  const styleMap: Record<EndpointStatus, { label: string; style: string; dot: string }> = {
    ONLINE: {
      label: 'Online',
      style: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      dot: 'bg-emerald-400',
    },
    DEGRADED: {
      label: 'Degraded',
      style: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      dot: 'bg-amber-400',
    },
    OFFLINE: {
      label: 'Offline',
      style: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
      dot: 'bg-zinc-400',
    },
    DISABLED: {
      label: 'Disabled',
      style: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
      dot: 'bg-orange-400',
    },
    REVOKED: {
      label: 'Revoked',
      style: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
      dot: 'bg-rose-400',
    },
  };

  const current = styleMap[norm] || {
    label: norm,
    style: 'bg-muted text-muted-foreground border-border',
    dot: 'bg-muted-foreground',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded font-mono font-medium border select-none',
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs',
        current.style,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', current.dot)} />
      {current.label}
    </span>
  );
};

