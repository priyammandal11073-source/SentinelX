import React from 'react';
import { EndpointStatus } from '../../types/endpoint';
import { LivePulse } from '../common/LivePulse';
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
      style: 'bg-status-online/15 text-status-online border-status-online/30',
      dot: 'bg-status-online',
    },
    DEGRADED: {
      label: 'Degraded',
      style: 'bg-severity-medium/15 text-severity-medium border-severity-medium/30',
      dot: 'bg-severity-medium',
    },
    OFFLINE: {
      label: 'Offline',
      style: 'bg-surface-elevated text-muted-foreground border-border',
      dot: 'bg-muted-foreground',
    },
    DISABLED: {
      label: 'Disabled',
      style: 'bg-severity-low/15 text-severity-low border-severity-low/30',
      dot: 'bg-severity-low',
    },
    REVOKED: {
      label: 'Revoked',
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
      {norm === 'ONLINE' ? (
        <LivePulse color="emerald" size="xs" />
      ) : norm === 'REVOKED' ? (
        <LivePulse color="red" size="xs" />
      ) : (
        <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', current.dot)} />
      )}
      {current.label}
    </span>
  );
};


