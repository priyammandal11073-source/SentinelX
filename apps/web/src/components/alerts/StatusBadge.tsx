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
      style: 'bg-[#171416] text-[#FFF0DC] dark:bg-[#FFF0DC] dark:text-[#0B090A]',
      dot: 'bg-[#FFF0DC] dark:bg-[#790B13]',
    },
    ACKNOWLEDGED: {
      label: 'Acknowledged',
      style: 'bg-[rgba(74,17,26,0.08)] text-[#4A111A] dark:bg-[#FFF0DC]/[0.10] dark:text-[#FFF0DC]',
      dot: 'bg-[#4A111A] dark:bg-[#FFF0DC]/[0.75]',
    },
    UNDER_INVESTIGATION: {
      label: 'Investigating',
      style: 'bg-[rgba(74,17,26,0.08)] text-[#4A111A] dark:bg-[#FFF0DC]/[0.11] dark:text-[#FFF0DC]',
      dot: 'bg-[#790B13] dark:bg-[#FFF0DC]',
    },
    CONFIRMED_TRUE_POSITIVE: {
      label: 'True Positive',
      style: 'bg-[rgba(121,11,19,0.12)] text-[#790B13] dark:bg-[rgba(121,11,19,0.38)] dark:text-[#FFF0DC]',
      dot: 'bg-[#790B13] dark:bg-[#FFF0DC]',
    },
    RESOLVED: {
      label: 'Resolved',
      style: 'bg-[#171416]/[0.05] text-[rgba(74,17,26,0.85)] dark:bg-[#FFF0DC]/[0.06] dark:text-[#FFF0DC]/[0.75]',
      dot: 'bg-[rgba(74,17,26,0.55)] dark:bg-[#FFF0DC]/[0.50]',
    },
    CLOSED_FALSE_POSITIVE: {
      label: 'False Positive',
      style: 'bg-[#171416]/[0.04] text-[rgba(74,17,26,0.75)] dark:bg-[#FFF0DC]/[0.05] dark:text-[#FFF0DC]/[0.68]',
      dot: 'bg-[rgba(74,17,26,0.40)] dark:bg-[#FFF0DC]/[0.40]',
    },
    ESCALATED: {
      label: 'Escalated',
      style: 'bg-[#790B13] text-[#FFF0DC] dark:bg-[rgba(121,11,19,0.48)] dark:text-[#FFF0DC]',
      dot: 'bg-[#FFF0DC]',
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


