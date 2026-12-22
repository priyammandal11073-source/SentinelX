import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  ShieldAlert,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Server,
  FileText,
  User,
  Info,
  RefreshCw,
  Search,
  Check,
  X,
} from '../icons';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import { MotionModal } from '../common/MotionModal';
import {
  getPendingApprovals,
  approvePlaybookExecution,
  rejectPlaybookExecution,
  cancelPlaybookExecution,
} from '../../services/api';
import { IPlaybookExecution } from '../../types/playbook';

interface ApprovalQueueTabProps {
  onSelectExecution?: (execution: IPlaybookExecution) => void;
  onRefreshHistory?: () => void;
}

export const ApprovalQueueTab: React.FC<ApprovalQueueTabProps> = ({
  onSelectExecution,
  onRefreshHistory,
}) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();

  const [pendingList, setPendingList] = useState<IPlaybookExecution[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Decision Modal State
  const [decisionModal, setDecisionModal] = useState<{
    isOpen: boolean;
    type: 'APPROVE' | 'REJECT' | 'CANCEL';
    execution: IPlaybookExecution | null;
  }>({
    isOpen: false,
    type: 'APPROVE',
    execution: null,
  });
  const [decisionRationale, setDecisionRationale] = useState('');
  const [isSubmittingDecision, setIsSubmittingDecision] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const fetchPending = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await getPendingApprovals(authFetch);
      setPendingList(data);
    } catch (err: any) {
      setLoadError(err.message || 'Failed to load pending playbook approvals');
    } finally {
      setIsLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    fetchPending();
  }, [fetchPending]);

  const openDecisionModal = (
    type: 'APPROVE' | 'REJECT' | 'CANCEL',
    execution: IPlaybookExecution
  ) => {
    setDecisionModal({ isOpen: true, type, execution });
    setDecisionRationale('');
    setDecisionError(null);
  };

  const closeDecisionModal = () => {
    setDecisionModal({ isOpen: false, type: 'APPROVE', execution: null });
    setDecisionRationale('');
    setDecisionError(null);
  };

  const handleDecisionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionModal.execution) return;
    if (!decisionRationale.trim()) {
      setDecisionError('Decision rationale is mandatory for SOC auditing.');
      return;
    }

    setIsSubmittingDecision(true);
    setDecisionError(null);

    try {
      const execId = decisionModal.execution.execution_id;
      if (decisionModal.type === 'APPROVE') {
        await approvePlaybookExecution(authFetch, execId, decisionRationale.trim());
        toast.success(`Execution ${execId} approved and initiated.`);
      } else if (decisionModal.type === 'REJECT') {
        await rejectPlaybookExecution(authFetch, execId, decisionRationale.trim());
        toast.info(`Execution ${execId} rejected.`);
      } else {
        await cancelPlaybookExecution(authFetch, execId, decisionRationale.trim());
        toast.info(`Execution ${execId} cancelled.`);
      }

      closeDecisionModal();
      await fetchPending();
      if (onRefreshHistory) onRefreshHistory();
    } catch (err: any) {
      setDecisionError(err.message || 'Failed to submit decision');
    } finally {
      setIsSubmittingDecision(false);
    }
  };

  const filtered = pendingList.filter((item) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      item.execution_id.toLowerCase().includes(term) ||
      item.playbook_snapshot?.name?.toLowerCase().includes(term) ||
      item.target?.id?.toLowerCase().includes(term) ||
      item.requested_by?.username?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-4">
      {/* Top Banner / Filter Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-card p-4 rounded-xl border border-border shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-[#4A111A]/10 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/20">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Dual-Authorization Approval Queue</h3>
            <p className="text-xs text-muted-foreground">
              Pending sensitive playbook executions requiring explicit SOC Manager authorization
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search pending queue..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-9 pl-9 pr-3 bg-background border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <button
            onClick={fetchPending}
            disabled={isLoading}
            className="h-9 px-2.5 bg-card hover:bg-muted text-muted-foreground hover:text-foreground rounded-lg border border-border transition-colors shadow-sm"
            title="Refresh queue"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {loadError && (
        <div className="p-3 rounded-xl border border-[var(--line)] bg-[#790B13]/10 text-xs font-mono text-[var(--red)] flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={fetchPending}
            className="px-2.5 py-1 rounded-lg bg-[#790B13]/20 hover:bg-[#790B13]/30 font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Queue Items */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center rounded-xl border border-border bg-card shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-[#4A111A]/10 text-[#4A111A] border border-[#4A111A]/20 mx-auto flex items-center justify-center mb-3">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h4 className="text-sm font-bold text-foreground mb-1">Queue is Clear</h4>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            No sensitive executions are currently awaiting approval. Autonomous playbooks execute directly without manual gates.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const playbookName = item.playbook_snapshot?.name || item.playbook_id;
            const category = item.playbook_snapshot?.category || 'CONTAINMENT';
            const actionsCount = item.playbook_snapshot?.actions?.length || 0;
            const expiresAt = item.approval?.expires_at ? new Date(item.approval.expires_at) : null;

            return (
              <motion.div
                key={item.execution_id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 rounded-xl border border-[#4A111A]/30 bg-card hover:border-[#4A111A]/50 shadow-sm transition-all space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-[#4A111A] dark:text-[#FFF0DC] bg-[#4A111A]/10 px-2 py-0.5 rounded border border-[#4A111A]/20">
                      {item.execution_id}
                    </span>
                    <h4 className="text-sm font-bold text-foreground">{playbookName}</h4>
                    <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                      {category}
                    </span>
                  </div>

                  {expiresAt && (
                    <div className="flex items-center gap-1.5 text-xs text-[#4A111A] dark:text-[#FFF0DC] font-mono font-medium">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Expires: {expiresAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  )}
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  {/* Target */}
                  <div className="space-y-0.5">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1">
                      {item.target?.type === 'ENDPOINT' ? (
                        <Server className="w-3 h-3 text-[#4A111A]" />
                      ) : (
                        <FileText className="w-3 h-3 text-[#4A111A]" />
                      )}
                      Target Entity
                    </span>
                    <p className="font-mono text-foreground font-medium">{item.target?.id}</p>
                    {(item.target?.hostname || item.target?.title) && (
                      <p className="text-muted-foreground truncate">{item.target?.hostname || item.target?.title}</p>
                    )}
                  </div>

                  {/* Requester */}
                  <div className="space-y-0.5">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1">
                      <User className="w-3 h-3 text-[#4A111A]" />
                      Requested By
                    </span>
                    <p className="text-foreground font-medium">{item.requested_by?.username}</p>
                    <p className="text-muted-foreground text-[11px]">
                      Role: {item.requested_by?.role} • {new Date(item.requested_at).toLocaleTimeString()}
                    </p>
                  </div>

                  {/* Actions summary */}
                  <div className="space-y-0.5">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1">
                      <Info className="w-3 h-3 text-primary" />
                      Execution Scope
                    </span>
                    <p className="text-foreground">{actionsCount} allowlisted response actions</p>
                    <p className="text-[#4A111A] dark:text-[#FFF0DC] text-[11px] font-semibold">
                      Contains sensitive containment action
                    </p>
                  </div>
                </div>

                {/* Execution Reason */}
                <div className="p-2.5 bg-muted/40 rounded-lg border border-border text-xs text-foreground">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground block mb-0.5">
                    Analyst Justification:
                  </span>
                  <p className="italic text-muted-foreground">"{item.execution_reason}"</p>
                </div>

                {/* Decision Actions */}
                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <button
                    onClick={() => onSelectExecution && onSelectExecution(item)}
                    className="text-xs text-primary hover:underline font-semibold transition-colors"
                  >
                    View Planned Steps & Details →
                  </button>

                  <div className="flex items-center gap-2">
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      onClick={() => openDecisionModal('CANCEL', item)}
                      className="group relative overflow-hidden h-8 px-3 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors border border-border cursor-pointer"
                    >
                      <span className="relative z-10">Cancel Execution</span>
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.975 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                      onClick={() => openDecisionModal('REJECT', item)}
                      className="group relative overflow-hidden h-8 px-3.5 text-xs font-semibold text-[#790B13] hover:text-[#790B13] bg-[#790B13]/10 hover:bg-[#790B13]/20 border border-[var(--line)] rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs leading-none select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                    >
                      <X className="w-3.5 h-3.5 shrink-0 relative z-10" />
                      <span className="relative z-10">Reject</span>
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.975 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                      onClick={() => openDecisionModal('APPROVE', item)}
                      className="group relative overflow-hidden h-8 px-4 text-xs font-bold text-[#FFF0DC] bg-[#4A111A] hover:bg-[#4A111A] rounded-lg transition-all shadow-sm inline-flex items-center justify-center gap-1.5 cursor-pointer leading-none select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/50"
                    >
                      <Check className="w-3.5 h-3.5 shrink-0 relative z-10" />
                      <span className="relative z-10">Approve & Run</span>
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Decision Rationale Modal */}
      <MotionModal
        isOpen={Boolean(decisionModal.isOpen && decisionModal.execution)}
        onClose={closeDecisionModal}
        maxWidthClassName="max-w-md"
        ariaLabel={
          decisionModal.type === 'APPROVE'
            ? 'Confirm Playbook Approval'
            : decisionModal.type === 'REJECT'
              ? 'Confirm Playbook Rejection'
              : 'Confirm Cancellation'
        }
      >
        {decisionModal.execution && (
          <div className="p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  {decisionModal.type === 'APPROVE' && (
                    <CheckCircle2 className="w-5 h-5 text-[#4A111A]" />
                  )}
                  {decisionModal.type === 'REJECT' && (
                    <XCircle className="w-5 h-5 text-[#790B13]" />
                  )}
                  {decisionModal.type === 'CANCEL' && (
                    <AlertTriangle className="w-5 h-5 text-muted-foreground" />
                  )}
                  <h3 className="text-sm font-bold text-foreground">
                    {decisionModal.type === 'APPROVE'
                      ? 'Confirm Playbook Approval'
                      : decisionModal.type === 'REJECT'
                      ? 'Confirm Playbook Rejection'
                      : 'Confirm Cancellation'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={closeDecisionModal}
                  aria-label="Close decision dialog"
                  className="p-1 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {decisionError && (
                <div className="p-2.5 bg-[#790B13]/10 border border-[var(--line)] rounded-lg text-xs text-[#790B13]">
                  {decisionError}
                </div>
              )}

              <p className="text-xs text-muted-foreground leading-relaxed">
                {decisionModal.type === 'APPROVE'
                  ? `Approving ${decisionModal.execution.execution_id} will immediately dispatch sensitive containment and credential actions against target ${decisionModal.execution.target?.id}.`
                  : `Rejecting ${decisionModal.execution.execution_id} will mark the execution as REJECTED. No actions will run.`}
              </p>

              <form onSubmit={handleDecisionSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Mandatory Decision Rationale *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={decisionRationale}
                    onChange={(e) => setDecisionRationale(e.target.value)}
                    placeholder="Enter your rationale for this decision (logged in SOC audit trail)..."
                    className="w-full p-2.5 bg-background border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                  <button
                    type="button"
                    onClick={closeDecisionModal}
                    className="h-8 px-3 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingDecision}
                    className={`h-8 px-4 text-xs font-bold rounded-lg text-[#FFF0DC] shadow-sm transition-all cursor-pointer ${
                      decisionModal.type === 'APPROVE'
                        ? 'bg-[#4A111A] hover:bg-[#4A111A]'
                        : decisionModal.type === 'REJECT'
                        ? 'bg-[#790B13] hover:bg-[#790B13]'
                        : 'bg-[#171416] hover:bg-[#4A111A]/35'
                    } ${isSubmittingDecision ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    {isSubmittingDecision ? 'Submitting...' : `Confirm ${decisionModal.type}`}
                  </button>
                </div>
              </form>
          </div>
        )}
      </MotionModal>
    </div>
  );
};
