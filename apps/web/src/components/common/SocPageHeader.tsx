import React from 'react';
import { cn } from '../../lib/utils';

export interface SocPageHeaderProps {
  eyebrow: React.ReactNode;
  title: React.ReactNode;
  description: React.ReactNode;
  statusBadge?: React.ReactNode;
  actions?: React.ReactNode;
  withDivider?: boolean;
  className?: string;
}

export const SocPageHeader: React.FC<SocPageHeaderProps> = ({
  eyebrow,
  title,
  description,
  statusBadge,
  actions,
  withDivider = false,
  className,
}) => {
  return (
    <div
      className={cn(
        'sx-page-header relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4',
        withDivider ? 'pb-4 sm:pb-5' : 'pb-1',
        className
      )}
    >
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="sx-page-header-eyebrow inline-flex items-center gap-2 text-[10.5px] font-mono font-semibold uppercase tracking-[0.11em] text-[#4A111A]/80 dark:text-[#FFF0DC]/[0.68]">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#790B13] ring-2 ring-[#FFF0DC] dark:ring-[rgba(121,11,19,0.42)] shadow-[0_0_0_1px_rgba(121,11,19,0.28)] dark:shadow-[0_0_10px_rgba(121,11,19,0.70)] shrink-0"
              aria-hidden="true"
            />
            <span
              className="h-[1.5px] w-4 rounded-full bg-gradient-to-r from-[#790B13] via-[rgba(121,11,19,0.45)] to-[#FFF0DC] dark:from-[#FFF0DC] dark:via-[#FFF0DC]/45 dark:to-transparent shrink-0"
              aria-hidden="true"
            />
            <span>{eyebrow}</span>
          </span>
          {statusBadge}
        </div>

        <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.025em] leading-tight text-foreground">
          {title}
        </h1>

        <p className="sx-page-header-desc text-[13px] leading-relaxed text-[#4A111A]/75 dark:text-[#FFF0DC]/60 max-w-2xl">
          {description}
        </p>
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start md:self-auto">
          {actions}
        </div>
      )}

      {withDivider && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-[#790B13] via-[rgba(74,17,26,0.22)] to-transparent dark:from-[#FFF0DC]/80 dark:via-[#FFF0DC]/28 dark:to-transparent shadow-[0_1px_0_rgba(255,240,220,0.92)] dark:shadow-none"
        />
      )}
    </div>
  );
};
