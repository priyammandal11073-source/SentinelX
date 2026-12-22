import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  ShieldAlert,
  Server,
  User as UserIcon,
  Layers,
  Clock,
  MessageSquare,
  PlusCircle,
  Trash2,
  Send,
  AlertTriangle,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  FileText,
  Activity,
  Cpu,
} from '../icons';
import { InvestigationWorkspaceModal } from '../forensics/InvestigationWorkspaceModal';
import { IIncident, IncidentStatus } from '../../types/incident';
import { IAlert, IAnalyst } from '../../types/alert';
import { IncidentSeverityBadge } from './IncidentSeverityBadge';
import { IncidentStatusBadge } from './IncidentStatusBadge';
import { IncidentPriorityBadge } from './IncidentPriorityBadge';
import { SeverityBadge } from '../alerts/SeverityBadge';
import { StatusBadge } from '../alerts/StatusBadge';
import { AssociateAlertsModal } from './AssociateAlertsModal';
import { AnimatedSelect } from '../common/AnimatedSelect';
import { ConfirmActionModal } from '../common/ConfirmActionModal';
import {
  modalBackdropVariants,
  modalDialogVariants,
  tabPanelVariants,
  SPRINGS,
  useReducedMotionPreference,
  getAccessibleVariants,
} from '../../lib/motion';
import {
  getIncidentDetails,
  updateIncidentStatus,
  assignIncident,
  removeAlertFromIncident,
  addIncidentComment,
  updateIncidentDetails,
  getAnalysts,
} from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import { cn } from '../../lib/utils';

interface IncidentDetailsModalProps {
  incidentId: string;
  onClose: () => void;
  onIncidentUpdated?: (updated: IIncident) => void;
}

export const IncidentDetailsModal: React.FC<IncidentDetailsModalProps> = ({
  incidentId,
  onClose,
  onIncidentUpdated,
}) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();

  const [incident, setIncident] = useState<IIncident | null>(null);
  const [alerts, setAlerts] = useState<IAlert[]>([]);
  const [analysts, setAnalysts] = useState<IAnalyst[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Tabs
  const [activeTab, setActiveTab] = useState<'overview' | 'alerts' | 'timeline' | 'notes'>('overview');

  // Status prompt
  const [statusPrompt, setStatusPrompt] = useState<'RESOLVED' | 'CLOSED' | 'REOPEN' | null>(null);
  const [statusNote, setStatusNote] = useState<string>('');
  const [isSubmittingStatus, setIsSubmittingStatus] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Comment input
  const [newComment, setNewComment] = useState<string>('');
  const [isSubmittingComment, setIsSubmittingComment] = useState<boolean>(false);

  // Containment notes editing
  const [containmentNotes, setContainmentNotes] = useState<string>('');
  const [isSavingContainment, setIsSavingContainment] = useState<boolean>(false);

  // Modal for adding alerts
  const [showAssociateModal, setShowAssociateModal] = useState<boolean>(false);
  // Stage 15: Digital Forensics Investigation Modal
  const [showForensicsModal, setShowForensicsModal] = useState<boolean>(false);

  // Load details
  const loadIncident = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getIncidentDetails(authFetch, incidentId);
      setIncident(res.incident);
      setAlerts(res.alerts);
      setContainmentNotes(res.incident.containment_notes || '');
    } catch (err: any) {
      setError(err.message || 'Failed to load incident details');
    } finally {
      setIsLoading(false);
    }
  }, [authFetch, incidentId]);

  useEffect(() => {
    loadIncident();
    getAnalysts(authFetch)
      .then((data) => setAnalysts(data || []))
      .catch((err) => console.warn('Failed to load analysts:', err));
  }, [loadIncident, authFetch]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showAssociateModal && !showForensicsModal) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, showAssociateModal, showForensicsModal]);

  // Handle status update
  const handleTransitionStatus = async (targetStatus: IncidentStatus, note?: string) => {
    if (!incident) return;
    setIsSubmittingStatus(true);
    setActionError(null);
    try {
      const updated = await updateIncidentStatus(
        authFetch,
        incident.incident_id,
        targetStatus,
        note
      );
      setIncident(updated);
      setStatusPrompt(null);
      setStatusNote('');
      if (onIncidentUpdated) onIncidentUpdated(updated);
      toast.success(`Incident transitioned to ${targetStatus}`);
    } catch (err: any) {
      const msg = err.message || 'Failed to update incident status';
      setActionError(msg);
      toast.error(msg);
    } finally {
      setIsSubmittingStatus(false);
    }
  };

  // Handle analyst assignment
  const handleAssign = async (analystId: string) => {
    if (!incident) return;
    try {
      const targetId = analystId === 'unassigned' ? null : analystId;
      const updated = await assignIncident(authFetch, incident.incident_id, targetId);
      setIncident(updated);
      if (onIncidentUpdated) onIncidentUpdated(updated);
      toast.success(targetId ? 'Analyst assigned to incident' : 'Incident unassigned');
    } catch (err: any) {
      const msg = err.message || 'Failed to update assignment';
      setActionError(msg);
      toast.error(msg);
    }
  };

  // Handle removing alert via accessible ConfirmActionModal
  const [confirmRemoveAlertId, setConfirmRemoveAlertId] = useState<string | null>(null);
  const [isRemovingAlert, setIsRemovingAlert] = useState<boolean>(false);

  const handleRemoveAlert = (alertId: string) => {
    if (!incident) return;
    setConfirmRemoveAlertId(alertId);
  };

  const executeRemoveAlert = async () => {
    if (!incident || !confirmRemoveAlertId) return;
    setIsRemovingAlert(true);
    try {
      const updated = await removeAlertFromIncident(authFetch, incident.incident_id, confirmRemoveAlertId);
      setIncident(updated);
      setAlerts((prev) => prev.filter((a) => a.alert_id !== confirmRemoveAlertId));
      if (onIncidentUpdated) onIncidentUpdated(updated);
      toast.info(`Alert ${confirmRemoveAlertId} removed from incident`);
      setConfirmRemoveAlertId(null);
    } catch (err: any) {
      const msg = err.message || 'Failed to remove alert';
      setActionError(msg);
      toast.error(msg);
    } finally {
      setIsRemovingAlert(false);
    }
  };

  // Handle adding comment
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incident || !newComment.trim()) return;
    setIsSubmittingComment(true);
    try {
      const updated = await addIncidentComment(authFetch, incident.incident_id, newComment.trim());
      setIncident(updated);
      setNewComment('');
      if (onIncidentUpdated) onIncidentUpdated(updated);
      toast.success('Investigation comment recorded');
    } catch (err: any) {
      const msg = err.message || 'Failed to post comment';
      setActionError(msg);
      toast.error(msg);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  // Handle saving containment notes
  const handleSaveContainment = async () => {
    if (!incident) return;
    setIsSavingContainment(true);
    try {
      const updated = await updateIncidentDetails(authFetch, incident.incident_id, {
        containment_notes: containmentNotes,
      });
      setIncident(updated);
      if (onIncidentUpdated) onIncidentUpdated(updated);
      toast.success('Containment procedures updated');
    } catch (err: any) {
      const msg = err.message || 'Failed to save containment notes';
      setActionError(msg);
      toast.error(msg);
    } finally {
      setIsSavingContainment(false);
    }
  };

  const assignedAnalystId =
    typeof incident?.assigned_to === 'object' && incident?.assigned_to
      ? incident.assigned_to._id
      : typeof incident?.assigned_to === 'string'
        ? incident.assigned_to
        : 'unassigned';

  const isReduced = useReducedMotionPreference();
  const accessibleBackdrop = getAccessibleVariants(modalBackdropVariants, isReduced);
  const accessibleDialog = getAccessibleVariants(modalDialogVariants, isReduced);

  const modalNode = (
    <motion.div
      variants={accessibleBackdrop}
      initial="initial"
      animate="animate"
      exit="exit"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#0B090A]/55 dark:bg-[#0B090A]/75 p-4 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Incident investigation details"
        variants={accessibleDialog}
        initial="initial"
        animate="animate"
        exit="exit"
        className="relative w-full max-w-5xl rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border bg-surface-elevated/40 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg p-2 bg-surface-elevated text-severity-critical border border-border shrink-0">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-semibold text-primary">
                  {incident?.incident_id || incidentId}
                </span>
                {incident && (
                  <>
                    <IncidentPriorityBadge priority={incident.priority} />
                    <IncidentSeverityBadge severity={incident.severity} />
                    <IncidentStatusBadge status={incident.status} />
                  </>
                )}
              </div>
              <h1 className="text-base font-semibold text-foreground mt-0.5 line-clamp-1 tracking-tight">
                {incident?.title || 'Loading Incident...'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowForensicsModal(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary/10 text-primary border border-[var(--line)] hover:bg-primary/20 transition-all shadow-sm active:scale-[0.975] whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              title="Launch Unified Forensics Workspace"
            >
              <Cpu className="h-3.5 w-3.5 shrink-0" />
              <span>Forensic Workspace</span>
            </button>

            <button
              onClick={onClose}
              className="h-7 w-7 min-h-[28px] min-w-[28px] inline-flex items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-elevated hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Close modal"
            >
              <X className="h-4 w-4 shrink-0" />
            </button>
          </div>
        </div>

        {/* Global Error Notice */}
        {(actionError || error) && (
          <div className="mx-6 mt-3 rounded-xl border border-severity-high/40 bg-severity-high/10 p-2.5 text-xs text-severity-high flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{actionError || error}</span>
            </div>
            <button
              onClick={() => {
                setActionError(null);
                setError(null);
              }}
              className="p-1 rounded text-muted-foreground hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <X className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        )}

        {/* Loading Spinner */}
        {isLoading && (
          <div className="flex-1 p-16 text-center space-y-3 font-mono text-xs text-muted-foreground">
            <Activity className="h-8 w-8 text-primary animate-spin mx-auto" />
            <p>Loading incident investigation workspace...</p>
          </div>
        )}

        {!isLoading && incident && (
          <>
            {/* Quick Action Toolbar & State Machine Transitions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-glass-border bg-glass-subtle/30 px-6 py-2.5 text-xs">
              {/* Status Action Buttons */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mr-1">
                  Workflow:
                </span>

                {incident.status === 'NEW' && (
                  <>
                    <button
                      onClick={() => handleTransitionStatus('OPEN')}
                      className="rounded-lg bg-[#4A111A]/15 dark:bg-[#4A111A]/20 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30 px-2.5 py-1 font-bold hover:bg-[#4A111A]/30 transition-all shadow-sm active:scale-[0.975] inline-flex items-center justify-center whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25"
                    >
                      Acknowledge / Open
                    </button>
                    <button
                      onClick={() => handleTransitionStatus('INVESTIGATING')}
                      className="rounded-lg bg-[#4A111A]/15 dark:bg-[#4A111A]/20 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30 px-2.5 py-1 font-bold hover:bg-[#4A111A]/30 transition-all shadow-sm active:scale-[0.975] inline-flex items-center justify-center whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25"
                    >
                      Start Investigation
                    </button>
                  </>
                )}

                {incident.status === 'OPEN' && (
                  <>
                    <button
                      onClick={() => handleTransitionStatus('INVESTIGATING')}
                      className="rounded-lg bg-[#4A111A]/15 dark:bg-[#4A111A]/20 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30 px-2.5 py-1 font-bold hover:bg-[#4A111A]/30 transition-all shadow-sm active:scale-[0.975] inline-flex items-center justify-center whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25"
                    >
                      Begin Forensics
                    </button>
                    <button
                      onClick={() => handleTransitionStatus('CONTAINED')}
                      className="rounded-lg bg-[#4A111A]/15 dark:bg-[#4A111A]/20 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30 px-2.5 py-1 font-bold hover:bg-[#4A111A]/30 transition-all shadow-sm active:scale-[0.975] inline-flex items-center justify-center whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25"
                    >
                      Contain Threat
                    </button>
                    <button
                      onClick={() => setStatusPrompt('RESOLVED')}
                      className="rounded-lg bg-[#4A111A]/15 dark:bg-[#4A111A]/20 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30 px-2.5 py-1 font-bold hover:bg-[#4A111A]/30 transition-all shadow-sm active:scale-[0.975] inline-flex items-center justify-center whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25"
                    >
                      Resolve Incident
                    </button>
                  </>
                )}

                {incident.status === 'INVESTIGATING' && (
                  <>
                    <button
                      onClick={() => handleTransitionStatus('CONTAINED')}
                      className="rounded-lg bg-[#4A111A]/15 dark:bg-[#4A111A]/20 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30 px-2.5 py-1 font-bold hover:bg-[#4A111A]/30 transition-all shadow-sm active:scale-[0.975] inline-flex items-center justify-center whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25"
                    >
                      Isolate / Contain
                    </button>
                    <button
                      onClick={() => setStatusPrompt('RESOLVED')}
                      className="rounded-lg bg-[#4A111A]/15 dark:bg-[#4A111A]/20 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30 px-2.5 py-1 font-bold hover:bg-[#4A111A]/30 transition-all shadow-sm active:scale-[0.975] inline-flex items-center justify-center whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25"
                    >
                      Resolve
                    </button>
                    <button
                      onClick={() => setStatusPrompt('CLOSED')}
                      className="glass-interactive rounded-lg border border-glass-border px-2.5 py-1 font-bold text-muted-foreground hover:text-foreground transition-all shadow-sm inline-flex items-center justify-center whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      Close (False Alarm)
                    </button>
                  </>
                )}

                {incident.status === 'CONTAINED' && (
                  <>
                    <button
                      onClick={() => handleTransitionStatus('INVESTIGATING')}
                      className="rounded-lg bg-[#4A111A]/15 dark:bg-[#4A111A]/20 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30 px-2.5 py-1 font-bold hover:bg-[#4A111A]/30 transition-all shadow-sm active:scale-[0.975] inline-flex items-center justify-center whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25"
                    >
                      Resume Analysis
                    </button>
                    <button
                      onClick={() => setStatusPrompt('RESOLVED')}
                      className="rounded-lg bg-[#4A111A]/15 dark:bg-[#4A111A]/20 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30 px-2.5 py-1 font-bold hover:bg-[#4A111A]/30 transition-all shadow-sm active:scale-[0.975] inline-flex items-center justify-center whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25"
                    >
                      Resolve Incident
                    </button>
                  </>
                )}

                {incident.status === 'RESOLVED' && (
                  <>
                    <button
                      onClick={() => setStatusPrompt('CLOSED')}
                      className="glass-interactive rounded-lg border border-glass-border px-2.5 py-1 font-bold text-foreground transition-all shadow-sm inline-flex items-center justify-center whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      Finalize Closure
                    </button>
                    <button
                      onClick={() => setStatusPrompt('REOPEN')}
                      className="rounded-lg bg-[#4A111A]/15 dark:bg-[#4A111A]/20 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30 px-2.5 py-1 font-bold hover:bg-[#4A111A]/30 transition-all shadow-sm inline-flex items-center justify-center gap-1 active:scale-[0.975] whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25"
                    >
                      <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                      Reopen
                    </button>
                  </>
                )}

                {incident.status === 'CLOSED' && (
                  <button
                    onClick={() => setStatusPrompt('REOPEN')}
                    className="rounded-lg bg-[#4A111A]/15 dark:bg-[#4A111A]/20 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30 px-2.5 py-1 font-bold hover:bg-[#4A111A]/30 transition-all shadow-sm inline-flex items-center justify-center gap-1 active:scale-[0.975] whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25"
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                    Reopen Incident
                  </button>
                )}
              </div>

              {/* Assignee Dropdown */}
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-primary" />
                <span className="text-muted-foreground">Assignee:</span>
                <AnimatedSelect
                  value={assignedAnalystId}
                  onChange={(val) => handleAssign(val)}
                  options={[
                    { value: 'unassigned', label: 'Unassigned (Queue)' },
                    ...analysts.map((a) => ({
                      value: a._id,
                      label: a.username,
                    })),
                  ]}
                  aria-label="Assign incident to analyst"
                />
              </div>
            </div>

            {/* Mandatory Closure / Reopen Note Prompt Form */}
            <AnimatePresence>
              {statusPrompt && (
                <motion.div
                  initial={{ opacity: 0, height: 0, y: -6 }}
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden border-b border-glass-border bg-glass-subtle/70 p-4 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between font-semibold text-foreground">
                    <span>
                      {statusPrompt === 'REOPEN'
                        ? 'Reopen Incident Justification'
                        : statusPrompt === 'RESOLVED'
                          ? 'Mandatory Resolution Rationale'
                          : 'Mandatory Incident Closure Rationale'}
                    </span>
                    <button
                      onClick={() => setStatusPrompt(null)}
                      className="inline-flex items-center justify-center p-1 rounded-md text-muted-foreground hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      aria-label="Close status justification prompt"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-muted-foreground text-[11px]">
                    Provide a mandatory root-cause, containment, or reopening justification note to append to the immutable audit trail.
                  </p>
                  <textarea
                    rows={2}
                    required
                    placeholder="Enter detailed justification note..."
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => setStatusPrompt(null)}
                      className="glass-interactive rounded-lg border border-glass-border px-2.5 py-1 text-xs text-foreground active:scale-[0.975] inline-flex items-center justify-center whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => {
                        if (!statusNote.trim()) {
                          setActionError('A justification note is required to proceed.');
                          return;
                        }
                        if (statusPrompt === 'REOPEN') {
                          handleTransitionStatus('INVESTIGATING', statusNote.trim());
                        } else {
                          handleTransitionStatus(statusPrompt, statusNote.trim());
                        }
                      }}
                      disabled={isSubmittingStatus || !statusNote.trim()}
                      className="rounded-lg bg-primary px-3 py-1 text-xs font-bold text-[#FFF0DC] hover:bg-primary/90 disabled:opacity-50 shadow-sm active:scale-[0.975] inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      {isSubmittingStatus ? 'Submitting...' : 'Confirm'}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Tab Navigation with sliding indicator */}
            <div className="flex items-center gap-1 border-b border-border bg-surface px-6 pt-2 text-xs font-medium">
              {[
                { id: 'overview', label: 'Overview & Scope', icon: FileText },
                {
                  id: 'alerts',
                  label: `Associated Alerts (${incident.alert_ids.length})`,
                  icon: Layers,
                },
                {
                  id: 'timeline',
                  label: `Incident Timeline (${incident.timeline.length})`,
                  icon: Clock,
                },
                {
                  id: 'notes',
                  label: `Investigation Notes (${incident.comments.length})`,
                  icon: MessageSquare,
                },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={cn(
                      'relative inline-flex items-center justify-center gap-2 px-4 py-2.5 transition-colors select-none leading-none active:scale-[0.98] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                      isActive
                        ? 'text-foreground font-semibold'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Icon className={cn('h-4 w-4', isActive ? 'text-primary' : 'text-muted-foreground')} />
                    <span>{tab.label}</span>
                    {isActive && (
                      <motion.div
                        layoutId={isReduced ? undefined : 'incident-tab-indicator'}
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                        transition={SPRINGS.tab}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Tab Body Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeTab}
                  variants={getAccessibleVariants(tabPanelVariants, isReduced)}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                >
              {/* TAB 1: OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* Description Box */}
                  <div className="glass-subtle rounded-2xl border border-glass-border p-4 shadow-glass-subtle">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                      Incident Summary &amp; Hypothesis
                    </h3>
                    <p className="text-xs text-foreground leading-relaxed whitespace-pre-wrap">
                      {incident.description}
                    </p>
                  </div>

                  {/* Impact Grid: Endpoints, Users, MITRE */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Affected Endpoints */}
                    <div className="glass-subtle rounded-2xl border border-glass-border p-4 space-y-2 shadow-glass-subtle">
                      <div className="flex items-center justify-between border-b border-glass-border pb-2">
                        <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                          <Server className="h-4 w-4 text-primary" />
                          Affected Endpoints ({incident.affected_endpoints.length})
                        </span>
                      </div>
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {incident.affected_endpoints.length === 0 ? (
                          <p className="text-xs text-muted-foreground italic">None recorded</p>
                        ) : (
                          incident.affected_endpoints.map((ep, idx) => (
                            <div key={idx} className="glass-interactive rounded-xl border border-glass-border/40 p-2 text-xs font-mono">
                              <div className="text-foreground font-semibold">{ep.hostname}</div>
                              <div className="text-[11px] text-muted-foreground">
                                {ep.ip && `IP: ${ep.ip} `}
                                {ep.os && `| OS: ${ep.os}`}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Affected Users */}
                    <div className="glass-subtle rounded-2xl border border-glass-border p-4 space-y-2 shadow-glass-subtle">
                      <div className="flex items-center justify-between border-b border-glass-border pb-2">
                        <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                          <UserIcon className="h-4 w-4 text-severity-high" />
                          Compromised Accounts ({incident.affected_users.length})
                        </span>
                      </div>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto">
                        {incident.affected_users.length === 0 ? (
                          <p className="text-xs text-muted-foreground italic">None recorded</p>
                        ) : (
                          incident.affected_users.map((u, idx) => (
                            <div key={idx} className="glass-interactive flex items-center gap-2 rounded-xl border border-glass-border/40 px-2.5 py-1.5 text-xs font-mono text-foreground">
                              <span className="h-1.5 w-1.5 rounded-full bg-severity-high" />
                              <span>{u}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* MITRE ATT&CK Matrix */}
                    <div className="glass-subtle rounded-2xl border border-glass-border p-4 space-y-2 shadow-glass-subtle">
                      <div className="flex items-center justify-between border-b border-glass-border pb-2">
                        <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                          <Layers className="h-4 w-4 text-primary" />
                          MITRE ATT&amp;CK ({incident.mitre_techniques.length})
                        </span>
                      </div>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto">
                        {incident.mitre_techniques.length === 0 ? (
                          <p className="text-xs text-muted-foreground italic">No tactics mapped</p>
                        ) : (
                          incident.mitre_techniques.map((m, idx) => (
                            <div key={idx} className="glass-interactive rounded-xl border border-glass-border/40 p-2 text-xs">
                              <div className="font-mono text-primary font-semibold">{m.technique_id}</div>
                              <div className="text-[11px] text-foreground">{m.technique_name || m.tactic}</div>
                              <div className="text-[10px] text-muted-foreground">{m.tactic}</div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Threat Intelligence Correlated IOCs */}
                  {alerts.some((a) => a.threat_intel_matches && a.threat_intel_matches.length > 0) && (
                    <div className="glass-subtle rounded-2xl border border-[var(--line)] bg-[#790B13]/5 p-4 space-y-3 shadow-glass-subtle">
                      <div className="flex items-center justify-between border-b border-[var(--line)] pb-2">
                        <span className="text-xs font-semibold text-[#790B13] dark:text-[#FFF0DC] flex items-center gap-1.5">
                          <ShieldAlert className="h-4 w-4" />
                          Threat Intelligence Correlated Observables
                        </span>
                        <span className="text-[10px] font-mono text-muted-foreground">Automated Feed & IOC Matches</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {alerts
                          .flatMap((a) => a.threat_intel_matches || [])
                          .map((ioc: any, idx: number) => (
                            <div
                              key={idx}
                              className="rounded-xl border border-border bg-[var(--card)] p-2.5 text-xs font-mono space-y-1"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-foreground truncate">{ioc.value}</span>
                                <span className="px-1.5 py-0.5 rounded text-[10px] uppercase font-bold text-[#790B13] bg-[#790B13]/15 border border-[var(--line)]">
                                  {ioc.severity}
                                </span>
                              </div>
                              <div className="text-[10px] text-muted-foreground flex justify-between">
                                <span>{ioc.type?.toUpperCase()} &bull; {ioc.classification}</span>
                                <span>{ioc.confidence}% conf</span>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Containment Strategy Box */}
                  <div className="glass-subtle rounded-2xl border border-glass-border p-4 space-y-2 shadow-glass-subtle">
                    <div className="flex items-center justify-between border-b border-glass-border pb-2">
                      <h3 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4 text-[#4A111A] dark:text-[#FFF0DC]" />
                        Threat Containment &amp; Isolation Protocol
                      </h3>
                      <button
                        onClick={handleSaveContainment}
                        disabled={isSavingContainment}
                        className="glass-interactive rounded-xl border border-glass-border px-3 py-1 text-xs text-foreground font-medium hover:text-primary transition-all disabled:opacity-50 inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        {isSavingContainment ? 'Saving...' : 'Save Notes'}
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      placeholder="Specify host isolation status, active firewall blocks, revoked session tokens, and remediation steps taken..."
                      value={containmentNotes}
                      onChange={(e) => setContainmentNotes(e.target.value)}
                      className="glass-input w-full rounded-xl px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 font-mono"
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: ASSOCIATED ALERTS */}
              {activeTab === 'alerts' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-foreground tracking-tight">
                        Correlated Security Detections
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        All detection engine alerts linked to this incident.
                      </p>
                    </div>
                    <button
                      onClick={() => setShowAssociateModal(true)}
                      className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none rounded-xl border border-[var(--line)] bg-primary/20 px-3.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/30 active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                    >
                      <PlusCircle className="h-4 w-4 shrink-0" />
                      <span>Associate More Alerts</span>
                    </button>
                  </div>

                  <div className="glass-subtle rounded-2xl border border-glass-border overflow-hidden shadow-glass-subtle">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="glass-table-header text-muted-foreground font-mono">
                          <th className="px-4 py-2.5">Severity</th>
                          <th className="px-4 py-2.5">Alert Title / ID</th>
                          <th className="px-4 py-2.5">Host / User</th>
                          <th className="px-4 py-2.5">Status</th>
                          <th className="px-4 py-2.5">Triggered</th>
                          <th className="px-4 py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-glass-border/40">
                        {alerts.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-muted-foreground italic">
                              No alerts associated with this incident.
                            </td>
                          </tr>
                        ) : (
                          alerts.map((al) => (
                            <tr key={al.alert_id} className="glass-table-row transition-colors">
                              <td className="px-4 py-3 whitespace-nowrap">
                                <SeverityBadge severity={al.severity} />
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  <div className="font-medium text-foreground line-clamp-1">{al.title}</div>
                                  {al.threat_intel_matches && al.threat_intel_matches.length > 0 && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#790B13]/15 text-[#790B13] border border-[var(--line)] shrink-0">
                                      {al.threat_intel_matches.length} IOC
                                    </span>
                                  )}
                                </div>
                                <div className="font-mono text-[11px] text-primary">{al.alert_id}</div>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">
                                <div className="text-foreground">{al.trigger_summary?.hostname || 'Unknown'}</div>
                                <div className="text-muted-foreground">{al.trigger_summary?.user_name || '—'}</div>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <StatusBadge status={al.status} />
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-muted-foreground">
                                {new Date(al.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-right">
                                <button
                                  onClick={() => handleRemoveAlert(al.alert_id)}
                                  className="inline-flex items-center justify-center p-1 rounded-lg text-muted-foreground hover:text-severity-high hover:bg-severity-high/10 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                  title="Remove from incident"
                                  aria-label="Remove alert from incident"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 3: TIMELINE */}
              {activeTab === 'timeline' && (
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-foreground tracking-tight">
                    Chronological Audit Trail &amp; Investigation Timeline
                  </h3>
                  <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-glass-border">
                    {incident.timeline.map((entry, idx) => (
                      <div key={idx} className="relative">
                        <div className="absolute -left-6 top-1 h-3 w-3 rounded-full border-2 border-foreground/40 bg-background" />
                        <div className="glass-subtle rounded-xl border border-glass-border p-3.5 space-y-1 shadow-glass-subtle">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-foreground">{entry.title}</span>
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {new Date(entry.timestamp).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-xs text-foreground/90 whitespace-pre-wrap">
                            {entry.description}
                          </p>
                          <div className="text-[10px] text-muted-foreground font-mono">
                            Actor: <span className="text-primary">{entry.author}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: INVESTIGATION NOTES & COMMENTS */}
              {activeTab === 'notes' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-foreground tracking-tight">
                      Analyst Investigation Notes &amp; Hypotheses
                    </h3>
                  </div>

                  {/* Comment stream */}
                  <div className="space-y-3">
                    {incident.comments.length === 0 ? (
                      <div className="glass-subtle rounded-2xl border border-glass-border p-8 text-center text-xs text-muted-foreground italic">
                        No investigation notes added yet. Document evidence, artifact hashes, and containment notes below.
                      </div>
                    ) : (
                      incident.comments.map((c, idx) => (
                        <div key={idx} className="glass-subtle rounded-xl border border-glass-border p-3.5 space-y-1.5 shadow-glass-subtle">
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2">
                              <UserIcon className="h-3.5 w-3.5 text-primary" />
                              <span className="font-semibold text-foreground">{c.author}</span>
                            </div>
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {new Date(c.created_at).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-xs text-foreground leading-relaxed whitespace-pre-wrap font-sans">
                            {c.content}
                          </p>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Add note form */}
                  <form onSubmit={handleAddComment} className="glass-subtle rounded-2xl border border-glass-border p-4 space-y-3 shadow-glass-subtle">
                    <label className="block text-xs font-medium text-foreground">
                      Add Investigation Finding / Forensic Note:
                    </label>
                    <textarea
                      rows={3}
                      required
                      placeholder="Document IP addresses, suspicious parent-child process chains, payload hashes, or next containment actions..."
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      className="glass-input w-full rounded-xl px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground/30 leading-relaxed"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={isSubmittingComment || !newComment.trim()}
                        className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none rounded-xl border border-[var(--line)] bg-primary/20 px-4 py-1.5 text-xs font-semibold text-primary hover:bg-primary/30 active:scale-[0.975] transition-all disabled:opacity-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                      >
                        <Send className="h-3.5 w-3.5 shrink-0" />
                        <span>{isSubmittingComment ? 'Posting...' : 'Post Finding'}</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}
                </motion.div>
              </AnimatePresence>
            </div>
          </>
        )}

        {/* Association Modal */}
        <AnimatePresence>
          {showAssociateModal && incident && (
            <AssociateAlertsModal
              incident={incident}
              onClose={() => setShowAssociateModal(false)}
              onSuccess={(updated) => {
                setIncident(updated);
                loadIncident();
                if (onIncidentUpdated) onIncidentUpdated(updated);
              }}
            />
          )}
        </AnimatePresence>

        {/* Digital Forensics Workspace Modal */}
        <AnimatePresence>
          {showForensicsModal && (
            <InvestigationWorkspaceModal
              incidentId={incident?.incident_id || incidentId}
              onClose={() => {
                setShowForensicsModal(false);
                loadIncident();
              }}
            />
          )}
        </AnimatePresence>

        <ConfirmActionModal
          isOpen={Boolean(confirmRemoveAlertId)}
          title="Remove alert from incident"
          description={`Remove alert ${confirmRemoveAlertId || ''} from incident ${incident?.incident_id || ''}? The alert itself will remain in the alert queue.`}
          confirmLabel="Remove Alert"
          variant="warning"
          isLoading={isRemovingAlert}
          onConfirm={executeRemoveAlert}
          onCancel={() => setConfirmRemoveAlertId(null)}
        />
      </motion.div>
    </motion.div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
