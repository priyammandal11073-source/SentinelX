import React from 'react';
import { AlertStatus } from '../../types/alert';
import { LivePulse } from '../common/LivePulse';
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

  const styleMap: Record<string, { label: string; style: string; dot: string }> = {
    NEW: {
      label: 'New',
      style: 'bg-primary/15 text-primary border-primary/30',
      dot: 'bg-primary',
    },
    ACKNOWLEDGED: {
      label: 'Acknowledged',
      style: 'bg-severity-medium/15 text-severity-medium border-severity-medium/30',
      dot: 'bg-severity-medium',
    },
    UNDER_INVESTIGATION: {
      label: 'Investigating',
      style: 'bg-primary/15 text-primary border-primary/30',
      dot: 'bg-primary',
    },
    CONFIRMED_TRUE_POSITIVE: {
      label: 'True Positive',
      style: 'bg-severity-critical/15 text-severity-critical border-severity-critical/30',
      dot: 'bg-severity-critical',
    },
    RESOLVED: {
      label: 'Resolved',
      style: 'bg-status-online/15 text-status-online border-status-online/30',
      dot: 'bg-status-online',
    },
    CLOSED_FALSE_POSITIVE: {
      label: 'False Positive',
      style: 'bg-surface-elevated text-muted-foreground border-border',
      dot: 'bg-muted-foreground',
    },
    ESCALATED: {
      label: 'Escalated',
      style: 'bg-severity-critical/15 text-severity-critical border-severity-critical/30',
      dot: 'bg-severity-critical',
    },
  };

  const current = styleMap[norm] || {
    label: norm,
    style: 'bg-surface-elevated text-muted-foreground border-border',
    dot: 'bg-muted-foreground',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md font-mono font-medium border select-none',
        size === 'sm' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs',
        current.style,
        className
      )}
    >
      {norm === 'NEW' ? (
        <LivePulse color="blue" size="xs" />
      ) : norm === 'ESCALATED' ? (
        <LivePulse color="red" size="xs" />
      ) : (
        <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', current.dot)} />
      )}
      {current.label}
    </span>
  );
};


