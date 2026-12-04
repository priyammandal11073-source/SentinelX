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
        'relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4',
        withDivider ? 'border-b border-[var(--line)] pb-5 sm:pb-6' : 'pb-1',
        className
      )}
    >
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono font-medium text-muted-foreground">
            {eyebrow}
          </span>
          {statusBadge}
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          {title}
        </h1>

        <p className="text-xs sm:text-sm text-muted-foreground font-mono">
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
