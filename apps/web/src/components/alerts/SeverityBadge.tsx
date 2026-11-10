import React from 'react';
import { AlertSeverity } from '../../types/alert';
import { LivePulse } from '../common/LivePulse';
import { cn } from '../../lib/utils';

interface SeverityBadgeProps {
  severity: AlertSeverity | string;
  className?: string;
  size?: 'sm' | 'md';
}

export const SeverityBadge: React.FC<SeverityBadgeProps> = ({
  severity,
  className,
  size = 'sm',
}) => {
  const norm = (severity || 'INFORMATIONAL').toUpperCase() as AlertSeverity;

  const styleMap: Record<AlertSeverity, { bg: string; dot: string }> = {
    CRITICAL: {
      bg: 'bg-severity-critical/15 text-severity-critical border-severity-critical/30',
      dot: 'bg-severity-critical',
    },
    HIGH: {
      bg: 'bg-severity-high/15 text-severity-high border-severity-high/30',
      dot: 'bg-severity-high',
    },
    MEDIUM: {
      bg: 'bg-severity-medium/15 text-severity-medium border-severity-medium/30',
      dot: 'bg-severity-medium',
    },
    LOW: {
      bg: 'bg-severity-low/15 text-severity-low border-severity-low/30',
      dot: 'bg-severity-low',
    },
    INFORMATIONAL: {
      bg: 'bg-severity-info/15 text-severity-info border-severity-info/30',
      dot: 'bg-severity-info',
    },
  };

  const current = styleMap[norm] || styleMap.INFORMATIONAL;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md font-mono font-medium border select-none',
        size === 'sm' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs',
        current.bg,
        className
      )}
    >
      {norm === 'CRITICAL' ? (
        <LivePulse color="red" size="xs" />
      ) : (
        <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', current.dot)} />
      )}
      {norm}
    </span>
  );
};


