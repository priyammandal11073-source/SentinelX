import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { CommandPalette } from '../glass/CommandPalette';
import { NotificationPanel } from '../glass/NotificationPanel';
import { pageVariants, useReducedMotionPreference, getAccessibleVariants } from '../../lib/motion';
import { useTheme } from '../../context/ThemeContext';
import { useRouter } from '../../context/RouterContext';

interface AppShellProps {
  children: (activeModule: string, onNavigate: (moduleId: string) => void) => React.ReactNode;
  initialModule?: string;
}

export const AppShell: React.FC<AppShellProps> = ({ children, initialModule = 'dashboard' }) => {
  const [activeModule, setActiveModule] = useState<string>(initialModule);
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState<boolean>(false);
  const isReducedMotion = useReducedMotionPreference();
  const accessiblePageVariants = getAccessibleVariants(pageVariants, isReducedMotion);
  const { theme, toggleTheme } = useTheme();
  const { navigate } = useRouter();
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState<boolean>(false);
  const [isScrolled, setIsScrolled] = useState<boolean>(false);
  const mainRef = useRef<HTMLElement>(null);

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

  // Global Ctrl+K / Cmd+K (search) and Ctrl+B / Cmd+B (sidebar) shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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
    <div className="relative flex h-screen w-screen overflow-hidden bg-[#F7F6F2] dark:bg-[#08090D] text-foreground transition-colors duration-200">
      {/* Primary Collapsible Sidebar */}
      <Sidebar
        activeModule={activeModule}
        onSelectModule={handleNavigate}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(!collapsed)}
        isMobileNavOpen={isMobileNavOpen}
        onCloseMobileNav={() => setIsMobileNavOpen(false)}
      />

      {/* Main View Area */}
      <div className="flex flex-1 flex-col overflow-hidden relative min-w-0">
        {/* Top Header */}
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
          className="flex-1 overflow-y-auto p-6 scroll-smooth focus:outline-none"
          tabIndex={0}
          role="region"
          aria-label="Main content"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeModule}
              variants={accessiblePageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="min-h-full max-w-[1536px] mx-auto w-full"
            >
              {children(activeModule, handleNavigate)}
            </motion.div>
          </AnimatePresence>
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
