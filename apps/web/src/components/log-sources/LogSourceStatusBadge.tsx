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
        'bg-amber-500/15 text-amber-600 dark:text-[#F5B83D] border-amber-500/30 shadow-xs',
      dotClass: 'bg-amber-500',
      pingClass: 'bg-amber-400',
      showPing: false,
    },
    INACTIVE: {
      label: 'Inactive',
      containerClass:
        'bg-slate-500/10 text-[#646C7B] dark:text-[#A6AFBF] border-[#E4E2DC] dark:border-[#292E3A] shadow-xs',
      dotClass: 'bg-[#646C7B] dark:bg-[#A6AFBF]',
      pingClass: '',
      showPing: false,
    },
    ERROR: {
      label: 'Error',
      containerClass:
        'bg-rose-500/15 text-[#E52D20] dark:text-[#F04444] border-rose-500/30 shadow-xs',
      dotClass: 'bg-rose-500',
      pingClass: 'bg-rose-400',
      showPing: true,
    },
  }[status] || {
    label: status,
    containerClass: 'bg-slate-500/10 text-[#646C7B] border-[#E4E2DC] dark:border-[#292E3A]',
    dotClass: 'bg-slate-400',
    pingClass: '',
    showPing: false,
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono font-medium border select-none transition-colors',
        config.containerClass,
        className
      )}
    >
      {showDot && (
        <span className="relative flex h-1.5 w-1.5">
          {config.showPing && (
            <span
              className={cn(
                'animate-ping absolute inline-flex h-full w-full rounded-full opacity-75',
                config.pingClass
              )}
            />
          )}
          <span className={cn('relative inline-flex rounded-full h-1.5 w-1.5', config.dotClass)} />
        </span>
      )}
      <span>{config.label}</span>
    </span>
  );
};
