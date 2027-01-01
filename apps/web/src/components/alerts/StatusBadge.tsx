import React from 'react';
import { AlertStatus } from '../../types/alert';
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
      style: 'bg-sky-700/12 text-sky-800 dark:bg-sky-500/18 dark:text-sky-300',
      dot: 'bg-sky-700 dark:bg-sky-400',
    },
    ACKNOWLEDGED: {
      label: 'Acknowledged',
      style: 'bg-indigo-700/12 text-indigo-800 dark:bg-indigo-500/18 dark:text-indigo-300',
      dot: 'bg-indigo-700 dark:bg-indigo-400',
    },
    UNDER_INVESTIGATION: {
      label: 'Investigating',
      style: 'bg-amber-700/12 text-amber-800 dark:bg-[#F5B73B]/18 dark:text-[#F5B73B]',
      dot: 'bg-amber-700 dark:bg-[#F5B73B]',
    },
    CONFIRMED_TRUE_POSITIVE: {
      label: 'True Positive',
      style: 'bg-[#790B13]/14 text-[#790B13] dark:bg-[#F2455A]/20 dark:text-[#FF8A98]',
      dot: 'bg-[#790B13] dark:bg-[#F2455A]',
    },
    RESOLVED: {
      label: 'Resolved',
      style: 'bg-emerald-700/12 text-emerald-800 dark:bg-[#2BD48D]/18 dark:text-[#2BD48D]',
      dot: 'bg-emerald-700 dark:bg-[#2BD48D]',
    },
    CLOSED_FALSE_POSITIVE: {
      label: 'False Positive',
      style: 'bg-slate-700/10 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300',
      dot: 'bg-slate-600 dark:bg-slate-400',
    },
    ESCALATED: {
      label: 'Escalated',
      style: 'bg-[#790B13] text-[#FFF0DC] dark:bg-[#F2455A]/25 dark:text-[#FF8A98]',
      dot: 'bg-[#FFF0DC] dark:bg-[#F2455A]',
    },
  };

  const current = styleMap[norm] || {
    label: norm,
    style: 'bg-[#171416]/[0.05] text-[rgba(74,17,26,0.80)] dark:bg-[#FFF0DC]/[0.06] dark:text-[#FFF0DC]/[0.75]',
    dot: 'bg-[rgba(74,17,26,0.50)] dark:bg-[#FFF0DC]/[0.50]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md font-mono font-medium border-0 select-none',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs',
        current.style,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', current.dot)} />
      {current.label}
    </span>
  );
};


