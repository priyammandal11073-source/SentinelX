import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  AlertOctagon,
  XCircle,
  Play,
  RotateCcw,
  Check,
  X,
  Copy,
  ShieldCheck,
  Terminal,
  Loader2,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { RepairProposal, RepairApprovalState } from '../../types/audit';
import { UiAuditDiffViewer } from './UiAuditDiffViewer';
import { cn } from '../../lib/utils';

interface UiAuditProposalsTabProps {
  proposals: RepairProposal[];
  selectedStateFilter: string;
  onSelectStateFilter: (state: string) => void;
  onApprove: (proposalId: string) => Promise<void>;
  onRequestReject: (proposalId: string, title?: string) => void;
  onApply: (proposalId: string) => Promise<void>;
  onRollback: (proposalId: string) => Promise<void>;
  actionLoadingId: string | null;
  actionError: string | null;
}

export const UiAuditProposalsTab: React.FC<UiAuditProposalsTabProps> = ({
  proposals,
  selectedStateFilter,
  onSelectStateFilter,
  onApprove,
  onRequestReject,
  onApply,
  onRollback,
  actionLoadingId,
  actionError,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedHashId, setCopiedHashId] = useState<string | null>(null);
  const [expandedDiffs, setExpandedDiffs] = useState<Record<string, boolean>>({});

  // Filter proposals
  const filteredProposals = useMemo(() => {
    return proposals.filter((prop) => {
      if (selectedStateFilter !== 'ALL' && prop.state !== selectedStateFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesId = prop.proposal_id.toLowerCase().includes(q);
        const matchesTitle = prop.title.toLowerCase().includes(q);
        const matchesProblem = prop.problem_statement.toLowerCase().includes(q);
        const matchesCause = prop.root_cause.toLowerCase().includes(q);
        const matchesFiles = prop.target_files.some((f) => f.toLowerCase().includes(q));
        if (!matchesId && !matchesTitle && !matchesProblem && !matchesCause && !matchesFiles) {
          return false;
        }
      }
      return true;
    });
  }, [proposals, selectedStateFilter, searchQuery]);

  const toggleDiff = (id: string) => {
    setExpandedDiffs((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyHash = (proposalId: string, hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHashId(proposalId);
    setTimeout(() => setCopiedHashId(null), 2000);
  };

  const getStateBadge = (state: RepairApprovalState) => {
    switch (state) {
      case 'AWAITING_APPROVAL':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Clock className="w-3.5 h-3.5" />
            Awaiting Developer Approval
          </span>
        );
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Approved • Ready to Apply
          </span>
        );
      case 'APPLIED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
            <Play className="w-3.5 h-3.5" />
            Applied • Pending Verification
          </span>
        );
      case 'VERIFIED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <ShieldCheck className="w-3.5 h-3.5" />
            Verified Clean
          </span>
        );
      case 'NEEDS_MANUAL_REVIEW':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
            <AlertTriangle className="w-3.5 h-3.5" />
            Manual Review Required
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-[var(--line)]">
            <XCircle className="w-3.5 h-3.5" />
            Rejected by Developer
          </span>
        );
      case 'FAILED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-[var(--line)]">
            <AlertOctagon className="w-3.5 h-3.5" />
            Verification Failed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 border border-neutral-200 dark:border-neutral-700">
            {state}
          </span>
        );
    }
  };

  const stateFilters: Array<{ label: string; value: string }> = [
    { label: 'All Proposals', value: 'ALL' },
    { label: 'Awaiting Approval', value: 'AWAITING_APPROVAL' },
    { label: 'Approved', value: 'APPROVED' },
    { label: 'Applied', value: 'APPLIED' },
    { label: 'Verified Clean', value: 'VERIFIED' },
    { label: 'Needs Review', value: 'NEEDS_MANUAL_REVIEW' },
    { label: 'Rejected', value: 'REJECTED' },
  ];

  return (
    <div className="space-y-4">
      {/* 1. Global Notice & Error Alert */}
      {actionError && (
        <div className="p-3.5 rounded-2xl border border-[var(--line)] bg-rose-500/10 text-rose-700 dark:text-rose-400 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertOctagon className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        </div>
      )}

      {/* 2. Filter Bar */}
      <div className="p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#11141C] shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search repair proposals by ID, title, problem statement, or target file..."
              className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 active:scale-95 transition-all p-0.5 rounded inline-flex items-center justify-center focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                aria-label="Clear proposal search"
              >
                <X className="w-3.5 h-3.5 shrink-0" />
              </button>
            )}
          </div>
        </div>

        {/* State Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-neutral-100 dark:border-neutral-800/60">
          {stateFilters.map((flt) => {
            const isSelected = selectedStateFilter === flt.value;
            return (
              <button
                key={flt.value}
                onClick={() => onSelectStateFilter(flt.value)}
                className={cn(
                  'relative px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.98] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 cursor-pointer',
                  isSelected
                    ? 'text-white dark:text-neutral-900 font-semibold'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
                )}
              >
                {isSelected && (
                  <motion.div
                    layoutId="ui-audit-proposals-filter-pill"
                    className="absolute inset-0 rounded-xl bg-neutral-900 dark:bg-neutral-100 shadow-xs z-0"
                    transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                  />
                )}
                <span className="relative z-10">{flt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Results Count */}
      <div className="flex items-center justify-between text-xs text-neutral-500 px-1">
        <span>
          Showing <strong className="text-neutral-900 dark:text-neutral-100 font-mono">{filteredProposals.length}</strong>{' '}
          of <span className="font-mono">{proposals.length}</span> repair proposals
        </span>
        <span className="text-neutral-400 text-[11px]">
          Cryptographically locked • Zero silent code modification
        </span>
      </div>

      {/* 4. Proposals List */}
      {filteredProposals.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#11141C] p-12 text-center space-y-3">
          <ShieldCheck className="w-10 h-10 text-neutral-400 mx-auto" />
          <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
            No Repair Proposals Found
          </h3>
          <p className="text-xs text-neutral-500 max-w-sm mx-auto">
            {selectedStateFilter !== 'ALL' || searchQuery
              ? 'Try adjusting your state filter or search criteria.'
              : 'No repair proposals generated yet. Run the repair engine to generate targeted patches.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredProposals.map((prop) => {
            const isLoading = actionLoadingId === prop.proposal_id;
            const isDiffExpanded = expandedDiffs[prop.proposal_id] ?? true;

            return (
              <div
                key={prop.proposal_id}
                className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#11141C] shadow-sm overflow-hidden divide-y divide-neutral-200 dark:divide-neutral-800"
              >
                {/* Header */}
                <div className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700">
                        {prop.proposal_id}
                      </span>
                      <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                        {prop.title}
                      </h3>
                    </div>
                    <div>{getStateBadge(prop.state)}</div>
                  </div>

                  {/* Metadata Bar */}
                  <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-500 dark:text-neutral-400 pt-1">
                    {/* Hash */}
                    <div className="flex items-center gap-1.5 font-mono">
                      <span>Hash:</span>
                      <span className="text-neutral-700 dark:text-neutral-300 font-semibold">
                        {prop.content_hash ? prop.content_hash.slice(0, 12) : 'N/A'}
                      </span>
                      {prop.content_hash && (
                        <button
                          onClick={() => handleCopyHash(prop.proposal_id, prop.content_hash)}
                          className="hover:text-neutral-900 dark:hover:text-neutral-100 p-0.5 rounded inline-flex items-center justify-center active:scale-90 transition-all focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                          title="Copy full cryptographic SHA-256 hash"
                          aria-label="Copy hash"
                        >
                          {copiedHashId === prop.proposal_id ? (
                            <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                          ) : (
                            <Copy className="w-3 h-3 shrink-0" />
                          )}
                        </button>
                      )}
                    </div>

                    {/* Linked Issue */}
                    {prop.issue_id && (
                      <div className="flex items-center gap-1 font-mono">
                        <span>Linked Issue:</span>
                        <span className="text-neutral-700 dark:text-neutral-300">{prop.issue_id}</span>
                      </div>
                    )}

                    {/* Target Files */}
                    <div className="flex items-center gap-1 font-mono">
                      <span>Files:</span>
                      <span className="text-neutral-700 dark:text-neutral-300">
                        {prop.target_files.join(', ')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Body: Problem Statement & Solution */}
                <div className="p-5 space-y-4 text-xs">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Problem Statement */}
                    <div className="space-y-1.5">
                      <h4 className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                        Problem Statement & Root Cause
                      </h4>
                      <div className="bg-neutral-50 dark:bg-neutral-900/60 p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-2 text-neutral-700 dark:text-neutral-300 leading-relaxed">
                        <p><strong>Defect:</strong> {prop.problem_statement}</p>
                        <p><strong>Root Cause:</strong> {prop.root_cause}</p>
                      </div>
                    </div>

                    {/* Proposed Solution & Risk */}
                    <div className="space-y-1.5">
                      <h4 className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                        Expected Behavior & Scope Assessment
                      </h4>
                      <div className="bg-neutral-50 dark:bg-neutral-900/60 p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-2 text-neutral-700 dark:text-neutral-300 leading-relaxed">
                        <p><strong>Expected:</strong> {prop.expected_behavior}</p>
                        <p><strong>Risks / Side Effects:</strong> {prop.risks_and_side_effects}</p>
                      </div>
                    </div>
                  </div>

                  {/* Rejection Alert if present */}
                  {prop.rejection_reason && (
                    <div className="p-3.5 rounded-xl border border-[var(--line)] bg-rose-500/5 text-rose-700 dark:text-rose-400 space-y-1">
                      <span className="font-semibold text-xs flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" />
                        Rejection Rationale:
                      </span>
                      <p className="text-xs">{prop.rejection_reason}</p>
                    </div>
                  )}

                  {/* Unified Diff Accordion */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <button
                        onClick={() => toggleDiff(prop.proposal_id)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100 select-none active:scale-[0.98] transition-all rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        {isDiffExpanded ? (
                          <ChevronDown className="w-4 h-4 text-neutral-500 shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
                        )}
                        <span>Target Code Patch (Unified Diff)</span>
                      </button>
                      <span className="text-[11px] text-neutral-400 font-mono">
                        {prop.patches ? `${prop.patches.length} patch block(s)` : 'Unified Diff'}
                      </span>
                    </div>

                    {isDiffExpanded && (
                      <UiAuditDiffViewer
                        diff={prop.diff_preview}
                      />
                    )}
                  </div>

                  {/* Verification Log if available */}
                  {prop.verification_log && prop.verification_log.length > 0 && (
                    <div className="space-y-1.5 pt-2">
                      <h4 className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Terminal className="w-3.5 h-3.5 text-neutral-400" />
                        Automated Verification Output
                      </h4>
                      <pre className="font-mono text-[11px] bg-neutral-950 text-neutral-300 p-3 rounded-xl overflow-x-auto max-h-36 leading-relaxed">
                        {prop.verification_log.join('\n')}
                      </pre>
                    </div>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="p-4 bg-neutral-50/70 dark:bg-neutral-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-neutral-500">
                    {prop.approved_by ? (
                      <span>
                        Approved by <strong className="text-neutral-700 dark:text-neutral-300">{prop.approved_by}</strong> at{' '}
                        {new Date(prop.approved_at || '').toLocaleTimeString()}
                      </span>
                    ) : (
                      <span>Requires explicit developer approval before codebase alteration.</span>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Awaiting Approval Actions */}
                    {prop.state === 'AWAITING_APPROVAL' && (
                      <>
                        <button
                          disabled={isLoading}
                          onClick={() => onRequestReject(prop.proposal_id, prop.title)}
                          className="px-3 py-1.5 rounded-xl border border-[var(--line)] text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] disabled:pointer-events-none disabled:cursor-not-allowed transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] focus-visible:ring-offset-1"
                        >
                          Reject Proposal
                        </button>
                        <button
                          disabled={isLoading}
                          onClick={() => onApprove(prop.proposal_id)}
                          className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] disabled:pointer-events-none disabled:cursor-not-allowed transition-all shadow-sm flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1"
                        >
                          {isLoading ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                              <span>Approving...</span>
                            </>
                          ) : (
                            <>
                              <Check className="w-3.5 h-3.5 shrink-0" />
                              <span>Approve Repair</span>
                            </>
                          )}
                        </button>
                      </>
                    )}

                    {/* Approved Actions */}
                    {prop.state === 'APPROVED' && (
                      <>
                        <button
                          disabled={isLoading}
                          onClick={() => onRequestReject(prop.proposal_id, prop.title)}
                          className="px-3 py-1.5 rounded-xl border border-[var(--line)] text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] disabled:pointer-events-none disabled:cursor-not-allowed transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] focus-visible:ring-offset-1"
                        >
                          Reject Proposal
                        </button>
                        <button
                          disabled={isLoading}
                          onClick={() => onApply(prop.proposal_id)}
                          className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] disabled:pointer-events-none disabled:cursor-not-allowed transition-all shadow-sm flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-1"
                        >
                          {isLoading ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                              <span>Applying Patch...</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 shrink-0" />
                              <span>Apply Repair</span>
                            </>
                          )}
                        </button>
                      </>
                    )}

                    {/* Applied / Verified / Failed Actions (Rollback available) */}
                    {(prop.state === 'APPLIED' || prop.state === 'VERIFIED' || prop.state === 'FAILED') && (
                      <button
                        disabled={isLoading}
                        onClick={() => onRollback(prop.proposal_id)}
                        className="px-3.5 py-1.5 rounded-xl border border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] disabled:pointer-events-none disabled:cursor-not-allowed transition-all flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-1"
                      >
                        {isLoading ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                            <span>Rolling back...</span>
                          </>
                        ) : (
                          <>
                            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                            <span>Rollback to Backup</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
