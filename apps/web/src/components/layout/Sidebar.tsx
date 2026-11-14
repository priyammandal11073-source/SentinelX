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
    <aside
      className={cn(
        'relative flex flex-col glass-sidebar shadow-glass-prominent transition-[width] duration-standard ease-enter select-none z-20 will-change-[width]',
        collapsed ? 'w-16' : 'w-64'
      )}
      aria-label="Primary Navigation"
    >
      {/* Brand Header */}
      <div
        className={cn(
          'flex h-14 items-center border-b border-border bg-transparent px-3.5',
          collapsed ? 'justify-center px-2' : 'justify-between'
        )}
      >
        {collapsed ? (
          <button
            onClick={onToggleCollapse}
            className={cn(
              'group flex h-8 w-8 items-center justify-center rounded-lg select-none',
              'text-muted-foreground hover:text-foreground hover:bg-surface-elevated',
              'border border-border transition-[transform,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.96]',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'
            )}
            title="Expand sidebar (Ctrl+B)"
            aria-label="Expand sidebar"
          >
            <PanelLeft className="h-4 w-4 text-primary" />
          </button>
        ) : (
          <>
            <div className="flex items-center gap-2.5 overflow-hidden">
              {/* Flat Forensic Shield Emblem */}
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary border border-primary/20">
                <Shield className="h-4 w-4" />
              </div>
              <div className="flex flex-col truncate">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-semibold tracking-tight text-foreground">
                    Sentinel<span className="text-primary font-bold">X</span>
                  </span>
                  <span className="px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground bg-surface-elevated border border-border rounded-md leading-tight">
                    SOC
                  </span>
                </div>
              </div>
            </div>

            {/* Sidebar collapse button */}
            <button
              onClick={onToggleCollapse}
              className={cn(
                'group flex h-7 w-7 shrink-0 items-center justify-center rounded-lg select-none',
                'text-muted-foreground hover:text-foreground hover:bg-surface-elevated',
                'border border-transparent hover:border-border transition-[transform,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.96]',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'
              )}
              title="Collapse sidebar (Ctrl+B)"
              aria-label="Collapse sidebar"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-3">
        {NAV_SECTIONS.map((section, sIdx) => (
          <div key={section.title} className="space-y-1">
            {!collapsed && (
              <div className="px-2.5 pb-1 text-xs font-medium text-muted-foreground select-none">
                {section.title}
              </div>
            )}
            {collapsed && sIdx > 0 && (
              <div className="h-[1px] w-6 mx-auto bg-border my-2" />
            )}
            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => onSelectModule(item.id)}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    'group relative flex w-full h-9 items-center gap-2.5 px-2.5 text-xs text-left select-none rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
                    'transition-[transform,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]',
                    collapsed ? 'justify-center' : '',
                    isActive
                      ? 'font-medium text-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-surface-elevated'
                  )}
                >
                  {/* Clean active surface step with Emil Kowalski spring transition */}
                  {isActive && (
                    <motion.div
                      layoutId="sidebar-active-indicator"
                      className="absolute inset-0 -z-10 glass-sidebar-active rounded-lg"
                      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                    />
                  )}

                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0 transition-colors',
                      isActive
                        ? 'text-primary'
                        : 'text-muted-foreground group-hover:text-foreground'
                    )}
                  />

                  {!collapsed && (
                    <span className="flex-1 truncate">
                      {item.label}
                    </span>
                  )}

                  {!collapsed && item.badge && (
                    <span
                      className={cn(
                        'ml-auto inline-flex items-center justify-center min-w-[18px] h-4.5 px-1.5 text-[11px] font-mono rounded-md border select-none',
                        item.id === 'alerts'
                          ? 'bg-severity-medium/15 border-severity-medium/30 text-severity-medium'
                          : 'bg-severity-critical/15 border-severity-critical/30 text-severity-critical'
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>
    </aside>
  );
};
