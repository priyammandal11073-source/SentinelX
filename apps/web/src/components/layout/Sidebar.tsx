import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  DashboardSquircleIcon,
  AlertsSquircleIcon,
  IncidentsSquircleIcon,
  EventsSquircleIcon,
  EndpointsSquircleIcon,
  LogSourcesSquircleIcon,
  ThreatIntelSquircleIcon,
  MitreAttackSquircleIcon,
  DetectionRulesSquircleIcon,
  PlaybooksSquircleIcon,
  ReportsSquircleIcon,
  AdministrationSquircleIcon,
  UiAuditSquircleIcon,
  SettingsSquircleIcon,
  SidebarCollapseSquircleIcon,
  type SentinelIcon,
} from '../icons';
import { cn } from '../../lib/utils';
import { EASING, useReducedMotionPreference } from '../../lib/motion';
import { BrandLogo } from '../common/BrandLogo';
import { useLiquidGlassRef } from '../glass/LiquidGlassProvider';
import { useAuth } from '../../context/AuthContext';
import { gsap, useGSAP, GSAP_DURATION, GSAP_EASE } from '../../lib/gsap';
import type { EngineStatus } from './TopBar';

export interface NavItem {
  id: string;
  label: string;
  icon: SentinelIcon | React.ComponentType<{ className?: string; strokeWidth?: number | string; filled?: boolean }>;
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
      { id: 'dashboard', label: 'Dashboard', icon: DashboardSquircleIcon, permissionModule: 'dashboard' },
      { id: 'alerts', label: 'Alerts', icon: AlertsSquircleIcon, badgeColor: 'amber', permissionModule: 'alerts' },
      { id: 'incidents', label: 'Incidents', icon: IncidentsSquircleIcon, badgeColor: 'red', permissionModule: 'incidents' },
    ],
  },
  {
    id: 'investigate',
    label: 'Investigate',
    items: [
      { id: 'events', label: 'Events', icon: EventsSquircleIcon, permissionModule: 'events' },
      { id: 'endpoints', label: 'Endpoints', icon: EndpointsSquircleIcon, permissionModule: 'endpoints' },
      { id: 'log-sources', label: 'Log Sources', icon: LogSourcesSquircleIcon, permissionModule: 'endpoints' },
      { id: 'threat-intel', label: 'Threat Intelligence', icon: ThreatIntelSquircleIcon, permissionModule: 'iocs' },
      { id: 'mitre-attack', label: 'MITRE ATT&CK', icon: MitreAttackSquircleIcon, permissionModule: 'rules' },
      { id: 'detection-rules', label: 'Detection Rules', icon: DetectionRulesSquircleIcon, permissionModule: 'rules' },
    ],
  },
  {
    id: 'operate',
    label: 'Operate',
    items: [
      { id: 'playbooks', label: 'Playbooks', icon: PlaybooksSquircleIcon, permissionModule: 'playbooks' },
      { id: 'reports', label: 'Reports', icon: ReportsSquircleIcon, permissionModule: 'reports' },
    ],
  },
];

export const SYSTEM_ITEMS: NavItem[] = [
  { id: 'admin', label: 'Administration', icon: AdministrationSquircleIcon, requiredRoles: ['ADMIN'] },
  { id: 'ui-audit', label: 'UI Audit & Repair', icon: UiAuditSquircleIcon, requiredRoles: ['ADMIN', 'SOC_MANAGER'] },
  { id: 'settings', label: 'Settings', icon: SettingsSquircleIcon },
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
    return `linear-gradient(to bottom, rgba(121, 11, 19, ${startAlpha}), rgba(121, 11, 19, ${endAlpha}))`;
  }
  return `linear-gradient(to bottom, rgba(255, 240, 220, ${(Number(startAlpha) * 0.55).toFixed(3)}), rgba(255, 240, 220, ${(Number(endAlpha) * 0.85).toFixed(3)}))`;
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
  const gsapAsideRef = useRef<HTMLElement | null>(null);
  const setAsideRef = useCallback(
    (node: HTMLElement | null) => {
      gsapAsideRef.current = node;
      asideRef(node);
    },
    [asideRef]
  );

  // GSAP Sidebar staggered entrance & active/collapse micro-interactions
  useGSAP(
    () => {
      if (!gsapAsideRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const navButtons = gsapAsideRef.current.querySelectorAll('nav button, nav a');
      if (!navButtons.length) return;
      gsap.from(navButtons, {
        x: -10,
        opacity: 0,
        duration: GSAP_DURATION.slow,
        stagger: 0.02,
        ease: GSAP_EASE.emphasized,
        clearProps: 'transform,opacity',
      });
    },
    { scope: gsapAsideRef }
  );

  useGSAP(
    () => {
      if (!gsapAsideRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const activeEl = gsapAsideRef.current.querySelector('[aria-current="page"]');
      if (activeEl) {
        gsap.fromTo(
          activeEl,
          { scale: 0.96, x: -3 },
          {
            scale: 1,
            x: 0,
            duration: GSAP_DURATION.normal,
            ease: 'back.out(2)',
            clearProps: 'transform',
          }
        );
      }
    },
    { scope: gsapAsideRef, dependencies: [activeModule, collapsed] }
  );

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
      ? 'bg-[#790B13] dark:bg-[#FFF0DC]'
      : engineStatus === 'Degraded'
        ? 'bg-[#4A111A] dark:bg-[#FFF0DC]/60'
        : 'bg-[#790B13]';
  const sparkStroke =
    engineStatus === 'Online'
      ? isDark
        ? '#FFF0DC'
        : '#790B13'
      : engineStatus === 'Degraded'
        ? '#4A111A'
        : '#790B13';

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
        ref={setAsideRef}
        data-lg-adaptive="true"
        initial={false}
        animate={{ width: collapsed ? 72 : 264 }}
        transition={isReduced ? { duration: 0.01 } : { duration: 0.26, ease: EASING.drawer }}
        className={cn(
          'lg lg-chrome relative hidden md:flex flex-col select-none z-30 shrink-0 h-full overflow-hidden rounded-none glass-sidebar',
          'text-[var(--sx-text)]'
        )}
        aria-label="SOC Navigation Sidebar"
      >
        {/* 1. BRAND HEADER (64px — aligned flush with borderless TopBar) */}
        <div
          className={cn(
            'flex h-16 min-h-[64px] items-center shrink-0',
            collapsed ? 'justify-center px-0' : 'justify-between px-3.5'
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
              <div className="flex items-center gap-2 overflow-hidden">
                <BrandLogo variant="horizontal" size="md" priority className="h-8 shrink-0" />
                <span className="px-[7px] py-1 rounded-[6px] bg-[rgba(43,9,14,0.07)] dark:bg-[#FFF0DC]/[0.10] text-[10px] font-mono font-semibold text-[var(--sx-text-label)] leading-none select-none shrink-0">
                  SOC
                </span>
              </div>

              <button
                type="button"
                onClick={onToggleCollapse}
                className="group flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--sx-text-label)] hover:text-[var(--sx-text-strong)] hover:bg-[var(--card-subtle)] transition-colors cursor-pointer"
                title="Collapse Sidebar (Ctrl+B)"
                aria-label="Collapse Sidebar"
              >
                <SidebarCollapseSquircleIcon className="h-[19px] w-[19px] shrink-0 transition-transform duration-150 group-hover:scale-[1.04]" />
              </button>
            </>
          )}
        </div>

        {/* 2. NAVIGATION LIST */}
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
                      'relative flex items-center px-3 select-none',
                      isFirstGroup ? 'pt-1.5 pb-2' : 'pt-5 pb-2'
                    )}
                  >
                    <span className="text-[10.5px] font-mono font-semibold uppercase tracking-[0.1em] text-[var(--sx-text-label)]">
                      {group.label}
                    </span>
                  </div>
                ) : (
                  !isFirstGroup && (
                    <div className="relative h-5 w-full" aria-hidden="true">
                      <div
                        className="absolute top-0 bottom-0 w-[2px]"
                        style={{
                          left: 'calc(50% - 1px)',
                          ...gapStyle,
                        }}
                      />
                    </div>
                  )
                )}

                {/* Items in Group */}
                <div className={collapsed ? 'flex flex-col' : 'flex flex-col gap-1.5'}>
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
                      /* EXPANDED NAV ROW (264px) — Sample 1 Clean Editorial Row */
                      <div key={item.id} className="relative h-[38px] shrink-0">
                        <button
                          type="button"
                          onClick={() => onSelectModule(item.id)}
                          style={
                            isActive
                              ? (isDark
                                  ? {
                                      '--sx-icon-cutout': '#FFF0DC',
                                      '--sx-sq-key': '#0B090A',
                                      '--sx-sq-crimson': '#790B13',
                                      '--sx-sq-muted': '#4A111A',
                                      '--sx-sq-dark': '#2B090E',
                                      '--sx-sq-plane-a': '#790B13',
                                      '--sx-sq-plane-b': '#2B090E',
                                      '--sx-sq-plane-cap': '#4A111A',
                                      '--sx-sq-detail': '#FFF0DC',
                                      '--sx-sq-detail-accent': '#FFF0DC',
                                      '--sx-icon-accent': '#790B13',
                                    }
                                  : {
                                      '--sx-icon-cutout': '#790B13',
                                      '--sx-sq-key': '#FFF0DC',
                                      '--sx-sq-crimson': 'rgba(255, 240, 220, 0.90)',
                                      '--sx-sq-muted': 'rgba(255, 240, 220, 0.72)',
                                      '--sx-sq-dark': 'rgba(255, 240, 220, 0.56)',
                                      '--sx-sq-plane-a': '#FFF0DC',
                                      '--sx-sq-plane-b': 'rgba(255, 240, 220, 0.76)',
                                      '--sx-sq-plane-cap': '#FFF0DC',
                                      '--sx-sq-detail': '#790B13',
                                      '--sx-sq-detail-accent': '#790B13',
                                      '--sx-icon-accent': '#FFF0DC',
                                    }) as React.CSSProperties
                              : undefined
                          }
                          className={cn(
                            'group relative flex w-full h-[38px] items-center gap-3 px-3 rounded-[9px] text-left select-none cursor-pointer',
                            'transition-[background-color,color,box-shadow] duration-150',
                            isActive
                              ? isDark
                                ? 'bg-[#FFF0DC] text-[#0B090A] font-semibold'
                                : 'bg-[#790B13] text-[#FFF0DC] font-semibold shadow-[inset_0_1px_0_rgba(255,240,220,0.22)]'
                              : 'font-medium text-[var(--sx-text)] hover:text-[var(--sx-text-strong)] hover:bg-[var(--card-elevated)]'
                          )}
                          aria-current={isActive ? 'page' : undefined}
                        >
                          <Icon
                            filled={isActive}
                            className="h-[21px] w-[21px] shrink-0 transition-transform duration-150 group-hover:scale-[1.04]"
                          />

                          {/* Item Label */}
                          <span className="flex-1 truncate text-[13.5px] leading-none font-sans">
                            {item.label}
                          </span>

                          {/* Count Badge */}
                          {formattedBadgeVal && (
                            <span
                              className={cn(
                                'inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 text-[11px] font-mono font-semibold rounded-full select-none',
                                isActive
                                  ? isDark
                                    ? 'bg-[#790B13] text-[#FFF0DC]'
                                    : 'bg-[#4A111A] text-[#FFF0DC] ring-1 ring-[#FFF0DC]/35'
                                  : isDark
                                    ? 'bg-[#790B13]/45 text-[#FFF0DC] ring-1 ring-[#790B13]/65'
                                    : 'bg-[#790B13] text-[#FFF0DC] shadow-[inset_0_1px_0_rgba(255,240,220,0.24)]'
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
                        className="relative h-12 w-11 mx-auto flex items-center justify-center shrink-0"
                      >
                        {!isFirstSpineItem && (
                          <div
                            aria-hidden="true"
                            className="absolute top-0 h-1/2 w-[2px]"
                            style={{
                              left: 'calc(50% - 1px)',
                              ...topConnectorStyle,
                            }}
                          />
                        )}

                        {!isLastSpineItem && (
                          <div
                            aria-hidden="true"
                            className="absolute top-1/2 bottom-0 w-[2px]"
                            style={{
                              left: 'calc(50% - 1px)',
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
                          style={
                            isActive
                              ? (isDark
                                  ? {
                                      '--sx-icon-cutout': '#FFF0DC',
                                      '--sx-sq-key': '#0B090A',
                                      '--sx-sq-crimson': '#790B13',
                                      '--sx-sq-muted': '#4A111A',
                                      '--sx-sq-dark': '#2B090E',
                                      '--sx-sq-plane-a': '#790B13',
                                      '--sx-sq-plane-b': '#2B090E',
                                      '--sx-sq-plane-cap': '#4A111A',
                                      '--sx-sq-detail': '#FFF0DC',
                                      '--sx-sq-detail-accent': '#FFF0DC',
                                      '--sx-icon-accent': '#790B13',
                                    }
                                  : {
                                      '--sx-icon-cutout': '#790B13',
                                      '--sx-sq-key': '#FFF0DC',
                                      '--sx-sq-crimson': 'rgba(255, 240, 220, 0.90)',
                                      '--sx-sq-muted': 'rgba(255, 240, 220, 0.72)',
                                      '--sx-sq-dark': 'rgba(255, 240, 220, 0.56)',
                                      '--sx-sq-plane-a': '#FFF0DC',
                                      '--sx-sq-plane-b': 'rgba(255, 240, 220, 0.76)',
                                      '--sx-sq-plane-cap': '#FFF0DC',
                                      '--sx-sq-detail': '#790B13',
                                      '--sx-sq-detail-accent': '#790B13',
                                      '--sx-icon-accent': '#FFF0DC',
                                    }) as React.CSSProperties
                              : undefined
                          }
                          className={cn(
                            'group relative z-10 flex h-9 w-9 items-center justify-center rounded-full cursor-pointer transition-colors duration-150',
                            isActive
                              ? isDark
                                ? 'bg-[#FFF0DC] text-[#0B090A] shadow-sm'
                                : 'bg-[#790B13] text-[#FFF0DC] shadow-sm'
                              : 'bg-[var(--sx-node-bg)] text-[var(--sx-text)] hover:text-[var(--sx-text-strong)]'
                          )}
                          aria-label={`${item.label}${formattedBadgeVal ? `, ${formattedBadgeVal} open` : ''}`}
                          aria-current={isActive ? 'page' : undefined}
                        >
                          <Icon filled={isActive} className="h-[22px] w-[22px] shrink-0" />

                          {/* Collapsed Badge */}
                          {formattedBadgeVal && (
                            <span
                              className={cn(
                                'absolute top-0 -right-0.5 z-20 min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center font-mono text-[10px] font-semibold select-none pointer-events-none',
                                item.id === 'alerts'
                                  ? 'bg-[#4A111A] text-[#FFF0DC]'
                                  : 'bg-[#790B13] text-[#FFF0DC]'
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
          <div className="shrink-0 px-3 pt-3">
            <div className="flex flex-col gap-1.5">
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
                        ? (isDark
                            ? {
                                '--sx-icon-cutout': '#FFF0DC',
                                '--sx-sq-key': '#0B090A',
                                '--sx-sq-crimson': '#790B13',
                                '--sx-sq-muted': '#4A111A',
                                '--sx-sq-dark': '#2B090E',
                                '--sx-sq-plane-a': '#790B13',
                                '--sx-sq-plane-b': '#2B090E',
                                '--sx-sq-plane-cap': '#4A111A',
                                '--sx-sq-detail': '#FFF0DC',
                                '--sx-sq-detail-accent': '#FFF0DC',
                                '--sx-icon-accent': '#790B13',
                              }
                            : {
                                '--sx-icon-cutout': '#790B13',
                                '--sx-sq-key': '#FFF0DC',
                                '--sx-sq-crimson': 'rgba(255, 240, 220, 0.90)',
                                '--sx-sq-muted': 'rgba(255, 240, 220, 0.72)',
                                '--sx-sq-dark': 'rgba(255, 240, 220, 0.56)',
                                '--sx-sq-plane-a': '#FFF0DC',
                                '--sx-sq-plane-b': 'rgba(255, 240, 220, 0.76)',
                                '--sx-sq-plane-cap': '#FFF0DC',
                                '--sx-sq-detail': '#790B13',
                                '--sx-sq-detail-accent': '#790B13',
                                '--sx-icon-accent': '#FFF0DC',
                              }) as React.CSSProperties
                        : undefined
                    }
                    className={cn(
                      'group flex w-full h-[36px] shrink-0 items-center gap-3 px-3 rounded-[9px] text-[13px] font-medium text-left select-none cursor-pointer transition-colors duration-150',
                      isActive
                        ? isDark
                          ? 'bg-[#FFF0DC] text-[#0B090A] font-semibold shadow-sm'
                          : 'bg-[#790B13] text-[#FFF0DC] font-semibold shadow-sm'
                        : 'text-[var(--sx-text-system)] hover:text-[var(--sx-text-strong)] hover:bg-[var(--card-elevated)]'
                    )}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon
                      filled={isActive}
                      className="h-[21px] w-[21px] shrink-0 transition-transform duration-150 group-hover:scale-[1.04]"
                    />
                    <span className="flex-1 truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="shrink-0 pt-3 pb-1" onMouseLeave={hideTooltip}>
            <div className="flex flex-col gap-2.5">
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
                        ? (isDark
                            ? {
                                '--sx-icon-cutout': '#FFF0DC',
                                '--sx-sq-key': '#0B090A',
                                '--sx-sq-crimson': '#790B13',
                                '--sx-sq-muted': '#4A111A',
                                '--sx-sq-dark': '#2B090E',
                                '--sx-sq-plane-a': '#790B13',
                                '--sx-sq-plane-b': '#2B090E',
                                '--sx-sq-plane-cap': '#4A111A',
                                '--sx-sq-detail': '#FFF0DC',
                                '--sx-sq-detail-accent': '#FFF0DC',
                                '--sx-icon-accent': '#790B13',
                              }
                            : {
                                '--sx-icon-cutout': '#790B13',
                                '--sx-sq-key': '#FFF0DC',
                                '--sx-sq-crimson': 'rgba(255, 240, 220, 0.90)',
                                '--sx-sq-muted': 'rgba(255, 240, 220, 0.72)',
                                '--sx-sq-dark': 'rgba(255, 240, 220, 0.56)',
                                '--sx-sq-plane-a': '#FFF0DC',
                                '--sx-sq-plane-b': 'rgba(255, 240, 220, 0.76)',
                                '--sx-sq-plane-cap': '#FFF0DC',
                                '--sx-sq-detail': '#790B13',
                                '--sx-sq-detail-accent': '#790B13',
                                '--sx-icon-accent': '#FFF0DC',
                              }) as React.CSSProperties
                        : undefined
                    }
                    className={cn(
                      'group flex h-9 w-9 items-center justify-center mx-auto rounded-full cursor-pointer transition-colors duration-150',
                      isActive
                        ? isDark
                          ? 'bg-[#FFF0DC] text-[#0B090A]'
                          : 'bg-[#790B13] text-[#FFF0DC]'
                        : 'text-[var(--sx-text-system)] hover:text-[var(--sx-text-strong)] hover:bg-[var(--card-subtle)]'
                    )}
                    aria-label={item.label}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon filled={isActive} className="h-[22px] w-[22px] shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. STATUS FOOTER (LIVE TELEMETRY, NO DUPLICATE TOGGLE) */}
        {!collapsed ? (
          <div className="shrink-0 mt-2 px-4 py-3">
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
          <div className="shrink-0 mt-2 py-3 flex flex-col items-center">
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
                'fixed left-[82px] -translate-y-1/2 z-[99999] flex h-[34px] items-center gap-2 rounded-[8px] border-0 bg-[#FFF0DC] dark:bg-[#171416] shadow-[0_14px_34px_-6px_rgba(11,9,10,0.28)] dark:shadow-[0_14px_34px_-6px_rgba(11,9,10,0.68)] px-3 pointer-events-none whitespace-nowrap',
                'text-[var(--sx-text-strong)]'
              )}
            >
              <span className="text-[12.5px] font-semibold">
                {tooltip.label}
              </span>
              {tooltip.badge && (
                <span className="inline-flex items-center justify-center min-w-[18px] h-4 px-1.5 text-[10px] font-mono font-bold tabular-nums rounded-full bg-[#790B13] text-[#FFF0DC]">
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
              className="fixed inset-0 z-40 bg-[#0B090A]/65 cursor-pointer"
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
                'fixed inset-y-2 left-2 z-50 w-[264px] max-w-[85vw] flex flex-col select-none rounded-2xl border-0 bg-[#FFF0DC] dark:bg-[#0B090A] shadow-2xl overflow-hidden',
                'text-[var(--sx-text)]'
              )}
              aria-label="Mobile SOC Navigation Menu"
              role="dialog"
              aria-modal="true"
            >
              <div className="flex h-16 min-h-[64px] items-center justify-between px-3.5 shrink-0">
                <div className="flex items-center gap-2">
                  <BrandLogo variant="horizontal" size="md" priority className="h-8 shrink-0" />
                  <span className="px-[7px] py-1 rounded-[6px] bg-[rgba(43,9,14,0.07)] dark:bg-[#FFF0DC]/[0.10] text-[10px] font-mono font-semibold text-[var(--sx-text-label)] leading-none select-none shrink-0">
                    SOC
                  </span>
                </div>

                <button
                  type="button"
                  onClick={onCloseMobileNav}
                  className="group flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-[8px] text-[var(--sx-text-label)] hover:text-foreground hover:bg-[var(--card-subtle)] transition-colors cursor-pointer"
                  aria-label="Close navigation menu"
                >
                  <SidebarCollapseSquircleIcon className="h-[21px] w-[21px] shrink-0 transition-transform duration-150 group-hover:scale-[1.04]" />
                </button>
              </div>

              <nav className="flex-1 overflow-y-auto px-3 py-2 scrollbar-none" aria-label="Mobile Primary">
                {visibleGroups.map((group, groupIdx) => {
                  const isFirstGroup = groupIdx === 0;

                  return (
                    <div key={group.id} className="relative">
                      <div
                        className={cn(
                          'relative flex items-center px-3 select-none',
                          isFirstGroup ? 'pt-2 pb-1.5' : 'pt-4 pb-1.5'
                        )}
                      >
                        <span className="text-[10.5px] font-mono font-semibold uppercase tracking-[0.1em] text-[var(--sx-text-label)]">
                          {group.label}
                        </span>
                      </div>

                      <div className="flex flex-col gap-2.5">
                        {group.items.map((item) => {
                          const Icon = item.icon;
                          const isActive = activeModule === item.id;
                          const formattedBadgeVal = formatBadge(item.badge);

                          return (
                            <div key={item.id} className="relative h-11 min-h-[44px]">
                              <button
                                type="button"
                                onClick={() => handleMobileSelect(item.id)}
                                style={
                                  isActive
                                    ? (isDark
                                        ? {
                                            '--sx-icon-cutout': '#FFF0DC',
                                            '--sx-sq-key': '#0B090A',
                                            '--sx-sq-crimson': '#790B13',
                                            '--sx-sq-muted': '#4A111A',
                                            '--sx-sq-dark': '#2B090E',
                                            '--sx-sq-plane-a': '#790B13',
                                            '--sx-sq-plane-b': '#2B090E',
                                            '--sx-sq-plane-cap': '#4A111A',
                                            '--sx-sq-detail': '#FFF0DC',
                                            '--sx-sq-detail-accent': '#FFF0DC',
                                            '--sx-icon-accent': '#790B13',
                                          }
                                        : {
                                            '--sx-icon-cutout': '#790B13',
                                            '--sx-sq-key': '#FFF0DC',
                                            '--sx-sq-crimson': 'rgba(255, 240, 220, 0.92)',
                                            '--sx-sq-muted': 'rgba(255, 240, 220, 0.78)',
                                            '--sx-sq-dark': 'rgba(255, 240, 220, 0.62)',
                                            '--sx-sq-plane-a': '#FFF0DC',
                                            '--sx-sq-plane-b': 'rgba(255, 240, 220, 0.80)',
                                            '--sx-sq-plane-cap': '#FFF0DC',
                                            '--sx-sq-detail': '#790B13',
                                            '--sx-sq-detail-accent': '#790B13',
                                            '--sx-icon-accent': '#FFF0DC',
                                          }) as React.CSSProperties
                                    : undefined
                                }
                                className={cn(
                                  'group relative flex w-full h-11 min-h-[44px] items-center gap-3 px-3 rounded-[10px] text-left select-none cursor-pointer',
                                  'transition-[background-color,color] duration-150',
                                  isActive
                                    ? isDark
                                      ? 'bg-[#FFF0DC] text-[#0B090A] font-semibold'
                                      : 'bg-[#790B13] text-[#FFF0DC] font-semibold'
                                    : 'font-medium text-[var(--sx-text)] hover:text-[var(--sx-text-strong)] hover:bg-[var(--card-elevated)]'
                                )}
                                aria-current={isActive ? 'page' : undefined}
                              >
                                <Icon
                                  filled={isActive}
                                  className="h-[21px] w-[21px] shrink-0 transition-transform duration-150 group-hover:scale-[1.04]"
                                />
                                <span className="flex-1 truncate text-[13.5px] leading-none font-sans">
                                  {item.label}
                                </span>
                                {formattedBadgeVal && (
                                  <span
                                    className={cn(
                                      'inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 text-[11px] font-mono font-semibold tabular-nums rounded-full select-none',
                                      isActive
                                        ? isDark
                                          ? 'bg-[#790B13] text-[#FFF0DC]'
                                          : 'bg-[#FFF0DC]/20 text-[#FFF0DC]'
                                        : 'bg-[#790B13] text-[#FFF0DC]'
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

              <div className="shrink-0 px-3 pt-3">
                <div className="flex flex-col gap-2.5">
                  {visibleSystemItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeModule === item.id;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleMobileSelect(item.id)}
                        style={
                          isActive
                            ? (isDark
                                ? {
                                    '--sx-icon-cutout': '#FFF0DC',
                                    '--sx-sq-key': '#0B090A',
                                    '--sx-sq-crimson': '#790B13',
                                    '--sx-sq-muted': '#4A111A',
                                    '--sx-sq-dark': '#2B090E',
                                    '--sx-sq-plane-a': '#790B13',
                                    '--sx-sq-plane-b': '#2B090E',
                                    '--sx-sq-plane-cap': '#4A111A',
                                    '--sx-sq-detail': '#FFF0DC',
                                    '--sx-sq-detail-accent': '#FFF0DC',
                                    '--sx-icon-accent': '#790B13',
                                  }
                                : {
                                    '--sx-icon-cutout': '#790B13',
                                    '--sx-sq-key': '#FFF0DC',
                                    '--sx-sq-crimson': 'rgba(255, 240, 220, 0.92)',
                                    '--sx-sq-muted': 'rgba(255, 240, 220, 0.78)',
                                    '--sx-sq-dark': 'rgba(255, 240, 220, 0.62)',
                                    '--sx-sq-plane-a': '#FFF0DC',
                                    '--sx-sq-plane-b': 'rgba(255, 240, 220, 0.80)',
                                    '--sx-sq-plane-cap': '#FFF0DC',
                                    '--sx-sq-detail': '#790B13',
                                    '--sx-sq-detail-accent': '#790B13',
                                    '--sx-icon-accent': '#FFF0DC',
                                  }) as React.CSSProperties
                            : undefined
                        }
                        className={cn(
                          'group flex w-full h-11 min-h-[44px] items-center gap-3 px-3 rounded-[10px] text-[13px] font-medium text-left select-none cursor-pointer transition-colors duration-150',
                          isActive
                            ? isDark
                              ? 'bg-[#FFF0DC] text-[#0B090A] font-semibold shadow-sm'
                              : 'bg-[#790B13] text-[#FFF0DC] font-semibold shadow-sm'
                            : 'text-[var(--sx-text-system)] hover:text-[var(--sx-text-strong)] hover:bg-[var(--card-elevated)]'
                        )}
                        aria-current={isActive ? 'page' : undefined}
                      >
                        <Icon
                          filled={isActive}
                          className="h-[21px] w-[21px] shrink-0 transition-transform duration-150 group-hover:scale-[1.04]"
                        />
                        <span className="flex-1 truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="shrink-0 mt-2 px-4 py-3">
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
