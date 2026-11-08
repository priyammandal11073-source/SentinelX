import React from 'react';
import { AlertStatus } from '../../types/alert';
import { cn } from '../../lib/utils';

interface StatusBadgeProps {
  status: AlertStatus | string;
  className?: string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  className,
  size = 'sm',
}) => {
  const norm = (status || 'NEW').toUpperCase() as AlertStatus;

  const styleMap: Record<string, { label: string; style: string; dot: string; pulse?: boolean }> = {
    NEW: {
      label: 'New',
      style: 'bg-primary/20 text-blue-600 dark:text-blue-300 border-primary/40 font-bold shadow-[0_0_12px_rgba(59,130,246,0.3)]',
      dot: 'bg-blue-500 dark:bg-blue-400',
      pulse: true,
    },
    ACKNOWLEDGED: {
      label: 'Acknowledged',
      style: 'bg-amber-500/18 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300 border-amber-500/40 font-bold shadow-[0_0_12px_rgba(245,158,11,0.25)]',
      dot: 'bg-amber-500 dark:bg-amber-400',
    },
    UNDER_INVESTIGATION: {
      label: 'Investigating',
      style: 'bg-purple-500/18 dark:bg-purple-500/20 text-purple-600 dark:text-purple-300 border-purple-500/40 font-bold shadow-[0_0_12px_rgba(168,85,247,0.25)]',
      dot: 'bg-purple-500 dark:bg-purple-400',
    },
    CONFIRMED_TRUE_POSITIVE: {
      label: 'True Positive',
      style: 'bg-rose-500/18 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 border-rose-500/40 font-bold shadow-[0_0_12px_rgba(244,63,94,0.3)]',
      dot: 'bg-rose-500 dark:bg-rose-400',
    },
    RESOLVED: {
      label: 'Resolved',
      style: 'bg-emerald-500/18 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-emerald-500/40 font-bold shadow-[0_0_12px_rgba(16,185,129,0.25)]',
      dot: 'bg-emerald-500 dark:bg-emerald-400',
    },
    CLOSED_FALSE_POSITIVE: {
      label: 'False Positive',
      style: 'bg-zinc-500/18 dark:bg-zinc-500/20 text-slate-700 dark:text-zinc-300 border-zinc-500/40 font-bold',
      dot: 'bg-zinc-500 dark:bg-zinc-400',
    },
    ESCALATED: {
      label: 'Escalated',
      style: 'bg-red-500/18 dark:bg-red-500/20 text-red-600 dark:text-red-400 border-red-500/40 font-bold shadow-[0_0_14px_rgba(239,68,68,0.35)]',
      dot: 'bg-red-500 dark:bg-red-400',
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


