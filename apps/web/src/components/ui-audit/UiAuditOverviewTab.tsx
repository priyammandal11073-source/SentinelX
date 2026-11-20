import React from 'react';
import {
  CheckCircle2,
  AlertOctagon,
  AlertTriangle,
  Info,
  Layers,
  Wrench,
  ShieldAlert,
  ArrowRight,
} from 'lucide-react';
import { AuditOverviewData } from '../../types/audit';
import { TableScrollContainer } from '../common/TableScrollContainer';
import { cn } from '../../lib/utils';

interface UiAuditOverviewTabProps {
  overview: AuditOverviewData | null;
  onNavigateTab: (tab: 'overview' | 'issues' | 'proposals' | 'history') => void;
  onSelectSeverityFilter: (severity: string) => void;
  onSelectProposalStateFilter: (state: string) => void;
}

export const UiAuditOverviewTab: React.FC<UiAuditOverviewTabProps> = ({
  overview,
  onNavigateTab,
  onSelectSeverityFilter,
  onSelectProposalStateFilter,
}) => {
  if (!overview || !overview.available || !overview.summary) {
    return (
      <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-800 p-12 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-neutral-400 mx-auto" />
        <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
          No Audit Execution Data Available
        </h3>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
          Execute the audit engine to generate structured accessibility, responsiveness, and interaction telemetry.
        </p>
        <div className="pt-2">
          <code className="text-xs font-mono bg-neutral-100 dark:bg-neutral-800 px-3 py-1.5 rounded-lg text-neutral-700 dark:text-neutral-300">
            npm run audit:ui
          </code>
        </div>
      </div>
    );
  }

  const s = overview.summary;
  const pSummary = overview.proposals_summary;
  const routesTested = overview.routes_tested || [];

  const criticalCount = s.severity_breakdown?.CRITICAL || 0;
  const highCount = s.severity_breakdown?.HIGH || 0;
  const mediumCount = s.severity_breakdown?.MEDIUM || 0;
  const lowCount = s.severity_breakdown?.LOW || 0;

  const awaitingCount = pSummary.state_counts?.AWAITING_APPROVAL || 0;
  const approvedCount = pSummary.state_counts?.APPROVED || 0;
  const appliedCount = pSummary.state_counts?.APPLIED || 0;
  const verifiedCount = pSummary.state_counts?.VERIFIED || 0;
  const manualReviewCount = pSummary.state_counts?.NEEDS_MANUAL_REVIEW || 0;

  return (
    <div className="space-y-6">
      {/* 1. Top KPI Summary Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Total Checks */}
        <div className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#11141C] shadow-sm space-y-1">
          <div className="flex items-center justify-between text-neutral-500 text-xs font-medium">
            <span>Total Automated Checks</span>
            <Layers className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 font-mono">
            {s.total_checks?.toLocaleString()}
          </div>
          <div className="text-[11px] text-neutral-500 flex items-center gap-1">
            <span className="text-emerald-500 font-semibold">{s.total_passed} passed</span>
            <span>•</span>
            <span>{s.total_failed} anomalies</span>
          </div>
        </div>

        {/* Actionable Deduplicated Issues */}
        <div
          onClick={() => onNavigateTab('issues')}
          className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#11141C] shadow-sm space-y-1 cursor-pointer hover:border-blue-500/40 transition-colors group"
        >
          <div className="flex items-center justify-between text-neutral-500 text-xs font-medium">
            <span>Actionable UI Issues</span>
            <ArrowRight className="w-4 h-4 text-neutral-400 group-hover:text-blue-500 transition-colors" />
          </div>
          <div className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 font-mono">
            {s.deduplicated_issues || 0}
          </div>
          <div className="text-[11px] text-neutral-500">
            <span>Compressed from {s.total_occurrences || s.total_issues} raw findings</span>
          </div>
        </div>

        {/* Awaiting Approval Proposals */}
        <div
          onClick={() => {
            onSelectProposalStateFilter('AWAITING_APPROVAL');
            onNavigateTab('proposals');
          }}
          className={cn(
            'p-4 rounded-2xl border shadow-sm space-y-1 cursor-pointer transition-colors group',
            awaitingCount > 0
              ? 'border-amber-500/30 bg-amber-500/5 hover:border-amber-500/60'
              : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#11141C] hover:border-blue-500/40'
          )}
        >
          <div className="flex items-center justify-between text-neutral-500 text-xs font-medium">
            <span>Awaiting Human Approval</span>
            <Wrench className={cn('w-4 h-4', awaitingCount > 0 ? 'text-amber-500' : 'text-neutral-400')} />
          </div>
          <div className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 font-mono">
            {awaitingCount}
          </div>
          <div className="text-[11px] text-neutral-500">
            <span>{pSummary.total} total candidate proposal(s)</span>
          </div>
        </div>

        {/* Verified Repairs */}
        <div
          onClick={() => {
            onSelectProposalStateFilter('VERIFIED');
            onNavigateTab('proposals');
          }}
          className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#11141C] shadow-sm space-y-1 cursor-pointer hover:border-emerald-500/40 transition-colors group"
        >
          <div className="flex items-center justify-between text-neutral-500 text-xs font-medium">
            <span>Verified Repairs</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 font-mono">
            {verifiedCount}
          </div>
          <div className="text-[11px] text-neutral-500">
            <span>{appliedCount} currently applied to disk</span>
          </div>
        </div>
      </div>

      {/* 2. Severity Breakdown Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            Defect Severity Distribution
          </h2>
          <span className="text-xs text-neutral-500">Click a severity class to filter Issue Explorer</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Critical */}
          <button
            onClick={() => {
              onSelectSeverityFilter('CRITICAL');
              onNavigateTab('issues');
            }}
            className={cn(
              'p-3.5 rounded-xl border text-left transition-all',
              criticalCount > 0
                ? 'border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/15'
                : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 opacity-70'
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">
                Critical
              </span>
              <AlertOctagon className="w-4 h-4 text-rose-500" />
            </div>
            <div className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mt-1 font-mono">
              {criticalCount}
            </div>
            <div className="text-[10px] text-neutral-500 mt-0.5">Fatal crashes, blank pages</div>
          </button>

          {/* High */}
          <button
            onClick={() => {
              onSelectSeverityFilter('HIGH');
              onNavigateTab('issues');
            }}
            className={cn(
              'p-3.5 rounded-xl border text-left transition-all',
              highCount > 0
                ? 'border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/15'
                : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 opacity-70'
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                High
              </span>
              <AlertTriangle className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mt-1 font-mono">
              {highCount}
            </div>
            <div className="text-[10px] text-neutral-500 mt-0.5">Layout overlaps, WCAG AA breaches</div>
          </button>

          {/* Medium */}
          <button
            onClick={() => {
              onSelectSeverityFilter('MEDIUM');
              onNavigateTab('issues');
            }}
            className={cn(
              'p-3.5 rounded-xl border text-left transition-all',
              mediumCount > 0
                ? 'border-blue-500/40 bg-blue-500/10 hover:bg-blue-500/15'
                : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 opacity-70'
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                Medium
              </span>
              <Info className="w-4 h-4 text-blue-500" />
            </div>
            <div className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mt-1 font-mono">
              {mediumCount}
            </div>
            <div className="text-[10px] text-neutral-500 mt-0.5">Target sizes &lt;24px, contrast</div>
          </button>

          {/* Low / Usability */}
          <button
            onClick={() => {
              onSelectSeverityFilter('LOW');
              onNavigateTab('issues');
            }}
            className={cn(
              'p-3.5 rounded-xl border text-left transition-all',
              lowCount > 0
                ? 'border-neutral-300 dark:border-neutral-700 bg-neutral-100/60 dark:bg-neutral-800/40 hover:border-neutral-400'
                : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30'
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider">
                Low / Usability
              </span>
              <CheckCircle2 className="w-4 h-4 text-neutral-400" />
            </div>
            <div className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mt-1 font-mono">
              {lowCount}
            </div>
            <div className="text-[10px] text-neutral-500 mt-0.5">WCAG AAA target advisories &lt;44px</div>
          </button>
        </div>
      </div>

      {/* 3. Self-Repair State Machine Lifecycle Status */}
      <div className="p-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#11141C] shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-blue-500" />
              <span>Human-in-the-Loop Self-Repair Lifecycle</span>
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Proposals are cryptographically hashed and require explicit developer sign-off before application.
            </p>
          </div>
          <button
            onClick={() => onNavigateTab('proposals')}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 self-start sm:self-auto"
          >
            <span>Open Proposal Centre</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* State Flow Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <button
            onClick={() => {
              onSelectProposalStateFilter('AWAITING_APPROVAL');
              onNavigateTab('proposals');
            }}
            className={cn(
              'p-3 rounded-xl border text-center transition-colors',
              awaitingCount > 0
                ? 'border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20'
                : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50'
            )}
          >
            <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
              Awaiting Approval
            </div>
            <div className="text-lg font-bold text-neutral-900 dark:text-neutral-100 mt-0.5 font-mono">
              {awaitingCount}
            </div>
          </button>

          <button
            onClick={() => {
              onSelectProposalStateFilter('APPROVED');
              onNavigateTab('proposals');
            }}
            className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50 text-center hover:border-blue-500/40 transition-colors"
          >
            <div className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
              Approved
            </div>
            <div className="text-lg font-bold text-neutral-900 dark:text-neutral-100 mt-0.5 font-mono">
              {approvedCount}
            </div>
          </button>

          <button
            onClick={() => {
              onSelectProposalStateFilter('APPLIED');
              onNavigateTab('proposals');
            }}
            className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50 text-center hover:border-emerald-500/40 transition-colors"
          >
            <div className="text-[10px] font-bold text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
              Applied (Backup Active)
            </div>
            <div className="text-lg font-bold text-neutral-900 dark:text-neutral-100 mt-0.5 font-mono">
              {appliedCount}
            </div>
          </button>

          <button
            onClick={() => {
              onSelectProposalStateFilter('VERIFIED');
              onNavigateTab('proposals');
            }}
            className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50 text-center hover:border-emerald-500/40 transition-colors"
          >
            <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              Verified
            </div>
            <div className="text-lg font-bold text-neutral-900 dark:text-neutral-100 mt-0.5 font-mono">
              {verifiedCount}
            </div>
          </button>

          <button
            onClick={() => {
              onSelectProposalStateFilter('NEEDS_MANUAL_REVIEW');
              onNavigateTab('proposals');
            }}
            className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50 text-center hover:border-neutral-400 transition-colors col-span-2 sm:col-span-1"
          >
            <div className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
              Manual Review
            </div>
            <div className="text-lg font-bold text-neutral-900 dark:text-neutral-100 mt-0.5 font-mono">
              {manualReviewCount}
            </div>
          </button>
        </div>
      </div>

      {/* 4. Routes Tested & Audit Health Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            Route Verification Coverage ({routesTested.length} routes)
          </h3>
          <span className="text-xs text-neutral-500">Inspection across Desktop, Laptop, Tablet & Mobile</span>
        </div>

        <TableScrollContainer ariaLabel="Route Verification Coverage table">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 dark:bg-neutral-900/60 text-neutral-500 font-semibold border-b border-neutral-200 dark:border-neutral-800">
              <tr>
                <th className="py-2.5 px-3">Route Path</th>
                <th className="py-2.5 px-3">Title</th>
                <th className="py-2.5 px-3 text-center">Auth Required</th>
                <th className="py-2.5 px-3 text-center">Checks Run</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-center">Anomalies</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 font-mono text-[11px]">
              {routesTested.map((r, i) => {
                const isPass = r.status === 'PASS';
                const isWarn = r.status === 'WARN';
                return (
                  <tr
                    key={i}
                    onClick={() => {
                      onNavigateTab('issues');
                    }}
                    className="hover:bg-neutral-50 dark:hover:bg-neutral-900/40 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-3 font-semibold text-blue-600 dark:text-blue-400">
                      {r.path}
                    </td>
                    <td className="py-2.5 px-3 font-sans text-neutral-800 dark:text-neutral-200">
                      {r.title}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {r.requires_auth ? (
                        <span className="px-2 py-0.5 rounded bg-neutral-200 dark:bg-neutral-800 text-[10px] font-bold text-neutral-700 dark:text-neutral-300">
                          AUTH
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                          PUBLIC
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center text-neutral-600 dark:text-neutral-400">
                      {r.checks_performed}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded text-[10px] font-bold',
                          isPass && 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
                          isWarn && 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
                          !isPass && !isWarn && 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                        )}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold">
                      <span className={r.issues_count > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}>
                        {r.issues_count}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableScrollContainer>
      </div>
    </div>
  );
};

