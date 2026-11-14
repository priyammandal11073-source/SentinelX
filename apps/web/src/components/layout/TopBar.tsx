import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  Bell,
  Sun,
  Moon,
  User as UserIcon,
  LogOut,
  ChevronDown,
} from 'lucide-react';
import { NAV_ITEMS, NAV_SECTIONS } from './Sidebar';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';
import { dropdownVariants, useReducedMotionPreference, getAccessibleVariants } from '../../lib/motion';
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
  const { navigate } = useRouter();
  const currentSection = NAV_SECTIONS.find((s) => s.items.some((i) => i.id === activeModule));
  const currentItem =
    currentSection?.items.find((i) => i.id === activeModule) ||
    NAV_ITEMS.find((item) => item.id === activeModule);
  const isMac = typeof window !== 'undefined' && navigator.platform.toUpperCase().indexOf('MAC') >= 0;
  const initial = user?.profile?.first_name?.[0] || user?.username?.[0] || 'A';

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const isReduced = useReducedMotionPreference();
  const accessibleDropdown = getAccessibleVariants(dropdownVariants, isReduced);

  useEffect(() => {
    if (!isUserMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isUserMenuOpen]);

  return (
    <header className="flex h-14 items-center justify-between px-4 sm:px-6 border-b glass-topbar z-20 select-none gap-4">
      {/* 1. View Context & Breadcrumb */}
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-xs text-muted-foreground font-medium">
          {currentSection?.title || 'SentinelX'}
        </span>
        <span className="text-muted-foreground/60 text-xs">/</span>
        <span className="text-xs font-semibold text-foreground">
          {currentItem?.label || 'Overview'}
        </span>
      </div>

      {/* 2. Focused Search Trigger */}
      <div className="flex-1 flex justify-center max-w-md mx-2">
        <button
          onClick={onOpenSearch}
          className={cn(
            'group relative flex w-full h-9 items-center justify-between gap-3 px-3 rounded-lg text-xs font-normal select-none cursor-pointer',
            'bg-surface-elevated text-muted-foreground hover:text-foreground border border-border hover:border-border/80',
            'transition-[transform,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.985]',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'
          )}
          title="Open Command Palette (Ctrl+K)"
          aria-label="Open Command Palette"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
            <span className="truncate">
              Search or jump to...
            </span>
          </div>

          <kbd className="hidden sm:inline-flex items-center gap-0.5 shrink-0">
            {isMac ? '⌘K' : 'Ctrl+K'}
          </kbd>
        </button>
      </div>

      {/* 3. Right Status, Controls & Profile */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Live Ingestion Status Indicator (Static 6px jewel) */}
        <div
          className="hidden xl:flex items-center gap-2 px-2.5 py-1 rounded-lg text-xs font-mono select-none border border-border bg-surface"
          title="Event Ingestion Pipeline Health: 14.5 EPS Active"
        >
          <span className="h-2 w-2 rounded-full bg-status-online shrink-0" />
          <span className="text-xs text-muted-foreground">Pipeline:</span>
          <span className="font-semibold text-foreground tracking-tight">14.5 EPS</span>
        </div>

        {/* Theme Toggle Button */}
        <button
          onClick={onToggleTheme}
          className={cn(
            'group flex h-8 w-8 items-center justify-center rounded-lg select-none',
            'text-muted-foreground hover:text-foreground bg-surface hover:bg-surface-elevated border border-border',
            'transition-[transform,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.96]',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'
          )}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
          aria-label="Toggle theme"
        >
          <AnimatePresence mode="wait" initial={false}>
            {theme === 'dark' ? (
              <motion.div
                key="dark-sun"
                initial={{ rotate: -90, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={{ rotate: 90, opacity: 0 }}
                transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-center justify-center"
              >
                <Sun className="h-4 w-4 text-amber-400 transition-colors" />
              </motion.div>
            ) : (
              <motion.div
                key="light-moon"
                initial={{ rotate: 90, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={{ rotate: -90, opacity: 0 }}
                transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-center justify-center"
              >
                <Moon className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
              </motion.div>
            )}
          </AnimatePresence>
        </button>

        {/* Notifications Icon Button */}
        <button
          onClick={onToggleNotifications}
          className={cn(
            'group relative flex h-8 w-8 items-center justify-center rounded-lg select-none',
            isNotificationsOpen
              ? 'bg-surface-elevated border-border text-foreground'
              : 'text-muted-foreground hover:text-foreground bg-surface hover:bg-surface-elevated border border-border',
            'transition-[transform,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.96]',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'
          )}
          title="Security Notifications"
          aria-label="Security Notifications"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-severity-medium" />
        </button>

        {/* Authenticated Analyst Profile with Animated Dropdown Menu */}
        <div ref={userMenuRef} className="relative inline-block text-left">
          <button
            type="button"
            onClick={() => setIsUserMenuOpen((prev) => !prev)}
            className={cn(
              'flex items-center gap-2 pl-2 pr-2 py-1 rounded-lg select-none border cursor-pointer',
              'border-border bg-surface hover:bg-surface-elevated hover:border-border/80',
              'transition-[transform,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'
            )}
            title="Analyst profile and account controls"
            aria-expanded={isUserMenuOpen}
            aria-haspopup="menu"
          >
            {/* Analyst Avatar */}
            <div
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-elevated border border-border text-foreground font-semibold text-xs"
            >
              {user?.username ? initial.toUpperCase() : <UserIcon className="h-3 w-3 text-muted-foreground" />}
            </div>

            {/* User Details */}
            <div className="hidden sm:flex flex-col text-left">
              <span className="text-xs font-semibold text-foreground leading-tight">
                {user?.username || 'sec_analyst'}
              </span>
            </div>

            <span className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground bg-surface-elevated border border-border rounded">
              {user?.role || 'ADMIN'}
            </span>

            <motion.span
              animate={{ rotate: isUserMenuOpen ? 180 : 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="text-muted-foreground ml-0.5"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </motion.span>
          </button>

          {/* Animated Dropdown Menu */}
          <AnimatePresence>
            {isUserMenuOpen && (
              <motion.div
                variants={accessibleDropdown}
                initial="initial"
                animate="animate"
                exit="exit"
                style={{ transformOrigin: 'top right' }}
                className="absolute right-0 mt-1.5 w-64 rounded-xl border border-glass-border-highlight glass-prominent shadow-2xl glass-specular p-1.5 z-50 text-xs"
                role="menu"
              >
                {/* User Summary Header */}
                <div className="px-3 py-2 border-b border-border/80">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground truncate">
                      {user?.profile?.first_name ? `${user.profile.first_name} ${user.profile.last_name || ''}` : user?.username || 'Security Analyst'}
                    </span>
                    <span className="px-1.5 py-0.5 text-[10px] font-mono text-primary bg-primary/10 border border-primary/20 rounded">
                      {user?.role || 'ADMIN'}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate font-mono mt-0.5">
                    {user?.email || 'admin@sentinelx.local'}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    {user?.profile?.department || 'Security Operations Center'}
                  </p>
                </div>

                {/* Quick actions */}
                <div className="py-1 space-y-0.5">
                  <button
                    onClick={() => {
                      onToggleTheme();
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-foreground hover:bg-surface-elevated transition-colors text-left active:scale-[0.98]"
                  >
                    <div className="flex items-center gap-2">
                      {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-primary" />}
                      <span>Switch to {theme === 'dark' ? 'Light' : 'Dark'} mode</span>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      if (onOpenSearch) onOpenSearch();
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-foreground hover:bg-surface-elevated transition-colors text-left active:scale-[0.98]"
                  >
                    <div className="flex items-center gap-2">
                      <Search className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>Command palette</span>
                    </div>
                    <kbd className="text-[10px]">{isMac ? '⌘K' : 'Ctrl+K'}</kbd>
                  </button>
                </div>

                {/* Sign out */}
                <div className="pt-1 border-t border-border/80">
                  <button
                    onClick={async () => {
                      setIsUserMenuOpen(false);
                      await logout();
                      navigate('/');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-severity-critical hover:bg-severity-critical/15 transition-colors text-left font-medium active:scale-[0.98]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign out session</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
};
