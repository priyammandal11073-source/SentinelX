import React from 'react';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldAlert,
  Server,
  FileText,
  User,
  AlertCircle,
  XCircle,
  HelpCircle,
} from '../icons';
import { IPlaybookExecution, ExecutionStatus } from '../../types/playbook';
import { MotionDrawer } from '../common';

interface ExecutionDetailsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  execution: IPlaybookExecution | null;
}

export const ExecutionDetailsDrawer: React.FC<ExecutionDetailsDrawerProps> = ({
  isOpen,
  onClose,
  execution,
}) => {

  const getStatusBadge = (status: ExecutionStatus) => {
    switch (status) {
      case 'COMPLETED':
        return (
          <span className="px-2.5 py-1 text-xs font-mono font-semibold rounded-md bg-emerald-700/12 text-emerald-800 dark:bg-[#2BD48D]/15 dark:text-[#2BD48D] border border-emerald-700/25 dark:border-[#2BD48D]/30 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> COMPLETED
          </span>
        );
      case 'FAILED':
        return (
          <span className="px-2.5 py-1 text-xs font-mono font-semibold rounded-md bg-[#790B13]/15 text-[#790B13] dark:bg-[#F2455A]/20 dark:text-[#FF8A98] border border-[#790B13]/30 dark:border-[#F2455A]/35 flex items-center gap-1.5">
            <XCircle className="w-3.5 h-3.5" /> FAILED
          </span>
        );
      case 'PENDING_APPROVAL':
        return (
          <span className="px-2.5 py-1 text-xs font-mono font-semibold rounded-md bg-amber-700/12 text-amber-800 dark:bg-[#F5B73B]/15 dark:text-[#F5B73B] border border-amber-700/25 dark:border-[#F5B73B]/30 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" strokeWidth={1.75} /> PENDING APPROVAL
          </span>
        );
      case 'APPROVED':
        return (
          <span className="px-2.5 py-1 text-xs font-mono font-semibold rounded-md bg-emerald-700/12 text-emerald-800 dark:bg-[#2BD48D]/15 dark:text-[#2BD48D] border border-emerald-700/25 dark:border-[#2BD48D]/30 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> APPROVED
          </span>
        );
      case 'RUNNING':
        return (
          <span className="px-2.5 py-1 text-xs font-mono font-semibold rounded-md bg-sky-700/12 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300 border border-sky-700/25 dark:border-sky-400/30 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 animate-spin" /> RUNNING
          </span>
        );
      case 'REJECTED':
        return (
          <span className="px-2.5 py-1 text-xs font-mono font-semibold rounded-md bg-[#790B13]/15 text-[#790B13] dark:bg-[#F2455A]/20 dark:text-[#FF8A98] border border-[#790B13]/30 dark:border-[#F2455A]/35 flex items-center gap-1.5">
            <XCircle className="w-3.5 h-3.5" /> REJECTED
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="px-2.5 py-1 text-xs font-mono font-semibold rounded-md bg-muted text-muted-foreground border border-border flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" /> CANCELLED
          </span>
        );
      case 'EXPIRED':
        return (
          <span className="px-2.5 py-1 text-xs font-mono font-semibold rounded-md bg-muted text-muted-foreground border border-border flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> EXPIRED
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 text-xs font-mono font-semibold rounded-md bg-muted text-muted-foreground border border-border">
            {status}
          </span>
        );
    }
  };

  return (
    <MotionDrawer
      isOpen={isOpen && Boolean(execution)}
      onClose={onClose}
      maxWidthClassName="max-w-xl"
      ariaLabel="Playbook Execution Details"
      className="text-foreground"
    >
      {execution && (
        <>
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-border bg-muted/30 shrink-0">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs text-primary font-bold">
                    {execution.execution_id}
                  </span>
                  {getStatusBadge(execution.status)}
                </div>
                <h2 className="text-base font-bold text-foreground tracking-tight">
                  {execution.playbook_snapshot?.name || execution.playbook_id}
                </h2>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Target & Requester Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Target */}
                <div className="p-3.5 bg-muted/20 border border-border rounded-lg space-y-1">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground flex items-center gap-1.5">
                    {execution.target?.type === 'ENDPOINT' ? (
                      <Server className="w-3 h-3 text-[#4A111A]" />
                    ) : (
                      <FileText className="w-3 h-3 text-[#4A111A]" />
                    )}
                    Target Entity ({execution.target?.type})
                  </span>
                  <p className="font-mono text-xs font-semibold text-foreground">
                    {execution.target?.id}
                  </p>
                  {(execution.target?.hostname || execution.target?.title) && (
                    <p className="text-xs text-muted-foreground truncate">
                      {execution.target?.hostname || execution.target?.title}
                    </p>
                  )}
                  {execution.target?.ip && (
                    <p className="text-[11px] font-mono text-muted-foreground">{execution.target?.ip}</p>
                  )}
                </div>

                {/* Requester */}
                <div className="p-3.5 bg-muted/20 border border-border rounded-lg space-y-1">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <User className="w-3 h-3 text-[#4A111A]" />
                    Requested By
                  </span>
                  <p className="text-xs font-semibold text-foreground">
                    {execution.requested_by?.username}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Role: {execution.requested_by?.role}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {new Date(execution.requested_at).toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Execution Reason */}
              <div className="p-3.5 bg-muted/20 border border-border rounded-lg">
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground block mb-1">
                  Mandatory Execution Rationale
                </span>
                <p className="text-xs text-foreground leading-relaxed italic">
                  "{execution.execution_reason}"
                </p>
              </div>

              {/* Approval Lifecycle Card */}
              {execution.approval?.required && (
                <div className="p-4 bg-amber-700/10 dark:bg-[#F5B73B]/10 border border-amber-700/25 dark:border-[#F5B73B]/30 rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-800 dark:text-[#F5B73B] flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4" /> Dual-Authorization Approval State
                    </span>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-amber-700/15 text-amber-800 dark:bg-[#F5B73B]/20 dark:text-[#F5B73B]">
                      {execution.approval.status}
                    </span>
                  </div>

                  {execution.approval.status === 'PENDING' && (
                    <p className="text-xs text-amber-900/90 dark:text-[#FFF0DC]/90 leading-relaxed">
                      This execution requires approval by a SOC Manager or Lead Responder.
                      {execution.approval.expires_at && (
                        <span className="block mt-1 font-mono text-[11px] font-semibold text-amber-800 dark:text-[#F5B73B]">
                          Expires: {new Date(execution.approval.expires_at).toLocaleString()}
                        </span>
                      )}
                    </p>
                  )}

                  {execution.approval.approver && (
                    <div className="pt-2 text-xs border-t border-[#4A111A]/20 space-y-1">
                      <p className="text-foreground">
                        <strong className="text-muted-foreground">Decision By:</strong>{' '}
                        {execution.approval.approver.username} ({execution.approval.approver.role})
                      </p>
                      {execution.approval.decided_at && (
                        <p className="text-muted-foreground text-[11px]">
                          <strong>Timestamp:</strong>{' '}
                          {new Date(execution.approval.decided_at).toLocaleString()}
                        </p>
                      )}
                      {execution.approval.rationale && (
                        <p className="text-[#4A111A] dark:text-[#FFF0DC] text-xs italic">
                          <strong>Decision Rationale:</strong> "{execution.approval.rationale}"
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Cancellation */}
              {execution.cancellation?.cancelled_at && (
                <div className="p-4 bg-muted/40 border border-border rounded-lg text-xs space-y-1">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-muted-foreground" /> Execution Cancelled
                  </span>
                  <p className="text-muted-foreground">
                    Cancelled at: {new Date(execution.cancellation.cancelled_at).toLocaleString()}
                  </p>
                  {execution.cancellation.reason && (
                    <p className="text-foreground italic">"{execution.cancellation.reason}"</p>
                  )}
                </div>
              )}

              {/* Step-by-Step Action Timeline */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Action Execution Timeline ({execution.actions_results?.length || 0} Steps)
                  </h3>
                  {execution.started_at && execution.completed_at && (
                    <span className="text-[10px] text-muted-foreground font-mono">
                      Completed in{' '}
                      {(
                        (new Date(execution.completed_at).getTime() -
                          new Date(execution.started_at).getTime()) /
                        1000
                      ).toFixed(2)}
                      s
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  {(!execution.actions_results || execution.actions_results.length === 0) ? (
                    <div className="p-6 text-center text-xs text-muted-foreground border border-dashed border-border rounded-lg">
                      No actions executed yet (waiting for approval or start).
                    </div>
                  ) : (
                    execution.actions_results.map((result, idx) => {
                      const isComplete = result.status === 'COMPLETED';
                      const isUnsupported = result.status === 'UNSUPPORTED';
                      const isFailed = result.status === 'FAILED';

                      return (
                        <div
                          key={result.action_id || idx}
                          className={`p-3.5 rounded-lg border space-y-2 ${isComplete
                              ? 'bg-[#4A111A]/5 border-[#4A111A]/30'
                              : isUnsupported
                                ? 'bg-[#4A111A]/10 border-[#4A111A]/30'
                                : isFailed
                                  ? 'bg-[#790B13]/10 border-[var(--line)]'
                                  : 'bg-muted/20 border-border'
                            }`}
                        >
                          {/* Step Header */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="w-5 h-5 rounded-md bg-muted border border-border flex items-center justify-center font-mono text-[11px] font-bold text-foreground">
                                {idx + 1}
                              </span>
                              <span className="font-mono text-xs font-bold text-foreground">
                                {result.action_type}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              {result.duration_ms !== undefined && (
                                <span className="font-mono text-[10px] text-muted-foreground">
                                  {result.duration_ms}ms
                                </span>
                              )}
                              {isComplete && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30">
                                  COMPLETED
                                </span>
                              )}
                              {isUnsupported && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#4A111A]/20 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/40">
                                  UNSUPPORTED
                                </span>
                              )}
                              {isFailed && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#790B13]/15 text-[#790B13] dark:text-[#FFF0DC] border border-[var(--line)]">
                                  FAILED
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Action Name */}
                          <p className="text-xs text-foreground font-medium">{result.name}</p>

                          {/* Honest Unsupported Capability Banner */}
                          {isUnsupported && (
                            <div className="p-2.5 bg-[#4A111A]/15 border border-[#4A111A]/30 rounded-lg text-xs text-[#4A111A] dark:text-[#FFF0DC] flex items-start gap-2">
                              <HelpCircle className="w-4 h-4 shrink-0 text-[#4A111A] mt-0.5" />
                              <div className="space-y-1">
                                <p className="font-bold text-[#4A111A] dark:text-[#FFF0DC]">
                                  Agent Capability Limitation Detected
                                </p>
                                <p className="text-[11px] leading-relaxed text-[#4A111A] dark:text-[#FFF0DC]">
                                  {result.error ||
                                    'Endpoint network isolation is not supported by current agent version. The installed telemetry agent lacks filtering driver capabilities for network isolation. Manual containment required.'}
                                </p>
                              </div>
                            </div>
                          )}

                          {/* Standard Error Message */}
                          {isFailed && (
                            <div className="p-2.5 bg-[#790B13]/15 border border-[var(--line)] rounded-lg text-xs text-[#790B13] dark:text-[#FFF0DC] flex items-start gap-2">
                              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                              <p className="text-[11px] leading-relaxed">{result.error}</p>
                            </div>
                          )}

                          {/* Result Payload Preview */}
                          {result.output && Object.keys(result.output).length > 0 && (
                            <div className="p-2.5 bg-muted/40 rounded-lg border border-border">
                              <span className="text-[10px] text-muted-foreground font-mono block mb-1">
                                Action Result Output:
                              </span>
                              <pre className="text-[11px] font-mono text-foreground overflow-x-auto whitespace-pre-wrap">
                                {JSON.stringify(result.output, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-border bg-muted/30 flex items-center justify-end shrink-0">
              <button
                onClick={onClose}
                className="h-9 px-4 text-xs font-semibold text-muted-foreground hover:text-foreground bg-card hover:bg-muted rounded-lg transition-colors border border-border shadow-sm"
              >
                Close Drawer
              </button>
            </div>
        </>
      )}
    </MotionDrawer>
  );
};
