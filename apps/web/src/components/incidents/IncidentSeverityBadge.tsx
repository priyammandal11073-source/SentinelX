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

  const styleMap: Record<IncidentSeverity, string> = {
    CRITICAL: 'bg-severity-critical/15 text-severity-critical border-severity-critical/30',
    HIGH: 'bg-severity-high/15 text-severity-high border-severity-high/30',
    MEDIUM: 'bg-severity-medium/15 text-severity-medium border-severity-medium/30',
    LOW: 'bg-severity-low/15 text-severity-low border-severity-low/30',
    INFORMATIONAL: 'bg-severity-info/15 text-severity-info border-severity-info/30',
  };

  const currentStyle = styleMap[norm] || styleMap.INFORMATIONAL;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded font-mono font-semibold uppercase tracking-wider border select-none',
        size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-xs',
        currentStyle,
        className
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {norm}
    </span>
  );
};

