import React from 'react';
import { AlertSeverity } from '../../types/alert';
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
      bg: 'bg-[#790B13] text-[#FFF0DC] dark:bg-[#F2455A]/20 dark:text-[#FF8A98] dark:ring-1 dark:ring-inset dark:ring-[#F2455A]/40',
      dot: 'bg-[#FFF0DC] dark:bg-[#F2455A]',
    },
    HIGH: {
      bg: 'bg-orange-700/12 text-orange-800 dark:bg-orange-500/18 dark:text-orange-300 dark:ring-1 dark:ring-inset dark:ring-orange-400/30',
      dot: 'bg-orange-700 dark:bg-orange-400',
    },
    MEDIUM: {
      bg: 'bg-amber-700/12 text-amber-800 dark:bg-[#F5B73B]/18 dark:text-[#F5B73B] dark:ring-1 dark:ring-inset dark:ring-[#F5B73B]/30',
      dot: 'bg-amber-700 dark:bg-[#F5B73B]',
    },
    LOW: {
      bg: 'bg-sky-700/12 text-sky-800 dark:bg-sky-500/18 dark:text-sky-300 dark:ring-1 dark:ring-inset dark:ring-sky-400/30',
      dot: 'bg-sky-700 dark:bg-sky-400',
    },
    INFORMATIONAL: {
      bg: 'bg-slate-700/10 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300 dark:ring-1 dark:ring-inset dark:ring-slate-400/25',
      dot: 'bg-slate-600 dark:bg-slate-400',
    },
  };

  const current = styleMap[norm] || styleMap.INFORMATIONAL;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md font-mono font-semibold border-0 select-none',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs',
        current.bg,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', current.dot)} />
      {norm}
    </span>
  );
};


