import React from 'react';
import { motion } from 'motion/react';
import {
  LayoutDashboard,
  Activity,
  Server,
  HardDrive,
  Cpu,
  AlertTriangle,
  ShieldAlert,
  Globe,
  Layers,
  FileText,
  Users,
  Settings,
  PanelLeft,
  Shield,
  Workflow,
} from 'lucide-react';
import { cn } from '../../lib/utils';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Operations',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'events', label: 'Events', icon: Activity },
      { id: 'endpoints', label: 'Endpoints', icon: Server },
      { id: 'log-sources', label: 'Log Sources', icon: HardDrive },
    ],
  },
  {
    title: 'Detection & Triage',
    items: [
      { id: 'detection-rules', label: 'Detection Rules', icon: Cpu },
      { id: 'alerts', label: 'Alerts', icon: AlertTriangle, badge: '3' },
      { id: 'incidents', label: 'Incidents', icon: ShieldAlert, badge: '1' },
      { id: 'playbooks', label: 'Playbooks', icon: Workflow },
    ],
  },
  {
    title: 'Intelligence & Analysis',
    items: [
      { id: 'threat-intel', label: 'Threat Intelligence', icon: Globe },
      { id: 'mitre-attack', label: 'MITRE ATT&CK', icon: Layers },
      { id: 'reports', label: 'Reports', icon: FileText },
    ],
  },
  {
    title: 'Platform',
    items: [
      { id: 'admin', label: 'Administration', icon: Users },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

// Flat export to preserve full backward compatibility with TopBar.tsx and ModulePlaceholder.tsx
export const NAV_ITEMS: NavItem[] = NAV_SECTIONS.flatMap((s) => s.items);

interface SidebarProps {
  activeModule: string;
  onSelectModule: (id: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  collapsed,
  onToggleCollapse,
}) => {
  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 64 : 256 }}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      className={cn(
        'relative flex flex-col select-none z-20 shrink-0 overflow-hidden',
        'bg-[#F7F6F2]/80 dark:bg-[#08090D]/80 backdrop-blur-2xl',
        'border-r border-[#E4E2DC] dark:border-[#292E3A]',
        'shadow-[1px_0_20px_rgba(0,0,0,0.03)] dark:shadow-[1px_0_28px_rgba(0,0,0,0.5)]',
        'transition-colors duration-200'
      )}
      aria-label="Primary Navigation"
    >
      {/* Brand Header */}
      <div
        className={cn(
          'flex h-14 items-center border-b border-[#E4E2DC] dark:border-[#292E3A] px-3.5 shrink-0',
          collapsed ? 'justify-center px-2' : 'justify-between'
        )}
      >
        {collapsed ? (
          <motion.button
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            onClick={onToggleCollapse}
            className={cn(
              'group flex h-8 w-8 items-center justify-center rounded-md select-none cursor-pointer',
              'text-[#4A5160] dark:text-[#D4DAE8] hover:text-[#20232B] dark:hover:text-[#F4F5F8]',
              'hover:bg-white dark:hover:bg-[#171B25]',
              'border border-[#E4E2DC] dark:border-[#292E3A]',
              'transition-[background-color,border-color,color] duration-150 shadow-xs focus:outline-none'
            )}
            title="Expand sidebar (Ctrl+B)"
            aria-label="Expand sidebar"
          >
            <PanelLeft className="h-4 w-4 text-primary" />
          </motion.button>
        ) : (
          <>
            <div className="flex items-center gap-2.5 overflow-hidden">
              {/* Flat Forensic Shield Emblem */}
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20 shadow-xs">
                <Shield className="h-4 w-4" />
              </div>
              <div className="flex flex-col truncate">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-semibold tracking-tight text-[#20232B] dark:text-[#F4F5F8]">
                    Sentinel<span className="text-primary font-bold">X</span>
                  </span>
                  <span className="px-1.5 py-0.5 text-[10px] font-mono font-medium text-[#4A5160] dark:text-[#D4DAE8] bg-[#F0EFEA] dark:bg-white/[0.06] border border-[#E4E2DC] dark:border-white/10 rounded-md leading-tight">
                    SOC
                  </span>
                </div>
              </div>
            </div>

            {/* Sidebar collapse button */}
            <motion.button
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              onClick={onToggleCollapse}
              className={cn(
                'group flex h-7 w-7 shrink-0 items-center justify-center rounded-md select-none cursor-pointer',
                'text-[#4A5160] dark:text-[#D4DAE8] hover:text-[#20232B] dark:hover:text-[#F4F5F8]',
                'hover:bg-white dark:hover:bg-[#171B25]',
                'border border-transparent hover:border-[#E4E2DC] dark:hover:border-[#292E3A]',
                'transition-[background-color,border-color,color] duration-150 focus:outline-none'
              )}
              title="Collapse sidebar (Ctrl+B)"
              aria-label="Collapse sidebar"
            >
              <PanelLeft className="h-4 w-4" />
            </motion.button>
          </>
        )}
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-3">
        {NAV_SECTIONS.map((section, sIdx) => (
          <div key={section.title} className="space-y-1">
            {!collapsed && (
              <div className="px-2.5 pb-1 text-xs font-mono font-medium text-[#646C7B] dark:text-[#A6AFBF] select-none uppercase tracking-wider text-[10px]">
                {section.title}
              </div>
            )}
            {collapsed && sIdx > 0 && (
              <div className="h-[1px] w-6 mx-auto bg-[#E4E2DC] dark:bg-[#292E3A] my-2" />
            )}
            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;

              return (
                <motion.button
                  key={item.id}
                  whileHover={{ x: collapsed ? 0 : 2 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => onSelectModule(item.id)}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    'group relative flex w-full h-9 items-center gap-2.5 px-2.5 text-xs text-left select-none rounded-lg focus:outline-none cursor-pointer',
                    'transition-colors duration-150',
                    collapsed ? 'justify-center px-0' : '',
                    isActive
                      ? 'font-semibold text-primary'
                      : 'text-[#4A5160] dark:text-[#D4DAE8] hover:text-[#20232B] dark:hover:text-[#F4F5F8] hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                  )}
                >
                  {/* Clean active surface step with Emil Kowalski spring transition */}
                  {isActive && (
                    <motion.div
                      layoutId="sidebar-active-indicator"
                      className="absolute inset-0 -z-10 rounded-lg bg-[#E52D20]/10 dark:bg-[#F04444]/15 border border-[#E52D20]/25 dark:border-[#F04444]/35 shadow-[0_1px_6px_rgba(229,45,32,0.12),inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-[0_0_14px_rgba(240,68,68,0.2),inset_0_1px_0_rgba(255,255,255,0.08)]"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    />
                  )}

                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0 transition-colors',
                      isActive
                        ? 'text-primary'
                        : 'text-[#646C7B] dark:text-[#A6AFBF] group-hover:text-[#20232B] dark:group-hover:text-[#F4F5F8]'
                    )}
                  />

                  {!collapsed && (
                    <span className="flex-1 truncate font-medium">
                      {item.label}
                    </span>
                  )}

                  {!collapsed && item.badge && (
                    <span
                      className={cn(
                        'ml-auto inline-flex items-center justify-center min-w-[18px] h-4.5 px-1.5 text-[11px] font-mono font-semibold rounded-md border select-none',
                        item.id === 'alerts'
                          ? 'bg-[#F5B83D]/15 border-[#F5B83D]/30 text-[#F5B83D]'
                          : 'bg-[#FF4545]/15 border-[#FF4545]/30 text-[#FF4545]'
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>
        ))}
      </nav>
    </motion.aside>
  );
};
