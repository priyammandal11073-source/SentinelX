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
  Terminal,
  Menu,
  HelpCircle,
  ShieldCheck,
} from 'lucide-react';
import { NAV_ITEMS, NAV_SECTIONS } from './Sidebar';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';
import { usePlatformSettings } from '../../context/PlatformSettingsContext';
import { SPRINGS, useReducedMotionPreference } from '../../lib/motion';
import { cn } from '../../lib/utils';
import { ProfilePhotoModal } from '../common/ProfilePhotoModal';
import { useLiquidGlassRef } from '../glass/LiquidGlassProvider';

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

  // Breadcrumb derivation from sidebar nav configuration
  const currentSection = NAV_SECTIONS.find((s) => s.items.some((i) => i.id === activeModule));
  const currentItem =
    currentSection?.items.find((i) => i.id === activeModule) ||
    NAV_ITEMS.find((item) => item.id === activeModule);

  const rootBreadcrumb = currentSection?.id === 'system' ? 'System' : (currentSection?.title || 'Monitor');
  const currentItemLabel = currentItem?.label || 'Dashboard';

  // Keep browser document title synchronized with platform title & current module
  useEffect(() => {
    const titleBase = config.system_platform_title?.trim() || 'SentinelX SOC Platform';
    document.title = `${currentItemLabel} — ${titleBase}`;
  }, [currentItemLabel, config.system_platform_title]);

  const isMac = typeof window !== 'undefined' && navigator.platform.toUpperCase().indexOf('MAC') >= 0;

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const userMenuRef = useRef<HTMLDivElement>(null);
  const chipButtonRef = useRef<HTMLButtonElement>(null);
  const headerRef = useLiquidGlassRef<HTMLElement>('chrome');
  const dropdownGlassRef = useLiquidGlassRef<HTMLDivElement>('menu', isUserMenuOpen);
  const isReduced = useReducedMotionPreference();

  // Display user information
  const initials = getUserInitials(user);
  const userRole = user?.role || 'ADMIN';
  const shortName = user?.profile?.first_name || (user?.username === 'admin' ? 'SentinelX' : (user?.username || 'SentinelX'));
  const fullName = user?.profile?.first_name
    ? `${user.profile.first_name} ${user.profile.last_name || ''}`.trim()
    : (user?.username === 'admin' ? 'SentinelX Admin' : (user?.username || 'SentinelX Admin'));
  const userEmail = user?.email || 'admin@sentinelx.local';

  // Keyboard navigation & accessibility within dropdown menu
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

  return (
    <header
      ref={headerRef}
      data-lg-adaptive="true"
      className={cn(
        'lg lg-chrome relative z-20 flex h-16 min-h-[64px] items-center justify-between px-3 sm:px-5 select-none gap-2 sm:gap-4 md:gap-6 mx-2.5 mt-2 md:m-0 rounded-2xl glass-topbar transition-[border-color,background-color] duration-150',
        isScrolled && 'border-[var(--line-strong)]'
      )}
    >
      {/* 1. Breadcrumb (Left, 220px fixed on desktop; compact on mobile) */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1 sm:gap-2 min-w-0 shrink md:w-[220px] md:shrink-0 whitespace-nowrap"
      >
        {/* Mobile Hamburger Menu Trigger (< 768px) */}
        <button
          type="button"
          onClick={onToggleMobileNav}
          className="md:hidden flex h-10 w-10 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[var(--sx-text)] hover:bg-[var(--card-subtle)] active:scale-95 transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Open navigation menu"
          aria-expanded={isMobileNavOpen}
        >
          <Menu className="h-5 w-5" strokeWidth={1.75} />
        </button>

        <span className="hidden sm:inline text-xs font-mono font-medium text-[var(--sx-text-label)]">
          {rootBreadcrumb}
        </span>
        <span className="hidden sm:inline text-[var(--sx-crumb-sep)] text-xs mx-1">/</span>
        <span
          className="text-sm font-semibold text-[var(--sx-text-strong)] truncate max-w-[160px] sm:max-w-none font-sans"
          aria-current="page"
        >
          {currentItemLabel}
        </span>
      </nav>

      {/* 2. Focused Search Trigger (Center, max 560px) */}
      <div className="flex-1 flex justify-center max-w-[560px] mx-auto min-w-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className={cn(
            'group relative flex w-full h-10 items-center justify-between rounded-lg text-xs font-normal select-none cursor-pointer overflow-hidden whitespace-nowrap border border-[var(--line)] bg-[var(--field)]',
            'hover:border-[var(--line-strong)] hover:bg-[var(--card-elevated)]',
            'text-[var(--sx-text-label)] hover:text-[var(--sx-text-strong)]',
            'transition-[border-color,background-color,color] duration-150',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            'px-2.5 lg:pl-3.5 lg:pr-2 gap-3',
            'max-lg:w-10 max-lg:px-0 max-lg:justify-center'
          )}
          title="Open Command Palette (Ctrl+K)"
          aria-label="Open Command Palette"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Search className="h-4 w-4 shrink-0 text-[var(--sx-text-label)] group-hover:text-[var(--sx-text-strong)] transition-colors" strokeWidth={1.75} />
            <span className="truncate text-sm font-normal hidden lg:inline">
              Search or jump to...
            </span>
          </div>

          <kbd className="hidden lg:inline-flex items-center gap-0.5 shrink-0 pointer-events-none">
            {isMac ? '⌘ K' : 'Ctrl K'}
          </kbd>
        </button>
      </div>

      {/* 3. Right Status, Controls & Profile (gap 14px on desktop, compact on mobile) */}
      <div className="flex items-center gap-1.5 sm:gap-3.5 shrink-0">
        {/* a) Pipeline Status */}
        {(() => {
          const epsLabel =
            engineStatus === 'Offline' || pipelineEps === null || pipelineEps === undefined
              ? '—'
              : Number.isInteger(pipelineEps)
                ? pipelineEps.toLocaleString()
                : pipelineEps.toFixed(1);
          const dotColor =
            engineStatus === 'Online'
              ? 'bg-[var(--sx-green)]'
              : engineStatus === 'Degraded'
                ? 'bg-[var(--sx-amber)]'
                : 'bg-[var(--sx-accent)]';
          const statusTitle =
            epsLabel === '—'
              ? `Pipeline ${engineStatus}`
              : `Pipeline ${engineStatus}, ${epsLabel} events per second`;

          return (
            <div
              className="flex items-center gap-1.5 sm:gap-2 text-xs select-none"
              role="status"
              aria-label={statusTitle}
              title={statusTitle}
            >
              <span className={cn('inline-flex rounded-full h-2 w-2 shrink-0', dotColor)} />
              <span className="font-mono text-xs sm:text-[13px] font-semibold text-[var(--sx-text-strong)] tracking-tight tabular-nums">
                {epsLabel}
              </span>
              <span className="font-mono text-[10px] font-medium text-[var(--sx-text-label)] hidden xl:inline">
                EPS
              </span>
            </div>
          );
        })()}

        {/* b) Divider (1px x 24px) */}
        <div className="hidden sm:block w-px h-6 bg-[var(--sx-border)] shrink-0" aria-hidden="true" />

        {/* c) Help & Keyboard Shortcuts */}
        {onOpenHelp && (
          <button
            type="button"
            onClick={onOpenHelp}
            className="hidden sm:flex h-10 w-10 min-h-[40px] min-w-[40px] items-center justify-center rounded-lg select-none cursor-pointer border border-[var(--line)] bg-[var(--card-elevated)] hover:bg-[var(--card-subtle)] hover:border-[var(--line-strong)] text-[var(--sx-text)] hover:text-[var(--sx-text-strong)] transition-[background-color,border-color,color] duration-150"
            title="Keyboard shortcuts & SOC glossary (?)"
            aria-label="Keyboard shortcuts and SOC glossary"
          >
            <HelpCircle className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
          </button>
        )}

        {/* d) Notifications Bell */}
        <button
          type="button"
          onClick={onToggleNotifications}
          className={cn(
            'group relative flex h-10 w-10 min-h-[40px] min-w-[40px] items-center justify-center rounded-lg select-none cursor-pointer border border-[var(--line)] bg-[var(--card-elevated)] hover:bg-[var(--card-subtle)] hover:border-[var(--line-strong)]',
            isNotificationsOpen
              ? 'border-[var(--line-strong)] bg-[var(--card-subtle)] text-[var(--sx-text-strong)]'
              : 'text-[var(--sx-text)] hover:text-[var(--sx-text-strong)]',
            'transition-[background-color,border-color,color] duration-150'
          )}
          title="Security Notifications"
          aria-label={unreadNotificationsCount > 0 ? `Notifications, ${unreadNotificationsCount} unread` : 'Notifications'}
          aria-expanded={isNotificationsOpen}
        >
          <Bell className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
          {unreadNotificationsCount > 0 && (
            <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[var(--red)] ring-2 ring-[var(--card-elevated)]" />
          )}
        </button>

        {/* d) Account Chip with Dropdown Menu (Restrained Neutral) */}
        <div ref={userMenuRef} className="relative inline-block text-left">
          <button
            ref={chipButtonRef}
            type="button"
            onClick={() => setIsUserMenuOpen((prev) => !prev)}
            className={cn(
              'group flex h-10 min-h-[40px] items-center gap-2 rounded-lg select-none cursor-pointer whitespace-nowrap pl-1.5 pr-2.5',
              'border border-[var(--line)] bg-[var(--card-elevated)] hover:bg-[var(--card-subtle)] hover:border-[var(--line-strong)] text-foreground',
              'transition-[border-color,background-color,transform] duration-150 active:scale-[0.98]',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              'max-lg:px-0 max-lg:w-10 max-lg:justify-center'
            )}
            title="Analyst profile and account controls"
            aria-expanded={isUserMenuOpen}
            aria-haspopup="menu"
          >
            {/* 28px rounded avatar */}
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md overflow-hidden bg-primary text-primary-foreground">
              {user?.profile?.avatar_url ? (
                <img
                  src={user.profile.avatar_url}
                  alt={fullName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-mono text-[11px] font-semibold">
                  {initials}
                </span>
              )}
            </div>

            {/* Display name */}
            <span className="text-xs font-medium text-foreground leading-none hidden lg:inline font-sans">
              {shortName}
            </span>

            {/* Role Tag */}
            <span className="hidden lg:inline-block px-1.5 py-0.5 text-[10px] font-mono font-medium text-muted-foreground bg-[var(--card)] border border-[var(--line)] rounded leading-none select-none">
              {userRole}
            </span>

            {/* Chevron */}
            <motion.span
              animate={{ rotate: isUserMenuOpen ? 180 : 0 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="text-muted-foreground hidden lg:inline-flex"
            >
              <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
            </motion.span>
          </button>

          {/* Account Dropdown Menu (Nested radius: 16px outer / 8px padding / 8px inner rows) */}
          <AnimatePresence>
            {isUserMenuOpen && (
              <motion.div
                ref={dropdownGlassRef}
                data-lg-adaptive="true"
                initial={isReduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                animate={isReduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                exit={isReduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                style={{ transformOrigin: 'top right' }}
                className={cn(
                  'lg absolute right-0 top-[calc(100%+8px)] w-[312px] rounded-2xl z-50 overflow-hidden',
                  'border border-[var(--line-strong)] bg-[var(--card)] shadow-[var(--glass-shadow-prominent)]'
                )}
                role="menu"
                aria-label="User Account Menu"
              >
                {/* Menu Header */}
                <div className="p-4 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileModalOpen(true);
                      setIsUserMenuOpen(false);
                    }}
                    className="group/avatar relative h-12 w-12 rounded-xl shrink-0 cursor-pointer border border-[var(--line)] bg-[var(--card-elevated)] focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label="Change profile picture"
                    title="Change profile picture"
                  >
                    {user?.profile?.avatar_url ? (
                      <img
                        src={user.profile.avatar_url}
                        alt={fullName}
                        className="h-full w-full object-cover rounded-xl"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center font-mono text-base font-semibold text-foreground">
                        {initials}
                      </span>
                    )}

                    <div className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-md bg-primary text-primary-foreground border border-[var(--card)]">
                      <Camera className="h-3 w-3" strokeWidth={1.75} />
                    </div>
                  </button>

                  {/* User Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground truncate font-sans">
                        {fullName}
                      </span>
                      <span className="px-1.5 py-0.5 text-[10px] font-mono font-medium text-muted-foreground bg-[var(--card-elevated)] border border-[var(--line)] rounded shrink-0">
                        {userRole}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-muted-foreground truncate mt-0.5">
                      {userEmail}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className="text-[11px] font-sans text-muted-foreground truncate max-w-[155px]">
                        {config.system_organization_name}
                      </span>
                      {config.mfa_enforced && (
                        <span className="px-1.5 py-0.5 text-[10px] font-mono font-medium rounded bg-status-online/10 text-status-online border border-status-online/25 shrink-0">
                          MFA Policy
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="h-px w-full bg-[var(--line)]" aria-hidden="true" />

                {/* Actions (Appearance toggle + Command Palette) */}
                <div className="p-2 space-y-1">
                  <div className="flex h-10 items-center justify-between px-2 rounded-lg select-none">
                    <div className="flex items-center gap-2.5">
                      {theme === 'dark' ? (
                        <Moon className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                      ) : (
                        <Sun className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                      )}
                      <span className="text-xs font-medium text-foreground font-sans">
                        Appearance
                      </span>
                    </div>

                    {/* Segmented Theme Toggle (Nested 10px outer / 2px pad / 8px inner) */}
                    <div
                      className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--card-subtle)] border border-[var(--line)]"
                      role="group"
                      aria-label="Theme selection"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (theme !== 'dark') onToggleTheme();
                        }}
                        className={cn(
                          'relative flex h-7 items-center gap-1.5 px-2.5 rounded-md text-xs font-medium cursor-pointer select-none transition-colors duration-150',
                          theme === 'dark'
                            ? 'text-primary-foreground'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                        aria-pressed={theme === 'dark'}
                      >
                        {theme === 'dark' && (
                          <motion.span
                            layoutId={isReduced ? undefined : 'topbar-theme-pill'}
                            transition={SPRINGS.tab}
                            className="absolute inset-0 rounded-md bg-primary z-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10 inline-flex items-center gap-1.5">
                          <Moon className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>Dark</span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (theme !== 'light') onToggleTheme();
                        }}
                        className={cn(
                          'relative flex h-7 items-center gap-1.5 px-2.5 rounded-md text-xs font-medium cursor-pointer select-none transition-colors duration-150',
                          theme === 'light'
                            ? 'text-primary-foreground'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                        aria-pressed={theme === 'light'}
                      >
                        {theme === 'light' && (
                          <motion.span
                            layoutId={isReduced ? undefined : 'topbar-theme-pill'}
                            transition={SPRINGS.tab}
                            className="absolute inset-0 rounded-md bg-primary z-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10 inline-flex items-center gap-1.5">
                          <Sun className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>Light</span>
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Row 2: Command palette */}
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenSearch) onOpenSearch();
                      setIsUserMenuOpen(false);
                    }}
                    className="flex h-10 w-full items-center justify-between px-2 rounded-lg hover:bg-[var(--card-subtle)] transition-colors duration-150 text-left cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    role="menuitem"
                  >
                    <div className="flex items-center gap-2.5">
                      <Terminal className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                      <span className="text-xs font-medium text-foreground font-sans">
                        Command palette
                      </span>
                    </div>

                    <kbd>{isMac ? '⌘ K' : 'Ctrl K'}</kbd>
                  </button>

                  {/* Row 2b: Account Security */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      navigate('/settings?section=account-security');
                    }}
                    className="flex h-10 w-full items-center justify-between px-2 rounded-lg hover:bg-[var(--card-subtle)] transition-colors duration-150 text-left cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    role="menuitem"
                  >
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                      <span className="text-xs font-medium text-foreground font-sans">
                        Account Security &amp; MFA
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
                      className="flex h-10 w-full items-center justify-between px-2 rounded-lg hover:bg-[var(--card-subtle)] transition-colors duration-150 text-left cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      role="menuitem"
                    >
                      <div className="flex items-center gap-2.5">
                        <HelpCircle className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                        <span className="text-xs font-medium text-foreground font-sans">
                          Shortcuts &amp; glossary
                        </span>
                      </div>
                      <kbd>?</kbd>
                    </button>
                  )}
                </div>

                <div className="h-px w-full bg-[var(--line)]" aria-hidden="true" />

                {/* Sign Out session */}
                <div className="p-2">
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex h-10 w-full items-center gap-2.5 px-2.5 rounded-lg text-severity-critical hover:bg-severity-critical/10 transition-colors duration-150 text-left cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    role="menuitem"
                  >
                    <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    <span className="text-xs font-medium font-sans">
                      Sign out session
                    </span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Profile Photo Upload / Customization Dialog */}
      <ProfilePhotoModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />
    </header>
  );
};
