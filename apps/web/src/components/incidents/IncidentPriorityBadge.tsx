import React from 'react';
import { IncidentPriority } from '../../types/incident';
import { cn } from '../../lib/utils';

interface IncidentPriorityBadgeProps {
  priority: IncidentPriority | string;
  className?: string;
  size?: 'sm' | 'md';
}

export const IncidentPriorityBadge: React.FC<IncidentPriorityBadgeProps> = ({
  priority,
  className,
  size = 'sm',
}) => {
  const norm = (priority || 'P3').toUpperCase() as IncidentPriority;

  const styleMap: Record<IncidentPriority, { bg: string; dot: string }> = {
    P1: {
      bg: 'bg-severity-critical/15 text-severity-critical border-severity-critical/30',
      dot: 'bg-severity-critical',
    },
    P2: {
      bg: 'bg-severity-high/15 text-severity-high border-severity-high/30',
      dot: 'bg-severity-high',
    },
    P3: {
      bg: 'bg-primary/15 text-primary border-primary/30',
      dot: 'bg-primary',
    },
    P4: {
      bg: 'bg-surface-elevated text-muted-foreground border-border',
      dot: 'bg-muted-foreground',
    },
  };

  const labelMap: Record<IncidentPriority, string> = {
    P1: 'P1 - Critical',
    P2: 'P2 - High',
    P3: 'P3 - Moderate',
    P4: 'P4 - Low',
  };

  const current = styleMap[norm] || styleMap.P3;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md font-mono font-medium border select-none',
        size === 'sm' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs',
        current.bg,
        className
      )}
      title={labelMap[norm] || norm}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', current.dot)} />
      {norm}
    </span>
  );
};

