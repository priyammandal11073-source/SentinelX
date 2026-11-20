import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutDashboard,
  AlertTriangle,
  ShieldAlert,
  Server,
  HardDrive,
  Globe,
  Layers,
  Activity,
  Cpu,
  Workflow,
  FileText,
  Users,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  ShieldCheck,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useReducedMotionPreference } from '../../lib/motion';
import { BrandLogo } from '../common/BrandLogo';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
  badgeColor?: 'red' | 'amber' | 'blue';
}

export interface NavSection {
  id: string;
  title: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    id: 'overview',
    title: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    id: 'sec-ops',
    title: 'Security Operations',
    items: [
      { id: 'alerts', label: 'Alerts', icon: AlertTriangle, badge: '3', badgeColor: 'amber' },
      { id: 'incidents', label: 'Incidents', icon: ShieldAlert, badge: '1', badgeColor: 'red' },
      { id: 'endpoints', label: 'Endpoints', icon: Server },
      { id: 'log-sources', label: 'Log Sources', icon: HardDrive },
    ],
  },
  {
    id: 'threat-intel',
    title: 'Threat Intelligence',
    items: [
      { id: 'threat-intel', label: 'Threat Intelligence', icon: Globe },
      { id: 'mitre-attack', label: 'MITRE ATT&CK', icon: Layers },
    ],
  },
  {
    id: 'investigation',
    title: 'Investigation',
    items: [
      { id: 'events', label: 'Events', icon: Activity },
      { id: 'detection-rules', label: 'Detection Rules', icon: Cpu },
    ],
  },
  {
    id: 'automation',
    title: 'Automation',
    items: [
      { id: 'playbooks', label: 'Playbooks', icon: Workflow },
    ],
  },
  {
    id: 'reports',
    title: 'Reports',
    items: [
      { id: 'reports', label: 'Reports', icon: FileText },
    ],
  },
  {
    id: 'admin',
    title: 'Administration',
    items: [
      { id: 'admin', label: 'Administration', icon: Users },
      { id: 'ui-audit', label: 'UI Audit & Repair', icon: ShieldCheck },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

// Flat export to preserve backward compatibility with TopBar.tsx and ModulePlaceholder.tsx
export const NAV_ITEMS: NavItem[] = NAV_SECTIONS.flatMap((s) => s.items);

interface SidebarProps {
  activeModule: string;
  onSelectModule: (id: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  isMobileNavOpen?: boolean;
  onCloseMobileNav?: () => void;
}

interface TooltipState {
  top: number;
  label: string;
  badge?: string | number;
  badgeColor?: 'red' | 'amber' | 'blue';
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  collapsed,
  onToggleCollapse,
  isMobileNavOpen = false,
  onCloseMobileNav,
}) => {
  const isReduced = useReducedMotionPreference();
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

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

  // Auto-expand section if active module belongs to it
  useEffect(() => {
    const activeSection = NAV_SECTIONS.find((s) => s.items.some((i) => i.id === activeModule));
    if (activeSection && collapsedSections[activeSection.id]) {
      setCollapsedSections((prev) => ({ ...prev, [activeSection.id]: false }));
    }
  }, [activeModule]);

  const toggleSection = (sectionId: string) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  };

  const handleMobileSelect = (id: string) => {
    onSelectModule(id);
    onCloseMobileNav?.();
  };

  return (
    <>
      {/* 1. DESKTOP / TABLET IN-FLOW SIDEBAR (Hidden on Mobile < 768px) */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 68 : 244 }}
        transition={
          isReduced
            ? { duration: 0 }
            : { type: 'spring', stiffness: 400, damping: 32 }
        }
        className={cn(
          'relative hidden md:flex flex-col select-none z-30 shrink-0 h-full',
          'bg-[#FAF9F5] dark:bg-[#0D1017] text-slate-800 dark:text-[#E2E8F0]',
          'border-r border-slate-200/80 dark:border-white/[0.08]',
          'shadow-[1px_0_16px_rgba(0,0,0,0.03)] dark:shadow-[1px_0_24px_rgba(0,0,0,0.4)]',
          'transition-colors duration-200'
        )}
        aria-label="SOC Navigation Sidebar"
      >
      {/* 1. BRAND HEADER */}
      <div
        className={cn(
          'flex h-14 items-center shrink-0 border-b border-slate-200/80 dark:border-white/[0.08] px-3',
          collapsed ? 'justify-center px-1.5' : 'justify-between'
        )}
      >
        {collapsed ? (
          <motion.button
            whileHover={isReduced ? undefined : { scale: 1.08 }}
            whileTap={isReduced ? undefined : { scale: 0.94 }}
            onClick={onToggleCollapse}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors shadow-xs cursor-pointer focus:outline-none"
            title="Expand Sidebar (Ctrl+B)"
            aria-label="Expand Sidebar"
          >
            <BrandLogo variant="icon" size={20} priority className="shrink-0" />
          </motion.button>
        ) : (
          <>
            <div className="flex items-center gap-2.5 overflow-hidden">
              {/* Compact Brand Shield */}
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/25 shadow-xs">
                <BrandLogo variant="icon" size={18} priority className="shrink-0" />
              </div>
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                  Sentinel<span className="text-primary">X</span>
                </span>
                <span className="px-1.5 py-0.5 text-[9px] font-mono font-semibold text-slate-700 dark:text-slate-400 bg-slate-200/70 dark:bg-white/[0.06] border border-slate-300/60 dark:border-white/10 rounded-md">
                  SOC
                </span>
              </div>
            </div>

            {/* Collapse Button */}
            <motion.button
              whileHover={isReduced ? undefined : { scale: 1.08, x: -1 }}
              whileTap={isReduced ? undefined : { scale: 0.94 }}
              onClick={onToggleCollapse}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] transition-colors cursor-pointer focus:outline-none"
              title="Collapse Sidebar (Ctrl+B)"
              aria-label="Collapse Sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </motion.button>
          </>
        )}
      </div>

      {/* 2. NAVIGATION LIST */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-1 space-y-1.5 pb-2 scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-white/10"
        onMouseLeave={() => setTooltip(null)}
      >
        {NAV_SECTIONS.map((section, sIdx) => {
          const isSectionCollapsed = Boolean(collapsedSections[section.id]);

          return (
            <div key={section.id} className="space-y-0.5">
              {/* Section Header */}
              {!collapsed ? (
                <button
                  type="button"
                  onClick={() => toggleSection(section.id)}
                  className="group flex w-full items-center justify-between px-2.5 min-h-[24px] h-6 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-300 transition-colors cursor-pointer select-none"
                >
                  <span>{section.title}</span>
                  <motion.span
                    animate={{ rotate: isSectionCollapsed ? -90 : 0 }}
                    transition={{ duration: 0.15 }}
                    className="shrink-0 ml-1 opacity-50 group-hover:opacity-100 transition-opacity"
                  >
                    <ChevronDown className="h-3 w-3" />
                  </motion.span>
                </button>
              ) : (
                sIdx > 0 && (
                  <div className="h-px w-6 mx-auto bg-slate-200 dark:bg-white/[0.08] my-2" />
                )
              )}

              {/* Section Items */}
              <AnimatePresence initial={false}>
                {(!isSectionCollapsed || collapsed) && (
                  <motion.div
                    initial={
                      isReduced
                        ? { opacity: 1 }
                        : { height: 0, opacity: 0 }
                    }
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={
                      isReduced
                        ? { opacity: 0 }
                        : { height: 0, opacity: 0 }
                    }
                    transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                    className="space-y-1 overflow-hidden"
                  >
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeModule === item.id;

                      return (
                        <div key={item.id} className="relative">
                          <motion.button
                            whileHover={
                              isReduced
                                ? undefined
                                : { x: collapsed ? 0 : 2 }
                            }
                            whileTap={
                              isReduced
                                ? undefined
                                : { scale: 0.98 }
                            }
                            onClick={() => onSelectModule(item.id)}
                            onPointerEnter={(e) => {
                              if (collapsed) {
                                const rect = e.currentTarget.getBoundingClientRect();
                                setTooltip({
                                  top: rect.top + rect.height / 2,
                                  label: item.label,
                                  badge: item.badge,
                                  badgeColor: item.badgeColor,
                                });
                              }
                            }}
                            onFocus={(e) => {
                              if (collapsed) {
                                const rect = e.currentTarget.getBoundingClientRect();
                                setTooltip({
                                  top: rect.top + rect.height / 2,
                                  label: item.label,
                                  badge: item.badge,
                                  badgeColor: item.badgeColor,
                                });
                              }
                            }}
                            onBlur={() => setTooltip(null)}
                            title={collapsed ? `${item.label}${item.badge ? ` (${item.badge})` : ''}` : undefined}
                            className={cn(
                              'group relative flex w-full h-8 items-center gap-3 px-3 text-[13px] text-left select-none rounded-lg focus:outline-none cursor-pointer',
                              'transition-colors duration-150',
                              collapsed ? 'justify-center px-0 h-8 w-8 mx-auto' : '',
                              isActive
                                ? 'font-semibold text-slate-900 dark:text-white'
                                : 'font-medium text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/[0.04]'
                            )}
                            aria-current={isActive ? 'page' : undefined}
                          >
                            {/* Animated Active Indicator */}
                            {isActive && (
                              <motion.div
                                layoutId={
                                  collapsed
                                    ? 'sidebar-active-indicator-collapsed'
                                    : 'sidebar-active-indicator-expanded'
                                }
                                className={cn(
                                  'absolute inset-0 -z-10 rounded-lg overflow-hidden',
                                  'bg-slate-200/80 dark:bg-[#161B26]',
                                  'border border-slate-300/80 dark:border-white/[0.09]',
                                  'shadow-xs dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_1px_2px_rgba(0,0,0,0.3)]'
                                )}
                                transition={{
                                  type: 'spring',
                                  stiffness: 420,
                                  damping: 30,
                                }}
                              >
                                {/* Vivid Crimson Left Indicator */}
                                <div
                                  className={cn(
                                    'absolute bg-[#E52D20] dark:bg-[#F04444]',
                                    collapsed
                                      ? 'left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full shadow-[0_0_8px_rgba(240,68,68,0.6)]'
                                      : 'left-0 top-1.5 bottom-1.5 w-[3.5px] rounded-r-full shadow-[0_0_8px_rgba(240,68,68,0.6)]'
                                  )}
                                />
                              </motion.div>
                            )}

                            {/* Icon */}
                            <Icon
                              className={cn(
                                'h-4 w-4 shrink-0 transition-colors duration-150',
                                isActive
                                  ? 'text-[#E52D20] dark:text-[#F04444]'
                                  : 'text-slate-400 dark:text-[#64748B] group-hover:text-slate-700 dark:group-hover:text-slate-200'
                              )}
                            />

                            {/* Label */}
                            {!collapsed && (
                              <span className="flex-1 truncate">
                                {item.label}
                              </span>
                            )}

                            {/* Badge */}
                            {!collapsed && item.badge && (
                              <span
                                className={cn(
                                  'ml-auto inline-flex items-center justify-center min-w-[19px] h-4.5 px-1.5 text-[10.5px] font-mono font-semibold rounded-md border select-none',
                                  item.badgeColor === 'amber'
                                    ? 'bg-amber-500/15 border-amber-500/25 text-amber-700 dark:text-amber-400'
                                    : 'bg-rose-500/15 border-rose-500/25 text-rose-700 dark:text-rose-400'
                                )}
                              >
                                {item.badge}
                              </span>
                            )}
                          </motion.button>
                        </div>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </nav>

      {/* 3. BOTTOM FOOTER STATUS & TOGGLE */}
      <div className="shrink-0 border-t border-slate-200/80 dark:border-white/[0.08] p-2 bg-[#FAF9F5] dark:bg-[#0D1017]">
        {!collapsed ? (
          <div className="flex items-center justify-between px-1.5 py-1">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                SOC Engine Online
              </span>
            </div>
            <motion.button
              whileHover={isReduced ? undefined : { scale: 1.08 }}
              whileTap={isReduced ? undefined : { scale: 0.94 }}
              onClick={onToggleCollapse}
              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] transition-colors cursor-pointer focus:outline-none"
              title="Collapse sidebar (Ctrl+B)"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="h-3.5 w-3.5" />
            </motion.button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 py-1">
            <span className="relative flex h-2 w-2" title="SOC Engine Online">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <motion.button
              whileHover={isReduced ? undefined : { scale: 1.08 }}
              whileTap={isReduced ? undefined : { scale: 0.94 }}
              onClick={onToggleCollapse}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] transition-colors cursor-pointer focus:outline-none"
              title="Expand sidebar (Ctrl+B)"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </motion.button>
          </div>
        )}
      </div>

      {/* 4. FLOATING TOOLTIP FOR COLLAPSED MODE */}
      <AnimatePresence>
        {collapsed && tooltip && (
          <motion.div
            initial={{ opacity: 0, x: -6, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -4, scale: 0.95 }}
            transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
            style={{ top: tooltip.top }}
            className="fixed left-[76px] -translate-y-1/2 z-[99999] flex items-center gap-2 rounded-lg border border-slate-300/80 dark:border-white/[0.12] bg-white/95 dark:bg-[#141722]/95 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-white shadow-[0_8px_24px_rgba(0,0,0,0.18)] backdrop-blur-md pointer-events-none whitespace-nowrap"
          >
            <span>{tooltip.label}</span>
            {tooltip.badge && (
              <span
                className={cn(
                  'px-1.5 py-0.5 text-[10px] font-mono font-bold rounded',
                  tooltip.badgeColor === 'amber'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30'
                )}
              >
                {tooltip.badge}
              </span>
            )}
            <div className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-white dark:bg-[#141722] border-l border-b border-slate-300/80 dark:border-white/[0.12]" />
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
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs cursor-pointer"
              aria-hidden="true"
            />

            {/* Off-canvas Sliding Drawer */}
            <motion.aside
              initial={isReduced ? { opacity: 0 } : { x: '-100%' }}
              animate={isReduced ? { opacity: 1 } : { x: 0 }}
              exit={isReduced ? { opacity: 0 } : { x: '-100%' }}
              transition={
                isReduced
                  ? { duration: 0 }
                  : { type: 'spring', damping: 28, stiffness: 320 }
              }
              className={cn(
                'fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] flex flex-col select-none',
                'bg-[#FAF9F5] dark:bg-[#0D1017] text-slate-800 dark:text-[#E2E8F0]',
                'border-r border-slate-200/80 dark:border-white/[0.08]',
                'shadow-[4px_0_32px_rgba(0,0,0,0.25)] dark:shadow-[4px_0_32px_rgba(0,0,0,0.6)]'
              )}
              aria-label="Mobile SOC Navigation Menu"
              role="dialog"
              aria-modal="true"
            >
              {/* Brand Header with Close Trigger */}
              <div className="flex h-14 items-center justify-between px-4 border-b border-slate-200/80 dark:border-white/[0.08] shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/25 shadow-xs">
                    <BrandLogo variant="icon" size={18} priority className="shrink-0" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                      Sentinel<span className="text-primary">X</span>
                    </span>
                    <span className="px-1.5 py-0.5 text-[9px] font-mono font-semibold text-slate-700 dark:text-slate-400 bg-slate-200/70 dark:bg-white/[0.06] border border-slate-300/60 dark:border-white/10 rounded-md">
                      SOC
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onCloseMobileNav}
                  className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.06] transition-colors cursor-pointer focus:outline-none"
                  aria-label="Close navigation menu"
                >
                  <PanelLeftClose className="h-5 w-5" />
                </button>
              </div>

              {/* Navigation Sections */}
              <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4 scrollbar-thin">
                {NAV_SECTIONS.map((section) => (
                  <div key={section.id} className="space-y-1">
                    <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-600 dark:text-slate-400">
                      {section.title}
                    </div>

                    <div className="space-y-1">
                      {section.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeModule === item.id;

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleMobileSelect(item.id)}
                            className={cn(
                              'group relative flex w-full h-11 min-h-[44px] items-center gap-3 px-3 text-[13px] text-left select-none rounded-lg focus:outline-none cursor-pointer',
                              'transition-colors duration-150',
                              isActive
                                ? 'font-semibold text-slate-900 dark:text-white bg-slate-200/80 dark:bg-[#161B26] border border-slate-300/80 dark:border-white/[0.09]'
                                : 'font-medium text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/[0.04]'
                            )}
                            aria-current={isActive ? 'page' : undefined}
                          >
                            <Icon
                              className={cn(
                                'h-4 w-4 shrink-0 transition-colors duration-150',
                                isActive
                                  ? 'text-[#E52D20] dark:text-[#F04444]'
                                  : 'text-slate-400 dark:text-[#64748B] group-hover:text-slate-700 dark:group-hover:text-slate-200'
                              )}
                            />
                            <span className="flex-1 truncate">{item.label}</span>
                            {item.badge && (
                              <span
                                className={cn(
                                  'ml-auto inline-flex items-center justify-center min-w-[19px] h-4.5 px-1.5 text-[10.5px] font-mono font-semibold rounded-md border select-none',
                                  item.badgeColor === 'amber'
                                    ? 'bg-amber-500/15 border-amber-500/25 text-amber-700 dark:text-amber-400'
                                    : 'bg-rose-500/15 border-rose-500/25 text-rose-700 dark:text-rose-400'
                                )}
                              >
                                {item.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>

              {/* Status Footer */}
              <div className="shrink-0 border-t border-slate-200/80 dark:border-white/[0.08] p-3 bg-slate-100/50 dark:bg-black/20 flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  SOC Engine Online
                </span>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
