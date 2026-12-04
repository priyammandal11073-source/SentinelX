import React from 'react';
import { LucideIcon, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface StatsCardProps {
  title: string;
  value: React.ReactNode;
  icon: LucideIcon;
  iconColor?: string;
  badge?: string;
  trend?: {
    value: string;
    isPositive?: boolean;
    isNeutral?: boolean;
  };
  subtitle?: string;
  onClick?: () => void;
  className?: string;
}

export const StatsCard: React.FC<StatsCardProps> = ({
  title,
  value,
  icon: Icon,
  iconColor = 'text-muted-foreground',
  badge,
  trend,
  subtitle,
  onClick,
  className,
}) => {
  return (
    <div
      data-lg-surface="true"
      onClick={onClick}
      className={cn(
        'soc-card rounded-2xl bg-[var(--card)] p-5 relative flex flex-col justify-between transition-[background-color,box-shadow,transform] duration-[110ms] ease-[cubic-bezier(0.23,1,0.32,1)]',
        onClick && 'cursor-pointer hover:bg-[var(--card-elevated)] active:scale-[0.985] active:duration-[160ms]',
        className
      )}
    >
      {/* Top Header Row: Icon & Optional Status Badge */}
      <div className="flex items-center justify-between">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--card-subtle)]">
          <Icon className={cn('w-[18px] h-[18px]', iconColor)} strokeWidth={1.75} />
        </div>

        {badge && (
          <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded-lg bg-[var(--card-subtle)] text-muted-foreground">
            {badge}
          </span>
        )}
      </div>

      {/* Metric Middle Value & Title */}
      <div className="mt-4 space-y-1">
        <div className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-mono tabular-nums">
          {value}
        </div>
        <div className="text-xs font-medium text-muted-foreground">
          {title}
        </div>
      </div>

      {/* Bottom Metadata & Trend Delta Line */}
      <div className="mt-3 pt-3 border-t border-[var(--line)] flex items-center justify-between text-xs font-mono">
        {trend && (
          <div
            className={cn(
              'flex items-center gap-1 font-medium',
              trend.isNeutral
                ? 'text-muted-foreground'
                : trend.isPositive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
            )}
          >
            {trend.isPositive ? (
              <ArrowUpRight className="w-4 h-4" strokeWidth={1.75} />
            ) : trend.isNeutral ? null : (
              <ArrowDownRight className="w-4 h-4" strokeWidth={1.75} />
            )}
            <span>{trend.value}</span>
          </div>
        )}

        {subtitle && (
          <span className="text-[11px] text-muted-foreground truncate ml-auto">
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
};
