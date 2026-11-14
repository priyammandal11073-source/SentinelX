import React from 'react';
import { motion } from 'motion/react';
import { Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../../lib/utils';

export type TimeRange = '1h' | '6h' | '24h' | '7d' | '30d';

interface DashboardHeaderProps {
  timeRange: TimeRange;
  onTimeRangeChange: (range: TimeRange) => void;
  onCreateIncident: () => void;
  onOpenAuditLog?: () => void;
  isLoading?: boolean;
}

const TIME_RANGES: { label: string; value: TimeRange }[] = [
  { label: '1h', value: '1h' },
  { label: '6h', value: '6h' },
  { label: '24h', value: '24h' },
  { label: '7d', value: '7d' },
  { label: '30d', value: '30d' },
];

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  timeRange,
  onTimeRangeChange,
  onCreateIncident,
  isLoading,
}) => {
  const { user } = useAuth();

  // Extract logged-in analyst's name, formatting or mapping to 'Priyam' as required
  let analystFirstName = 'Priyam';
  if (user?.profile?.first_name && user.profile.first_name !== 'SentinelX') {
    analystFirstName = user.profile.first_name;
  } else if (user?.username) {
    if (user.username.toLowerCase().includes('priyam')) {
      analystFirstName = 'Priyam';
    } else if (user.username === 'admin') {
      analystFirstName = 'Priyam';
    } else {
      analystFirstName = user.username.charAt(0).toUpperCase() + user.username.slice(1);
    }
  }

  return (
    <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4 pb-1">
      {/* Left: Eyebrow + Heading + Subtitle */}
      <div className="space-y-1.5">
        {/* Eyebrow: Crisp rectangular box with slightly rounded edges */}
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-red-500/20 bg-red-500/10 text-[11px] font-mono font-semibold tracking-wider text-[#E52D20] dark:text-[#F04444] uppercase shadow-xs">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E52D20] dark:bg-[#F04444] opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#E52D20] dark:bg-[#F04444]" />
          </span>
          <span>SOC OVERVIEW</span>
        </div>

        {/* Heading: In Light mode: #181A20 + #E52D20; In Dark mode: #F4F5F8 + #F04444 */}
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#181A20] dark:text-[#F4F5F8]">
          Welcome back,{' '}
          <span className="text-[#E52D20] dark:text-[#F04444]">
            {analystFirstName}.
          </span>
        </h1>

        {/* Subtitle */}
        <p className="text-xs sm:text-sm text-[#4A5160] dark:text-[#D4DAE8] font-mono">
          Here&apos;s what&apos;s happening in your security environment.
        </p>
      </div>

      {/* Right: Rounded Rectangular time-range switcher + Quick Actions */}
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
        {/* Time-Range Rectangular Switcher with slightly rounded edges */}
        <div
          role="tablist"
          aria-label="Time range selector"
          className="relative flex items-center p-1 rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 backdrop-blur-md text-xs font-mono select-none shadow-xs"
        >
          {TIME_RANGES.map((r) => {
            const isActive = timeRange === r.value;
            return (
              <motion.button
                key={r.value}
                role="tab"
                aria-selected={isActive}
                disabled={isLoading}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => onTimeRangeChange(r.value)}
                className={cn(
                  'relative z-10 px-3 py-1 text-xs font-medium rounded-md transition-colors duration-150 focus:outline-none cursor-pointer',
                  isActive
                    ? 'text-[#E52D20] dark:text-white font-semibold'
                    : 'text-[#4A5160] dark:text-[#D4DAE8] hover:text-[#181A20] dark:hover:text-[#F4F5F8]'
                )}
              >
                {/* Sliding indicator with spring physics */}
                {isActive && (
                  <motion.div
                    layoutId="timerange-active-indicator"
                    className="absolute inset-0 rounded-md bg-[#FFF0ED] dark:bg-[#F04444] border border-[#E52D20]/25 dark:border-transparent shadow-xs -z-10"
                    transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                  />
                )}
                {r.label}
              </motion.button>
            );
          })}
        </div>

        {/* Create Incident Button: Rectangular with slightly rounded edges */}
        <motion.button
          whileHover={{ scale: 1.03, y: -1 }}
          whileTap={{ scale: 0.95, y: 1 }}
          onClick={onCreateIncident}
          className="group relative overflow-hidden h-8 sm:h-9 px-3.5 sm:px-4 rounded-lg bg-[#E52D20] dark:bg-[#F04444] hover:bg-[#d4271a] dark:hover:bg-[#dc3838] text-white text-xs font-semibold flex items-center gap-2 shadow-sm transition-colors duration-150 cursor-pointer"
        >
          {/* Subtle sliding light sweep on hover */}
          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
          <Plus className="w-3.5 h-3.5 transition-transform duration-200 group-hover:rotate-90 group-hover:scale-110 shrink-0" />
          <span className="transition-transform duration-150 group-hover:translate-x-0.5">New Incident</span>
        </motion.button>
      </div>
    </div>
  );
};
