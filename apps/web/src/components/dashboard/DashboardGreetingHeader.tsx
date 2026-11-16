import React from 'react';
import { motion } from 'motion/react';
import { Clock, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface DashboardGreetingHeaderProps {
  onlineEndpoints: number;
  activeAlerts: number;
  onOpenAuditLog: () => void;
  onCreateIncident: () => void;
}

export const DashboardGreetingHeader: React.FC<DashboardGreetingHeaderProps> = ({
  onlineEndpoints,
  activeAlerts,
  onOpenAuditLog,
  onCreateIncident,
}) => {
  const { user } = useAuth();

  // Dynamic time-of-day greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const displayName =
    user?.profile?.first_name ||
    user?.username ||
    'Security Analyst';

  const dateString = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
      {/* Left: Dynamic Greeting + Operational Context Subtitle */}
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
          {getGreeting()}, <span className="text-sky-600 dark:text-sky-400">{displayName}</span>
        </h1>
        <p className="text-xs font-mono text-slate-500 dark:text-zinc-400 flex flex-wrap items-center gap-1.5">
          <span>{dateString}</span>
          <span className="text-slate-300 dark:text-zinc-600">&bull;</span>
          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
            {onlineEndpoints} monitored endpoints online
          </span>
          <span className="text-slate-300 dark:text-zinc-600">&bull;</span>
          <span className="text-amber-600 dark:text-amber-400 font-medium">
            {activeAlerts} unacknowledged priority alerts
          </span>
        </p>
      </div>

      {/* Right: Quick Action Pill Buttons */}
      <div className="flex items-center gap-2.5 shrink-0">
        <motion.button
          whileHover={{ scale: 1.03, y: -1 }}
          whileTap={{ scale: 0.95, y: 1 }}
          onClick={onOpenAuditLog}
          className="group relative overflow-hidden h-9 px-4 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-zinc-800/80 hover:bg-white dark:hover:bg-zinc-700 text-xs font-medium text-foreground flex items-center gap-2 transition-colors shadow-xs backdrop-blur-md cursor-pointer"
        >
          {/* Subtle sliding light sweep on hover */}
          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
          <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-400 transition-transform duration-200 group-hover:rotate-45" />
          <span>Activity Log</span>
        </motion.button>

        <motion.button
          whileHover={{ scale: 1.03, y: -1 }}
          whileTap={{ scale: 0.95, y: 1 }}
          onClick={onCreateIncident}
          className="group relative overflow-hidden h-9 px-4 rounded-xl bg-slate-950 text-white dark:bg-sky-500 dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-sky-400 text-xs font-semibold flex items-center gap-1.5 shadow-md cursor-pointer"
        >
          {/* Subtle sliding light sweep on hover */}
          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
          <Plus className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90 group-hover:scale-110" />
          <span>Create Incident</span>
        </motion.button>
      </div>
    </div>
  );
};
