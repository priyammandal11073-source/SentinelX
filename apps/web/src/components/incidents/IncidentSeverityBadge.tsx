import React from 'react';
import { IncidentSeverity } from '../../types/incident';
import { cn } from '../../lib/utils';

interface IncidentSeverityBadgeProps {
  severity: IncidentSeverity | string;
  className?: string;
  size?: 'sm' | 'md';
}

export const IncidentSeverityBadge: React.FC<IncidentSeverityBadgeProps> = ({
  severity,
  className,
  size = 'sm',
}) => {
  const norm = (severity || 'INFORMATIONAL').toUpperCase() as IncidentSeverity;

  const styleMap: Record<IncidentSeverity, { bg: string; dot: string }> = {
    CRITICAL: {
      bg: 'bg-severity-critical/15 text-severity-critical border-severity-critical/35 shadow-[0_0_12px_rgba(239,68,68,0.25)]',
      dot: 'bg-severity-critical',
    },
    HIGH: {
      bg: 'bg-severity-high/15 text-severity-high border-severity-high/35 shadow-[0_0_12px_rgba(249,115,22,0.2)]',
      dot: 'bg-severity-high',
    },
    MEDIUM: {
      bg: 'bg-severity-medium/15 text-severity-medium border-severity-medium/35 shadow-[0_0_12px_rgba(245,158,11,0.2)]',
      dot: 'bg-severity-medium',
    },
    LOW: {
      bg: 'bg-severity-low/15 text-severity-low border-severity-low/35',
      dot: 'bg-severity-low',
    },
    INFORMATIONAL: {
      bg: 'bg-severity-info/15 text-severity-info border-severity-info/35',
      dot: 'bg-severity-info',
    },
  };

  const current = styleMap[norm] || styleMap.INFORMATIONAL;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-mono font-bold uppercase tracking-wider border backdrop-blur-md select-none',
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs',
        current.bg,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', current.dot)} />
      {norm}
    </span>
  );
};

