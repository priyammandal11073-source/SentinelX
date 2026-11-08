import React from 'react';
import {
  Search,
  Bell,
  Sun,
  Moon,
  ChevronRight,
  User as UserIcon,
  LogOut,
} from 'lucide-react';
import { NAV_ITEMS } from './Sidebar';
import { useAuth } from '../../context/AuthContext';

interface TopBarProps {
  activeModule: string;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeModule,
  theme,
  onToggleTheme,
}) => {
  const { user, logout } = useAuth();
  const currentItem = NAV_ITEMS.find((item) => item.id === activeModule);
  const isMac = typeof window !== 'undefined' && navigator.platform.toUpperCase().indexOf('MAC') >= 0;

  return (
    <header className="flex h-14 items-center justify-between border-b border-border bg-surface px-4 z-10">
      {/* Breadcrumbs & Active Title */}
      <div className="flex items-center gap-2 text-xs">
        <span className="text-muted-foreground">SentinelX</span>
        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
        <span className="font-semibold text-foreground">
          {currentItem ? currentItem.label : 'Overview'}
        </span>
      </div>

      {/* Center / Right actions */}
      <div className="flex items-center gap-3">
        {/* Global Search Button */}
        <button
          className="flex items-center gap-2 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs text-muted-foreground hover:border-muted-foreground/40 hover:text-foreground transition-colors focus:outline-none focus:ring-1 focus:ring-ring"
          title="Quick Search"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Search events, rules, endpoints...</span>
          <span className="sm:hidden">Search</span>
          <kbd className="hidden sm:inline-block rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
            {isMac ? '⌘K' : 'Ctrl+K'}
          </kbd>
        </button>

        {/* Live Ingestion Status Indicator */}
        <div
          className="hidden md:flex items-center gap-2 rounded-md border border-border bg-surface-elevated/60 px-2.5 py-1 text-[11px] font-mono"
          title="Event Ingestion Pipeline Health"
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-status-online opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-status-online"></span>
          </span>
          <span className="text-muted-foreground font-sans">Pipeline:</span>
          <span className="text-foreground font-medium">14.5 EPS</span>
        </div>

        {/* Theme Toggle Button */}
        <button
          onClick={onToggleTheme}
          className="rounded-md p-2 text-muted-foreground hover:bg-surface-elevated hover:text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>

        {/* Notifications Icon */}
        <button
          className="relative rounded-md p-2 text-muted-foreground hover:bg-surface-elevated hover:text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          title="Security Notifications"
          aria-label="Security Notifications"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-severity-high"></span>
        </button>

        {/* Authenticated User Profile & Logout */}
        <div className="flex items-center gap-2 pl-2 border-l border-border">
          <div
            className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-elevated border border-border text-foreground font-mono text-xs"
            title={`${user?.username || 'Analyst'} (${user?.role || 'Guest'})`}
          >
            <UserIcon className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <div className="hidden lg:flex flex-col text-left">
            <span className="text-xs font-medium text-foreground leading-none">
              {user?.username || 'sec_analyst'}
            </span>
            <span className="text-[10px] text-primary font-mono leading-none mt-1">
              {user?.role || 'SOC Analyst'}
            </span>
          </div>

          {/* Logout Action Button */}
          <button
            onClick={() => logout()}
            className="rounded p-1.5 text-muted-foreground hover:bg-surface-elevated hover:text-severity-critical transition-colors ml-1 focus:outline-none focus:ring-1 focus:ring-ring"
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
