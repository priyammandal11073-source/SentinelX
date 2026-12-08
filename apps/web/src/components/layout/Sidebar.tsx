import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  DashboardIcon,
  AlertsIcon,
  IncidentsIcon,
  EventsIcon,
  EndpointsIcon,
  LogSourcesIcon,
  ThreatIntelIcon,
  MitreAttackIcon,
  DetectionRulesIcon,
  PlaybooksIcon,
  ReportsIcon,
  AdministrationIcon,
  UiAuditIcon,
  SettingsIcon,
  PanelLeftClose,
  type SentinelIcon,
} from '../icons';
import { cn } from '../../lib/utils';
import { EASING, useReducedMotionPreference } from '../../lib/motion';
import { BrandLogo } from '../common/BrandLogo';
import { useLiquidGlassRef } from '../glass/LiquidGlassProvider';
import { useAuth } from '../../context/AuthContext';
import type { EngineStatus } from './TopBar';

export interface NavItem {
  id: string;
  label: string;
  icon: SentinelIcon | React.ComponentType<{ className?: string; strokeWidth?: number | string }>;
  badge?: string | number;
  badgeColor?: 'red' | 'amber' | 'blue';
  permissionModule?: string;
  requiredRoles?: Array<'ADMIN' | 'SOC_MANAGER' | 'INCIDENT_RESPONDER' | 'SECURITY_ANALYST'>;
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export interface NavSection {
  id: string;
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'monitor',
    label: 'Monitor',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: DashboardIcon, permissionModule: 'dashboard' },
      { id: 'alerts', label: 'Alerts', icon: AlertsIcon, badgeColor: 'amber', permissionModule: 'alerts' },
      { id: 'incidents', label: 'Incidents', icon: IncidentsIcon, badgeColor: 'red', permissionModule: 'incidents' },
    ],
  },
  {
    id: 'investigate',
    label: 'Investigate',
    items: [
      { id: 'events', label: 'Events', icon: EventsIcon, permissionModule: 'events' },
      { id: 'endpoints', label: 'Endpoints', icon: EndpointsIcon, permissionModule: 'endpoints' },
      { id: 'log-sources', label: 'Log Sources', icon: LogSourcesIcon, permissionModule: 'endpoints' },
      { id: 'threat-intel', label: 'Threat Intelligence', icon: ThreatIntelIcon, permissionModule: 'iocs' },
      { id: 'mitre-attack', label: 'MITRE ATT&CK', icon: MitreAttackIcon, permissionModule: 'rules' },
      { id: 'detection-rules', label: 'Detection Rules', icon: DetectionRulesIcon, permissionModule: 'rules' },
    ],
  },
  {
    id: 'operate',
    label: 'Operate',
    items: [
      { id: 'playbooks', label: 'Playbooks', icon: PlaybooksIcon, permissionModule: 'playbooks' },
      { id: 'reports', label: 'Reports', icon: ReportsIcon, permissionModule: 'reports' },
    ],
  },
];

export const SYSTEM_ITEMS: NavItem[] = [
  { id: 'admin', label: 'Administration', icon: AdministrationIcon, requiredRoles: ['ADMIN'] },
  { id: 'ui-audit', label: 'UI Audit & Repair', icon: UiAuditIcon, requiredRoles: ['ADMIN', 'SOC_MANAGER'] },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

// Preserves backward compatibility with TopBar.tsx and other consumers
export const NAV_SECTIONS: NavSection[] = [
  { id: 'monitor', title: 'Monitor', items: NAV_GROUPS[0].items },
  { id: 'investigate', title: 'Investigate', items: NAV_GROUPS[1].items },
  { id: 'operate', title: 'Operate', items: NAV_GROUPS[2].items },
  { id: 'system', title: 'System', items: SYSTEM_ITEMS },
];

// Flat export of all 14 items preserving backward compatibility
export const NAV_ITEMS: NavItem[] = [
  ...NAV_GROUPS.flatMap((g) => g.items),
  ...SYSTEM_ITEMS,
];

export interface SidebarProps {
  activeModule: string;
  onSelectModule: (id: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  openAlertsCount?: number;
  activeIncidentsCount?: number;
  engineStatus?: EngineStatus;
  pipelineEps?: number | null;
  epsHistory?: number[];
  isMobileNavOpen?: boolean;
  onCloseMobileNav?: () => void;
  theme?: 'dark' | 'light';
}

interface TooltipState {
  top: number;
  label: string;
  badge?: string | number;
  badgeColor?: 'red' | 'amber' | 'blue';
}

function formatBadge(badge?: string | number): string | null {
  if (badge === undefined || badge === null) return null;
  const num = typeof badge === 'number' ? badge : parseInt(String(badge), 10);
  if (isNaN(num)) return String(badge);
  if (num <= 0) return null;
  if (num > 99) return '99+';
  return String(num);
}

function getSpineGradient(startT: number, endT: number, isDark = true): string {
  const clampedStart = Math.max(0, Math.min(1, startT));
  const clampedEnd = Math.max(0, Math.min(1, endT));
  const startAlpha = (0.14 + clampedStart * 0.86).toFixed(3);
  const endAlpha = (0.14 + clampedEnd * 0.86).toFixed(3);
  if (!isDark) {
    return `linear-gradient(to bottom, rgba(215, 37, 23, ${startAlpha}), rgba(215, 37, 23, ${endAlpha}))`;
  }
  return `linear-gradient(to bottom, rgba(229, 72, 77, ${startAlpha}), rgba(229, 72, 77, ${endAlpha}))`;
}

function buildSparklinePath(values: number[]): string {
  if (!values || values.length < 2) {
    return 'M0 18 L200 18';
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, 1);
  return values
    .map((v, idx) => {
      const x = (idx / (values.length - 1)) * 200;
      const y = max === min ? 12 : 20 - ((v - min) / span) * 14;
      return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

function formatEpsValue(eps: number | null | undefined, status: EngineStatus): string {
  if (status === 'Offline' || eps === null || eps === undefined) return '—';
  return Number.isInteger(eps) ? eps.toLocaleString() : eps.toFixed(1);
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  collapsed,
  onToggleCollapse,
  openAlertsCount = 0,
  activeIncidentsCount = 0,
  engineStatus = 'Offline',
  pipelineEps = null,
  epsHistory = [],
  isMobileNavOpen = false,
  onCloseMobileNav,
  theme,
}) => {
  const { role, permissions } = useAuth();
  const isReduced = useReducedMotionPreference();
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [isWarmSwitch, setIsWarmSwitch] = useState(false);
  const wasWarmRef = useRef(false);
  const warmTimeoutRef = useRef<number | null>(null);
  const asideRef = useLiquidGlassRef<HTMLElement>('chrome');

  const showTooltip = useCallback((next: TooltipState) => {
    if (warmTimeoutRef.current !== null) {
      window.clearTimeout(warmTimeoutRef.current);
      warmTimeoutRef.current = null;
    }
    setIsWarmSwitch(wasWarmRef.current);
    wasWarmRef.current = true;
    setTooltip(next);
  }, []);

  const hideTooltip = useCallback(() => {
    setTooltip(null);
    if (warmTimeoutRef.current !== null) {
      window.clearTimeout(warmTimeoutRef.current);
    }
    warmTimeoutRef.current = window.setTimeout(() => {
      wasWarmRef.current = false;
      setIsWarmSwitch(false);
      warmTimeoutRef.current = null;
    }, 260);
  }, []);

  useEffect(() => {
    return () => {
      if (warmTimeoutRef.current !== null) {
        window.clearTimeout(warmTimeoutRef.current);
      }
    };
  }, []);

  const isDark =
    theme ? theme === 'dark' : (typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true);

  const canAccessItem = (item: NavItem): boolean => {
    if (role === 'ADMIN') return true;
    if (item.requiredRoles && (!role || !item.requiredRoles.includes(role as any))) {
      return false;
    }
    if (item.permissionModule && permissions.length > 0) {
      const mod = permissions.find((p) => p.module.toLowerCase() === item.permissionModule!.toLowerCase());
      if (mod && !mod.actions.includes('READ')) {
        return false;
      }
    }
    return true;
  };

  const visibleGroups = useMemo(() => {
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items
        .filter(canAccessItem)
        .map((item) => {
          if (item.id === 'alerts') return { ...item, badge: openAlertsCount };
          if (item.id === 'incidents') return { ...item, badge: activeIncidentsCount };
          return item;
        }),
    })).filter((g) => g.items.length > 0);
  }, [role, permissions, openAlertsCount, activeIncidentsCount]);

  const visibleSystemItems = useMemo(() => SYSTEM_ITEMS.filter(canAccessItem), [role, permissions]);

  const spineItems = useMemo(() => visibleGroups.flatMap((g) => g.items), [visibleGroups]);
  const activeIndex = spineItems.findIndex((item) => item.id === activeModule);

  const epsDisplay = formatEpsValue(pipelineEps, engineStatus);
  const sparkPath = useMemo(() => buildSparklinePath(epsHistory), [epsHistory]);
  const statusDotClass =
    engineStatus === 'Online'
      ? 'bg-[var(--sx-green)] shadow-[0_0_0_3px_rgba(43,212,141,0.18)]'
      : engineStatus === 'Degraded'
        ? 'bg-[var(--sx-amber)] shadow-[0_0_0_3px_rgba(245,183,59,0.20)]'
        : 'bg-[var(--sx-accent)] shadow-[0_0_0_3px_rgba(242,69,90,0.20)]';
  const sparkStroke =
    engineStatus === 'Online'
      ? 'var(--sx-green, #2BD48D)'
      : engineStatus === 'Degraded'
        ? 'var(--sx-amber, #F5B73B)'
        : 'var(--sx-accent, #F2455A)';

  // Close mobile drawer on Escape key press
  useEffect(() => {
    if (!isMobileNavOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMobileNav?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileNavOpen, onCloseMobileNav]);

  const handleMobileSelect = (id: string) => {
    onSelectModule(id);
    onCloseMobileNav?.();
  };

  return (
    <>
      {/* 1. DESKTOP / TABLET IN-FLOW FLOATING LIQUID GLASS SIDEBAR */}
      <motion.aside
        ref={asideRef}
        data-lg-adaptive="true"
        initial={false}
        animate={{ width: collapsed ? 72 : 264 }}
        transition={isReduced ? { duration: 0.01 } : { duration: 0.26, ease: EASING.drawer }}
        className={cn(
          'lg lg-chrome relative hidden md:flex flex-col select-none z-30 shrink-0 h-full overflow-hidden rounded-2xl glass-sidebar',
          'text-[var(--sx-text)]'
        )}
        aria-label="SOC Navigation Sidebar"
      >
        {/* 1. BRAND HEADER (68px, single collapse/expand toggle) */}
        <div
          className={cn(
            'flex h-[68px] min-h-[68px] items-center shrink-0 border-b border-[var(--line)] px-3',
            collapsed ? 'justify-center px-1.5' : 'justify-between'
          )}
        >
          {collapsed ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="flex h-9 w-9 items-center justify-center rounded-[10px] cursor-pointer transition-colors hover:bg-[var(--card-subtle)]"
              title="Expand Sidebar (Ctrl+B)"
              aria-label="Expand Sidebar"
            >
              <BrandLogo variant="icon" size={24} priority className="shrink-0" />
            </button>
          ) : (
            <>
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center">
                  <BrandLogo variant="icon" size={24} priority className="shrink-0" />
                </div>

                {/* Wordmark (Brand Red retained on SentinelX 'X') */}
                <div className="flex items-center gap-2 truncate">
                  <span className="text-[17px] font-bold tracking-[-0.01em] text-[var(--sx-text-strong)]">
                    Sentinel<span className="text-[var(--sx-accent)]">X</span>
                  </span>
                  <span className="px-[7px] py-1 rounded-full border border-[var(--sx-node-ring,var(--line))] text-[10px] font-mono font-semibold text-[var(--sx-text-label)] leading-none select-none">
                    SOC
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleCollapse}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--sx-text-label)] hover:text-[var(--sx-text-strong)] hover:bg-[var(--card-subtle)] transition-colors cursor-pointer"
                title="Collapse Sidebar (Ctrl+B)"
                aria-label="Collapse Sidebar"
              >
                <PanelLeftClose className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              </button>
            </>
          )}
        </div>

        {/* 2. NAVIGATION LIST WITH SIGNATURE KILL-CHAIN SPINE */}
        <nav
          className={cn(
            'flex-1 overflow-y-auto py-2 scrollbar-none',
            collapsed ? 'px-0 overflow-x-visible' : 'px-3'
          )}
          aria-label="Primary"
          onMouseLeave={hideTooltip}
        >
          {visibleGroups.map((group, groupIdx) => {
            const isFirstGroup = groupIdx === 0;
            const firstItemIdx = spineItems.findIndex((s) => s.id === group.items[0]?.id);

            let gapStyle: React.CSSProperties = {
              background: 'var(--sx-spine-base)',
            };
            if (!isFirstGroup && activeIndex >= firstItemIdx && activeIndex > 0) {
              const startT = Math.max(0, firstItemIdx - 0.5) / activeIndex;
              const endT = firstItemIdx / activeIndex;
              gapStyle = { background: getSpineGradient(startT, endT, isDark) };
            }

            return (
              <div key={group.id} className="relative">
                {/* Group Label / Gap */}
                {!collapsed ? (
                  <div
                    className={cn(
                      'relative flex items-center pl-[42px] select-none',
                      isFirstGroup ? 'h-[30px]' : 'h-[34px]'
                    )}
                  >
                    {!isFirstGroup && (
                      <div
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 w-[2px]"
                        style={{
                          left: '19px',
                          ...gapStyle,
                        }}
                      />
                    )}
                    <span className="text-[10.5px] font-mono font-semibold uppercase tracking-[0.12em] text-[var(--sx-text-label)]">
                      {group.label}
                    </span>
                  </div>
                ) : (
                  !isFirstGroup && (
                    <div className="relative h-4 w-full" aria-hidden="true">
                      <div
                        className="absolute top-0 bottom-0 w-[2px]"
                        style={{
                          left: '35px',
                          ...gapStyle,
                        }}
                      />
                    </div>
                  )
                )}

                {/* Items in Group */}
                <div className="space-y-0">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeModule === item.id;
                    const itemSpineIdx = spineItems.findIndex((s) => s.id === item.id);
                    const formattedBadgeVal = formatBadge(item.badge);

                    const isFirstSpineItem = itemSpineIdx === 0;
                    const isLastSpineItem = itemSpineIdx === spineItems.length - 1;

                    let topConnectorStyle: React.CSSProperties = {
                      background: 'var(--sx-spine-base)',
                    };
                    if (activeIndex >= 0 && itemSpineIdx > 0 && itemSpineIdx <= activeIndex) {
                      const startT = (itemSpineIdx - 0.5) / activeIndex;
                      const endT = itemSpineIdx / activeIndex;
                      topConnectorStyle = { background: getSpineGradient(startT, endT, isDark) };
                    }

                    let bottomConnectorStyle: React.CSSProperties = {
                      background: 'var(--sx-spine-base)',
                    };
                    if (activeIndex >= 0 && itemSpineIdx < activeIndex) {
                      const startT = itemSpineIdx / activeIndex;
                      const endT = (itemSpineIdx + 0.5) / activeIndex;
                      bottomConnectorStyle = { background: getSpineGradient(startT, endT, isDark) };
                    }

                    return !collapsed ? (
                      /* EXPANDED NAV ROW (264px) */
                      <div key={item.id} className="relative h-10 my-0.5">
                        {!isFirstSpineItem && (
                          <div
                            aria-hidden="true"
                            className="absolute top-0 h-1/2 w-[2px]"
                            style={{
                              left: '19px',
                              ...topConnectorStyle,
                            }}
                          />
                        )}

                        {!isLastSpineItem && (
                          <div
                            aria-hidden="true"
                            className="absolute top-1/2 bottom-0 w-[2px]"
                            style={{
                              left: '19px',
                              ...bottomConnectorStyle,
                            }}
                          />
                        )}

                        <button
                          type="button"
                          onClick={() => onSelectModule(item.id)}
                          style={
                            isActive
                              ? {
                                background: isDark
                                  ? 'linear-gradient(90deg, rgba(229, 72, 77, 0.16), rgba(229, 72, 77, 0.06))'
                                  : 'linear-gradient(90deg, rgba(215, 37, 23, 0.11), rgba(215, 37, 23, 0.04))',
                                boxShadow: isDark
                                  ? 'inset 0 0 0 1px rgba(229, 72, 77, 0.24)'
                                  : 'inset 0 0 0 1px rgba(215, 37, 23, 0.18)',
                              }
                              : undefined
                          }
                          className={cn(
                            'group relative flex w-full h-10 items-center gap-3 pl-[5px] pr-3 rounded-[20px] text-left select-none cursor-pointer',
                            'transition-[background-color,color] duration-150',
                            isActive
                              ? 'font-semibold text-[var(--sx-text-strong)]'
                              : 'font-medium text-[var(--sx-text)] hover:text-[var(--sx-text-strong)] hover:bg-[var(--card-elevated)]'
                          )}
                          aria-current={isActive ? 'page' : undefined}
                        >
                          {/* Circular Kill-Chain Node (30x30) */}
                          <div
                            className={cn(
                              'relative z-10 flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full transition-colors duration-150',
                              isActive
                                ? 'bg-[var(--sx-accent,#E5484D)] text-white shadow-[0_2px_8px_rgba(215,37,23,0.28)] dark:shadow-[0_2px_8px_rgba(229,72,77,0.28)]'
                                : 'bg-[var(--sx-node-bg)] border border-[var(--sx-node-ring,var(--line))] text-[var(--sx-text)] group-hover:text-[var(--sx-text-strong)]'
                            )}
                          >
                            <Icon
                              className="h-[15px] w-[15px] shrink-0"
                              strokeWidth={isActive ? 2 : 1.85}
                            />
                          </div>

                          {/* Item Label */}
                          <span className="flex-1 truncate text-[14px] leading-none font-sans">
                            {item.label}
                          </span>

                          {/* Count Badge */}
                          {formattedBadgeVal && (
                            <span
                              className={cn(
                                'inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 text-[11px] font-mono font-semibold rounded-[10px] select-none',
                                item.id === 'alerts'
                                  ? 'bg-[rgba(245,183,59,0.14)] text-[var(--sx-amber)]'
                                  : 'bg-[rgba(242,69,90,0.18)] text-[var(--sx-red-text)]'
                              )}
                            >
                              {formattedBadgeVal}
                            </span>
                          )}
                        </button>
                      </div>
                    ) : (
                      /* COLLAPSED NAV ROW (72px) */
                      <div
                        key={item.id}
                        className="relative h-11 w-11 mx-auto my-0.5 flex items-center justify-center"
                      >
                        {!isFirstSpineItem && (
                          <div
                            aria-hidden="true"
                            className="absolute top-0 h-1/2 w-[2px]"
                            style={{
                              left: '21px',
                              ...topConnectorStyle,
                            }}
                          />
                        )}

                        {!isLastSpineItem && (
                          <div
                            aria-hidden="true"
                            className="absolute top-1/2 bottom-0 w-[2px]"
                            style={{
                              left: '21px',
                              ...bottomConnectorStyle,
                            }}
                          />
                        )}

                        <button
                          type="button"
                          onClick={() => onSelectModule(item.id)}
                          onPointerEnter={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            showTooltip({
                              top: rect.top + rect.height / 2,
                              label: item.label,
                              badge: formattedBadgeVal ?? undefined,
                              badgeColor: item.badgeColor,
                            });
                          }}
                          onFocus={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            showTooltip({
                              top: rect.top + rect.height / 2,
                              label: item.label,
                              badge: formattedBadgeVal ?? undefined,
                              badgeColor: item.badgeColor,
                            });
                          }}
                          onBlur={hideTooltip}
                          className={cn(
                            'group relative z-10 flex h-9 w-9 items-center justify-center rounded-full cursor-pointer transition-colors duration-150',
                            isActive
                              ? 'bg-[var(--sx-accent,#E5484D)] text-white shadow-[0_2px_8px_rgba(215,37,23,0.28)] dark:shadow-[0_2px_8px_rgba(229,72,77,0.28)]'
                              : 'bg-[var(--sx-node-bg)] border border-[var(--sx-node-ring,var(--line))] text-[var(--sx-text)] hover:text-[var(--sx-text-strong)]'
                          )}
                          aria-label={`${item.label}${formattedBadgeVal ? `, ${formattedBadgeVal} open` : ''}`}
                          aria-current={isActive ? 'page' : undefined}
                        >
                          <Icon className="h-4 w-4 shrink-0" strokeWidth={isActive ? 2 : 1.85} />

                          {/* Collapsed Badge */}
                          {formattedBadgeVal && (
                            <span
                              className={cn(
                                'absolute top-0 -right-0.5 z-20 min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center font-mono text-[10px] font-semibold select-none pointer-events-none',
                                item.id === 'alerts'
                                  ? 'bg-[#F5B73B] text-[#1A1200]'
                                  : 'bg-[var(--sx-accent,#F2455A)] text-[#1A0509]'
                              )}
                            >
                              {formattedBadgeVal}
                            </span>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* 3. SYSTEM CLUSTER (PINNED BOTTOM, NO SPINE) */}
        {!collapsed ? (
          <div className="shrink-0 px-3 pt-2">
            <div className="h-px w-full bg-[var(--line)] mb-2" />

            <div className="space-y-0.5">
              {visibleSystemItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectModule(item.id)}
                    style={
                      isActive
                        ? { background: 'rgba(242, 69, 90, 0.10)' }
                        : undefined
                    }
                    className={cn(
                      'group flex w-full h-[34px] items-center gap-3 px-3 rounded-[9px] text-[13px] font-medium text-left select-none cursor-pointer transition-colors duration-150',
                      isActive
                        ? 'text-[var(--sx-text-strong)] font-semibold'
                        : 'text-[var(--sx-text-system)] hover:text-[var(--sx-text-strong)] hover:bg-[var(--card-elevated)]'
                    )}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0 transition-colors duration-150',
                        isActive ? 'text-[var(--sx-accent)]' : 'text-[var(--sx-text-system)] group-hover:text-[var(--sx-text-strong)]'
                      )}
                      strokeWidth={1.75}
                    />
                    <span className="flex-1 truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="shrink-0 pt-2 pb-1" onMouseLeave={hideTooltip}>
            <div className="h-px w-6 mx-auto bg-[var(--line)] mb-2" />

            <div className="space-y-1">
              {visibleSystemItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectModule(item.id)}
                    onPointerEnter={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      showTooltip({
                        top: rect.top + rect.height / 2,
                        label: item.label,
                      });
                    }}
                    onFocus={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      showTooltip({
                        top: rect.top + rect.height / 2,
                        label: item.label,
                      });
                    }}
                    onBlur={hideTooltip}
                    style={
                      isActive
                        ? { background: 'rgba(242, 69, 90, 0.14)' }
                        : undefined
                    }
                    className={cn(
                      'group flex h-[38px] w-10 items-center justify-center mx-auto rounded-[10px] cursor-pointer transition-colors duration-150',
                      isActive
                        ? 'text-[var(--sx-accent)]'
                        : 'text-[var(--sx-text-system)] hover:text-[var(--sx-text-strong)] hover:bg-[var(--card-subtle)]'
                    )}
                    aria-label={item.label}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. STATUS FOOTER (LIVE TELEMETRY, NO DUPLICATE TOGGLE) */}
        {!collapsed ? (
          <div className="shrink-0 mt-2 border-t border-[var(--line)] px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={cn('inline-flex rounded-full h-2 w-2 shrink-0', statusDotClass)} />
                <div className="flex flex-col">
                  <span className="text-[13px] font-semibold text-foreground leading-tight">
                    SOC Engine
                  </span>
                  <span className="text-[11px] font-medium text-[var(--sx-text-label)] leading-tight">
                    {engineStatus}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end">
                <span className="font-mono text-[15px] font-semibold text-foreground leading-tight tabular-nums">
                  {epsDisplay}
                </span>
                <span className="font-mono text-[9.5px] font-semibold tracking-[0.1em] text-[var(--sx-text-label)] leading-tight">
                  EPS
                </span>
              </div>
            </div>

            <div className="mt-2 h-6 w-full">
              <svg
                className="w-full h-6 overflow-visible"
                viewBox="0 0 200 24"
                fill="none"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d={sparkPath}
                  stroke={sparkStroke}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>
          </div>
        ) : (
          <div className="shrink-0 mt-2 border-t border-[var(--line)] py-3 flex flex-col items-center">
            <div
              className="flex flex-col items-center justify-center gap-1 w-12 py-1.5 rounded-[10px] bg-[var(--card-subtle)] select-none"
              title={`SOC Engine ${engineStatus}: ${epsDisplay} EPS`}
              aria-label={`SOC Engine ${engineStatus}: ${epsDisplay} EPS`}
            >
              <span className={cn('h-2 w-2 rounded-full', statusDotClass)} />
              <span className="font-mono text-[11px] font-semibold text-foreground tabular-nums">
                {epsDisplay}
              </span>
            </div>
          </div>
        )}

        {/* 5. FLOATING UNCLIPPED TOOLTIP FOR COLLAPSED MODE */}
        <AnimatePresence>
          {collapsed && tooltip && (
            <motion.div
              initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, x: -4 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, x: -4 }}
              transition={
                isReduced
                  ? { duration: 0.01 }
                  : isWarmSwitch
                    ? { duration: 0.08, ease: EASING.enter }
                    : { duration: 0.14, ease: EASING.enter }
              }
              style={{ top: tooltip.top, transformOrigin: 'left center' }}
              className={cn(
                'fixed left-[82px] -translate-y-1/2 z-[99999] flex h-[34px] items-center gap-2 rounded-lg border border-[var(--line-strong)] bg-[var(--card)] backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.45)] px-3 pointer-events-none whitespace-nowrap',
                'text-[var(--sx-text-strong)]'
              )}
            >
              <span className="text-[13px] font-semibold">
                {tooltip.label}
              </span>
              {tooltip.badge && (
                <span
                  className={cn(
                    'inline-flex items-center justify-center min-w-[18px] h-4 px-1.5 text-[10px] font-mono font-bold rounded-full',
                    tooltip.badgeColor === 'amber'
                      ? 'bg-[#F5B73B] text-[#1A1200]'
                      : 'bg-[var(--sx-accent,#F2455A)] text-[#1A0509]'
                  )}
                >
                  {tooltip.badge}
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.aside>

      {/* 2. MOBILE OFF-CANVAS NAVIGATION DRAWER (< 768px) */}
      <AnimatePresence>
        {isMobileNavOpen && (
          <div className="md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onCloseMobileNav}
              className="fixed inset-0 z-40 bg-black/60 cursor-pointer"
              aria-hidden="true"
            />

            <motion.aside
              initial={isReduced ? { opacity: 0 } : { x: '-100%' }}
              animate={isReduced ? { opacity: 1 } : { x: 0 }}
              exit={isReduced ? { opacity: 0 } : { x: '-100%' }}
              transition={
                isReduced
                  ? { duration: 0 }
                  : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
              }
              className={cn(
                'fixed inset-y-2 left-2 z-50 w-[264px] max-w-[85vw] flex flex-col select-none rounded-2xl glass-sidebar overflow-hidden',
                'text-[var(--sx-text)]'
              )}
              aria-label="Mobile SOC Navigation Menu"
              role="dialog"
              aria-modal="true"
            >
              <div className="flex h-[68px] min-h-[68px] items-center justify-between px-3 border-b border-[var(--line)] shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center">
                    <BrandLogo variant="icon" size={24} priority className="shrink-0" />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[17px] font-bold tracking-[-0.01em] text-[var(--sx-text-strong)]">
                      Sentinel<span className="text-[var(--sx-accent)]">X</span>
                    </span>
                    <span className="px-[7px] py-1 rounded-md border border-[var(--line)] bg-[var(--card-subtle)] text-[10px] font-mono font-semibold text-[var(--sx-text-label)] leading-none select-none">
                      SOC
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onCloseMobileNav}
                  className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--sx-text-label)] hover:text-foreground hover:bg-[var(--card-subtle)] transition-colors cursor-pointer"
                  aria-label="Close navigation menu"
                >
                  <PanelLeftClose className="h-5 w-5 shrink-0" strokeWidth={1.75} />
                </button>
              </div>

              <nav className="flex-1 overflow-y-auto px-3 py-2 scrollbar-none" aria-label="Mobile Primary">
                {visibleGroups.map((group, groupIdx) => {
                  const isFirstGroup = groupIdx === 0;
                  const firstItemIdx = spineItems.findIndex((s) => s.id === group.items[0]?.id);

                  let gapStyle: React.CSSProperties = {
                    background: 'var(--sx-spine-base)',
                  };
                  if (!isFirstGroup && activeIndex >= firstItemIdx && activeIndex > 0) {
                    const startT = Math.max(0, firstItemIdx - 0.5) / activeIndex;
                    const endT = firstItemIdx / activeIndex;
                    gapStyle = { background: getSpineGradient(startT, endT, isDark) };
                  }

                  return (
                    <div key={group.id} className="relative">
                      <div
                        className={cn(
                          'relative flex items-center pl-[42px] select-none',
                          isFirstGroup ? 'h-[30px]' : 'h-[34px]'
                        )}
                      >
                        {!isFirstGroup && (
                          <div
                            aria-hidden="true"
                            className="absolute top-0 bottom-0 w-[2px]"
                            style={{
                              left: '19px',
                              ...gapStyle,
                            }}
                          />
                        )}
                        <span className="text-[10.5px] font-mono font-semibold uppercase tracking-[0.12em] text-[var(--sx-text-label)]">
                          {group.label}
                        </span>
                      </div>

                      <div className="space-y-0">
                        {group.items.map((item) => {
                          const Icon = item.icon;
                          const isActive = activeModule === item.id;
                          const itemSpineIdx = spineItems.findIndex((s) => s.id === item.id);
                          const formattedBadgeVal = formatBadge(item.badge);

                          const isFirstSpineItem = itemSpineIdx === 0;
                          const isLastSpineItem = itemSpineIdx === spineItems.length - 1;

                          let topConnectorStyle: React.CSSProperties = {
                            background: 'var(--sx-spine-base)',
                          };
                          if (activeIndex >= 0 && itemSpineIdx > 0 && itemSpineIdx <= activeIndex) {
                            const startT = (itemSpineIdx - 0.5) / activeIndex;
                            const endT = itemSpineIdx / activeIndex;
                            topConnectorStyle = { background: getSpineGradient(startT, endT, isDark) };
                          }

                          let bottomConnectorStyle: React.CSSProperties = {
                            background: 'var(--sx-spine-base)',
                          };
                          if (activeIndex >= 0 && itemSpineIdx < activeIndex) {
                            const startT = itemSpineIdx / activeIndex;
                            const endT = (itemSpineIdx + 0.5) / activeIndex;
                            bottomConnectorStyle = { background: getSpineGradient(startT, endT, isDark) };
                          }

                          return (
                            <div key={item.id} className="relative h-11 min-h-[44px] my-0.5">
                              {!isFirstSpineItem && (
                                <div
                                  aria-hidden="true"
                                  className="absolute top-0 h-1/2 w-[2px]"
                                  style={{
                                    left: '19px',
                                    ...topConnectorStyle,
                                  }}
                                />
                              )}
                              {!isLastSpineItem && (
                                <div
                                  aria-hidden="true"
                                  className="absolute top-1/2 bottom-0 w-[2px]"
                                  style={{
                                    left: '19px',
                                    ...bottomConnectorStyle,
                                  }}
                                />
                              )}

                              <button
                                type="button"
                                onClick={() => handleMobileSelect(item.id)}
                                style={
                                  isActive
                                    ? {
                                      background: isDark
                                        ? 'linear-gradient(90deg, rgba(229, 72, 77, 0.16), rgba(229, 72, 77, 0.06))'
                                        : 'linear-gradient(90deg, rgba(215, 37, 23, 0.11), rgba(215, 37, 23, 0.04))',
                                      boxShadow: isDark
                                        ? 'inset 0 0 0 1px rgba(229, 72, 77, 0.24)'
                                        : 'inset 0 0 0 1px rgba(215, 37, 23, 0.18)',
                                    }
                                    : undefined
                                }
                                className={cn(
                                  'group relative flex w-full h-11 min-h-[44px] items-center gap-3 pl-[7px] pr-3 rounded-[22px] text-left select-none cursor-pointer',
                                  'transition-colors duration-150',
                                  isActive
                                    ? 'font-semibold text-[var(--sx-text-strong)]'
                                    : 'font-medium text-[var(--sx-text)] hover:text-[var(--sx-text-strong)] hover:bg-[var(--card-elevated)]'
                                )}
                                aria-current={isActive ? 'page' : undefined}
                              >
                                <div
                                  className={cn(
                                    'relative z-10 flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full',
                                    isActive
                                      ? 'bg-[var(--sx-accent,#E5484D)] text-white shadow-[0_2px_8px_rgba(215,37,23,0.28)] dark:shadow-[0_2px_8px_rgba(229,72,77,0.28)]'
                                      : 'bg-[var(--sx-node-bg)] border border-[var(--line)] text-[var(--sx-text)]'
                                  )}
                                >
                                  <Icon className="h-[15px] w-[15px] shrink-0" strokeWidth={isActive ? 2 : 1.85} />
                                </div>
                                <span className="flex-1 truncate text-sm leading-none font-sans">
                                  {item.label}
                                </span>
                                {formattedBadgeVal && (
                                  <span
                                    className={cn(
                                      'inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 text-[11px] font-mono font-semibold rounded-[10px] select-none',
                                      item.id === 'alerts'
                                        ? 'bg-[rgba(245,183,59,0.14)] text-[var(--sx-amber)]'
                                        : 'bg-[rgba(242,69,90,0.18)] text-[var(--sx-red-text)]'
                                    )}
                                  >
                                    {formattedBadgeVal}
                                  </span>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </nav>

              <div className="shrink-0 px-3 pt-2">
                <div className="h-px w-full bg-[var(--line)] mb-2" />
                <div className="space-y-0.5">
                  {visibleSystemItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeModule === item.id;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleMobileSelect(item.id)}
                        style={isActive ? { background: 'rgba(242, 69, 90, 0.10)' } : undefined}
                        className={cn(
                          'group flex w-full h-11 min-h-[44px] items-center gap-3 px-3 rounded-[9px] text-[13px] font-medium text-left select-none cursor-pointer',
                          isActive
                            ? 'text-[var(--sx-text-strong)] font-semibold'
                            : 'text-[var(--sx-text-system)] hover:text-[var(--sx-text-strong)] hover:bg-[var(--card-elevated)]'
                        )}
                        aria-current={isActive ? 'page' : undefined}
                      >
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0',
                            isActive ? 'text-[var(--sx-accent)]' : 'text-[var(--sx-text-system)]'
                          )}
                          strokeWidth={1.75}
                        />
                        <span className="flex-1 truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="shrink-0 mt-2 border-t border-[var(--line)] px-4 py-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={cn('inline-flex rounded-full h-2 w-2 shrink-0', statusDotClass)} />
                    <div className="flex flex-col">
                      <span className="text-[13px] font-semibold text-foreground leading-tight">
                        SOC Engine
                      </span>
                      <span className="text-[11px] text-[var(--sx-text-label)] leading-tight">
                        {engineStatus}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="font-mono text-[15px] font-semibold text-foreground leading-tight tabular-nums">
                      {epsDisplay}
                    </span>
                    <span className="font-mono text-[9.5px] font-semibold tracking-[0.1em] text-[var(--sx-text-label)] leading-tight">
                      EPS
                    </span>
                  </div>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
