import React from 'react';
import { motion } from 'motion/react';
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
import { useReducedMotionPreference } from '../../lib/motion';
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
  const isReduced = useReducedMotionPreference();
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Total Checks */}
        <div className="soc-card relative flex flex-col justify-between overflow-hidden select-none p-4 sm:p-5 rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--card-subtle)] shrink-0 text-blue-500">
              <Layers className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </div>
            <div className="text-xs sm:text-sm font-semibold text-muted-foreground tracking-tight">
              Total Automated Checks
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <div className="text-3xl font-bold tracking-tight text-foreground font-mono tabular-nums">
              {s.total_checks?.toLocaleString()}
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-[var(--line)] text-[11px] font-mono text-muted-foreground flex items-center gap-1.5">
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{s.total_passed} passed</span>
            <span>•</span>
            <span>{s.total_failed} anomalies</span>
          </div>
        </div>

        {/* Actionable Deduplicated Issues */}
        <div
          onClick={() => onNavigateTab('issues')}
          className="soc-card relative flex flex-col justify-between overflow-hidden select-none p-4 sm:p-5 rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm cursor-pointer hover:bg-[var(--card-subtle)]/40 transition-colors duration-150 group"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--card-subtle)] shrink-0 text-amber-500">
                <ShieldAlert className="w-[18px] h-[18px]" strokeWidth={1.75} />
              </div>
              <div className="text-xs sm:text-sm font-semibold text-muted-foreground tracking-tight">
                Actionable UI Issues
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" strokeWidth={1.75} />
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <div className="text-3xl font-bold tracking-tight text-foreground font-mono tabular-nums">
              {s.deduplicated_issues || 0}
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-[var(--line)] text-[11px] font-mono text-muted-foreground">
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
            'soc-card relative flex flex-col justify-between overflow-hidden select-none p-4 sm:p-5 rounded-2xl border bg-[var(--card)] shadow-sm cursor-pointer hover:bg-[var(--card-subtle)]/40 transition-colors duration-150 group',
            awaitingCount > 0 ? 'border-amber-500/40' : 'border-[var(--line)]'
          )}
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--card-subtle)] shrink-0 text-amber-500">
              <Wrench className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </div>
            <div className="text-xs sm:text-sm font-semibold text-muted-foreground tracking-tight">
              Awaiting Approval
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <div className="text-3xl font-bold tracking-tight text-foreground font-mono tabular-nums">
              {awaitingCount}
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-[var(--line)] text-[11px] font-mono text-muted-foreground">
            <span>{pSummary.total} total candidate proposal(s)</span>
          </div>
        </div>

        {/* Verified Repairs */}
        <div
          onClick={() => {
            onSelectProposalStateFilter('VERIFIED');
            onNavigateTab('proposals');
          }}
          className="soc-card relative flex flex-col justify-between overflow-hidden select-none p-4 sm:p-5 rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm cursor-pointer hover:bg-[var(--card-subtle)]/40 transition-colors duration-150 group"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--card-subtle)] shrink-0 text-emerald-500">
              <CheckCircle2 className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </div>
            <div className="text-xs sm:text-sm font-semibold text-muted-foreground tracking-tight">
              Verified Repairs
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <div className="text-3xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
              {verifiedCount}
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-[var(--line)] text-[11px] font-mono text-muted-foreground">
            <span>{appliedCount} currently applied to disk</span>
          </div>
        </div>
      </div>

      {/* 2. Severity Breakdown Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#181A20] dark:text-[#F4F5F8] font-mono tracking-tight">
            Defect Severity Distribution
          </h2>
          <span className="text-xs text-[#646C7B] dark:text-[#A6AFBF] font-mono">Click a severity class to filter Issue Explorer</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          {/* Critical */}
          <motion.button
            whileHover={isReduced ? undefined : { scale: 1.02, y: -1 }}
            whileTap={isReduced ? undefined : { scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 500, damping: 28 }}
            onClick={() => {
              onSelectSeverityFilter('CRITICAL');
              onNavigateTab('issues');
            }}
            className={cn(
              'p-3.5 rounded-xl border text-left transition-all duration-150 select-none shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1',
              criticalCount > 0
                ? 'border-[var(--line)] bg-rose-500/10 hover:bg-rose-500/15'
                : 'border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 opacity-70 hover:opacity-100'
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400 font-mono">
                Critical
              </span>
              <AlertOctagon className="w-4 h-4 text-rose-500 shrink-0" />
            </div>
            <div className="text-2xl font-bold text-[#181A20] dark:text-[#F4F5F8] mt-1 font-mono">
              {criticalCount}
            </div>
            <div className="text-[10px] text-[#646C7B] dark:text-[#A6AFBF] font-mono mt-0.5">Fatal crashes, blank pages</div>
          </motion.button>

          {/* High */}
          <motion.button
            whileHover={isReduced ? undefined : { scale: 1.02, y: -1 }}
            whileTap={isReduced ? undefined : { scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 500, damping: 28 }}
            onClick={() => {
              onSelectSeverityFilter('HIGH');
              onNavigateTab('issues');
            }}
            className={cn(
              'p-3.5 rounded-xl border text-left transition-all duration-150 select-none shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1',
              highCount > 0
                ? 'border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/15'
                : 'border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 opacity-70 hover:opacity-100'
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400 font-mono">
                High
              </span>
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
            </div>
            <div className="text-2xl font-bold text-[#181A20] dark:text-[#F4F5F8] mt-1 font-mono">
              {highCount}
            </div>
            <div className="text-[10px] text-[#646C7B] dark:text-[#A6AFBF] font-mono mt-0.5">Layout overlaps, WCAG AA breaches</div>
          </motion.button>

          {/* Medium */}
          <motion.button
            whileHover={isReduced ? undefined : { scale: 1.02, y: -1 }}
            whileTap={isReduced ? undefined : { scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 500, damping: 28 }}
            onClick={() => {
              onSelectSeverityFilter('MEDIUM');
              onNavigateTab('issues');
            }}
            className={cn(
              'p-3.5 rounded-xl border text-left transition-all duration-150 select-none shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1',
              mediumCount > 0
                ? 'border-blue-500/40 bg-blue-500/10 hover:bg-blue-500/15'
                : 'border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 opacity-70 hover:opacity-100'
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400 font-mono">
                Medium
              </span>
              <Info className="w-4 h-4 text-blue-500 shrink-0" />
            </div>
            <div className="text-2xl font-bold text-[#181A20] dark:text-[#F4F5F8] mt-1 font-mono">
              {mediumCount}
            </div>
            <div className="text-[10px] text-[#646C7B] dark:text-[#A6AFBF] font-mono mt-0.5">Target sizes &lt;24px, contrast</div>
          </motion.button>

          {/* Low / Usability */}
          <motion.button
            whileHover={isReduced ? undefined : { scale: 1.02, y: -1 }}
            whileTap={isReduced ? undefined : { scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 500, damping: 28 }}
            onClick={() => {
              onSelectSeverityFilter('LOW');
              onNavigateTab('issues');
            }}
            className={cn(
              'p-3.5 rounded-xl border text-left transition-all duration-150 select-none shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1',
              lowCount > 0
                ? 'border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 hover:border-neutral-400'
                : 'border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 opacity-70 hover:opacity-100'
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#4A5160] dark:text-[#D4DAE8] font-mono">
                Low / Usability
              </span>
              <CheckCircle2 className="w-4 h-4 text-neutral-400 shrink-0" />
            </div>
            <div className="text-2xl font-bold text-[#181A20] dark:text-[#F4F5F8] mt-1 font-mono">
              {lowCount}
            </div>
            <div className="text-[10px] text-[#646C7B] dark:text-[#A6AFBF] font-mono mt-0.5">WCAG AAA target advisories &lt;44px</div>
          </motion.button>
        </div>
      </div>

      {/* 3. Self-Repair State Machine Lifecycle Status */}
      <div className="p-5 rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 backdrop-blur-md shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#181A20] dark:text-[#F4F5F8] flex items-center gap-2 font-mono">
              <Wrench className="w-4 h-4 text-[#E52D20] dark:text-[#F04444]" />
              <span>Human-in-the-Loop Self-Repair Lifecycle</span>
            </h3>
            <p className="text-xs text-[#646C7B] dark:text-[#A6AFBF] font-mono mt-0.5">
              Proposals are cryptographically hashed and require explicit developer sign-off before application.
            </p>
          </div>
          <button
            onClick={() => onNavigateTab('proposals')}
            className="text-xs font-medium font-mono text-[#C92115] dark:text-[#F04444] hover:underline flex items-center gap-1 self-start sm:self-auto cursor-pointer"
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
              'p-3 rounded-lg border text-center transition-all duration-150 active:scale-[0.98] select-none shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1',
              awaitingCount > 0
                ? 'border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20'
                : 'border-[#E4E2DC] dark:border-[#292E3A] bg-white/60 dark:bg-neutral-900/40'
            )}
          >
            <div className="text-[10px] font-medium text-amber-600 dark:text-amber-400 font-mono">
              Awaiting approval
            </div>
            <div className="text-lg font-bold text-[#181A20] dark:text-[#F4F5F8] mt-0.5 font-mono">
              {awaitingCount}
            </div>
          </button>

          <button
            onClick={() => {
              onSelectProposalStateFilter('APPROVED');
              onNavigateTab('proposals');
            }}
            className="p-3 rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/60 dark:bg-neutral-900/40 text-center hover:border-blue-500/40 transition-all duration-150 active:scale-[0.98] select-none shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
          >
            <div className="text-[10px] font-medium text-blue-600 dark:text-blue-400 font-mono">
              Approved
            </div>
            <div className="text-lg font-bold text-[#181A20] dark:text-[#F4F5F8] mt-0.5 font-mono">
              {approvedCount}
            </div>
          </button>

          <button
            onClick={() => {
              onSelectProposalStateFilter('APPLIED');
              onNavigateTab('proposals');
            }}
            className="p-3 rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/60 dark:bg-neutral-900/40 text-center hover:border-emerald-500/40 transition-all duration-150 active:scale-[0.98] select-none shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
          >
            <div className="text-[10px] font-medium text-cyan-600 dark:text-cyan-400 font-mono">
              Applied (Backup active)
            </div>
            <div className="text-lg font-bold text-[#181A20] dark:text-[#F4F5F8] mt-0.5 font-mono">
              {appliedCount}
            </div>
          </button>

          <button
            onClick={() => {
              onSelectProposalStateFilter('VERIFIED');
              onNavigateTab('proposals');
            }}
            className="p-3 rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/60 dark:bg-neutral-900/40 text-center hover:border-emerald-500/40 transition-all duration-150 active:scale-[0.98] select-none shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
          >
            <div className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 font-mono">
              Verified
            </div>
            <div className="text-lg font-bold text-[#181A20] dark:text-[#F4F5F8] mt-0.5 font-mono">
              {verifiedCount}
            </div>
          </button>

          <button
            onClick={() => {
              onSelectProposalStateFilter('NEEDS_MANUAL_REVIEW');
              onNavigateTab('proposals');
            }}
            className="p-3 rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/60 dark:bg-neutral-900/40 text-center hover:border-neutral-400 transition-colors col-span-2 sm:col-span-1 shadow-xs cursor-pointer"
          >
            <div className="text-[10px] font-medium text-[#646C7B] dark:text-[#A6AFBF] font-mono">
              Manual review
            </div>
            <div className="text-lg font-bold text-[#181A20] dark:text-[#F4F5F8] mt-0.5 font-mono">
              {manualReviewCount}
            </div>
          </button>
        </div>
      </div>

      {/* 4. Routes Tested & Audit Health Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#181A20] dark:text-[#F4F5F8] font-mono">
            Route Verification Coverage ({routesTested.length} routes)
          </h3>
          <span className="text-xs text-[#646C7B] dark:text-[#A6AFBF] font-mono">Inspection across Desktop, Laptop, Tablet &amp; Mobile</span>
        </div>

        <div className="rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 backdrop-blur-md overflow-hidden shadow-xs">
          <TableScrollContainer ariaLabel="Route Verification Coverage table">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9F5] dark:bg-[#161B26] text-[#4A5160] dark:text-[#D4DAE8] font-mono font-semibold border-b border-[#E4E2DC] dark:border-[#292E3A]">
                <tr>
                  <th className="py-2.5 px-3">Route Path</th>
                  <th className="py-2.5 px-3">Title</th>
                  <th className="py-2.5 px-3 text-center">Auth Required</th>
                  <th className="py-2.5 px-3 text-center">Checks Run</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-center">Anomalies</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E2DC] dark:divide-[#292E3A] font-mono text-[11px]">
                {routesTested.map((r, i) => {
                  const isPass = r.status === 'PASS';
                  const isWarn = r.status === 'WARN';
                  return (
                    <tr
                      key={i}
                      onClick={() => {
                        onNavigateTab('issues');
                      }}
                      className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02] cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3 font-semibold text-[#C92115] dark:text-[#F04444]">
                        {r.path}
                      </td>
                      <td className="py-2.5 px-3 font-sans text-[#181A20] dark:text-[#F4F5F8]">
                        {r.title}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {r.requires_auth ? (
                          <span className="px-2 py-0.5 rounded-md bg-neutral-200 dark:bg-neutral-800 text-[10px] font-bold text-neutral-700 dark:text-neutral-300">
                            AUTH
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                            PUBLIC
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center text-[#646C7B] dark:text-[#A6AFBF]">
                        {r.checks_performed}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-md text-[10px] font-bold',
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
    </div>
  );
};

