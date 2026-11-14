import React from 'react';
import { motion } from 'motion/react';
import {
  LayoutDashboard,
  AlertTriangle,
  ShieldAlert,
  Server,
  MoreHorizontal,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useReducedMotionPreference } from '../../lib/motion';

export interface MobileBottomNavProps {
  activeModule: string;
  onNavigate: (moduleId: string) => void;
  onOpenMore: () => void;
  isMoreOpen?: boolean;
  openAlertsCount?: number;
  activeIncidentsCount?: number;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeModule,
  onNavigate,
  onOpenMore,
  isMoreOpen = false,
  openAlertsCount = 3,
  activeIncidentsCount = 1,
}) => {
  const isReduced = useReducedMotionPreference();

  const navItems = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      badge: undefined,
    },
    {
      id: 'alerts',
      label: 'Alerts',
      icon: AlertTriangle,
      badge: openAlertsCount > 0 ? openAlertsCount : undefined,
    },
    {
      id: 'incidents',
      label: 'Incidents',
      icon: ShieldAlert,
      badge: activeIncidentsCount > 0 ? activeIncidentsCount : undefined,
    },
    {
      id: 'endpoints',
      label: 'Endpoints',
      icon: Server,
      badge: undefined,
    },
  ];

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className={cn(
        'md:hidden fixed bottom-0 inset-x-0 z-40 pb-safe select-none transition-colors duration-200',
        'bg-[#FFFFFF]/95 dark:bg-[#090A0F]/95 backdrop-blur-2xl',
        'border-t border-[#E4E2DC] dark:border-[#292E3A]',
        'shadow-[0_-4px_20px_rgba(0,0,0,0.06)] dark:shadow-[0_-8px_32px_rgba(0,0,0,0.6)]'
      )}
    >
      <div className="flex items-center justify-around h-16 px-1 max-w-lg mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeModule === item.id && !isMoreOpen;

          return (
            <motion.button
              key={item.id}
              whileTap={isReduced ? {} : { scale: 0.92 }}
              onClick={() => onNavigate(item.id)}
              className={cn(
                'relative flex flex-col items-center justify-center flex-1 min-w-[44px] min-h-[44px] py-1 px-1 rounded-xl transition-all duration-150',
                isActive
                  ? 'text-[#E52D20] dark:text-[#F04444]'
                  : 'text-[#646C7B] dark:text-[#A6AFBF] hover:text-[#20232B] dark:hover:text-[#F4F5F8]'
              )}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
            >
              <div className="relative flex items-center justify-center">
                <Icon
                  className={cn(
                    'w-5 h-5 transition-transform duration-150',
                    isActive && 'scale-110'
                  )}
                />

                {/* Live Badge Indicator */}
                {item.badge !== undefined && (
                  <span
                    className={cn(
                      'absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-mono font-bold flex items-center justify-center',
                      'bg-[#E52D20] text-white dark:bg-[#F04444]',
                      'shadow-xs ring-2 ring-white dark:ring-[#090A0F]'
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </div>

              <span
                className={cn(
                  'text-[10px] font-medium tracking-tight mt-1 truncate max-w-[64px]',
                  isActive ? 'font-semibold text-[#E52D20] dark:text-[#F04444]' : 'text-[#646C7B] dark:text-[#A6AFBF]'
                )}
              >
                {item.label}
              </span>

              {/* Active Indicator Bar */}
              {isActive && (
                <motion.div
                  layoutId="mobile-nav-active-pill"
                  className="absolute bottom-1 w-6 h-0.5 rounded-full bg-[#E52D20] dark:bg-[#F04444]"
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                />
              )}
            </motion.button>
          );
        })}

        {/* More Button */}
        <motion.button
          whileTap={isReduced ? {} : { scale: 0.92 }}
          onClick={onOpenMore}
          className={cn(
            'relative flex flex-col items-center justify-center flex-1 min-w-[44px] min-h-[44px] py-1 px-1 rounded-xl transition-all duration-150',
            isMoreOpen
              ? 'text-[#E52D20] dark:text-[#F04444]'
              : 'text-[#646C7B] dark:text-[#A6AFBF] hover:text-[#20232B] dark:hover:text-[#F4F5F8]'
          )}
          aria-label="More navigation options"
          aria-expanded={isMoreOpen}
        >
          <div className="relative flex items-center justify-center">
            <MoreHorizontal
              className={cn(
                'w-5 h-5 transition-transform duration-150',
                isMoreOpen && 'scale-110'
              )}
            />
          </div>

          <span
            className={cn(
              'text-[10px] font-medium tracking-tight mt-1 truncate max-w-[64px]',
              isMoreOpen ? 'font-semibold text-[#E52D20] dark:text-[#F04444]' : 'text-[#646C7B] dark:text-[#A6AFBF]'
            )}
          >
            More
          </span>

          {isMoreOpen && (
            <motion.div
              layoutId="mobile-nav-active-pill"
              className="absolute bottom-1 w-6 h-0.5 rounded-full bg-[#E52D20] dark:bg-[#F04444]"
              transition={{ type: 'spring', stiffness: 500, damping: 35 }}
            />
          )}
        </motion.button>
      </div>
    </nav>
  );
};
