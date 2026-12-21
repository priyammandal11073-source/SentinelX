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
        'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 shadow-xs',
      dotClass: 'bg-emerald-500',
      pingClass: 'bg-emerald-400',
      showPing: true,
    },
    WARNING: {
      label: 'Warning',
      containerClass:
        'bg-amber-500/15 text-amber-600 dark:text-[#E8B45B] border-amber-500/30 shadow-xs',
      dotClass: 'bg-amber-500',
      pingClass: 'bg-amber-400',
      showPing: false,
    },
    INACTIVE: {
      label: 'Inactive',
      containerClass:
        'bg-slate-500/10 text-[#646C7B] dark:text-[#A1A8B1] border-[#E4E2DC] dark:border-[#2B3037] shadow-xs',
      dotClass: 'bg-[#646C7B] dark:bg-[#A1A8B1]',
      pingClass: '',
      showPing: false,
    },
    ERROR: {
      label: 'Error',
      containerClass:
        'bg-rose-500/15 text-[#E52D20] dark:text-[#F05A60] border-[var(--line)] shadow-xs',
      dotClass: 'bg-rose-500',
      pingClass: 'bg-rose-400',
      showPing: true,
    },
  }[status] || {
    label: status,
    containerClass: 'bg-slate-500/10 text-[#646C7B] border-[#E4E2DC] dark:border-[#2B3037]',
    dotClass: 'bg-slate-400',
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
