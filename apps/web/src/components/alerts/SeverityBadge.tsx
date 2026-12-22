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
      bg: 'bg-[#790B13] text-[#FFF0DC] dark:bg-[rgba(121,11,19,0.48)] dark:text-[#FFF0DC]',
      dot: 'bg-[#FFF0DC]',
    },
    HIGH: {
      bg: 'bg-[rgba(121,11,19,0.12)] text-[#790B13] dark:bg-[rgba(74,17,26,0.45)] dark:text-[#FFF0DC]',
      dot: 'bg-[#790B13] dark:bg-[#FFF0DC]/[0.90]',
    },
    MEDIUM: {
      bg: 'bg-[rgba(74,17,26,0.10)] text-[#4A111A] dark:bg-[#FFF0DC]/[0.12] dark:text-[#FFF0DC]',
      dot: 'bg-[#4A111A] dark:bg-[#FFF0DC]/[0.75]',
    },
    LOW: {
      bg: 'bg-[#171416]/[0.06] text-[#171416] dark:bg-[#FFF0DC]/[0.07] dark:text-[#FFF0DC]/[0.85]',
      dot: 'bg-[#171416]/[0.65] dark:bg-[#FFF0DC]/[0.55]',
    },
    INFORMATIONAL: {
      bg: 'bg-[rgba(74,17,26,0.04)] text-[rgba(74,17,26,0.80)] dark:bg-[#FFF0DC]/[0.04] dark:text-[#FFF0DC]/[0.72]',
      dot: 'bg-[rgba(74,17,26,0.45)] dark:bg-[#FFF0DC]/[0.40]',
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


