import React from 'react';
import { motion } from 'motion/react';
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
  iconColor = 'text-slate-600 dark:text-slate-300',
  badge,
  trend,
  subtitle,
  onClick,
  className,
}) => {
  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      onClick={onClick}
      className={cn(
        'glass-card relative flex flex-col justify-between overflow-hidden group',
        onClick && 'cursor-pointer hover:border-slate-300 dark:hover:border-white/20',
        className
      )}
    >
      {/* Top Header Row: Icon Badge & Optional Status/Category Badge */}
      <div className="flex items-center justify-between">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-100 dark:bg-white/5 border border-slate-200/60 dark:border-white/10 shadow-xs group-hover:scale-105 transition-transform">
          <Icon className={cn('w-4 h-4', iconColor)} />
        </div>

        {badge && (
          <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded-md border border-slate-200/80 dark:border-white/10 bg-slate-100/80 dark:bg-white/5 text-slate-600 dark:text-slate-300">
            {badge}
          </span>
        )}
      </div>

      {/* Metric Middle Value & Title */}
      <div className="mt-4 space-y-1">
        <div className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground font-mono">
          {value}
        </div>
        <div className="text-xs font-semibold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">
          {title}
        </div>
      </div>

      {/* Bottom Metadata & Trend Delta Line */}
      <div className="mt-3 pt-3 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-xs font-mono">
        {trend && (
          <div
            className={cn(
              'flex items-center gap-1 font-medium',
              trend.isNeutral
                ? 'text-slate-500 dark:text-zinc-400'
                : trend.isPositive
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            )}
          >
            {trend.isPositive ? (
              <ArrowUpRight className="w-3.5 h-3.5" />
            ) : trend.isNeutral ? null : (
              <ArrowDownRight className="w-3.5 h-3.5" />
            )}
            <span>{trend.value}</span>
          </div>
        )}

        {subtitle && (
          <span className="text-[11px] text-slate-500 dark:text-zinc-400 truncate ml-auto">
            {subtitle}
          </span>
        )}
      </div>
    </motion.div>
  );
};
