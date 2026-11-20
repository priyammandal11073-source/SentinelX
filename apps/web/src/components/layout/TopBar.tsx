import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  Bell,
  Sun,
  Moon,
  LogOut,
  ChevronDown,
  Camera,
  Menu,
} from 'lucide-react';
import { NAV_ITEMS, NAV_SECTIONS } from './Sidebar';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';
import { dropdownVariants, useReducedMotionPreference, getAccessibleVariants } from '../../lib/motion';
import { cn } from '../../lib/utils';
import { AnalystAvatar } from '../common/AnalystAvatar';
import { ProfilePhotoModal } from '../common/ProfilePhotoModal';

interface TopBarProps {
  activeModule: string;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenSearch?: () => void;
  onToggleNotifications?: () => void;
  isNotificationsOpen?: boolean;
  isScrolled?: boolean;
  onToggleMobileNav?: () => void;
  isMobileNavOpen?: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeModule,
  theme,
  onToggleTheme,
  onOpenSearch,
  onToggleNotifications,
  isNotificationsOpen,
  isScrolled = false,
  onToggleMobileNav,
  isMobileNavOpen = false,
}) => {
  const { user, logout } = useAuth();
  const { navigate } = useRouter();
  const currentSection = NAV_SECTIONS.find((s) => s.items.some((i) => i.id === activeModule));
  const currentItem =
    currentSection?.items.find((i) => i.id === activeModule) ||
    NAV_ITEMS.find((item) => item.id === activeModule);
  const isMac = typeof window !== 'undefined' && navigator.platform.toUpperCase().indexOf('MAC') >= 0;

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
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
    <header
      className={cn(
        'flex h-14 items-center justify-between px-4 sm:px-6 z-20 select-none gap-4 transition-all duration-200',
        isScrolled
          ? 'bg-[#F7F6F2]/90 dark:bg-[#08090D]/90 backdrop-blur-2xl border-b border-[#E4E2DC] dark:border-[#292E3A] shadow-xs'
          : 'bg-[#F7F6F2]/50 dark:bg-[#08090D]/50 backdrop-blur-md border-b border-transparent'
      )}
    >
      {/* 1. View Context & Breadcrumb with Mobile Menu Trigger */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Mobile Hamburger Menu Trigger */}
        <button
          type="button"
          onClick={onToggleMobileNav}
          className="md:hidden flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/[0.08] transition-colors cursor-pointer focus:outline-none -ml-1"
          aria-label="Open navigation menu"
          aria-expanded={isMobileNavOpen}
        >
          <Menu className="h-5 w-5" />
        </button>

        <span className="text-xs text-[#4A5160] dark:text-[#A6AFBF] font-medium font-mono hidden sm:inline">
          {currentSection?.title || 'SentinelX'}
        </span>
        <span className="text-[#4A5160]/40 dark:text-[#A6AFBF]/40 text-xs hidden sm:inline">/</span>
        <span className="text-xs font-semibold text-[#20232B] dark:text-[#F4F5F8] truncate max-w-[120px] xs:max-w-none">
          {currentItem?.label || 'Overview'}
        </span>
      </div>

      {/* 2. Focused Search Trigger */}
      <div className="flex-1 flex justify-center max-w-md mx-2 min-w-0">
        <motion.button
          whileHover={{ scale: 1.015, y: -1 }}
          whileTap={{ scale: 0.97, y: 1 }}
          onClick={onOpenSearch}
          className={cn(
            'group relative flex w-full h-9 min-h-[38px] items-center justify-between gap-3 px-3.5 rounded-lg text-xs font-normal select-none cursor-pointer overflow-hidden',
            'bg-white/70 dark:bg-[#11141C]/80 hover:bg-white dark:hover:bg-[#171B25]',
            'border border-[#E4E2DC] dark:border-[#292E3A] hover:border-[#E52D20]/40 dark:hover:border-[#F04444]/40',
            'text-[#4A5160] dark:text-[#D4DAE8] hover:text-[#20232B] dark:hover:text-[#F4F5F8]',
            'transition-[background-color,border-color,color] duration-150 shadow-xs focus:outline-none'
          )}
          title="Open Command Palette (Ctrl+K)"
          aria-label="Open Command Palette"
        >
          <div className="flex items-center gap-2 min-w-0 transition-transform duration-150 group-hover:translate-x-0.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#646C7B] dark:text-[#A6AFBF] group-hover:text-primary transition-colors" />
            <span className="truncate">
              Search or jump to...
            </span>
          </div>

          <kbd className="hidden md:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-medium bg-[#F0EFEA] dark:bg-[#171B25] text-[#646C7B] dark:text-[#A6AFBF] border border-[#E4E2DC] dark:border-white/10 shrink-0 pointer-events-none">
            {isMac ? '⌘K' : 'Ctrl+K'}
          </kbd>
        </motion.button>
      </div>

      {/* 3. Right Status, Controls & Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Live Ingestion Status Indicator (Rectangular with slightly rounded edges) */}
        <div
          className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-mono select-none border border-[#E4E2DC] dark:border-[#292E3A] bg-white/70 dark:bg-[#11141C]/80 backdrop-blur-md shadow-xs"
          title="Event Ingestion Pipeline Health: 14.5 EPS Active"
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          <span className="text-xs text-[#646C7B] dark:text-[#A6AFBF]">Pipeline:</span>
          <span className="font-semibold text-[#20232B] dark:text-[#F4F5F8] tracking-tight">14.5 EPS</span>
        </div>

        {/* Theme Toggle Button (Rectangular with slightly rounded edges) */}
        <motion.button
          whileHover={{ scale: 1.05, y: -1, rotate: 12 }}
          whileTap={{ scale: 0.92, y: 1, rotate: -12 }}
          onClick={onToggleTheme}
          className={cn(
            'group flex h-9 w-9 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg select-none cursor-pointer',
            'bg-white/70 dark:bg-[#11141C]/80 hover:bg-white dark:hover:bg-[#171B25]',
            'border border-[#E4E2DC] dark:border-[#292E3A]',
            'text-[#4A5160] dark:text-[#D4DAE8] hover:text-[#20232B] dark:hover:text-[#F4F5F8]',
            'transition-[background-color,border-color,color] duration-150 shadow-xs focus:outline-none'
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
                <Moon className="h-4 w-4 text-[#20232B] transition-colors" />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.button>

        {/* Notifications Icon Button (Rectangular with slightly rounded edges) */}
        <motion.button
          whileHover={{ scale: 1.05, y: -1 }}
          whileTap={{ scale: 0.92, y: 1 }}
          onClick={onToggleNotifications}
          className={cn(
            'group relative flex h-9 w-9 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg select-none cursor-pointer',
            isNotificationsOpen
              ? 'bg-[#F0EFEA] dark:bg-[#171B25] border-[#E52D20]/40 dark:border-[#F04444]/40 text-[#20232B] dark:text-[#F4F5F8]'
              : 'bg-white/70 dark:bg-[#11141C]/80 hover:bg-white dark:hover:bg-[#171B25] border border-[#E4E2DC] dark:border-[#292E3A] text-[#4A5160] dark:text-[#D4DAE8] hover:text-[#20232B] dark:hover:text-[#F4F5F8]',
            'transition-[background-color,border-color,color] duration-150 shadow-xs focus:outline-none'
          )}
          title="Security Notifications"
          aria-label="Security Notifications"
        >
          <Bell className="h-4 w-4 transition-transform duration-150 group-hover:rotate-12" />
          <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-[#FF4545]" />
        </motion.button>

        {/* Authenticated Analyst Profile with Animated Dropdown Menu (Rectangular with slightly rounded edges) */}
        <div ref={userMenuRef} className="relative inline-block text-left">
          <motion.button
            type="button"
            whileHover={{ scale: 1.02, y: -1 }}
            whileTap={{ scale: 0.97, y: 1 }}
            onClick={() => setIsUserMenuOpen((prev) => !prev)}
            className={cn(
              'group flex h-9 min-h-[44px] items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg select-none border cursor-pointer',
              'border-[#E4E2DC] dark:border-[#292E3A]',
              'bg-white/70 dark:bg-[#11141C]/80 hover:bg-white dark:hover:bg-[#171B25]',
              'transition-[background-color,border-color] duration-150 shadow-xs focus:outline-none'
            )}
            title="Analyst profile and account controls"
            aria-expanded={isUserMenuOpen}
            aria-haspopup="menu"
          >
            {/* Analyst Avatar: Custom Uploaded Picture or High-Res Headshot Vector */}
            <AnalystAvatar
              avatarUrl={user?.profile?.avatar_url}
              firstName={user?.profile?.first_name}
              lastName={user?.profile?.last_name}
              username={user?.username}
              size="xs"
              className="w-6 h-6 rounded-md group-hover:scale-105 transition-transform"
            />

            {/* User Details */}
            <div className="hidden sm:flex flex-col text-left transition-transform duration-150 group-hover:translate-x-0.5">
              <span className="text-xs font-semibold text-[#121418] dark:text-[#FFFFFF] leading-tight">
                {user?.profile?.first_name || user?.username || 'sec_analyst'}
              </span>
            </div>

            <span className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-[#4A5160] dark:text-[#D4DAE8] bg-[#F0EFEA] dark:bg-white/[0.06] border border-[#E4E2DC] dark:border-white/10 rounded-md">
              {user?.role || 'ADMIN'}
            </span>

            <motion.span
              animate={{ rotate: isUserMenuOpen ? 180 : 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="text-[#646C7B] dark:text-[#A6AFBF] ml-0.5"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </motion.span>
          </motion.button>

          {/* Animated Dropdown Menu */}
          <AnimatePresence>
            {isUserMenuOpen && (
              <motion.div
                variants={accessibleDropdown}
                initial="initial"
                animate="animate"
                exit="exit"
                style={{ transformOrigin: 'top right' }}
                className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/95 dark:bg-[#11141C]/95 backdrop-blur-2xl shadow-2xl p-1.5 z-50 text-xs"
                role="menu"
              >
                {/* User Summary Header with Avatar and Change Photo Trigger */}
                <div className="px-3 py-3 border-b border-[#E4E2DC] dark:border-[#292E3A]">
                  <div className="flex items-center gap-3">
                    <div className="relative group/avatar cursor-pointer" onClick={() => { setIsProfileModalOpen(true); setIsUserMenuOpen(false); }}>
                      <AnalystAvatar
                        avatarUrl={user?.profile?.avatar_url}
                        firstName={user?.profile?.first_name}
                        lastName={user?.profile?.last_name}
                        username={user?.username}
                        size="md"
                        className="w-11 h-11 rounded-xl"
                      />
                      <div className="absolute inset-0 rounded-xl bg-black/40 text-white flex items-center justify-center opacity-0 group-hover/avatar:opacity-100 transition-opacity">
                        <Camera className="w-4 h-4" />
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#121418] dark:text-[#FFFFFF] truncate text-sm">
                          {user?.profile?.first_name ? `${user.profile.first_name} ${user.profile.last_name || ''}` : user?.username || 'Security Analyst'}
                        </span>
                        <span className="px-1.5 py-0.5 text-[10px] font-mono text-primary bg-primary/10 border border-primary/20 rounded-md">
                          {user?.role || 'ADMIN'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#646C7B] dark:text-[#A6AFBF] truncate font-mono mt-0.5">
                        {user?.email || 'admin@sentinelx.local'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setIsProfileModalOpen(true);
                          setIsUserMenuOpen(false);
                        }}
                        className="text-[11px] text-[#E52D20] dark:text-[#FF4D4D] font-mono hover:underline flex items-center gap-1 mt-1 cursor-pointer font-medium"
                      >
                        <Camera className="w-3 h-3" />
                        <span>Change profile picture</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Quick actions */}
                <div className="py-1 space-y-0.5">
                  <motion.button
                    whileHover={{ x: 2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      setIsProfileModalOpen(true);
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[#121418] dark:text-[#FFFFFF] hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Camera className="h-3.5 w-3.5 text-primary" />
                      <span>Upload Profile Photo</span>
                    </div>
                  </motion.button>

                  <motion.button
                    whileHover={{ x: 2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      onToggleTheme();
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[#121418] dark:text-[#FFFFFF] hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-primary" />}
                      <span>Switch to {theme === 'dark' ? 'Light' : 'Dark'} mode</span>
                    </div>
                  </motion.button>

                  <motion.button
                    whileHover={{ x: 2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      if (onOpenSearch) onOpenSearch();
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[#121418] dark:text-[#FFFFFF] hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Search className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>Command palette</span>
                    </div>
                    <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10">{isMac ? '⌘K' : 'Ctrl+K'}</kbd>
                  </motion.button>
                </div>

                {/* Sign out */}
                <div className="pt-1 border-t border-[#E4E2DC] dark:border-[#292E3A]">
                  <motion.button
                    whileHover={{ x: 2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={async () => {
                      setIsUserMenuOpen(false);
                      await logout();
                      navigate('/');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-[#FF4545] hover:bg-[#FF4545]/10 transition-colors text-left font-medium cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign out session</span>
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Dedicated Standalone Logout Button on TopBar */}
        <motion.button
          whileHover={{ scale: 1.03, y: -1 }}
          whileTap={{ scale: 0.97, y: 1 }}
          onClick={async () => {
            await logout();
            navigate('/');
          }}
          className={cn(
            'group hidden sm:flex h-9 min-h-[44px] items-center gap-1.5 px-2.5 sm:px-3 rounded-lg select-none cursor-pointer',
            'border border-rose-500/20 hover:border-rose-500/40 dark:border-rose-500/30 dark:hover:border-rose-500/50',
            'bg-rose-500/10 hover:bg-rose-500/20 text-rose-800 dark:text-rose-400',
            'transition-[background-color,border-color,color] duration-150 shadow-xs focus:outline-none'
          )}
          title="Sign out of SentinelX SOC Console"
          aria-label="Sign out"
        >
          <LogOut className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5" />
          <span className="hidden sm:inline font-mono font-medium text-xs tracking-tight">Logout</span>
        </motion.button>
      </div>

      {/* Profile Photo Upload / Customization Dialog */}
      <ProfilePhotoModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />
    </header>
  );
};
