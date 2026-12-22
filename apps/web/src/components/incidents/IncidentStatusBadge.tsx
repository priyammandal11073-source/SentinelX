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
      style: 'bg-primary/15 text-primary border-[var(--line)]',
      dot: 'bg-primary',
      label: 'New',
    },
    OPEN: {
      style: 'bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC] border-[#4A111A]/30',
      dot: 'bg-[#4A111A] dark:bg-[#4A111A]',
      label: 'Open',
    },
    INVESTIGATING: {
      style: 'bg-severity-medium/15 text-severity-medium border-severity-medium/30',
      dot: 'bg-severity-medium',
      label: 'Investigating',
    },
    CONTAINED: {
      style: 'bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC] border-[#4A111A]/30',
      dot: 'bg-[#4A111A] dark:bg-[#4A111A]',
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

