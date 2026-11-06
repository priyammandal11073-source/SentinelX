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
      bg: 'bg-primary/10',
      text: 'text-primary',
      border: 'border-primary/30',
      label: 'New',
    },
    OPEN: {
      bg: 'bg-sky-500/10',
      text: 'text-sky-400',
      border: 'border-sky-500/30',
      label: 'Open',
    },
    INVESTIGATING: {
      bg: 'bg-amber-500/10',
      text: 'text-amber-400',
      border: 'border-amber-500/30',
      label: 'Investigating',
    },
    CONTAINED: {
      bg: 'bg-purple-500/10',
      text: 'text-purple-400',
      border: 'border-purple-500/30',
      label: 'Contained',
    },
    RESOLVED: {
      bg: 'bg-emerald-500/10',
      text: 'text-emerald-400',
      border: 'border-emerald-500/30',
      label: 'Resolved',
    },
    CLOSED: {
      bg: 'bg-muted',
      text: 'text-muted-foreground',
      border: 'border-border',
      label: 'Closed',
    },
  };

  const current = styleMap[norm] || styleMap.NEW;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded font-mono font-medium border select-none',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        current.bg,
        current.text,
        current.border,
        className
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {current.label}
    </span>
  );
};

