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
    P1: 'bg-red-500/18 dark:bg-red-500/20 text-red-600 dark:text-red-400 border-red-500/40 font-bold shadow-[0_0_14px_rgba(239,68,68,0.35)]',
    P2: 'bg-amber-500/18 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300 border-amber-500/40 font-bold shadow-[0_0_12px_rgba(245,158,11,0.25)]',
    P3: 'bg-blue-500/18 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 border-blue-500/40 font-bold shadow-[0_0_12px_rgba(59,130,246,0.25)]',
    P4: 'bg-slate-500/18 dark:bg-slate-500/20 text-slate-700 dark:text-slate-300 border-slate-500/40 font-bold',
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
        'inline-flex items-center gap-1 rounded-full font-mono uppercase tracking-wider border backdrop-blur-md select-none',
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs',
        currentStyle,
        className
      )}
      title={labelMap[norm] || norm}
    >
      {norm}
    </span>
  );
};

