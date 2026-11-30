import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Play,
  ShieldAlert,
  AlertTriangle,
  Server,
  FileText,
  Clock,
  Info,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import { requestPlaybookExecution } from '../../services/api';
import {
  IResponsePlaybook,
  IExecutionTarget,
  IPlaybookExecution,
} from '../../types/playbook';

interface TriggerPlaybookModalProps {
  isOpen: boolean;
  onClose: () => void;
  playbook: IResponsePlaybook | null;
  initialTarget?: IExecutionTarget;
  onExecutionTriggered?: (execution: IPlaybookExecution) => void;
}

export const TriggerPlaybookModal: React.FC<TriggerPlaybookModalProps> = ({
  isOpen,
  onClose,
  playbook,
  initialTarget,
  onExecutionTriggered,
}) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();

  const [targetType, setTargetType] = useState<'ENDPOINT' | 'ALERT' | 'INCIDENT'>(
    initialTarget?.type || 'ENDPOINT'
  );
  const [targetId, setTargetId] = useState(initialTarget?.id || '');
  const [targetName, setTargetName] = useState(
    initialTarget?.hostname || initialTarget?.title || ''
  );
  const [targetIp, setTargetIp] = useState(initialTarget?.ip || '');
  const [executionReason, setExecutionReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen || !playbook) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!executionReason.trim()) {
      setErrorMsg('Execution reason is mandatory for SOC accountability.');
      return;
    }
    if (!targetId.trim()) {
      setErrorMsg('Target identifier is required.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    const target: IExecutionTarget = {
      type: targetType,
      id: targetId.trim(),
      ...(targetType === 'ENDPOINT' ? { hostname: targetName.trim(), ip: targetIp.trim() } : {}),
      ...(targetType === 'ALERT' || targetType === 'INCIDENT' ? { title: targetName.trim() } : {}),
    };

    try {
      const execution = await requestPlaybookExecution(authFetch, playbook.playbook_id, {
        target,
        execution_reason: executionReason.trim(),
        trigger_source: 'MANUAL',
      });

      if (execution.status === 'PENDING_APPROVAL') {
        toast.info(
          `Execution ${execution.execution_id} queued for SOC Manager approval due to sensitive response actions.`
        );
      } else {
        toast.success(`Playbook execution ${execution.execution_id} initiated successfully.`);
      }

      if (onExecutionTriggered) {
        onExecutionTriggered(execution);
      }
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to trigger playbook execution');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/70 animate-in fade-in duration-150">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.18 }}
          className="relative w-full max-w-2xl bg-card text-foreground border border-border rounded-xl shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <Play className="w-5 h-5 fill-current" />
              </div>
              <div>
                <h2 className="text-base font-bold tracking-tight text-foreground">
                  Execute Playbook: {playbook.name}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {playbook.playbook_id} • v{playbook.version} • {playbook.category}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted active:scale-[0.94] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Close modal"
            >
              <X className="w-5 h-5 shrink-0" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {errorMsg && (
              <div className="p-3 text-xs bg-red-500/10 border border-[var(--line)] rounded-lg text-red-500 dark:text-red-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Sensitivity Warning */}
            {playbook.is_sensitive ? (
              <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-700 dark:text-amber-300 text-xs flex items-start gap-3">
                <ShieldAlert className="w-4 h-4 shrink-0 text-amber-500 mt-0.5" />
                <div>
                  <p className="font-bold text-amber-600 dark:text-amber-300">Requires SOC Manager Approval</p>
                  <p className="text-amber-700 dark:text-amber-200/90 mt-0.5 leading-relaxed">
                    This playbook contains sensitive containment or credential actions. Triggering it will queue execution in the SOC Approval Queue with a 24-hour expiration window.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3.5 bg-primary/10 border border-[var(--line)] rounded-lg text-primary text-xs flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Autonomous Execution Safe</p>
                  <p className="text-primary/90 mt-0.5 leading-relaxed">
                    All actions in this playbook are non-sensitive diagnostics, tagging, or notifications. Execution will begin immediately.
                  </p>
                </div>
              </div>
            )}

            {/* Target Specification */}
            <div className="space-y-3">
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Target Entity
              </label>

              <div className="grid grid-cols-3 gap-2">
                {(['ENDPOINT', 'ALERT', 'INCIDENT'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setTargetType(type)}
                    className={`h-9 px-3 rounded-lg text-xs font-semibold border flex items-center justify-center gap-2 transition-colors ${
                      targetType === type
                        ? 'bg-primary/10 border-[var(--glass-border-highlight)] text-primary font-bold'
                        : 'bg-background border-border text-muted-foreground hover:text-foreground hover:bg-muted'
                    }`}
                  >
                    {type === 'ENDPOINT' && <Server className="w-3.5 h-3.5" />}
                    {type === 'ALERT' && <AlertTriangle className="w-3.5 h-3.5" />}
                    {type === 'INCIDENT' && <FileText className="w-3.5 h-3.5" />}
                    <span>{type}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-foreground">
                    {targetType === 'ENDPOINT'
                      ? 'Endpoint ID / Hostname *'
                      : targetType === 'ALERT'
                      ? 'Alert ID (e.g. ALT-2026-001) *'
                      : 'Incident ID (e.g. INC-2026-001) *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={targetId}
                    onChange={(e) => setTargetId(e.target.value)}
                    placeholder={targetType === 'ENDPOINT' ? 'ep-windows-srv01' : 'ID-001'}
                    className="w-full h-9 px-3 bg-background border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-foreground">
                    {targetType === 'ENDPOINT' ? 'Hostname / Display Name' : 'Title / Summary'}
                  </label>
                  <input
                    type="text"
                    value={targetName}
                    onChange={(e) => setTargetName(e.target.value)}
                    placeholder={targetType === 'ENDPOINT' ? 'WIN-SRV-DC01' : 'Suspicious Activity'}
                    className="w-full h-9 px-3 bg-background border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              {targetType === 'ENDPOINT' && (
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-foreground">IP Address (Optional)</label>
                  <input
                    type="text"
                    value={targetIp}
                    onChange={(e) => setTargetIp(e.target.value)}
                    placeholder="10.0.1.50"
                    className="w-full h-9 px-3 bg-background border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              )}
            </div>

            {/* Execution Reason */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Execution Rationale (SOC Audit Requirement) *
                </label>
                <span className="text-[10px] text-muted-foreground flex items-center gap-1 font-medium">
                  <Info className="w-3 h-3" /> Logged to immutable audit trail
                </span>
              </div>
              <textarea
                required
                rows={2}
                value={executionReason}
                onChange={(e) => setExecutionReason(e.target.value)}
                placeholder="Explain why this response playbook is being initiated on this target..."
                className="w-full p-2.5 bg-background border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            {/* Action Summary */}
            <div className="p-3 bg-muted/30 border border-border rounded-lg">
              <span className="text-[11px] font-bold text-foreground block mb-2">
                Planned Sequence ({playbook.actions?.length || 0} Actions):
              </span>
              <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                {playbook.actions?.map((act, idx) => (
                  <div
                    key={act.action_id || idx}
                    className="flex items-center justify-between text-xs py-1 px-2 rounded bg-card border border-border"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground font-mono text-[10px]">{idx + 1}.</span>
                      <span className="font-mono text-foreground font-medium text-[11px]">{act.action_type}</span>
                    </div>
                    {act.requires_approval ? (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500 dark:text-amber-400 border border-amber-500/20 font-semibold">
                        Approval Required
                      </span>
                    ) : (
                      <span className="text-[10px] text-muted-foreground">Autonomous</span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-border">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-4 text-xs font-semibold text-muted-foreground hover:text-foreground inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer rounded-lg border border-border bg-card hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className={`h-9 px-5 text-xs font-bold rounded-lg inline-flex items-center justify-center gap-2 whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  playbook.is_sensitive
                    ? 'bg-amber-600 hover:bg-amber-500 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                } ${isSubmitting ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                {isSubmitting ? (
                  <>
                    <Clock className="w-3.5 h-3.5 animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{playbook.is_sensitive ? 'Request Approval & Execute' : 'Run Playbook'}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
