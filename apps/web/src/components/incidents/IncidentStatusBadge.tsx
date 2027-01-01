import React from 'react';
import { IncidentStatus } from '../../types/incident';
import { cn } from '../../lib/utils';

interface IncidentStatusBadgeProps {
  status: IncidentStatus | string;
  className?: string;
  size?: 'sm' | 'md';
}

export const IncidentStatusBadge: React.FC<IncidentStatusBadgeProps> = ({
  status,
  className,
  size = 'sm',
}) => {
  const norm = (status || 'NEW').toUpperCase() as IncidentStatus;

  const styleMap: Record<IncidentStatus, { style: string; dot: string; label: string }> = {
    NEW: {
      style: 'bg-sky-700/12 text-sky-800 dark:bg-sky-500/18 dark:text-sky-300 border-sky-700/25 dark:border-sky-400/30',
      dot: 'bg-sky-600 dark:bg-sky-400',
      label: 'New',
    },
    OPEN: {
      style: 'bg-orange-700/12 text-orange-800 dark:bg-orange-500/18 dark:text-orange-300 border-orange-700/25 dark:border-orange-400/30',
      dot: 'bg-orange-600 dark:bg-orange-400',
      label: 'Open',
    },
    INVESTIGATING: {
      style: 'bg-severity-medium/15 text-severity-medium border-severity-medium/30',
      dot: 'bg-severity-medium',
      label: 'Investigating',
    },
    CONTAINED: {
      style: 'bg-indigo-700/12 text-indigo-800 dark:bg-indigo-500/18 dark:text-indigo-300 border-indigo-700/25 dark:border-indigo-400/30',
      dot: 'bg-indigo-600 dark:bg-indigo-400',
      label: 'Contained',
    },
    RESOLVED: {
      style: 'bg-status-online/15 text-status-online border-status-online/30',
      dot: 'bg-status-online',
      label: 'Resolved',
    },
    CLOSED: {
      style: 'bg-surface-elevated text-muted-foreground border-border',
      dot: 'bg-muted-foreground',
      label: 'Closed',
    },
  };

  const current = styleMap[norm] || styleMap.NEW;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm font-mono font-medium border select-none',
        size === 'sm' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs',
        current.style,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', current.dot)} />
      {current.label}
    </span>
  );
};

