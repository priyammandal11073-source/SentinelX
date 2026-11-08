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

  const styleMap: Record<string, { label: string; style: string }> = {
    NEW: {
      label: 'New',
      style: 'bg-primary/15 text-primary border-primary/30',
    },
    ACKNOWLEDGED: {
      label: 'Acknowledged',
      style: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    },
    UNDER_INVESTIGATION: {
      label: 'Investigating',
      style: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
    },
    CONFIRMED_TRUE_POSITIVE: {
      label: 'True Positive',
      style: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    },
    RESOLVED: {
      label: 'Resolved',
      style: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    },
    CLOSED_FALSE_POSITIVE: {
      label: 'False Positive',
      style: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
    },
    ESCALATED: {
      label: 'Escalated',
      style: 'bg-red-600/20 text-red-300 border-red-500/40',
    },
  };

  const current = styleMap[norm] || { label: norm, style: 'bg-muted text-muted-foreground border-border' };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded font-mono font-medium border select-none',
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs',
        current.style,
        className
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75" />
      {current.label}
    </span>
  );
};

