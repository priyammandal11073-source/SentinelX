import React from 'react';
import { motion } from 'motion/react';
import {
  RefreshCw,
  Clock,
  Layers,
  Wrench,
  History,
  AlertTriangle,
  CheckCircle2,
  ListFilter,
} from 'lucide-react';
import { cn } from '../../lib/utils';

export type UiAuditTabId = 'overview' | 'issues' | 'proposals' | 'history';

interface UiAuditHeaderProps {
  activeTab: UiAuditTabId;
  onTabChange: (tab: UiAuditTabId) => void;
  lastTimestamp: string | null;
  onRefresh: () => void;
  isRefreshing: boolean;
  totalIssuesCount: number;
  pendingProposalsCount: number;
  hasCriticalOrHigh: boolean;
}

export const UiAuditHeader: React.FC<UiAuditHeaderProps> = ({
  activeTab,
  onTabChange,
  lastTimestamp,
  onRefresh,
  isRefreshing,
  totalIssuesCount,
  pendingProposalsCount,
  hasCriticalOrHigh,
}) => {
  const formattedTimestamp = lastTimestamp
    ? new Date(lastTimestamp).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
    : 'No audit records';

  const tabs: Array<{ id: UiAuditTabId; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: 'overview', label: 'Posture Overview', icon: Layers },
    { id: 'issues', label: 'Issue Explorer', icon: ListFilter, badge: totalIssuesCount },
    { id: 'proposals', label: 'Repair Proposal Centre', icon: Wrench, badge: pendingProposalsCount },
    { id: 'history', label: 'Audit Sessions & Backups', icon: History },
  ];

  return (
    <div className="relative z-10 space-y-4 pb-2">
      {/* Top Banner & Status Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-1">
        <div className="space-y-1.5">
          {/* Eyebrow: Crisp rectangular box with slightly rounded edges */}
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-red-500/20 bg-red-500/10 text-[11px] font-mono font-semibold tracking-wider text-[#E52D20] dark:text-[#F04444] uppercase shadow-xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E52D20] dark:bg-[#F04444] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#E52D20] dark:bg-[#F04444]" />
            </span>
            <span>HUMAN-IN-THE-LOOP // SELF-REPAIR ENGINE</span>
          </div>

          {/* Heading */}
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#181A20] dark:text-[#F4F5F8]">
            UI Self-Audit &amp;{' '}
            <span className="text-[#E52D20] dark:text-[#F04444]">
              Repair Center.
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-xs sm:text-sm text-[#4A5160] dark:text-[#D4DAE8] font-mono max-w-3xl">
            Continuous WCAG 2.2 AA inspection, layout bounding verification, component-aware issue intelligence, and cryptographic self-repair workflows.
          </p>
        </div>

        {/* Global Actions & Status Badge */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Posture Badge */}
          <div
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono font-medium transition-colors select-none shadow-xs',
              hasCriticalOrHigh
                ? 'bg-rose-500/10 border-rose-500/20 text-[#E52D20] dark:text-[#F04444]'
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
            )}
          >
            {hasCriticalOrHigh ? (
              <>
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Action Required</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Zero Critical Defects</span>
              </>
            )}
          </div>

          {/* Last Run Timestamp */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 backdrop-blur-md text-[#4A5160] dark:text-[#D4DAE8] text-xs font-mono shadow-xs">
            <Clock className="w-3.5 h-3.5 text-neutral-400" />
            <span>{formattedTimestamp}</span>
          </div>

          {/* Refresh Button */}
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Refresh UI Audit Data"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 hover:bg-white dark:hover:bg-[#11141C] text-[#181A20] dark:text-[#F4F5F8] text-xs font-mono font-medium transition-all shadow-xs disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isRefreshing && 'animate-spin text-[#E52D20] dark:text-[#F04444]')} />
            <span>Refresh</span>
          </motion.button>
        </div>
      </div>

      {/* Navigation Tabs - matching Dashboard segmented tab switcher */}
      <div
        role="tablist"
        aria-label="Audit Center Navigation Tabs"
        className="relative flex flex-wrap items-center p-1 rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 backdrop-blur-md text-xs font-mono select-none shadow-xs gap-1"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <motion.button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                'relative z-10 flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-mono font-medium transition-colors duration-150 focus:outline-none cursor-pointer',
                isActive
                  ? 'bg-white dark:bg-white/10 text-[#C92115] dark:text-white font-semibold shadow-xs border border-[#E4E2DC] dark:border-white/10'
                  : 'text-[#4A5160] dark:text-[#D4DAE8] hover:text-[#181A20] dark:hover:text-[#F4F5F8]'
              )}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && tab.badge > 0 && (
                <span
                  className={cn(
                    'px-1.5 py-0.5 rounded-md text-[10px] font-bold font-mono shrink-0',
                    isActive
                      ? 'bg-[#E52D20]/15 dark:bg-[#F04444]/20 text-[#C92115] dark:text-[#F04444]'
                      : 'bg-[#E4E2DC]/60 dark:bg-neutral-800 text-[#4A5160] dark:text-[#D4DAE8]'
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};

