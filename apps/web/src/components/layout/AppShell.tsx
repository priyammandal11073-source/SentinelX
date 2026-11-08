import React, { useState, useEffect } from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { CommandPalette } from '../glass/CommandPalette';
import { NotificationPanel } from '../glass/NotificationPanel';

interface AppShellProps {
  children: (activeModule: string, onNavigate: (moduleId: string) => void) => React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const [activeModule, setActiveModule] = useState<string>('dashboard');
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('sentinelx_theme') as 'dark' | 'light' | null;
      if (saved) return saved;
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }
    return 'dark';
  });
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState<boolean>(false);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    localStorage.setItem('sentinelx_theme', nextTheme);
    const root = document.documentElement;
    if (nextTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  };

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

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

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-transparent text-foreground">
      {/* Ambient background depth mesh: pure deep dark nocturnal shades in dark mode, airy pastel in light mode */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        {/* Upper-left: soft airy sky-blue in light, deep midnight sapphire in dark */}
        <div className="absolute -top-[15%] left-[8%] h-[560px] w-[560px] rounded-full bg-sky-200/25 dark:bg-blue-950/45 blur-[140px]" />
        {/* Upper-right: gentle periwinkle in light, deep midnight indigo in dark */}
        <div className="absolute top-[20%] -right-[8%] h-[520px] w-[520px] rounded-full bg-indigo-200/25 dark:bg-indigo-950/40 blur-[150px]" />
        {/* Mid-screen: pale violet in light, deep royal violet in dark */}
        <div className="absolute top-[58%] left-[22%] h-[480px] w-[480px] rounded-full bg-purple-200/20 dark:bg-purple-950/35 blur-[130px]" />
        {/* Lower-right: soft periwinkle in light, deep nocturnal cobalt in dark (no white) */}
        <div className="absolute -bottom-[10%] right-[12%] h-[540px] w-[540px] rounded-full bg-sky-100/20 dark:bg-blue-950/45 blur-[140px]" />
      </div>

      {/* Primary Collapsible Sidebar */}
      <Sidebar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(!collapsed)}
      />

      {/* Main View Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top Header */}
        <TopBar
          activeModule={activeModule}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenSearch={() => setIsSearchOpen(true)}
          onToggleNotifications={() => setIsNotificationsOpen((prev) => !prev)}
          isNotificationsOpen={isNotificationsOpen}
        />

        {/* Dynamic Main Body Content */}
        <main className="flex-1 overflow-y-auto p-5 sm:p-6">
          {children(activeModule, setActiveModule)}
        </main>
      </div>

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
