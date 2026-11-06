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
  ChevronLeft,
  ChevronRight,
  Shield,
} from 'lucide-react';
import { cn } from '../../lib/utils';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'events', label: 'Events', icon: Activity },
  { id: 'endpoints', label: 'Endpoints', icon: Server },
  { id: 'log-sources', label: 'Log Sources', icon: HardDrive },
  { id: 'detection-rules', label: 'Detection Rules', icon: Cpu },
  { id: 'alerts', label: 'Alerts', icon: AlertTriangle, badge: '3' },
  { id: 'incidents', label: 'Incidents', icon: ShieldAlert, badge: '1' },
  { id: 'threat-intel', label: 'Threat Intelligence', icon: Globe },
  { id: 'mitre-attack', label: 'MITRE ATT&CK', icon: Layers },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'admin', label: 'Administration', icon: Users },
  { id: 'settings', label: 'Settings', icon: Settings },
];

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
        'relative flex flex-col border-r border-border bg-surface transition-all duration-200 select-none z-20',
        collapsed ? 'w-16' : 'w-60'
      )}
      aria-label="Primary Navigation"
    >
      {/* Brand Header */}
      <div className="flex h-14 items-center border-b border-border px-3.5">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground font-semibold shadow-sm">
            <Shield className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="flex flex-col truncate">
              <span className="text-sm font-semibold tracking-tight text-foreground">
                Sentinel<span className="text-primary">X</span>
              </span>
              <span className="text-[10px] uppercase font-mono tracking-wider text-muted-foreground">
                SOC Platform
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeModule === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onSelectModule(item.id)}
              title={collapsed ? item.label : undefined}
              className={cn(
                'group flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-xs font-medium transition-colors text-left focus:outline-none focus:ring-1 focus:ring-ring',
                isActive
                  ? 'bg-muted text-foreground font-semibold border-l-2 border-primary pl-2'
                  : 'text-muted-foreground hover:bg-surface-elevated hover:text-foreground'
              )}
            >
              <Icon
                className={cn(
                  'h-4 w-4 shrink-0 transition-colors',
                  isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'
                )}
              />
              {!collapsed && (
                <span className="flex-1 truncate">{item.label}</span>
              )}
              {!collapsed && item.badge && (
                <span
                  className={cn(
                    'ml-auto rounded-sm px-1.5 py-0.5 text-[10px] font-mono font-medium',
                    item.id === 'alerts'
                      ? 'bg-severity-high/15 text-severity-high border border-severity-high/30'
                      : 'bg-severity-critical/15 text-severity-critical border border-severity-critical/30'
                  )}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Collapse Toggle Footer */}
      <div className="border-t border-border p-2">
        <button
          onClick={onToggleCollapse}
          className="flex w-full items-center justify-center gap-2 rounded-md p-2 text-xs font-medium text-muted-foreground hover:bg-surface-elevated hover:text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <>
              <ChevronLeft className="h-4 w-4" />
              <span className="text-xs">Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
};
