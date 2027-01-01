import React from 'react';
import { LogSourceStatus } from '../../types/logSource';
import { cn } from '../../lib/utils';

interface LogSourceStatusBadgeProps {
  status: LogSourceStatus;
  className?: string;
  showDot?: boolean;
}

export const LogSourceStatusBadge: React.FC<LogSourceStatusBadgeProps> = ({
  status,
  className,
  showDot = true,
}) => {
  const config = {
    ACTIVE: {
      label: 'Active',
      containerClass:
        'bg-emerald-700/12 text-emerald-800 dark:bg-[#2BD48D]/15 dark:text-[#2BD48D] border-emerald-700/25 dark:border-[#2BD48D]/30 shadow-xs',
      dotClass: 'bg-emerald-600 dark:bg-[#2BD48D]',
      pingClass: 'bg-emerald-500 dark:bg-[#2BD48D]',
      showPing: true,
    },
    WARNING: {
      label: 'Warning',
      containerClass:
        'bg-amber-700/12 text-amber-800 dark:bg-[#F5B73B]/15 dark:text-[#F5B73B] border-amber-700/25 dark:border-[#F5B73B]/30 shadow-xs',
      dotClass: 'bg-amber-600 dark:bg-[#F5B73B]',
      pingClass: 'bg-amber-500 dark:bg-[#F5B73B]',
      showPing: false,
    },
    INACTIVE: {
      label: 'Inactive',
      containerClass:
        'bg-slate-700/10 text-slate-700 dark:bg-slate-400/12 dark:text-slate-300 border-slate-700/20 dark:border-slate-400/25 shadow-xs',
      dotClass: 'bg-slate-500 dark:bg-slate-400',
      pingClass: '',
      showPing: false,
    },
    ERROR: {
      label: 'Error',
      containerClass:
        'bg-[#790B13]/15 text-[#790B13] dark:bg-[#F2455A]/18 dark:text-[#FF8A98] border-[#790B13]/30 dark:border-[#F2455A]/35 shadow-xs',
      dotClass: 'bg-[#790B13] dark:bg-[#F2455A]',
      pingClass: 'bg-[#790B13] dark:bg-[#F2455A]',
      showPing: true,
    },
  }[status] || {
    label: status,
    containerClass: 'bg-slate-700/10 text-slate-700 dark:text-slate-300 border-slate-700/20 dark:border-slate-400/25',
    dotClass: 'bg-slate-500',
    pingClass: '',
    showPing: false,
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm text-[11px] font-mono font-medium border select-none transition-colors',
        config.containerClass,
        className
      )}
    >
      {showDot && (
        <span className={cn('inline-flex rounded-full h-1.5 w-1.5 shrink-0', config.dotClass)} />
      )}
      <span>{config.label}</span>
    </span>
  );
};
