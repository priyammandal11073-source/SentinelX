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
        'bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC] border-[#4A111A]/30 shadow-xs',
      dotClass: 'bg-[#4A111A]',
      pingClass: 'bg-[#4A111A]',
      showPing: true,
    },
    WARNING: {
      label: 'Warning',
      containerClass:
        'bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC] border-[#4A111A]/30 shadow-xs',
      dotClass: 'bg-[#4A111A]',
      pingClass: 'bg-[#4A111A]',
      showPing: false,
    },
    INACTIVE: {
      label: 'Inactive',
      containerClass:
        'bg-[#4A111A]/10 text-[#4A111A]/75 dark:text-[#FFF0DC]/70 border-[#4A111A]/20 dark:border-[#4A111A]/50 shadow-xs',
      dotClass: 'bg-[#4A111A] dark:bg-[#4A111A]',
      pingClass: '',
      showPing: false,
    },
    ERROR: {
      label: 'Error',
      containerClass:
        'bg-[#790B13]/15 text-[#790B13] dark:text-[#FFF0DC] border-[var(--line)] shadow-xs',
      dotClass: 'bg-[#790B13]',
      pingClass: 'bg-[#790B13]',
      showPing: true,
    },
  }[status] || {
    label: status,
    containerClass: 'bg-[#4A111A]/10 text-[#4A111A]/75 border-[#4A111A]/20 dark:border-[#4A111A]/50',
    dotClass: 'bg-[#4A111A]/35',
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
