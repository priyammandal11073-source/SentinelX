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

  const styleMap: Record<IncidentStatus, { bg: string; text: string; border: string; label: string }> = {
    NEW: {
      bg: 'bg-primary/20 shadow-[0_0_12px_rgba(59,130,246,0.25)]',
      text: 'text-blue-600 dark:text-blue-300 font-bold',
      border: 'border-primary/40',
      label: 'New',
    },
    OPEN: {
      bg: 'bg-sky-500/18 dark:bg-sky-500/20 shadow-[0_0_12px_rgba(14,165,233,0.25)]',
      text: 'text-sky-600 dark:text-sky-400 font-bold',
      border: 'border-sky-500/40',
      label: 'Open',
    },
    INVESTIGATING: {
      bg: 'bg-amber-500/18 dark:bg-amber-500/20 shadow-[0_0_12px_rgba(245,158,11,0.25)]',
      text: 'text-amber-600 dark:text-amber-300 font-bold',
      border: 'border-amber-500/40',
      label: 'Investigating',
    },
    CONTAINED: {
      bg: 'bg-purple-500/18 dark:bg-purple-500/20 shadow-[0_0_12px_rgba(168,85,247,0.25)]',
      text: 'text-purple-600 dark:text-purple-300 font-bold',
      border: 'border-purple-500/40',
      label: 'Contained',
    },
    RESOLVED: {
      bg: 'bg-emerald-500/18 dark:bg-emerald-500/20 shadow-[0_0_12px_rgba(16,185,129,0.25)]',
      text: 'text-emerald-600 dark:text-emerald-400 font-bold',
      border: 'border-emerald-500/40',
      label: 'Resolved',
    },
    CLOSED: {
      bg: 'bg-zinc-500/18 dark:bg-zinc-500/20',
      text: 'text-slate-700 dark:text-zinc-300 font-bold',
      border: 'border-glass-border',
      label: 'Closed',
    },
  };

  const current = styleMap[norm] || styleMap.NEW;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-mono font-bold border backdrop-blur-md select-none',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        current.bg,
        current.text,
        current.border,
        className
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75" />
      {current.label}
    </span>
  );
};

