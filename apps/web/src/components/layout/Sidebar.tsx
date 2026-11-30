import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutGrid,
  TriangleAlert,
  ShieldAlert,
  Activity,
  Server,
  Database,
  Globe,
  Layers,
  Cpu,
  Workflow,
  FileText,
  Users,
  ShieldCheck,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useReducedMotionPreference } from '../../lib/motion';
import { BrandLogo } from '../common/BrandLogo';
import { useLiquidGlassRef } from '../glass/LiquidGlassProvider';

export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon | React.ComponentType<{ className?: string; strokeWidth?: number | string }>;
  badge?: string | number;
  badgeColor?: 'red' | 'amber' | 'blue';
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
      { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
      { id: 'alerts', label: 'Alerts', icon: TriangleAlert, badge: 3, badgeColor: 'amber' },
      { id: 'incidents', label: 'Incidents', icon: ShieldAlert, badge: 1, badgeColor: 'red' },
    ],
  },
  {
    id: 'investigate',
    label: 'Investigate',
    items: [
      { id: 'events', label: 'Events', icon: Activity },
      { id: 'endpoints', label: 'Endpoints', icon: Server },
      { id: 'log-sources', label: 'Log Sources', icon: Database },
      { id: 'threat-intel', label: 'Threat Intelligence', icon: Globe },
      { id: 'mitre-attack', label: 'MITRE ATT&CK', icon: Layers },
      { id: 'detection-rules', label: 'Detection Rules', icon: Cpu },
    ],
  },
  {
    id: 'operate',
    label: 'Operate',
    items: [
      { id: 'playbooks', label: 'Playbooks', icon: Workflow },
      { id: 'reports', label: 'Reports', icon: FileText },
    ],
  },
];

export const SYSTEM_ITEMS: NavItem[] = [
  { id: 'admin', label: 'Administration', icon: Users },
  { id: 'ui-audit', label: 'UI Audit & Repair', icon: ShieldCheck },
  { id: 'settings', label: 'Settings', icon: Settings },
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

// Flat spine item list from Dashboard (0) to Reports (10)
const SPINE_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export interface SidebarProps {
  activeModule: string;
  onSelectModule: (id: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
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
  const startAlpha = (0.12 + clampedStart * 0.35).toFixed(3);
  const endAlpha = (0.12 + clampedEnd * 0.35).toFixed(3);
  if (!isDark) {
    return `linear-gradient(to bottom, rgba(17, 19, 24, ${startAlpha}), rgba(17, 19, 24, ${endAlpha}))`;
  }
  return `linear-gradient(to bottom, rgba(242, 244, 248, ${startAlpha}), rgba(242, 244, 248, ${endAlpha}))`;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  collapsed,
  onToggleCollapse,
  isMobileNavOpen = false,
  onCloseMobileNav,
  theme,
}) => {
  const isReduced = useReducedMotionPreference();
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const asideRef = useLiquidGlassRef<HTMLElement>('chrome');

  const isDark =
    theme ? theme === 'dark' : (typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true);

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

  // Active index across the 11 spine items (0 = dashboard, 10 = reports)
  const activeIndex = SPINE_ITEMS.findIndex((item) => item.id === activeModule);

  return (
    <>
      {/* 1. DESKTOP / TABLET IN-FLOW FLOATING LIQUID GLASS SIDEBAR */}
      <motion.aside
        ref={asideRef}
        initial={false}
        animate={{ width: collapsed ? 72 : 264 }}
        transition={
          isReduced
            ? { duration: 0 }
            : { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
        }
        className={cn(
          'relative hidden md:flex flex-col select-none z-30 shrink-0 h-full overflow-hidden rounded-2xl glass-sidebar',
          'text-[var(--sx-text)]'
        )}
        aria-label="SOC Navigation Sidebar"
      >
        {/* 1. BRAND HEADER (64px) */}
        <div
          className={cn(
            'flex h-16 min-h-[64px] items-center shrink-0 border-b border-[var(--line)] px-3',
            collapsed ? 'justify-center px-1.5' : 'justify-between'
          )}
        >
          {collapsed ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--card-subtle)] border border-[var(--line)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              title="Expand Sidebar (Ctrl+B)"
              aria-label="Expand Sidebar"
            >
              <BrandLogo variant="icon" size={20} priority className="shrink-0" />
            </button>
          ) : (
            <>
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--card-subtle)] border border-[var(--line)]">
                  <BrandLogo variant="icon" size={20} priority className="shrink-0" />
                </div>

                {/* Wordmark (Brand Red retained on SentinelX 'X') */}
                <div className="flex items-center gap-2 truncate">
                  <span className="text-base font-semibold tracking-tight text-[var(--sx-text-strong)]">
                    Sentinel<span className="text-[var(--red)]">X</span>
                  </span>
                  <span className="text-[11px] font-mono font-medium text-[var(--sx-text-label)] select-none">
                    SOC
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleCollapse}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--sx-text-label)] hover:text-[var(--sx-text-strong)] hover:bg-[var(--card-subtle)] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          onMouseLeave={() => setTooltip(null)}
        >
          {NAV_GROUPS.map((group, groupIdx) => {
            const isFirstGroup = groupIdx === 0;

            // Connector across group label/gap:
            // INVESTIGATE is between incidents (index 2) and events (index 3)
            // OPERATE is between detection-rules (index 8) and playbooks (index 9)
            let gapStyle: React.CSSProperties = {
              background: 'var(--sx-spine-base, #E4E2DC)',
            };

            if (groupIdx === 1) {
              // Gap before INVESTIGATE
              if (activeIndex >= 3) {
                const startT = 2.5 / activeIndex;
                const endT = 3.0 / activeIndex;
                gapStyle = { background: getSpineGradient(startT, endT, isDark) };
              }
            } else if (groupIdx === 2) {
              // Gap before OPERATE
              if (activeIndex >= 9) {
                const startT = 8.5 / activeIndex;
                const endT = 9.0 / activeIndex;
                gapStyle = { background: getSpineGradient(startT, endT, isDark) };
              }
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
                    {/* Spine connector through group gap (groups 1 and 2) */}
                    {!isFirstGroup && (
                      <div
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 w-[2px]"
                        style={{
                          left: '14px',
                          ...gapStyle,
                        }}
                      />
                    )}
                    <span className="text-[11px] font-mono font-medium text-[var(--sx-text-label)]">
                      {group.label}
                    </span>
                  </div>
                ) : (
                  // Collapsed mode: 16px vertical gap with spine through it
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
                    const itemSpineIdx = SPINE_ITEMS.findIndex((s) => s.id === item.id);
                    const formattedBadgeVal = formatBadge(item.badge);

                    // Per-item spine connector styles
                    const isFirstSpineItem = itemSpineIdx === 0;
                    const isLastSpineItem = itemSpineIdx === SPINE_ITEMS.length - 1;

                    // Top connector: from row top to node center (50%)
                    let topConnectorStyle: React.CSSProperties = {
                      background: 'var(--sx-spine-base, #E4E2DC)',
                    };
                    if (activeIndex >= 0 && itemSpineIdx > 0 && itemSpineIdx <= activeIndex) {
                      const startT = (itemSpineIdx - 0.5) / activeIndex;
                      const endT = itemSpineIdx / activeIndex;
                      topConnectorStyle = { background: getSpineGradient(startT, endT, isDark) };
                    }

                    // Bottom connector: from node center (50%) to row bottom
                    let bottomConnectorStyle: React.CSSProperties = {
                      background: 'var(--sx-spine-base, #E4E2DC)',
                    };
                    if (activeIndex >= 0 && itemSpineIdx < activeIndex) {
                      const startT = itemSpineIdx / activeIndex;
                      const endT = (itemSpineIdx + 0.5) / activeIndex;
                      bottomConnectorStyle = { background: getSpineGradient(startT, endT, isDark) };
                    }

                    return !collapsed ? (
                      /* EXPANDED NAV ROW (264px) */
                      <div key={item.id} className="relative h-10 my-0.5">
                        {/* Top Spine Connector */}
                        {!isFirstSpineItem && (
                          <div
                            aria-hidden="true"
                            className="absolute top-0 h-1/2 w-[2px]"
                            style={{
                              left: '14px',
                              ...topConnectorStyle,
                            }}
                          />
                        )}

                        {/* Bottom Spine Connector */}
                        {!isLastSpineItem && (
                          <div
                            aria-hidden="true"
                            className="absolute top-1/2 bottom-0 w-[2px]"
                            style={{
                              left: '14px',
                              ...bottomConnectorStyle,
                            }}
                          />
                        )}

                        {/* Interactive Row Button */}
                        <button
                          type="button"
                          onClick={() => onSelectModule(item.id)}
                          className={cn(
                            'group relative flex w-full h-9 items-center gap-3 pr-2.5 rounded-lg text-left select-none cursor-pointer',
                            'transition-[background-color,color] duration-150',
                            'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            isActive
                              ? 'font-medium text-foreground bg-[var(--card-subtle)]'
                              : 'font-normal text-[var(--sx-text)] hover:text-foreground hover:bg-[var(--card-elevated)]'
                          )}
                          aria-current={isActive ? 'page' : undefined}
                        >
                          {/* Node: 28x28 rounded-lg box */}
                          <div
                            className={cn(
                              'relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-150',
                              isActive
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-[var(--card)] border border-[var(--line)] text-[var(--sx-text)] group-hover:text-foreground'
                            )}
                          >
                            <Icon
                              className="h-4 w-4 shrink-0"
                              strokeWidth={1.75}
                            />
                          </div>

                          {/* Item Label */}
                          <span className="flex-1 truncate text-[13px] leading-none font-sans">
                            {item.label}
                          </span>

                          {/* Count Badge */}
                          {formattedBadgeVal && (
                            <span
                              className={cn(
                                'inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-[11px] font-mono font-medium rounded-md select-none',
                                item.id === 'alerts'
                                  ? 'bg-severity-medium/15 text-severity-medium'
                                  : 'bg-severity-critical/15 text-severity-critical'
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
                        {/* Top Spine Connector (wrapper is 44px wide; center is at 22px. Rail center is 36px. 14px + 21px = 35px) */}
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

                        {/* Bottom Spine Connector */}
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
                            setTooltip({
                              top: rect.top + rect.height / 2,
                              label: item.label,
                              badge: formattedBadgeVal ?? undefined,
                              badgeColor: item.badgeColor,
                            });
                          }}
                          onFocus={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setTooltip({
                              top: rect.top + rect.height / 2,
                              label: item.label,
                              badge: formattedBadgeVal ?? undefined,
                              badgeColor: item.badgeColor,
                            });
                          }}
                          onBlur={() => setTooltip(null)}
                          className={cn(
                            'group relative z-10 flex h-9 w-9 items-center justify-center rounded-lg cursor-pointer transition-colors duration-150',
                            'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            isActive
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-[var(--card)] border border-[var(--line)] text-[var(--sx-text)] hover:text-foreground'
                          )}
                          aria-label={`${item.label}${formattedBadgeVal ? `, ${formattedBadgeVal} open` : ''}`}
                          aria-current={isActive ? 'page' : undefined}
                        >
                          <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />

                          {/* Collapsed Badge */}
                          {formattedBadgeVal && (
                            <span
                              className={cn(
                                'absolute -top-1 -right-1 z-20 min-w-[16px] h-4 px-1 rounded-md flex items-center justify-center font-mono text-[10px] font-semibold select-none pointer-events-none',
                                item.id === 'alerts'
                                  ? 'bg-[#F5B73B] text-[#1A1200]'
                                  : 'bg-[var(--red)] text-white'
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
            {/* 1px divider inset 12px */}
            <div className="h-px w-full bg-[var(--sx-border,#E4E2DC)] dark:bg-[var(--sx-border,#1B1F29)] mb-2" />

            <div className="space-y-1">
              {SYSTEM_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectModule(item.id)}
                    className={cn(
                      'group flex w-full h-9 items-center gap-3 px-2.5 rounded-lg text-[13px] font-medium text-left select-none cursor-pointer transition-colors duration-150',
                      'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isActive
                        ? 'text-foreground font-semibold bg-[var(--card-subtle)]'
                        : 'text-[var(--sx-text-system)] hover:text-foreground hover:bg-[var(--card-elevated)]'
                    )}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0 transition-colors duration-150',
                        isActive ? 'text-foreground' : 'text-[var(--sx-text-system)] group-hover:text-foreground'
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
          <div className="shrink-0 pt-2 pb-1">
            {/* 24px divider */}
            <div className="h-px w-6 mx-auto bg-[var(--sx-border)] mb-2" />

            <div className="space-y-1">
              {SYSTEM_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectModule(item.id)}
                    onPointerEnter={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setTooltip({
                        top: rect.top + rect.height / 2,
                        label: item.label,
                      });
                    }}
                    onFocus={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setTooltip({
                        top: rect.top + rect.height / 2,
                        label: item.label,
                      });
                    }}
                    onBlur={() => setTooltip(null)}
                    className={cn(
                      'group flex h-9 w-9 items-center justify-center mx-auto rounded-lg cursor-pointer transition-colors duration-150',
                      'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-[var(--sx-text-system)] hover:text-foreground hover:bg-[var(--card-subtle)]'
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

        {/* 4. STATUS FOOTER (PINNED BOTTOM, SINGLE-SURFACE 1px DIVIDER — NO NESTED CARD) */}
        {!collapsed ? (
          <div className="shrink-0 mt-2 border-t border-[var(--line)] px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="inline-flex rounded-full h-2 w-2 bg-[var(--sx-green)]" />
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-foreground leading-tight">
                    SOC Engine
                  </span>
                  <span className="text-[11px] text-[var(--sx-text-label)] leading-tight">
                    Online
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end">
                <span className="font-mono text-sm font-semibold text-foreground leading-tight tabular-nums">
                  14.5
                </span>
                <span className="font-mono text-[10px] font-medium text-[var(--sx-text-label)] leading-tight">
                  EPS
                </span>
              </div>
            </div>

            <div className="mt-2 h-5 w-full">
              <svg
                className="w-full h-5 overflow-visible"
                viewBox="0 0 200 24"
                fill="none"
                preserveAspectRatio="none"
              >
                <path
                  d="M0 16 L20 15 L40 12 L60 14 L80 11 L100 13 L120 10 L140 12 L160 9 L180 11 L200 10"
                  stroke="var(--sx-green, #15803D)"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>
          </div>
        ) : (
          <div className="shrink-0 mt-2 border-t border-[var(--line)] py-2.5 flex flex-col items-center gap-2">
            <div
              className="flex flex-col items-center justify-center gap-0.5 select-none"
              title="SOC Engine Online: 14.5 EPS"
            >
              <span className="h-2 w-2 rounded-full bg-[var(--sx-green)]" />
              <span className="font-mono text-[11px] font-semibold text-foreground tabular-nums">
                14.5
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleCollapse}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--sx-text-label)] hover:text-foreground hover:bg-[var(--card-subtle)] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              title="Expand sidebar (Ctrl+B)"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        )}

        {/* 5. FLOATING UNCLIPPED TOOLTIP FOR COLLAPSED MODE */}
        <AnimatePresence>
          {collapsed && tooltip && (
            <motion.div
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -4 }}
              transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
              style={{ top: tooltip.top }}
              className={cn(
                'fixed left-[82px] -translate-y-1/2 z-[99999] flex h-[34px] items-center gap-2 rounded-lg bg-[var(--card)] border border-[var(--line)] shadow-md px-3.5 pointer-events-none whitespace-nowrap',
                'text-[var(--fg)]'
              )}
            >
              <span className="text-[13px] font-semibold">
                {tooltip.label}
              </span>
              {tooltip.badge && (
                <span
                  className={cn(
                    'inline-flex items-center justify-center min-w-[18px] h-4.5 px-1.5 text-[10px] font-mono font-bold rounded-md',
                    tooltip.badgeColor === 'amber'
                      ? 'bg-[#F5B73B] text-[#1A1200]'
                      : 'bg-[#D72517] dark:bg-[#DC2626] text-white'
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
            {/* Backdrop Overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onCloseMobileNav}
              className="fixed inset-0 z-40 bg-black/60 cursor-pointer"
              aria-hidden="true"
            />

            {/* Off-canvas Sliding Drawer (Expanded Layout Inside) */}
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
              {/* Brand Header with Close Trigger */}
              <div className="flex h-16 min-h-[64px] items-center justify-between px-3 border-b border-[var(--line)] shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--card-subtle)] border border-[var(--line)]">
                    <BrandLogo variant="icon" size={20} priority className="shrink-0" />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-semibold tracking-tight text-[var(--sx-text-strong)]">
                      Sentinel<span className="text-[var(--red)]">X</span>
                    </span>
                    <span className="text-[11px] font-mono font-medium text-[var(--sx-text-label)] select-none">
                      SOC
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onCloseMobileNav}
                  className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--sx-text-label)] hover:text-foreground hover:bg-[var(--card-subtle)] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Close navigation menu"
                >
                  <PanelLeftClose className="h-5 w-5 shrink-0" strokeWidth={1.75} />
                </button>
              </div>

              {/* Navigation List inside Mobile Drawer */}
              <nav className="flex-1 overflow-y-auto px-3 py-2 scrollbar-none" aria-label="Mobile Primary">
                {NAV_GROUPS.map((group, groupIdx) => {
                  const isFirstGroup = groupIdx === 0;

                  let gapStyle: React.CSSProperties = {
                    background: 'var(--sx-spine-base, #E4E2DC)',
                  };
                  if (groupIdx === 1 && activeIndex >= 3) {
                    const startT = 2.5 / activeIndex;
                    const endT = 3.0 / activeIndex;
                    gapStyle = { background: getSpineGradient(startT, endT, isDark) };
                  } else if (groupIdx === 2 && activeIndex >= 9) {
                    const startT = 8.5 / activeIndex;
                    const endT = 9.0 / activeIndex;
                    gapStyle = { background: getSpineGradient(startT, endT, isDark) };
                  }

                  return (
                    <div key={group.id} className="relative">
                      {/* Group Label */}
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
                              left: '14px',
                              ...gapStyle,
                            }}
                          />
                        )}
                        <span className="text-[11px] font-mono font-medium text-[var(--sx-text-label)]">
                          {group.label}
                        </span>
                      </div>

                      {/* Items */}
                      <div className="space-y-0">
                        {group.items.map((item) => {
                          const Icon = item.icon;
                          const isActive = activeModule === item.id;
                          const itemSpineIdx = SPINE_ITEMS.findIndex((s) => s.id === item.id);
                          const formattedBadgeVal = formatBadge(item.badge);

                          const isFirstSpineItem = itemSpineIdx === 0;
                          const isLastSpineItem = itemSpineIdx === SPINE_ITEMS.length - 1;

                          let topConnectorStyle: React.CSSProperties = {
                            background: 'var(--sx-spine-base, #E4E2DC)',
                          };
                          if (activeIndex >= 0 && itemSpineIdx > 0 && itemSpineIdx <= activeIndex) {
                            const startT = (itemSpineIdx - 0.5) / activeIndex;
                            const endT = itemSpineIdx / activeIndex;
                            topConnectorStyle = { background: getSpineGradient(startT, endT, isDark) };
                          }

                          let bottomConnectorStyle: React.CSSProperties = {
                            background: 'var(--sx-spine-base, #E4E2DC)',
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
                                    left: '14px',
                                    ...topConnectorStyle,
                                  }}
                                />
                              )}
                              {!isLastSpineItem && (
                                <div
                                  aria-hidden="true"
                                  className="absolute top-1/2 bottom-0 w-[2px]"
                                  style={{
                                    left: '14px',
                                    ...bottomConnectorStyle,
                                  }}
                                />
                              )}

                              <button
                                type="button"
                                onClick={() => handleMobileSelect(item.id)}
                                className={cn(
                                  'group relative flex w-full h-11 min-h-[44px] items-center gap-3 pr-2.5 rounded-lg text-left select-none cursor-pointer',
                                  'transition-colors duration-150',
                                  'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                  isActive
                                    ? 'font-medium text-foreground bg-[var(--card-subtle)]'
                                    : 'font-normal text-[var(--sx-text)] hover:text-foreground hover:bg-[var(--card-elevated)]'
                                )}
                                aria-current={isActive ? 'page' : undefined}
                              >
                                <div
                                  className={cn(
                                    'relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                                    isActive
                                      ? 'bg-primary text-primary-foreground'
                                      : 'bg-[var(--card)] border border-[var(--line)] text-[var(--sx-text)]'
                                  )}
                                >
                                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                                </div>
                                <span className="flex-1 truncate text-sm leading-none font-sans">
                                  {item.label}
                                </span>
                                {formattedBadgeVal && (
                                  <span
                                    className={cn(
                                      'inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-[11px] font-mono font-medium rounded-md select-none',
                                      item.id === 'alerts'
                                        ? 'bg-severity-medium/15 text-severity-medium'
                                        : 'bg-severity-critical/15 text-severity-critical'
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

              {/* Mobile System Cluster */}
              <div className="shrink-0 px-3 pt-2">
                <div className="h-px w-full bg-[var(--sx-border,#E4E2DC)] dark:bg-[var(--sx-border,#1B1F29)] mb-2" />
                <div className="space-y-1">
                  {SYSTEM_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeModule === item.id;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleMobileSelect(item.id)}
                        className={cn(
                          'group flex w-full h-11 min-h-[44px] items-center gap-3 px-2.5 rounded-lg text-[13px] font-medium text-left select-none cursor-pointer',
                          isActive
                            ? 'text-foreground font-semibold bg-[var(--card-subtle)]'
                            : 'text-[var(--sx-text-system)] hover:text-foreground hover:bg-[var(--card-elevated)]'
                        )}
                        aria-current={isActive ? 'page' : undefined}
                      >
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0',
                            isActive ? 'text-foreground' : 'text-[var(--sx-text-system)]'
                          )}
                          strokeWidth={1.75}
                        />
                        <span className="flex-1 truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mobile Status Footer (1px divider, single surface) */}
              <div className="shrink-0 mt-2 border-t border-[var(--line)] px-4 py-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex rounded-full h-2 w-2 bg-[var(--sx-green)]" />
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold text-foreground leading-tight">
                        SOC Engine
                      </span>
                      <span className="text-[11px] text-[var(--sx-text-label)] leading-tight">
                        Online
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="font-mono text-sm font-semibold text-foreground leading-tight tabular-nums">
                      14.5
                    </span>
                    <span className="font-mono text-[10px] font-medium text-[var(--sx-text-label)] leading-tight">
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
