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

  const styleMap: Record<IncidentPriority, string> = {
    P1: 'bg-red-500/20 text-red-400 border-red-500/40 font-bold',
    P2: 'bg-amber-500/20 text-amber-400 border-amber-500/40 font-semibold',
    P3: 'bg-blue-500/20 text-blue-400 border-blue-500/40 font-medium',
    P4: 'bg-slate-500/20 text-slate-400 border-slate-500/40 font-normal',
  };

  const labelMap: Record<IncidentPriority, string> = {
    P1: 'P1 - Critical',
    P2: 'P2 - High',
    P3: 'P3 - Moderate',
    P4: 'P4 - Low',
  };

  const currentStyle = styleMap[norm] || styleMap.P3;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded font-mono uppercase tracking-wider border select-none',
        size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-xs',
        currentStyle,
        className
      )}
      title={labelMap[norm] || norm}
    >
      {norm}
    </span>
  );
};

