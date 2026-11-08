import React from 'react';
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
        'relative flex flex-col glass-sidebar shadow-glass-prominent transition-all duration-200 select-none z-20',
        collapsed ? 'w-16' : 'w-64'
      )}
      aria-label="Primary Navigation"
    >
      {/* Brand Header */}
      <div
        className={cn(
          'flex h-14 items-center border-b border-black/[0.06] dark:border-white/[0.06] bg-black/[0.01] dark:bg-white/[0.02]',
          collapsed ? 'justify-center px-2' : 'justify-between px-3.5'
        )}
      >
        {collapsed ? (
          <button
            onClick={onToggleCollapse}
            className={cn(
              'group flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-150 select-none',
              'text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400',
              'bg-black/[0.03] hover:bg-blue-500/10 dark:bg-white/[0.04] dark:hover:bg-blue-500/20',
              'border border-black/[0.06] hover:border-blue-500/30 dark:border-white/[0.08] dark:hover:border-blue-400/30',
              'shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)] dark:shadow-[0_0_12px_rgba(59,130,246,0.25)]',
              'active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'
            )}
            title="Expand sidebar (Ctrl+B)"
            aria-label="Expand sidebar"
          >
            <PanelLeft className="h-4.5 w-4.5 text-blue-600 dark:text-blue-400 transition-transform duration-150 group-hover:scale-110" />
          </button>
        ) : (
          <>
            <div className="flex items-center gap-3 overflow-hidden">
              {/* Luminous Apple Liquid Glass Shield Emblem */}
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500/20 via-indigo-500/15 to-purple-600/10 dark:from-blue-500/25 dark:via-indigo-500/20 dark:to-purple-600/15 text-blue-600 dark:text-blue-400 border border-blue-400/30 dark:border-blue-400/50 shadow-[0_0_16px_-2px_rgba(59,130,246,0.35),inset_0_1px_1px_0_rgba(255,255,255,0.4)] transition-transform duration-200 hover:scale-105">
                <Shield className="h-4.5 w-4.5 drop-shadow-[0_0_6px_rgba(59,130,246,0.6)]" />
              </div>
              <div className="flex flex-col truncate">
                <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                  Sentinel<span className="text-blue-600 dark:text-blue-400 font-extrabold">X</span>
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="px-1.5 py-0.2 text-[9px] uppercase font-mono tracking-widest font-bold text-blue-700 dark:text-blue-300 bg-blue-500/15 border border-blue-500/30 dark:border-blue-400/25 rounded-full leading-tight">
                    SOC Platform
                  </span>
                </div>
              </div>
            </div>

            {/* Apple-style sidebar collapse button */}
            <button
              onClick={onToggleCollapse}
              className={cn(
                'group flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-all duration-150 select-none',
                'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white',
                'bg-black/[0.03] hover:bg-black/[0.07] dark:bg-white/[0.04] dark:hover:bg-white/[0.10]',
                'border border-black/[0.06] hover:border-black/[0.12] dark:border-white/[0.08] dark:hover:border-white/[0.20]',
                'shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]',
                'active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40'
              )}
              title="Collapse sidebar (Ctrl+B)"
              aria-label="Collapse sidebar"
            >
              <PanelLeft className="h-4.5 w-4.5 transition-transform duration-150 group-hover:scale-105" />
            </button>
          </>
        )}
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-1 glass-scrollbar">
        {NAV_SECTIONS.map((section, sIdx) => (
          <div key={section.title} className={cn('space-y-0.5', sIdx > 0 && 'pt-1.5')}>
            {!collapsed && (
              <div className="px-3 pb-0.5 text-[9px] font-mono font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400/70 select-none">
                {section.title}
              </div>
            )}
            {collapsed && sIdx > 0 && (
              <div className="h-[1px] w-6 mx-auto bg-gradient-to-r from-transparent via-slate-300 dark:via-white/10 to-transparent my-1.5" />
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
                    'group relative flex w-full items-center gap-3 px-3 py-2 text-xs transition-all duration-150 text-left select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.98]',
                    collapsed ? 'justify-center rounded-xl px-2' : 'rounded-full',
                    isActive
                      ? 'glass-sidebar-active font-bold'
                      : 'text-slate-700 dark:text-slate-300 font-semibold hover:text-slate-950 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] hover:border hover:border-black/[0.06] dark:hover:border-white/[0.08] hover:shadow-sm hover:translate-x-0.5'
                  )}
                >
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0 transition-all duration-200',
                      isActive
                        ? 'text-blue-600 dark:text-blue-300 drop-shadow-[0_0_8px_rgba(59,130,246,0.5)]'
                        : 'text-slate-500 dark:text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 group-hover:scale-105'
                    )}
                  />

                  {!collapsed && (
                    <span
                      className={cn(
                        'flex-1 truncate',
                        isActive
                          ? 'text-blue-900 dark:text-white font-bold'
                          : 'text-slate-700 dark:text-slate-300 font-semibold group-hover:text-slate-950 dark:group-hover:text-white'
                      )}
                    >
                      {item.label}
                    </span>
                  )}

                  {!collapsed && item.badge && (
                    <span
                      className={cn(
                        'ml-auto inline-flex items-center justify-center min-w-[20px] h-4.5 px-1.5 text-[10px] font-mono font-bold rounded-full select-none shadow-sm backdrop-blur-md',
                        item.id === 'alerts'
                          ? 'bg-amber-500/20 border border-amber-500/40 text-amber-800 dark:bg-amber-500/25 dark:border-amber-400/50 dark:text-amber-200 dark:shadow-[0_0_10px_rgba(245,158,11,0.45)]'
                          : 'bg-rose-500/20 border border-rose-500/40 text-rose-800 dark:bg-rose-500/25 dark:border-rose-400/50 dark:text-rose-200 dark:shadow-[0_0_10px_rgba(244,63,94,0.5)] animate-pulse'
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
