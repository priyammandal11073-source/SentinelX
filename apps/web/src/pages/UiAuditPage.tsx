import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  Loader2,
  AlertOctagon,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/toast/ToastContext';
import { SocAmbientBackdrop } from '../components/dashboard/SocAmbientBackdrop';
import { useReducedMotionPreference } from '../lib/motion';

import {
  getUiAuditOverview,
  getUiAuditIssues,
  getUiAuditProposals,
  getUiAuditHistory,
  approveUiAuditProposal,
  rejectUiAuditProposal,
  applyUiAuditProposal,
  rollbackUiAuditProposal,
} from '../services/api';

import {
  AuditOverviewData,
  AuditIssue,
  RepairProposal,
  AuditHistoryItem,
  AuditEvidence,
} from '../types/audit';

import { UiAuditHeader, UiAuditTabId } from '../components/ui-audit/UiAuditHeader';
import { UiAuditOverviewTab } from '../components/ui-audit/UiAuditOverviewTab';
import { UiAuditIssuesTab } from '../components/ui-audit/UiAuditIssuesTab';
import { UiAuditProposalsTab } from '../components/ui-audit/UiAuditProposalsTab';
import { UiAuditHistoryTab } from '../components/ui-audit/UiAuditHistoryTab';
import { UiAuditEvidenceModal } from '../components/ui-audit/UiAuditEvidenceModal';
import { UiAuditRejectModal } from '../components/ui-audit/UiAuditRejectModal';

interface UiAuditPageProps {
  onNavigate?: (module: string) => void;
}

export const UiAuditPage: React.FC<UiAuditPageProps> = ({ onNavigate: _onNavigate }) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();

  // Ambient 60fps parallax scroll tracking matching Dashboard
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [scrollY, setScrollY] = useState<number>(0);

  useEffect(() => {
    const scrollContainer = document.querySelector('main') || window;

    const handleScroll = () => {
      let progress = 0;
      let yOffset = 0;
      if (scrollContainer instanceof HTMLElement) {
        const { scrollTop, scrollHeight, clientHeight } = scrollContainer;
        yOffset = scrollTop;
        const maxScroll = scrollHeight - clientHeight;
        if (maxScroll > 0) {
          progress = Math.min(1, Math.max(0, scrollTop / maxScroll));
        }
      } else {
        yOffset = window.scrollY;
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        if (maxScroll > 0) {
          progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
        }
      }
      setScrollProgress(progress);
      setScrollY(yOffset);
    };

    scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => scrollContainer.removeEventListener('scroll', handleScroll);
  }, []);

  const sectionVariants = {
    hidden: isReduced
      ? { opacity: 1, y: 0, scale: 1 }
      : { opacity: 0, y: 24, scale: 0.985 },
    visible: (customDelay: number = 0) => ({
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1], delay: customDelay },
    }),
  };

  // Tab State
  const [activeTab, setActiveTab] = useState<UiAuditTabId>('overview');

  // Filter States
  const [selectedSeverityFilter, setSelectedSeverityFilter] = useState<string>('ALL');
  const [selectedProposalStateFilter, setSelectedProposalStateFilter] = useState<string>('ALL');

  // Core Data
  const [overview, setOverview] = useState<AuditOverviewData | null>(null);
  const [issues, setIssues] = useState<AuditIssue[]>([]);
  const [proposals, setProposals] = useState<RepairProposal[]>([]);
  const [historyItems, setHistoryItems] = useState<AuditHistoryItem[]>([]);

  // Loading & Action States
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Modals
  const [evidenceModal, setEvidenceModal] = useState<{
    isOpen: boolean;
    evidence: AuditEvidence | null;
    title?: string;
    severity?: string;
  }>({
    isOpen: false,
    evidence: null,
  });

  const [rejectModal, setRejectModal] = useState<{
    isOpen: boolean;
    proposalId: string | null;
    title?: string;
  }>({
    isOpen: false,
    proposalId: null,
  });

  // Fetch all audit data
  const fetchData = useCallback(
    async (showRefreshingSpinner = false) => {
      try {
        if (showRefreshingSpinner) {
          setIsRefreshing(true);
        } else {
          setIsLoading(true);
        }
        setError(null);

        const [ovData, issData, propData, histData] = await Promise.all([
          getUiAuditOverview(authFetch),
          getUiAuditIssues(authFetch, { limit: 200 }),
          getUiAuditProposals(authFetch),
          getUiAuditHistory(authFetch),
        ]);

        setOverview(ovData);
        setIssues(issData.issues || []);
        setProposals(propData.proposals || []);
        setHistoryItems(histData || []);
      } catch (err: any) {
        console.error('Failed to load UI audit data:', err);
        setError(err.message || 'Failed to communicate with UI Audit telemetry services.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [authFetch]
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Handle Tab Navigation with Filter Preselection
  const handleNavigateTab = (tab: UiAuditTabId) => {
    setActiveTab(tab);
  };

  const handleSelectSeverityFromOverview = (severity: string) => {
    setSelectedSeverityFilter(severity);
    setActiveTab('issues');
  };

  const handleSelectProposalStateFromOverview = (state: string) => {
    setSelectedProposalStateFilter(state);
    setActiveTab('proposals');
  };

  // Evidence Modal Handlers
  const handleInspectEvidence = (evidence: AuditEvidence, title?: string, severity?: string) => {
    setEvidenceModal({
      isOpen: true,
      evidence,
      title,
      severity,
    });
  };

  const handleCloseEvidenceModal = () => {
    setEvidenceModal((prev) => ({ ...prev, isOpen: false }));
  };

  // Reject Modal Handlers
  const handleOpenRejectModal = (proposalId: string, title?: string) => {
    setRejectModal({
      isOpen: true,
      proposalId,
      title,
    });
  };

  const handleCloseRejectModal = () => {
    setRejectModal((prev) => ({ ...prev, isOpen: false }));
  };

  // Repair Workflow Handlers
  const handleApproveProposal = async (proposalId: string) => {
    try {
      setActionLoadingId(proposalId);
      setActionError(null);
      await approveUiAuditProposal(authFetch, proposalId);
      toast.success(`Proposal ${proposalId} approved. Ready for execution.`, 'Repair Approved');
      await fetchData(true);
    } catch (err: any) {
      setActionError(err.message || 'Failed to approve repair proposal');
      toast.error(err.message || 'Approval failed', 'Error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleConfirmRejectProposal = async (proposalId: string, reason: string) => {
    try {
      setActionLoadingId(proposalId);
      setActionError(null);
      await rejectUiAuditProposal(authFetch, proposalId, reason);
      toast.info(`Proposal ${proposalId} rejected.`, 'Proposal Rejected');
      await fetchData(true);
    } catch (err: any) {
      setActionError(err.message || 'Failed to reject repair proposal');
      toast.error(err.message || 'Rejection failed', 'Error');
      throw err;
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleApplyProposal = async (proposalId: string) => {
    try {
      setActionLoadingId(proposalId);
      setActionError(null);
      await applyUiAuditProposal(authFetch, proposalId);
      toast.success(`Proposal ${proposalId} applied with backup. Verification underway.`, 'Repair Applied');
      await fetchData(true);
    } catch (err: any) {
      setActionError(err.message || 'Failed to apply repair proposal');
      toast.error(err.message || 'Application failed', 'Error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleRollbackProposal = async (proposalId: string) => {
    try {
      setActionLoadingId(proposalId);
      setActionError(null);
      await rollbackUiAuditProposal(authFetch, proposalId);
      toast.warning(`Proposal ${proposalId} rolled back to previous backup snapshot.`, 'Rollback Complete');
      await fetchData(true);
    } catch (err: any) {
      setActionError(err.message || 'Failed to rollback repair proposal');
      toast.error(err.message || 'Rollback failed', 'Error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const criticalOrHighCount =
    (overview?.summary?.severity_breakdown?.CRITICAL || 0) +
    (overview?.summary?.severity_breakdown?.HIGH || 0);

  const pendingProposalsCount =
    overview?.proposals_summary?.state_counts?.AWAITING_APPROVAL || 0;

  return (
    <div className="-m-6 min-h-[calc(100vh-3.5rem)] bg-[#F7F6F2] dark:bg-[#08090D] p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200">
      <SocAmbientBackdrop scrollProgress={scrollProgress} scrollY={scrollY} />

      {/* Header with real-time indicators and tab bar */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0}
      >
        <UiAuditHeader
          activeTab={activeTab}
          onTabChange={handleNavigateTab}
          lastTimestamp={overview?.last_audit_timestamp || null}
          onRefresh={() => fetchData(true)}
          isRefreshing={isRefreshing}
          totalIssuesCount={overview?.summary?.deduplicated_issues || issues.length}
          pendingProposalsCount={pendingProposalsCount}
          hasCriticalOrHigh={criticalOrHighCount > 0}
        />
      </motion.div>

      {/* Global Error Banner */}
      {error && (
        <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AlertOctagon className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => fetchData(true)}
            className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold transition-colors flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {isLoading ? (
        <div className="rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 backdrop-blur-md p-16 text-center space-y-4">
          <Loader2 className="w-8 h-8 text-[#E52D20] dark:text-[#F04444] animate-spin mx-auto" />
          <p className="text-xs text-[#4A5160] dark:text-[#D4DAE8] font-mono">
            Loading UI self-audit telemetry, WCAG validation matrix, and repair proposals...
          </p>
        </div>
      ) : (
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0.06}
          className="relative z-10 space-y-6"
        >
          {/* 1. Overview Tab */}
          {activeTab === 'overview' && (
            <UiAuditOverviewTab
              overview={overview}
              onNavigateTab={handleNavigateTab}
              onSelectSeverityFilter={handleSelectSeverityFromOverview}
              onSelectProposalStateFilter={handleSelectProposalStateFromOverview}
            />
          )}

          {/* 2. Issues Tab */}
          {activeTab === 'issues' && (
            <UiAuditIssuesTab
              issues={issues}
              selectedSeverityFilter={selectedSeverityFilter}
              onSelectSeverityFilter={setSelectedSeverityFilter}
              onInspectEvidence={handleInspectEvidence}
              onNavigateToProposals={() => setActiveTab('proposals')}
            />
          )}

          {/* 3. Proposals Tab */}
          {activeTab === 'proposals' && (
            <UiAuditProposalsTab
              proposals={proposals}
              selectedStateFilter={selectedProposalStateFilter}
              onSelectStateFilter={setSelectedProposalStateFilter}
              onApprove={handleApproveProposal}
              onRequestReject={handleOpenRejectModal}
              onApply={handleApplyProposal}
              onRollback={handleRollbackProposal}
              actionLoadingId={actionLoadingId}
              actionError={actionError}
            />
          )}

          {/* 4. History Tab */}
          {activeTab === 'history' && (
            <UiAuditHistoryTab historyItems={historyItems} />
          )}
        </motion.div>
      )}

      {/* Modal Lightboxes */}
      <UiAuditEvidenceModal
        isOpen={evidenceModal.isOpen}
        onClose={handleCloseEvidenceModal}
        evidence={evidenceModal.evidence}
        issueTitle={evidenceModal.title}
        issueSeverity={evidenceModal.severity}
      />

      <UiAuditRejectModal
        isOpen={rejectModal.isOpen}
        proposalId={rejectModal.proposalId}
        proposalTitle={rejectModal.title}
        onClose={handleCloseRejectModal}
        onConfirmReject={handleConfirmRejectProposal}
      />
    </div>
  );
};
