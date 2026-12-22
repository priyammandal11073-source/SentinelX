import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  SearchSquircleIcon,
  BellSquircleIcon,
  SunSquircleIcon,
  MoonSquircleIcon,
  LogOutSquircleIcon,
  ChevronDownSquircleIcon,
  CameraSquircleIcon,
  TerminalSquircleIcon,
  MenuSquircleIcon,
  HelpCircleSquircleIcon,
  ShieldCheck,
} from '../icons';
import { NAV_ITEMS, NAV_SECTIONS } from './Sidebar';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';
import { usePlatformSettings } from '../../context/PlatformSettingsContext';
import { useReducedMotionPreference } from '../../lib/motion';
import { cn } from '../../lib/utils';
import { ProfilePhotoModal } from '../common/ProfilePhotoModal';

export type EngineStatus = 'Online' | 'Degraded' | 'Offline';

interface TopBarProps {
  activeModule: string;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenSearch?: () => void;
  onOpenHelp?: () => void;
  onToggleNotifications?: () => void;
  isNotificationsOpen?: boolean;
  unreadNotificationsCount?: number;
  engineStatus?: EngineStatus;
  pipelineEps?: number | null;
  isScrolled?: boolean;
  onToggleMobileNav?: () => void;
  isMobileNavOpen?: boolean;
}

function getUserInitials(user: any): string {
  if (user?.profile?.first_name) {
    const f = user.profile.first_name[0] || '';
    const l = user.profile.last_name?.[0] || '';
    return (f + l).toUpperCase() || 'SA';
  }
  if (user?.username) {
    return user.username.slice(0, 2).toUpperCase();
  }
  return 'SA';
}

function formatUtcClock(date: Date): string {
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeModule,
  theme,
  onToggleTheme,
  onOpenSearch,
  onOpenHelp,
  onToggleNotifications,
  isNotificationsOpen,
  unreadNotificationsCount = 0,
  engineStatus = 'Offline',
  pipelineEps = null,
  isScrolled = false,
  onToggleMobileNav,
  isMobileNavOpen = false,
}) => {
  const { user, logout } = useAuth();
  const { navigate } = useRouter();
  const { config } = usePlatformSettings();
  const isReduced = useReducedMotionPreference();

  // Derive section, label, and active module icon from sidebar navigation
  const currentSection = NAV_SECTIONS.find((s) => s.items.some((i) => i.id === activeModule));
  const currentItem =
    currentSection?.items.find((i) => i.id === activeModule) ||
    NAV_ITEMS.find((item) => item.id === activeModule);

  const rawSectionTitle =
    currentSection?.id === 'system' ? 'System' : currentSection?.title || 'Monitor';
  // Sentence-case section label (e.g., "Monitor", "Investigate", "Operate")
  const rootBreadcrumb =
    rawSectionTitle.charAt(0).toUpperCase() + rawSectionTitle.slice(1).toLowerCase();
  const currentItemLabel = currentItem?.label || 'Dashboard';
  const ActiveModuleIcon = currentItem?.icon;

  // Keep browser document title synchronized with platform title & current module
  useEffect(() => {
    const titleBase = config.system_platform_title?.trim() || 'SentinelX SOC Platform';
    document.title = `${currentItemLabel} — ${titleBase}`;
  }, [currentItemLabel, config.system_platform_title]);

  // Synchronized UTC SOC Clock (updates every 30s — zero per-second re-render overhead)
  const [utcTime, setUtcTime] = useState<string>(() => formatUtcClock(new Date()));
  useEffect(() => {
    const tick = () => setUtcTime(formatUtcClock(new Date()));
    const interval = window.setInterval(tick, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const isMac =
    typeof window !== 'undefined' && navigator.platform.toUpperCase().indexOf('MAC') >= 0;

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const userMenuRef = useRef<HTMLDivElement>(null);
  const chipButtonRef = useRef<HTMLButtonElement>(null);

  // Display user information
  const initials = getUserInitials(user);
  const userRole = user?.role || 'ADMIN';
  const shortName =
    user?.profile?.first_name ||
    (user?.username === 'admin' ? 'SentinelX' : user?.username || 'SentinelX');
  const fullName = user?.profile?.first_name
    ? `${user.profile.first_name} ${user.profile.last_name || ''}`.trim()
    : user?.username === 'admin'
      ? 'SentinelX Admin'
      : user?.username || 'SentinelX Admin';
  const userEmail = user?.email || 'admin@sentinelx.local';

  // Keyboard navigation & outside-click dismissal for account menu
  useEffect(() => {
    if (!isUserMenuOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsUserMenuOpen(false);
        chipButtonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isUserMenuOpen]);

  const handleSignOut = async () => {
    setIsUserMenuOpen(false);
    await logout();
    navigate('/');
  };

  // Pipeline telemetry formatting
  const epsLabel =
    engineStatus === 'Offline' || pipelineEps === null || pipelineEps === undefined
      ? '—'
      : Number.isInteger(pipelineEps)
        ? pipelineEps.toLocaleString()
        : pipelineEps.toFixed(1);

  const statusText =
    engineStatus === 'Online' ? 'Live' : engineStatus === 'Degraded' ? 'Degraded' : 'Offline';

  const statusDotClass =
    engineStatus === 'Online'
      ? 'bg-[#790B13] dark:bg-[#FFF0DC]'
      : engineStatus === 'Degraded'
        ? 'bg-[#4A111A] dark:bg-[#FFF0DC]/50'
        : 'bg-transparent ring-[1.5px] ring-[#790B13] dark:ring-[#FFF0DC]/45';

  const statusTitle =
    epsLabel === '—'
      ? `SOC Pipeline ${engineStatus} · ${utcTime} UTC`
      : `SOC Pipeline ${engineStatus} · ${epsLabel} EPS · ${utcTime} UTC`;

  const unreadDisplay = unreadNotificationsCount > 9 ? '9+' : String(unreadNotificationsCount);

  return (
    <header
      className={cn(
        'relative z-20 flex h-16 min-h-[64px] items-center justify-between px-4 sm:px-6 select-none gap-3 sm:gap-4 m-0 rounded-none border-0 shadow-none glass-topbar transition-[background-color] duration-200',
        isScrolled && 'bg-[#FFF0DC] dark:bg-[#0B090A]'
      )}
    >
      {/* 1. LEFT — Context-Aware Module Instrument & Editorial Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2.5 min-w-0 shrink md:min-w-[216px] whitespace-nowrap"
      >
        {/* Mobile Navigation Drawer Trigger (< 768px) */}
        <button
          type="button"
          onClick={onToggleMobileNav}
          className="group md:hidden flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-muted-foreground hover:text-foreground hover:bg-[#4A111A]/8 dark:hover:bg-[#FFF0DC]/8 transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13]"
          aria-label="Open navigation menu"
          aria-expanded={isMobileNavOpen}
        >
          <MenuSquircleIcon className="h-[19px] w-[19px] transition-transform duration-150 group-hover:scale-[1.04]" />
        </button>

        {/* Active Module Icon (background-less, no tile) */}
        {ActiveModuleIcon && (
          <div
            aria-hidden="true"
            className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center"
          >
            <ActiveModuleIcon className="h-[20px] w-[20px]" />
          </div>
        )}

        {/* Directional Module Breadcrumb */}
        <div className="flex items-center gap-2 min-w-0">
          <span className="hidden sm:inline text-[12.5px] font-medium text-muted-foreground font-sans">
            {rootBreadcrumb}
          </span>
          <span
            aria-hidden="true"
            className="hidden sm:inline text-[13px] text-muted-foreground/35 font-light select-none"
          >
            /
          </span>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={activeModule}
              initial={isReduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={isReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
              className="text-[14px] font-semibold tracking-[-0.015em] text-foreground truncate max-w-[160px] sm:max-w-[210px] font-sans"
              aria-current="page"
            >
              {currentItemLabel}
            </motion.span>
          </AnimatePresence>
        </div>
      </nav>

      {/* 2. CENTER — Recessed Precision Command Bar with Physical Keycaps */}
      <div className="flex-1 flex justify-center max-w-[440px] mx-auto min-w-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className={cn(
            'group relative flex w-full h-9 items-center justify-between rounded-[10px] select-none cursor-pointer overflow-hidden whitespace-nowrap',
            'bg-[rgba(43,9,14,0.06)] dark:bg-[#FFF0DC]/[0.08]',
            'hover:bg-[rgba(43,9,14,0.11)] dark:hover:bg-[#FFF0DC]/[0.14]',
            'text-muted-foreground hover:text-foreground',
            'transition-[background-color,color] duration-150',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13]',
            'px-2.5 lg:pl-3 lg:pr-2 gap-3',
            'max-lg:w-9 max-lg:px-0 max-lg:justify-center'
          )}
          title="Open Command Palette (Ctrl+K)"
          aria-label="Open Command Palette"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <SearchSquircleIcon
              className="h-[17px] w-[17px] shrink-0 transition-transform duration-150 group-hover:scale-[1.04]"
            />
            <span className="truncate text-[13px] font-normal text-muted-foreground group-hover:text-foreground/90 transition-colors duration-150 hidden lg:inline font-sans">
              Search
            </span>
          </div>

          {/* Physical Keycap Pair */}
          <span className="hidden lg:inline-flex items-center gap-1 shrink-0 pointer-events-none">
            <kbd className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-[5px] font-mono text-[10px] font-medium bg-[#FFF0DC] text-[#4A111A] dark:bg-[#0B090A] dark:text-[#FFF0DC]/75">
              {isMac ? '⌘' : 'Ctrl'}
            </kbd>
            <kbd className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-[5px] font-mono text-[10px] font-medium bg-[#FFF0DC] text-[#4A111A] dark:bg-[#0B090A] dark:text-[#FFF0DC]/75">
              K
            </kbd>
          </span>
        </button>
      </div>

      {/* 3. RIGHT — Telemetry Instrument, Unified Utility Dock & Analyst Menu */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {/* a) Signature Telemetry Strip: Engine State · EPS · Synchronized UTC Clock */}
        <div
          className={cn(
            'hidden md:flex items-center gap-2.5 h-9 px-3 rounded-[10px] select-none',
            'bg-[rgba(43,9,14,0.06)] dark:bg-[#FFF0DC]/[0.08]'
          )}
          role="status"
          aria-label={statusTitle}
          title={statusTitle}
        >
          <div className="flex items-center gap-1.5">
            <span className={cn('inline-flex rounded-full h-[7px] w-[7px] shrink-0', statusDotClass)} />
            <span className="text-[11.5px] font-medium text-foreground leading-none font-sans">
              {statusText}
            </span>
          </div>

          <span
            aria-hidden="true"
            className="w-px h-3.5 bg-[#4A111A]/14 dark:bg-[#FFF0DC]/10 shrink-0"
          />

          <div className="flex items-baseline gap-1 font-mono leading-none">
            <span className="text-[12px] font-semibold text-foreground tabular-nums">
              {epsLabel}
            </span>
            <span className="text-[10px] font-medium text-muted-foreground">EPS</span>
          </div>

          <span
            aria-hidden="true"
            className="hidden xl:block w-px h-3.5 bg-[#4A111A]/14 dark:bg-[#FFF0DC]/10 shrink-0"
          />

          <div className="hidden xl:flex items-baseline gap-1 font-mono leading-none">
            <span className="text-[11.5px] font-medium text-foreground/85 tabular-nums">
              {utcTime}
            </span>
            <span className="text-[9.5px] font-medium text-muted-foreground">UTC</span>
          </div>
        </div>

        {/* b) Unified Nested-Radius Utility Dock (Outer 10px, Padding 2px, Inner 8px) */}
        <div className="flex items-center gap-0.5 h-9 p-0.5 rounded-[10px] bg-[rgba(43,9,14,0.06)] dark:bg-[#FFF0DC]/[0.08]">
          {onOpenHelp && (
            <button
              type="button"
              onClick={onOpenHelp}
              className="group hidden sm:flex h-8 w-8 items-center justify-center rounded-[8px] select-none cursor-pointer text-muted-foreground dark:text-[#FFF0DC]/[0.85] hover:text-foreground dark:hover:text-[#FFF0DC] hover:bg-[rgba(74,17,26,0.08)] dark:hover:bg-[#FFF0DC]/[0.16] transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13] dark:focus-visible:ring-[#FFF0DC]"
              title="Keyboard shortcuts & SOC glossary (?)"
              aria-label="Keyboard shortcuts and SOC glossary"
            >
              <HelpCircleSquircleIcon className="h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover:scale-[1.04]" />
            </button>
          )}

          {/* Theme Switcher with Smooth Rotational Icon Morph */}
          <button
            type="button"
            data-gsap-theme-toggle
            onClick={onToggleTheme}
            className="group flex h-8 w-8 items-center justify-center rounded-[8px] select-none cursor-pointer text-muted-foreground dark:text-[#FFF0DC]/[0.85] hover:text-foreground dark:hover:text-[#FFF0DC] hover:bg-[rgba(74,17,26,0.08)] dark:hover:bg-[#FFF0DC]/[0.16] transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13] dark:focus-visible:ring-[#FFF0DC]"
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={theme}
                initial={isReduced ? { opacity: 0 } : { opacity: 0, rotate: -45, scale: 0.8 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={isReduced ? { opacity: 0 } : { opacity: 0, rotate: 45, scale: 0.8 }}
                transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                className="inline-flex items-center justify-center"
              >
                {theme === 'dark' ? (
                  <SunSquircleIcon className="h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover:scale-[1.04]" />
                ) : (
                  <MoonSquircleIcon className="h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover:scale-[1.04]" />
                )}
              </motion.span>
            </AnimatePresence>
          </button>

          {/* Notifications Bell with Crisp Unread Counter Pill */}
          <button
            type="button"
            data-gsap-bell
            onClick={onToggleNotifications}
            style={
              isNotificationsOpen
                ? ((theme === 'dark'
                    ? {
                        '--sx-sq-key': '#0B090A',
                        '--sx-sq-plane-a': '#790B13',
                        '--sx-sq-plane-b': '#2B090E',
                        '--sx-sq-plane-cap': '#4A111A',
                        '--sx-sq-detail': '#FFF0DC',
                      }
                    : {
                        '--sx-sq-key': '#FFF0DC',
                        '--sx-sq-plane-a': '#FFF0DC',
                        '--sx-sq-plane-b': 'rgba(255, 240, 220, 0.76)',
                        '--sx-sq-plane-cap': '#FFF0DC',
                        '--sx-sq-detail': '#790B13',
                      }) as React.CSSProperties)
                : undefined
            }
            className={cn(
              'group relative flex h-8 items-center justify-center gap-1.5 rounded-[8px] select-none cursor-pointer transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13]',
              unreadNotificationsCount > 0 ? 'px-2' : 'w-8',
              isNotificationsOpen
                ? 'bg-[#790B13] text-[#FFF0DC] dark:bg-[#FFF0DC] dark:text-[#0B090A]'
                : 'text-muted-foreground dark:text-[#FFF0DC]/[0.85] hover:text-foreground dark:hover:text-[#FFF0DC] hover:bg-[rgba(74,17,26,0.08)] dark:hover:bg-[#FFF0DC]/[0.16]'
            )}
            title="Security Notifications"
            aria-label={
              unreadNotificationsCount > 0
                ? `Notifications, ${unreadNotificationsCount} unread`
                : 'Notifications'
            }
            aria-expanded={isNotificationsOpen}
          >
            <BellSquircleIcon className="h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover:scale-[1.04]" />
            {unreadNotificationsCount > 0 && (
              <span
                className={cn(
                  'inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full font-mono text-[10px] font-semibold leading-none tabular-nums',
                  isNotificationsOpen
                    ? 'bg-[#4A111A] text-[#FFF0DC] dark:bg-[#0B090A]/15 dark:text-[#0B090A]'
                    : 'bg-[#790B13] text-[#FFF0DC] dark:bg-[#FFF0DC] dark:text-[#0B090A]'
                )}
              >
                {unreadDisplay}
              </span>
            )}
          </button>
        </div>

        {/* c) Analyst Account Control + Origin-Aware Matte Popover */}
        <div ref={userMenuRef} className="relative inline-block text-left">
          <button
            ref={chipButtonRef}
            type="button"
            onClick={() => setIsUserMenuOpen((prev) => !prev)}
            className={cn(
              'group flex h-9 items-center gap-2 rounded-[10px] select-none cursor-pointer whitespace-nowrap pl-1.5 pr-2.5',
              'bg-[rgba(121,11,19,0.08)] dark:bg-[#FFF0DC]/[0.08]',
              'hover:bg-[rgba(121,11,19,0.15)] dark:hover:bg-[#FFF0DC]/[0.14]',
              'text-foreground transition-[background-color] duration-150',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13] dark:focus-visible:ring-[#FFF0DC]',
              'max-lg:px-0 max-lg:w-9 max-lg:justify-center'
            )}
            title="Analyst profile and account controls"
            aria-expanded={isUserMenuOpen}
            aria-haspopup="menu"
          >
            {/* 26x26 Nested-Radius Avatar */}
            <div className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[7px] overflow-hidden bg-[#790B13] text-[#FFF0DC] dark:bg-[#FFF0DC] dark:text-[#0B090A]">
              {user?.profile?.avatar_url ? (
                <img
                  src={user.profile.avatar_url}
                  alt={fullName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-mono text-[10px] font-semibold tracking-tight">
                  {initials}
                </span>
              )}
            </div>

            {/* Name & Subtle Role */}
            <div className="hidden lg:flex items-center gap-1.5 min-w-0">
              <span className="text-[12.5px] font-medium text-foreground leading-none font-sans">
                {shortName}
              </span>
              <span className="hidden xl:inline-block text-[10px] font-mono text-muted-foreground leading-none">
                {userRole}
              </span>
            </div>

            {/* Smooth Rotating Chevron */}
            <motion.span
              animate={{ rotate: isUserMenuOpen ? 180 : 0 }}
              transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
              className="text-muted-foreground hidden lg:inline-flex"
            >
              <ChevronDownSquircleIcon className="h-3.5 w-3.5" />
            </motion.span>
          </button>

          {/* Origin-Aware Matte Popover (Outer 16px, Padding 8px, Inner Rows 8px) */}
          <AnimatePresence>
            {isUserMenuOpen && (
              <motion.div
                initial={isReduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.96 }}
                animate={isReduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                exit={isReduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.96 }}
                transition={{ duration: 0.15, ease: [0.23, 1, 0.32, 1] }}
                style={{ transformOrigin: 'top right' }}
                className={cn(
                  'absolute right-0 top-[calc(100%+8px)] w-[300px] rounded-[16px] z-50 overflow-hidden',
                  'bg-[#FFF0DC] dark:bg-[#171416]',
                  'ring-1 ring-[#4A111A]/14 dark:ring-[#FFF0DC]/12',
                  'shadow-[0_20px_48px_-14px_rgba(11,9,10,0.48)]'
                )}
                role="menu"
                aria-label="User Account Menu"
              >
                {/* Identity Block */}
                <div className="p-4 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileModalOpen(true);
                      setIsUserMenuOpen(false);
                    }}
                    className="group/avatar relative h-11 w-11 rounded-[10px] shrink-0 cursor-pointer ring-1 ring-[#4A111A]/15 dark:ring-[#FFF0DC]/15 bg-[#790B13] text-[#FFF0DC] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13]"
                    aria-label="Change profile picture"
                    title="Change profile picture"
                  >
                    {user?.profile?.avatar_url ? (
                      <img
                        src={user.profile.avatar_url}
                        alt={fullName}
                        className="h-full w-full object-cover rounded-[10px]"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center font-mono text-sm font-semibold">
                        {initials}
                      </span>
                    )}

                    <div
                      style={
                        {
                          '--sx-sq-key': '#FFF0DC',
                          '--sx-sq-plane-a': 'rgba(255, 240, 220, 0.90)',
                          '--sx-sq-plane-b': 'rgba(255, 240, 220, 0.68)',
                          '--sx-sq-plane-cap': '#790B13',
                          '--sx-sq-detail': '#0B090A',
                        } as React.CSSProperties
                      }
                      className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-[6px] bg-[#0B090A] text-[#FFF0DC] ring-2 ring-[#FFF0DC] dark:ring-[#171416]"
                    >
                      <CameraSquircleIcon className="h-3 w-3" />
                    </div>
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[13.5px] font-semibold text-foreground truncate font-sans">
                        {fullName}
                      </span>
                      <span className="px-1.5 py-0.5 text-[9.5px] font-mono font-semibold rounded-[5px] bg-[#790B13] text-[#FFF0DC] shrink-0">
                        {userRole}
                      </span>
                    </div>
                    <p className="text-[11.5px] font-mono text-muted-foreground truncate mt-0.5">
                      {userEmail}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className="text-[11px] font-sans text-muted-foreground truncate max-w-[155px]">
                        {config.system_organization_name}
                      </span>
                      {config.mfa_enforced && (
                        <span className="px-1.5 py-0.5 text-[9.5px] font-mono font-medium rounded-[5px] bg-[#4A111A]/10 text-[#790B13] dark:bg-[#FFF0DC]/10 dark:text-[#FFF0DC] shrink-0">
                          MFA active
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="h-px w-full bg-[#4A111A]/10 dark:bg-[#FFF0DC]/8" aria-hidden="true" />

                {/* Menu Rows (Nested 8px radius inside 8px padding) */}
                <div className="p-2 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenSearch) onOpenSearch();
                      setIsUserMenuOpen(false);
                    }}
                    className="flex h-9 w-full items-center justify-between px-2.5 rounded-[8px] hover:bg-[#4A111A]/8 dark:hover:bg-[#FFF0DC]/8 transition-colors duration-150 text-left cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13]"
                    role="menuitem"
                  >
                    <div className="flex items-center gap-2.5">
                      <TerminalSquircleIcon className="h-[18px] w-[18px] shrink-0" />
                      <span className="text-[12.5px] font-medium text-foreground font-sans">
                        Command palette
                      </span>
                    </div>
                    <kbd className="px-1.5 py-0.5 rounded-[5px] font-mono text-[10px] font-medium bg-[#4A111A]/8 text-muted-foreground dark:bg-[#FFF0DC]/8">
                      {isMac ? '⌘K' : 'Ctrl K'}
                    </kbd>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      navigate('/settings?section=account-security');
                    }}
                    className="flex h-9 w-full items-center justify-between px-2.5 rounded-[8px] hover:bg-[#4A111A]/8 dark:hover:bg-[#FFF0DC]/8 transition-colors duration-150 text-left cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13]"
                    role="menuitem"
                  >
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="h-4 w-4 text-muted-foreground" strokeWidth={1.65} />
                      <span className="text-[12.5px] font-medium text-foreground font-sans">
                        Account security &amp; MFA
                      </span>
                    </div>
                  </button>

                  {onOpenHelp && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenHelp();
                        setIsUserMenuOpen(false);
                      }}
                      className="flex h-9 w-full items-center justify-between px-2.5 rounded-[8px] hover:bg-[#4A111A]/8 dark:hover:bg-[#FFF0DC]/8 transition-colors duration-150 text-left cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13]"
                      role="menuitem"
                    >
                      <div className="flex items-center gap-2.5">
                        <HelpCircleSquircleIcon className="h-[18px] w-[18px] shrink-0" />
                        <span className="text-[12.5px] font-medium text-foreground font-sans">
                          Shortcuts &amp; glossary
                        </span>
                      </div>
                      <kbd className="px-1.5 py-0.5 rounded-[5px] font-mono text-[10px] font-medium bg-[#4A111A]/8 text-muted-foreground dark:bg-[#FFF0DC]/8">
                        ?
                      </kbd>
                    </button>
                  )}
                </div>

                <div className="h-px w-full bg-[#4A111A]/10 dark:bg-[#FFF0DC]/8" aria-hidden="true" />

                {/* Sign Out */}
                <div className="p-2">
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="group flex h-9 w-full items-center gap-2.5 px-2.5 rounded-[8px] text-[#790B13] dark:text-[#FFF0DC] hover:bg-[#790B13] hover:text-[#FFF0DC] dark:hover:bg-[#FFF0DC] dark:hover:text-[#0B090A] hover:[--sx-sq-plane-a:#FFF0DC] hover:[--sx-sq-plane-b:rgba(255,240,220,0.76)] hover:[--sx-sq-plane-cap:#FFF0DC] hover:[--sx-sq-key:#FFF0DC] dark:hover:[--sx-sq-plane-a:#790B13] dark:hover:[--sx-sq-plane-b:#2B090E] dark:hover:[--sx-sq-plane-cap:#4A111A] dark:hover:[--sx-sq-key:#0B090A] transition-colors duration-150 text-left cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13] dark:focus-visible:ring-[#FFF0DC]"
                    role="menuitem"
                  >
                    <LogOutSquircleIcon className="h-[18px] w-[18px] shrink-0" />
                    <span className="text-[12.5px] font-medium font-sans">Sign out</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* d) Quiet 1-Click Sign-Out Trigger */}
        <button
          type="button"
          onClick={handleSignOut}
          className="group flex h-9 w-9 items-center justify-center rounded-[10px] select-none cursor-pointer bg-[rgba(43,9,14,0.06)] dark:bg-[#FFF0DC]/[0.12] text-muted-foreground dark:text-[#FFF0DC]/[0.90] hover:bg-[#790B13] hover:text-[#FFF0DC] dark:hover:bg-[#FFF0DC] dark:hover:text-[#0B090A] hover:[--sx-sq-plane-a:#FFF0DC] hover:[--sx-sq-plane-b:rgba(255,240,220,0.76)] hover:[--sx-sq-plane-cap:#FFF0DC] hover:[--sx-sq-key:#FFF0DC] dark:hover:[--sx-sq-plane-a:#790B13] dark:hover:[--sx-sq-plane-b:#2B090E] dark:hover:[--sx-sq-plane-cap:#4A111A] dark:hover:[--sx-sq-key:#0B090A] transition-[background-color,color] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13] dark:focus-visible:ring-[#FFF0DC]"
          title="Sign out"
          aria-label="Sign out"
        >
          <LogOutSquircleIcon className="h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover:scale-[1.04]" />
        </button>
      </div>

      {/* Profile Photo Upload / Customization Dialog */}
      <ProfilePhotoModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />
    </header>
  );
};
