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

  const styleMap: Record<EndpointStatus, { label: string; style: string; dot: string; pulse?: boolean }> = {
    ONLINE: {
      label: 'Online',
      style: 'bg-emerald-500/18 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-emerald-500/40 font-bold shadow-[0_0_12px_rgba(16,185,129,0.25)]',
      dot: 'bg-emerald-500 dark:bg-emerald-400',
      pulse: true,
    },
    DEGRADED: {
      label: 'Degraded',
      style: 'bg-amber-500/18 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300 border-amber-500/40 font-bold shadow-[0_0_12px_rgba(245,158,11,0.25)]',
      dot: 'bg-amber-500 dark:bg-amber-400',
      pulse: true,
    },
    OFFLINE: {
      label: 'Offline',
      style: 'bg-zinc-500/18 dark:bg-zinc-500/20 text-slate-700 dark:text-zinc-300 border-zinc-500/40 font-bold',
      dot: 'bg-zinc-500 dark:bg-zinc-400',
    },
    DISABLED: {
      label: 'Disabled',
      style: 'bg-orange-500/18 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 border-orange-500/40 font-bold shadow-[0_0_12px_rgba(249,115,22,0.25)]',
      dot: 'bg-orange-500 dark:bg-orange-400',
    },
    REVOKED: {
      label: 'Revoked',
      style: 'bg-rose-500/18 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 border-rose-500/40 font-bold shadow-[0_0_12px_rgba(244,63,94,0.3)]',
      dot: 'bg-rose-500 dark:bg-rose-400',
    },
  };

  const current = styleMap[norm] || {
    label: norm,
    style: 'bg-muted/60 text-muted-foreground border-glass-border',
    dot: 'bg-muted-foreground',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-mono font-bold border backdrop-blur-md select-none',
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs',
        current.style,
        className
      )}
    >
      <span className="relative flex h-1.5 w-1.5">
        {current.pulse && (
          <span
            className={cn(
              'animate-ping absolute inline-flex h-full w-full rounded-full opacity-75',
              current.dot
            )}
          />
        )}
        <span className={cn('relative inline-flex rounded-full h-1.5 w-1.5', current.dot)} />
      </span>
      {current.label}
    </span>
  );
};


