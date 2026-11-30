import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { CommandPalette } from '../glass/CommandPalette';
import { NotificationPanel } from '../glass/NotificationPanel';
import { pageVariants, useReducedMotionPreference, getAccessibleVariants } from '../../lib/motion';
import { useTheme } from '../../context/ThemeContext';
import { useRouter } from '../../context/RouterContext';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { usePlatformSettings } from '../../context/PlatformSettingsContext';
import { usePreferences } from '../../context/PreferencesContext';
import { useToast } from '../toast/ToastContext';
import { playAlertChime } from '../../lib/audio';

const SEVERITY_RANK: Record<string, number> = {
  INFO: 0,
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
};

interface AppShellProps {
  children: (activeModule: string, onNavigate: (moduleId: string) => void) => React.ReactNode;
  initialModule?: string;
}

export const AppShell: React.FC<AppShellProps> = ({ children, initialModule = 'dashboard' }) => {
  const { preferences, updatePreferences } = usePreferences();
  const { config } = usePlatformSettings();
  const { logout } = useAuth();
  const { onAlertNew } = useSocket();
  const { toast } = useToast();

  const [activeModule, setActiveModule] = useState<string>(initialModule);
  const [collapsed, setCollapsed] = useState<boolean>(preferences.sidebarState === 'collapsed');
  const [isMobileNavOpen, setIsMobileNavOpen] = useState<boolean>(false);
  const isReducedMotion = useReducedMotionPreference();
  const accessiblePageVariants = getAccessibleVariants(pageVariants, isReducedMotion);
  const { theme, toggleTheme } = useTheme();
  const { navigate } = useRouter();
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState<boolean>(false);
  const [isScrolled, setIsScrolled] = useState<boolean>(false);
  const mainRef = useRef<HTMLElement>(null);
  const lastActivityRef = useRef<number>(Date.now());

  const handleNavigate = (moduleId: string) => {
    setActiveModule(moduleId);
    navigate(`/${moduleId}`);
    setIsMobileNavOpen(false);
  };

  // Synchronize activeModule when initialModule changes (e.g., direct route navigation)
  useEffect(() => {
    if (initialModule && initialModule !== activeModule) {
      setActiveModule(initialModule);
    }
  }, [initialModule, activeModule]);

  // Reset main content scroll position on route / module transition
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  }, [activeModule]);

  // Responsive: default to icon rail collapsed mode on tablet viewports (768px-1023px)
  useEffect(() => {
    const handleViewportResize = () => {
      const width = window.innerWidth;
      if (width >= 768 && width < 1024) {
        setCollapsed(true);
      }
      if (width >= 768) {
        setIsMobileNavOpen(false);
      }
    };
    if (typeof window !== 'undefined' && window.innerWidth >= 768 && window.innerWidth < 1024) {
      setCollapsed(true);
    }
    window.addEventListener('resize', handleViewportResize);
    return () => window.removeEventListener('resize', handleViewportResize);
  }, []);

  const handleScroll = (e: React.UIEvent<HTMLElement>) => {
    const target = e.currentTarget;
    const scrolled = target.scrollTop > 8;
    if (scrolled !== isScrolled) {
      setIsScrolled(scrolled);
    }
  };

  // Sync sidebar state when Analyst Preferences change in Settings
  useEffect(() => {
    setCollapsed(preferences.sidebarState === 'collapsed');
  }, [preferences.sidebarState]);

  // Global Ctrl+K / Cmd+K (search) and Ctrl+B / Cmd+B (sidebar) shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setCollapsed((prev) => {
          const next = !prev;
          updatePreferences({ sidebarState: next ? 'collapsed' : 'expanded' });
          return next;
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [updatePreferences]);

  // Enforce configurable inactivity session timeout from Security & Auth settings
  useEffect(() => {
    const timeoutMinutes = Math.max(1, Number(config.session_timeout_minutes) || 60);
    const timeoutMs = timeoutMinutes * 60_000;
    lastActivityRef.current = Date.now();

    let lastRecorded = 0;
    const bumpActivity = () => {
      const now = Date.now();
      if (now - lastRecorded > 5_000) {
        lastRecorded = now;
        lastActivityRef.current = now;
      }
    };

    const events: Array<keyof WindowEventMap> = ['mousemove', 'keydown', 'mousedown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, bumpActivity, { passive: true }));

    const intervalId = window.setInterval(async () => {
      if (Date.now() - lastActivityRef.current >= timeoutMs) {
        window.clearInterval(intervalId);
        await logout();
        navigate('/login?reason=timeout');
      }
    }, 15_000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, bumpActivity));
      window.clearInterval(intervalId);
    };
  }, [config.session_timeout_minutes, logout, navigate]);

  // Live alert notifications + optional Web Audio chime from Notifications settings
  useEffect(() => {
    return onAlertNew((alertData) => {
      if (!config.notifications_enabled) return;

      const rawSev = String(alertData?.severity || alertData?.alert?.severity || 'MEDIUM').toUpperCase();
      const threshold = String(config.notifications_min_severity || 'HIGH').toUpperCase();
      const alertRank = SEVERITY_RANK[rawSev] ?? SEVERITY_RANK.MEDIUM;
      const minRank = SEVERITY_RANK[threshold] ?? SEVERITY_RANK.HIGH;
      if (alertRank < minRank) return;

      const title =
        alertData?.title ||
        alertData?.alert?.title ||
        alertData?.rule_name ||
        `${rawSev} Security Alert`;
      const host =
        alertData?.endpoint_hostname ||
        alertData?.alert?.endpoint_hostname ||
        alertData?.hostname ||
        '';
      const detail = host ? `Endpoint: ${host}` : `Severity threshold: ${threshold}+`;

      if (rawSev === 'CRITICAL') {
        toast.error(title, detail);
      } else if (rawSev === 'HIGH') {
        toast.warning(title, detail);
      } else {
        toast.info(title, detail);
      }

      if (preferences.soundEnabled) {
        playAlertChime(rawSev);
      }
    });
  }, [
    onAlertNew,
    config.notifications_enabled,
    config.notifications_min_severity,
    preferences.soundEnabled,
    toast,
  ]);

  // Performance & Battery: Pause animations when tab is inactive/hidden
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        document.documentElement.classList.add('tab-inactive');
      } else {
        document.documentElement.classList.remove('tab-inactive');
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  return (
    <div className="sentinelx-3d-shell relative flex h-screen w-screen overflow-hidden md:p-2.5 md:gap-2.5 text-foreground transition-colors duration-200">
      {/* Primary Collapsible Floating Liquid Glass Sidebar */}
      <Sidebar
        activeModule={activeModule}
        onSelectModule={handleNavigate}
        collapsed={collapsed}
        onToggleCollapse={() => {
          const next = !collapsed;
          setCollapsed(next);
          updatePreferences({ sidebarState: next ? 'collapsed' : 'expanded' });
        }}
        isMobileNavOpen={isMobileNavOpen}
        onCloseMobileNav={() => setIsMobileNavOpen(false)}
        theme={theme}
      />

      {/* Main View Area */}
      <div className="flex flex-1 flex-col overflow-hidden relative min-w-0">
        {/* Top Floating Liquid Glass Header */}
        <TopBar
          activeModule={activeModule}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenSearch={() => setIsSearchOpen(true)}
          onToggleNotifications={() => setIsNotificationsOpen((prev) => !prev)}
          isNotificationsOpen={isNotificationsOpen}
          isScrolled={isScrolled}
          onToggleMobileNav={() => setIsMobileNavOpen((prev) => !prev)}
          isMobileNavOpen={isMobileNavOpen}
        />

        {/* Dynamic Main Body Content with Subdued Page Transitions */}
        <main
          ref={mainRef}
          onScroll={handleScroll}
          className="sentinelx-3d-main flex-1 overflow-y-auto px-3 sm:px-5 pt-4 pb-6 md:px-3 md:pt-5 scroll-smooth focus:outline-none"
          tabIndex={0}
          role="region"
          aria-label="Main content"
        >
          <motion.div
            key={activeModule}
            variants={accessiblePageVariants}
            initial={isReducedMotion ? false : 'initial'}
            animate="animate"
            className="min-h-full max-w-[1536px] mx-auto w-full"
          >
            {children(activeModule, handleNavigate)}
          </motion.div>
        </main>
      </div>

      {/* Liquid Glass Command Palette Modal */}
      <CommandPalette
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onNavigate={handleNavigate}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {/* Liquid Glass Notification Panel Popover */}
      <NotificationPanel
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        onNavigateToAlerts={() => {
          setIsNotificationsOpen(false);
          setActiveModule('alerts');
        }}
        onNavigateToEndpoints={() => {
          setIsNotificationsOpen(false);
          setActiveModule('endpoints');
        }}
      />
    </div>
  );
};
