import React from 'react';
import {
  Search,
  Bell,
  Sun,
  Moon,
  User as UserIcon,
  LogOut,
} from 'lucide-react';
import { NAV_ITEMS, NAV_SECTIONS } from './Sidebar';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../../lib/utils';

interface TopBarProps {
  activeModule: string;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenSearch?: () => void;
  onToggleNotifications?: () => void;
  isNotificationsOpen?: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeModule,
  theme,
  onToggleTheme,
  onOpenSearch,
  onToggleNotifications,
  isNotificationsOpen,
}) => {
  const { user, logout } = useAuth();
  const currentSection = NAV_SECTIONS.find((s) => s.items.some((i) => i.id === activeModule));
  const currentItem =
    currentSection?.items.find((i) => i.id === activeModule) ||
    NAV_ITEMS.find((item) => item.id === activeModule);
  const ModuleIcon = currentItem?.icon;
  const isMac = typeof window !== 'undefined' && navigator.platform.toUpperCase().indexOf('MAC') >= 0;
  const initial = user?.profile?.first_name?.[0] || user?.username?.[0] || 'A';

  return (
    <header className="flex h-14 items-center justify-between px-4 sm:px-6 border-b glass-topbar z-20 select-none gap-4">
      {/* 1. View Context & Breadcrumb */}
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400/80">
          {currentSection?.title || 'SentinelX'}
        </span>
        <span className="text-slate-400 dark:text-slate-600 font-semibold text-xs">/</span>

        {/* Active Module Capsule */}
        <div
          className={cn(
            'flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold transition-all duration-150',
            // Light mode
            'bg-blue-500/10 text-blue-900 border border-blue-500/30',
            // Dark mode
            'dark:bg-blue-500/15 dark:text-white dark:border-blue-400/40',
            // Specular rim & subtle glow
            'shadow-[0_2px_12px_-2px_rgba(59,130,246,0.25),inset_0_1px_1px_rgba(255,255,255,0.4)] dark:shadow-[0_2px_14px_-2px_rgba(59,130,246,0.35),inset_0_1px_1px_rgba(255,255,255,0.15)]',
            'backdrop-blur-md'
          )}
        >
          {ModuleIcon && (
            <ModuleIcon className="h-3.5 w-3.5 text-blue-600 dark:text-blue-300 drop-shadow-[0_0_6px_rgba(59,130,246,0.5)] shrink-0" />
          )}
          <span className="tracking-tight">{currentItem?.label || 'Overview'}</span>
        </div>
      </div>

      {/* 2. Apple Spotlight Search Trigger */}
      <div className="flex-1 flex justify-center max-w-lg mx-2">
        <button
          onClick={onOpenSearch}
          className={cn(
            'group relative flex w-full items-center justify-between gap-3 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all duration-150 select-none cursor-pointer',
            // Light theme
            'bg-black/[0.03] hover:bg-black/[0.06] text-slate-600 hover:text-slate-900 border border-black/[0.06] hover:border-black/[0.12]',
            // Dark theme
            'dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:text-slate-400 dark:hover:text-slate-200 dark:border-white/[0.08] dark:hover:border-white/[0.18]',
            // Glass material physics
            'shadow-[0_2px_8px_-2px_rgba(0,0,0,0.05),inset_0_1px_1px_rgba(255,255,255,0.4)] dark:shadow-[0_4px_16px_-4px_rgba(0,0,0,0.4),inset_0_1px_1px_rgba(255,255,255,0.06)]',
            'backdrop-blur-md active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'
          )}
          title="Open Command Palette (Ctrl+K)"
          aria-label="Open Command Palette"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Search className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400 transition-transform duration-150 group-hover:scale-110" />
            <span className="truncate text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200 font-semibold">
              Search events, rules, endpoints...
            </span>
          </div>

          <kbd
            className={cn(
              'hidden sm:inline-flex items-center gap-0.5 px-2 py-0.5 text-[10px] font-mono font-bold rounded-md select-none shrink-0 transition-colors',
              'bg-black/[0.05] dark:bg-white/[0.08] text-slate-600 dark:text-slate-400 border border-black/[0.08] dark:border-white/10 group-hover:border-blue-400/30'
            )}
          >
            {isMac ? '⌘K' : 'Ctrl+K'}
          </kbd>
        </button>
      </div>

      {/* 3. Right Status, Controls & Profile Capsule */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Live Ingestion Status Indicator */}
        <div
          className={cn(
            'hidden xl:flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono select-none transition-all duration-150',
            // Light theme
            'bg-emerald-500/[0.08] text-emerald-900 border border-emerald-500/25 shadow-sm',
            // Dark theme
            'dark:bg-emerald-500/[0.12] dark:text-emerald-300 dark:border-emerald-400/35 dark:shadow-[0_0_16px_-4px_rgba(16,185,129,0.35)]',
            // Specular rim
            'shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]',
            'backdrop-blur-md'
          )}
          title="Event Ingestion Pipeline Health: 14.5 EPS Active"
        >
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]"></span>
          </span>
          <span className="font-sans text-xs font-semibold text-slate-600 dark:text-slate-300">Pipeline:</span>
          <span className="font-bold text-emerald-700 dark:text-emerald-300 tracking-tight">14.5 EPS</span>
        </div>

        {/* Theme Toggle Button */}
        <button
          onClick={onToggleTheme}
          className={cn(
            'group flex h-8.5 w-8.5 items-center justify-center rounded-xl transition-all duration-150 select-none',
            'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
            'bg-black/[0.03] hover:bg-black/[0.07] dark:bg-white/[0.04] dark:hover:bg-white/[0.10]',
            'border border-black/[0.06] hover:border-black/[0.12] dark:border-white/[0.08] dark:hover:border-white/[0.20]',
            'shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]',
            'active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'
          )}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400 transition-transform duration-200 group-hover:rotate-45 group-hover:scale-110 drop-shadow-[0_0_6px_rgba(251,191,36,0.6)]" />
          ) : (
            <Moon className="h-4 w-4 text-indigo-600 transition-transform duration-200 group-hover:-rotate-12 group-hover:scale-110 drop-shadow-[0_0_6px_rgba(99,102,241,0.4)]" />
          )}
        </button>

        {/* Notifications Icon Button */}
        <button
          onClick={onToggleNotifications}
          className={cn(
            'group relative flex h-8.5 w-8.5 items-center justify-center rounded-xl transition-all duration-150 select-none',
            isNotificationsOpen
              ? 'bg-blue-500/15 border-blue-500/40 text-blue-600 dark:text-blue-300 shadow-[0_0_14px_rgba(59,130,246,0.35)]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white bg-black/[0.03] hover:bg-black/[0.07] dark:bg-white/[0.04] dark:hover:bg-white/[0.10] border border-black/[0.06] hover:border-black/[0.12] dark:border-white/[0.08] dark:hover:border-white/[0.20]',
            'shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]',
            'active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'
          )}
          title="Security Notifications"
          aria-label="Security Notifications"
        >
          <Bell className="h-4 w-4 transition-transform duration-150 group-hover:scale-105" />
          <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500 border border-white dark:border-slate-900 shadow-[0_0_8px_rgba(245,158,11,0.9)]"></span>
          </span>
        </button>

        {/* Authenticated Analyst Profile Card - Unified Liquid Glass Capsule */}
        <div
          className={cn(
            'flex items-center gap-2.5 pl-1.5 pr-2 py-1 rounded-full select-none transition-all duration-150',
            // Light theme
            'bg-black/[0.03] hover:bg-black/[0.05] border border-black/[0.06]',
            // Dark theme
            'dark:bg-white/[0.04] dark:hover:bg-white/[0.07] dark:border-white/[0.08]',
            // Specular rim
            'shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]',
            'backdrop-blur-md'
          )}
        >
          {/* Analyst Avatar with Gradient Aura */}
          <div
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 via-indigo-500 to-purple-600 text-white font-bold text-xs shadow-[0_0_10px_rgba(59,130,246,0.4)]"
            title={`${user?.username || 'Analyst'} (${user?.role || 'Guest'})`}
          >
            {user?.username ? initial.toUpperCase() : <UserIcon className="h-3.5 w-3.5" />}
          </div>

          {/* User Details */}
          <div className="hidden sm:flex flex-col text-left pr-1">
            <span className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
              {user?.username || 'sec_analyst'}
            </span>
            <div className="flex items-center gap-1 mt-0.5">
              <span className="px-1.5 py-0.2 text-[8px] font-mono font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 bg-blue-500/15 dark:bg-blue-500/25 border border-blue-500/30 dark:border-blue-400/30 rounded-full leading-tight">
                {user?.role || 'ADMIN'}
              </span>
            </div>
          </div>

          {/* Seamless Logout Button inside Capsule */}
          <button
            onClick={() => logout()}
            className={cn(
              'flex h-6.5 w-6.5 items-center justify-center rounded-full transition-all duration-150 select-none',
              'text-slate-400 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400',
              'hover:bg-rose-500/10 dark:hover:bg-rose-500/20',
              'active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40'
            )}
            title="Sign out of SentinelX"
            aria-label="Logout"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};
