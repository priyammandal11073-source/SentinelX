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
        withDivider ? 'border-b border-[var(--line)] dark:border-[#443438] pb-5 sm:pb-6' : 'pb-1',
        className
      )}
    >
      <div className="space-y-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="sx-page-header-eyebrow inline-flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--red)] shrink-0" aria-hidden="true" />
            <span>{eyebrow}</span>
          </span>
          {statusBadge}
        </div>

        <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-foreground">
          {title}
        </h1>

        <p className="sx-page-header-desc text-xs sm:text-sm text-muted-foreground">
          {description}
        </p>
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start md:self-auto">
          {actions}
        </div>
      )}
    </div>
  );
};
