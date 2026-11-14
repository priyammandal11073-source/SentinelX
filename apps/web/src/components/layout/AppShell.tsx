import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { MobileBottomNav } from './MobileBottomNav';
import { MobileNavDrawer } from './MobileNavDrawer';
import { ProfilePhotoModal } from '../common/ProfilePhotoModal';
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
  const isReducedMotion = useReducedMotionPreference();
  const accessiblePageVariants = getAccessibleVariants(pageVariants, isReducedMotion);
  const { theme, toggleTheme } = useTheme();
  const { navigate } = useRouter();
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState<boolean>(false);
  const [isScrolled, setIsScrolled] = useState<boolean>(false);
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState<boolean>(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const mainRef = useRef<HTMLElement>(null);

  const handleNavigate = (moduleId: string) => {
    setActiveModule(moduleId);
    navigate(`/${moduleId}`);
  };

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
      />

      {/* Main View Area */}
      <div className="flex flex-1 flex-col overflow-hidden relative">
        {/* Top Header */}
        <TopBar
          activeModule={activeModule}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenSearch={() => setIsSearchOpen(true)}
          onToggleNotifications={() => setIsNotificationsOpen((prev) => !prev)}
          isNotificationsOpen={isNotificationsOpen}
          isScrolled={isScrolled}
        />

        {/* Dynamic Main Body Content with Subdued Page Transitions */}
        <main
          ref={mainRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6 pb-24 md:pb-6 scroll-smooth overflow-x-hidden"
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

      {/* Mobile Bottom Navigation Bar (md:hidden) */}
      <MobileBottomNav
        activeModule={activeModule}
        onNavigate={handleNavigate}
        onOpenMore={() => setIsMobileMoreOpen(true)}
        isMoreOpen={isMobileMoreOpen}
      />

      {/* Mobile More Navigation Drawer (md:hidden) */}
      <MobileNavDrawer
        isOpen={isMobileMoreOpen}
        onClose={() => setIsMobileMoreOpen(false)}
        activeModule={activeModule}
        onNavigate={handleNavigate}
        onOpenProfileModal={() => setIsProfileModalOpen(true)}
      />

      {/* Profile Photo Modal */}
      <ProfilePhotoModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />

      {/* Liquid Glass Command Palette Modal */}
      <CommandPalette
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onNavigate={setActiveModule}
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
