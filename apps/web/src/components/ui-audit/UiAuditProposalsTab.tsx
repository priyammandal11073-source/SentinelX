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
} from '../icons';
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
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-amber-700/12 text-amber-800 dark:bg-[#F5B73B]/15 dark:text-[#F5B73B] border border-amber-700/25 dark:border-[#F5B73B]/30">
            <Clock className="w-3.5 h-3.5" />
            Awaiting Developer Approval
          </span>
        );
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-sky-700/12 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300 border border-sky-700/25 dark:border-sky-400/30">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Approved • Ready to Apply
          </span>
        );
      case 'APPLIED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-indigo-700/12 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300 border border-indigo-700/25 dark:border-indigo-400/30">
            <Play className="w-3.5 h-3.5" />
            Applied • Pending Verification
          </span>
        );
      case 'VERIFIED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-emerald-700/12 text-emerald-800 dark:bg-[#2BD48D]/15 dark:text-[#2BD48D] border border-emerald-700/25 dark:border-[#2BD48D]/30">
            <ShieldCheck className="w-3.5 h-3.5" />
            Verified Clean
          </span>
        );
      case 'NEEDS_MANUAL_REVIEW':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-orange-700/12 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300 border border-orange-700/25 dark:border-orange-400/30">
            <AlertTriangle className="w-3.5 h-3.5" />
            Manual Review Required
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-[#790B13]/12 text-[#790B13] dark:bg-[#F2455A]/18 dark:text-[#FF8A98] border border-[#790B13]/25 dark:border-[#F2455A]/30">
            <XCircle className="w-3.5 h-3.5" />
            Rejected by Developer
          </span>
        );
      case 'FAILED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-[#790B13]/15 text-[#790B13] dark:bg-[#F2455A]/20 dark:text-[#FF8A98] border border-[#790B13]/30 dark:border-[#F2455A]/35">
            <AlertOctagon className="w-3.5 h-3.5" />
            Verification Failed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-[#FFF0DC] dark:bg-[#171416] text-[#4A111A]/80 dark:text-[#FFF0DC]/70 border border-[#4A111A]/25 dark:border-[#4A111A]/50">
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
        <div className="p-3.5 rounded-2xl border border-[var(--line)] bg-[#790B13]/10 text-[#790B13] dark:text-[#FFF0DC] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertOctagon className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        </div>
      )}

      {/* 2. Filter Bar */}
      <div className="p-4 rounded-2xl border border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#FFF0DC] dark:bg-[#171416] shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#4A111A]/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search repair proposals by ID, title, problem statement, or target file..."
              className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#FFF0DC] dark:bg-[#171416] text-[#0B090A] dark:text-[#FFF0DC] placeholder-neutral-400 focus:outline-none focus:ring-1 focus:ring-[#4A111A]/25"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4A111A]/60 hover:text-[#4A111A]/80 dark:hover:text-[#FFF0DC] active:scale-95 transition-all p-0.5 rounded inline-flex items-center justify-center focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                aria-label="Clear proposal search"
              >
                <X className="w-3.5 h-3.5 shrink-0" />
              </button>
            )}
          </div>
        </div>

        {/* State Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#4A111A]/25 dark:border-[#4A111A]/50/60">
          {stateFilters.map((flt) => {
            const isSelected = selectedStateFilter === flt.value;
            return (
              <button
                key={flt.value}
                onClick={() => onSelectStateFilter(flt.value)}
                className={cn(
                  'relative px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.98] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 cursor-pointer',
                  isSelected
                    ? 'text-[#FFF0DC] dark:text-[#FFF0DC]/50 font-semibold'
                    : 'bg-[#FFF0DC] dark:bg-[#171416] text-[#4A111A]/80 dark:text-[#FFF0DC]/70 hover:text-[#0B090A] dark:hover:text-[#FFF0DC]'
                )}
              >
                {isSelected && (
                  <motion.div
                    layoutId="ui-audit-proposals-filter-pill"
                    className="absolute inset-0 rounded-xl bg-[#0B090A] dark:bg-[#FFF0DC] shadow-xs z-0"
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
      <div className="flex items-center justify-between text-xs text-[#4A111A]/80 px-1">
        <span>
          Showing <strong className="text-[#0B090A] dark:text-[#FFF0DC] font-mono">{filteredProposals.length}</strong>{' '}
          of <span className="font-mono">{proposals.length}</span> repair proposals
        </span>
        <span className="text-[#4A111A]/60 text-[11px]">
          Cryptographically locked • Zero silent code modification
        </span>
      </div>

      {/* 4. Proposals List */}
      {filteredProposals.length === 0 ? (
        <div className="rounded-2xl border border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#FFF0DC] dark:bg-[#171416] p-12 text-center space-y-3">
          <ShieldCheck className="w-10 h-10 text-[#4A111A]/60 mx-auto" />
          <h3 className="text-base font-semibold text-[#0B090A] dark:text-[#FFF0DC]">
            No Repair Proposals Found
          </h3>
          <p className="text-xs text-[#4A111A]/80 max-w-sm mx-auto">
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
                className="rounded-2xl border border-[#4A111A]/25 dark:border-[#4A111A]/50 bg-[#FFF0DC] dark:bg-[#171416] shadow-sm overflow-hidden divide-y divide-[#4A111A]/25 dark:divide-[#4A111A]/40"
              >
                {/* Header */}
                <div className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-lg bg-[#FFF0DC] dark:bg-[#171416] text-[#171416] dark:text-[#FFF0DC] border border-[#4A111A]/25 dark:border-[#4A111A]/50">
                        {prop.proposal_id}
                      </span>
                      <h3 className="text-base font-bold text-[#0B090A] dark:text-[#FFF0DC]">
                        {prop.title}
                      </h3>
                    </div>
                    <div>{getStateBadge(prop.state)}</div>
                  </div>

                  {/* Metadata Bar */}
                  <div className="flex flex-wrap items-center gap-4 text-xs text-[#4A111A]/80 dark:text-[#FFF0DC]/70 pt-1">
                    {/* Hash */}
                    <div className="flex items-center gap-1.5 font-mono">
                      <span>Hash:</span>
                      <span className="text-[#171416] dark:text-[#FFF0DC]/70 font-semibold">
                        {prop.content_hash ? prop.content_hash.slice(0, 12) : 'N/A'}
                      </span>
                      {prop.content_hash && (
                        <button
                          onClick={() => handleCopyHash(prop.proposal_id, prop.content_hash)}
                          className="hover:text-[#0B090A] dark:hover:text-[#FFF0DC] p-0.5 rounded inline-flex items-center justify-center active:scale-90 transition-all focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                          title="Copy full cryptographic SHA-256 hash"
                          aria-label="Copy hash"
                        >
                          {copiedHashId === prop.proposal_id ? (
                            <Check className="w-3 h-3 text-[#4A111A] shrink-0" />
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
                        <span className="text-[#171416] dark:text-[#FFF0DC]/70">{prop.issue_id}</span>
                      </div>
                    )}

                    {/* Target Files */}
                    <div className="flex items-center gap-1 font-mono">
                      <span>Files:</span>
                      <span className="text-[#171416] dark:text-[#FFF0DC]/70">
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
                      <h4 className="text-[11px] font-semibold text-[#4A111A]/80 dark:text-[#FFF0DC]/70 uppercase tracking-wider">
                        Problem Statement & Root Cause
                      </h4>
                      <div className="bg-[#FFF0DC] dark:bg-[#171416]/60 p-3.5 rounded-xl border border-[#4A111A]/25 dark:border-[#4A111A]/50 space-y-2 text-[#171416] dark:text-[#FFF0DC]/70 leading-relaxed">
                        <p><strong>Defect:</strong> {prop.problem_statement}</p>
                        <p><strong>Root Cause:</strong> {prop.root_cause}</p>
                      </div>
                    </div>

                    {/* Proposed Solution & Risk */}
                    <div className="space-y-1.5">
                      <h4 className="text-[11px] font-semibold text-[#4A111A]/80 dark:text-[#FFF0DC]/70 uppercase tracking-wider">
                        Expected Behavior & Scope Assessment
                      </h4>
                      <div className="bg-[#FFF0DC] dark:bg-[#171416]/60 p-3.5 rounded-xl border border-[#4A111A]/25 dark:border-[#4A111A]/50 space-y-2 text-[#171416] dark:text-[#FFF0DC]/70 leading-relaxed">
                        <p><strong>Expected:</strong> {prop.expected_behavior}</p>
                        <p><strong>Risks / Side Effects:</strong> {prop.risks_and_side_effects}</p>
                      </div>
                    </div>
                  </div>

                  {/* Rejection Alert if present */}
                  {prop.rejection_reason && (
                    <div className="p-3.5 rounded-xl border border-[var(--line)] bg-[#790B13]/5 text-[#790B13] dark:text-[#FFF0DC] space-y-1">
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
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#171416] dark:text-[#FFF0DC]/70 hover:text-[#0B090A] dark:hover:text-[#FFF0DC] select-none active:scale-[0.98] transition-all rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        {isDiffExpanded ? (
                          <ChevronDown className="w-4 h-4 text-[#4A111A]/80 shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-[#4A111A]/80 shrink-0" />
                        )}
                        <span>Target Code Patch (Unified Diff)</span>
                      </button>
                      <span className="text-[11px] text-[#4A111A]/60 font-mono">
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
                      <h4 className="text-[11px] font-semibold text-[#4A111A]/80 dark:text-[#FFF0DC]/70 uppercase tracking-wider flex items-center gap-1.5">
                        <Terminal className="w-3.5 h-3.5 text-[#4A111A]/60" />
                        Automated Verification Output
                      </h4>
                      <pre className="font-mono text-[11px] bg-[#0B090A] text-[#4A111A]/60 p-3 rounded-xl overflow-x-auto max-h-36 leading-relaxed">
                        {prop.verification_log.join('\n')}
                      </pre>
                    </div>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="p-4 bg-[#FFF0DC]/70 dark:bg-[#171416]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-[#4A111A]/80">
                    {prop.approved_by ? (
                      <span>
                        Approved by <strong className="text-[#171416] dark:text-[#FFF0DC]/70">{prop.approved_by}</strong> at{' '}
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
                          className="px-3 py-1.5 rounded-xl border border-[var(--line)] text-[#790B13] dark:text-[#FFF0DC] hover:bg-[#790B13]/10 text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] disabled:pointer-events-none disabled:cursor-not-allowed transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] focus-visible:ring-offset-1"
                        >
                          Reject Proposal
                        </button>
                        <button
                          disabled={isLoading}
                          onClick={() => onApprove(prop.proposal_id)}
                          className="px-4 py-1.5 rounded-xl bg-[#4A111A] hover:bg-[#4A111A] text-[#FFF0DC] text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] disabled:pointer-events-none disabled:cursor-not-allowed transition-all shadow-sm flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25 focus-visible:ring-offset-1"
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
                          className="px-3 py-1.5 rounded-xl border border-[var(--line)] text-[#790B13] dark:text-[#FFF0DC] hover:bg-[#790B13]/10 text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] disabled:pointer-events-none disabled:cursor-not-allowed transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] focus-visible:ring-offset-1"
                        >
                          Reject Proposal
                        </button>
                        <button
                          disabled={isLoading}
                          onClick={() => onApply(prop.proposal_id)}
                          className="px-4 py-1.5 rounded-xl bg-[#4A111A] hover:bg-[#4A111A] text-[#FFF0DC] text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] disabled:pointer-events-none disabled:cursor-not-allowed transition-all shadow-sm flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25 focus-visible:ring-offset-1"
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
                        className="px-3.5 py-1.5 rounded-xl border border-[#4A111A]/30 text-[#4A111A] dark:text-[#FFF0DC] hover:bg-[#4A111A]/10 text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] disabled:pointer-events-none disabled:cursor-not-allowed transition-all flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25 focus-visible:ring-offset-1"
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
