import React from 'react';
import {
  RefreshCw,
  Clock,
  Layers,
  Wrench,
  History,
  AlertTriangle,
  CheckCircle2,
  ListFilter,
} from '../icons';
import { AnimatedTabs } from '../common/AnimatedTabs';
import { SocPageHeader } from '../common/SocPageHeader';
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

  const tabs: Array<{ id: UiAuditTabId; label: string; icon: React.ElementType; badge?: number }> = [
    { id: 'overview', label: 'Posture Overview', icon: Layers },
    { id: 'issues', label: 'Issue Explorer', icon: ListFilter, badge: totalIssuesCount },
    { id: 'proposals', label: 'Repair Proposal Centre', icon: Wrench, badge: pendingProposalsCount },
    { id: 'history', label: 'Audit Sessions & Backups', icon: History },
  ];

  return (
    <div className="relative z-10 space-y-5 pb-1">
      <SocPageHeader
        eyebrow="Continuous Verification & Self-Repair"
        title="UI Self-Audit & Repair Center"
        description="Continuous WCAG 2.2 AA inspection, layout bounding verification, component-aware issue intelligence, and cryptographic self-repair workflows."
        actions={
          <>
            <div
              className={cn(
                'h-9 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-mono font-medium select-none whitespace-nowrap',
                hasCriticalOrHigh
                  ? 'bg-[#790B13]/10 text-[var(--red)]'
                  : 'bg-[#4A111A]/10 text-[#4A111A] dark:text-[#FFF0DC]'
              )}
            >
              {!lastTimestamp ? (
                <>
                  <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span>Pending Audit</span>
                </>
              ) : hasCriticalOrHigh ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span>Action Required</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span>Zero Critical Defects</span>
                </>
              )}
            </div>

            <div className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg glass-pill bg-[var(--card)] text-muted-foreground text-xs font-mono whitespace-nowrap">
              <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>{formattedTimestamp}</span>
            </div>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-label="Refresh UI Audit Data"
              className="h-9 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-lg bg-[var(--card)] hover:bg-[var(--card-subtle)] text-foreground text-xs font-mono font-medium whitespace-nowrap select-none transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
            >
              <RefreshCw className={cn('w-3.5 h-3.5 shrink-0', isRefreshing && 'animate-spin')} strokeWidth={1.75} />
              <span className="leading-none">Refresh</span>
            </button>
          </>
        }
      />

      <AnimatedTabs
        tabs={tabs}
        activeId={activeTab}
        onChange={onTabChange}
        layoutId="ui-audit-tab-pill"
        ariaLabel="Audit Center Navigation Tabs"
      />
    </div>
  );
};

