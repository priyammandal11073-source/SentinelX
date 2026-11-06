import React, { useState, useEffect, useCallback } from 'react';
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
} from 'lucide-react';
import { IIncident, IncidentStatus } from '../../types/incident';
import { IAlert, IAnalyst } from '../../types/alert';
import { IncidentSeverityBadge } from './IncidentSeverityBadge';
import { IncidentStatusBadge } from './IncidentStatusBadge';
import { IncidentPriorityBadge } from './IncidentPriorityBadge';
import { SeverityBadge } from '../alerts/SeverityBadge';
import { StatusBadge } from '../alerts/StatusBadge';
import { AssociateAlertsModal } from './AssociateAlertsModal';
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
    } catch (err: any) {
      setActionError(err.message || 'Failed to update incident status');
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
    } catch (err: any) {
      setActionError(err.message || 'Failed to update assignment');
    }
  };

  // Handle removing alert
  const handleRemoveAlert = async (alertId: string) => {
    if (!incident) return;
    if (!window.confirm(`Remove alert ${alertId} from this incident?`)) return;
    try {
      const updated = await removeAlertFromIncident(authFetch, incident.incident_id, alertId);
      setIncident(updated);
      setAlerts((prev) => prev.filter((a) => a.alert_id !== alertId));
      if (onIncidentUpdated) onIncidentUpdated(updated);
    } catch (err: any) {
      setActionError(err.message || 'Failed to remove alert');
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
    } catch (err: any) {
      setActionError(err.message || 'Failed to post comment');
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
    } catch (err: any) {
      setActionError(err.message || 'Failed to save containment notes');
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl rounded-lg border border-border bg-surface shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border bg-surface-elevated/40 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded p-2 bg-severity-critical/15 text-severity-critical border border-severity-critical/30 shrink-0">
              <ShieldAlert className="h-6 w-6" />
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
              <h1 className="text-base font-semibold text-foreground mt-0.5 line-clamp-1">
                {incident?.title || 'Loading Incident...'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="rounded p-1.5 text-muted-foreground hover:bg-surface-elevated hover:text-foreground transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Global Error Notice */}
        {(actionError || error) && (
          <div className="mx-6 mt-3 rounded-md border border-severity-high/30 bg-severity-high/10 p-2.5 text-xs text-severity-high flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{actionError || error}</span>
            </div>
            <button
              onClick={() => {
                setActionError(null);
                setError(null);
              }}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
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
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-6 py-2.5 text-xs">
              {/* Status Action Buttons */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mr-1">
                  Workflow:
                </span>

                {incident.status === 'NEW' && (
                  <>
                    <button
                      onClick={() => handleTransitionStatus('OPEN')}
                      className="rounded bg-sky-600/20 text-sky-400 border border-sky-500/30 px-2.5 py-1 font-medium hover:bg-sky-600/30 transition-colors"
                    >
                      Acknowledge / Open
                    </button>
                    <button
                      onClick={() => handleTransitionStatus('INVESTIGATING')}
                      className="rounded bg-amber-600/20 text-amber-400 border border-amber-500/30 px-2.5 py-1 font-medium hover:bg-amber-600/30 transition-colors"
                    >
                      Start Investigation
                    </button>
                  </>
                )}

                {incident.status === 'OPEN' && (
                  <>
                    <button
                      onClick={() => handleTransitionStatus('INVESTIGATING')}
                      className="rounded bg-amber-600/20 text-amber-400 border border-amber-500/30 px-2.5 py-1 font-medium hover:bg-amber-600/30 transition-colors"
                    >
                      Begin Forensics
                    </button>
                    <button
                      onClick={() => handleTransitionStatus('CONTAINED')}
                      className="rounded bg-purple-600/20 text-purple-400 border border-purple-500/30 px-2.5 py-1 font-medium hover:bg-purple-600/30 transition-colors"
                    >
                      Contain Threat
                    </button>
                    <button
                      onClick={() => setStatusPrompt('RESOLVED')}
                      className="rounded bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 px-2.5 py-1 font-medium hover:bg-emerald-600/30 transition-colors"
                    >
                      Resolve Incident
                    </button>
                  </>
                )}

                {incident.status === 'INVESTIGATING' && (
                  <>
                    <button
                      onClick={() => handleTransitionStatus('CONTAINED')}
                      className="rounded bg-purple-600/20 text-purple-400 border border-purple-500/30 px-2.5 py-1 font-medium hover:bg-purple-600/30 transition-colors"
                    >
                      Isolate / Contain
                    </button>
                    <button
                      onClick={() => setStatusPrompt('RESOLVED')}
                      className="rounded bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 px-2.5 py-1 font-medium hover:bg-emerald-600/30 transition-colors"
                    >
                      Resolve
                    </button>
                    <button
                      onClick={() => setStatusPrompt('CLOSED')}
                      className="rounded border border-border bg-surface-elevated px-2.5 py-1 font-medium text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Close (False Alarm)
                    </button>
                  </>
                )}

                {incident.status === 'CONTAINED' && (
                  <>
                    <button
                      onClick={() => handleTransitionStatus('INVESTIGATING')}
                      className="rounded bg-amber-600/20 text-amber-400 border border-amber-500/30 px-2.5 py-1 font-medium hover:bg-amber-600/30 transition-colors"
                    >
                      Resume Analysis
                    </button>
                    <button
                      onClick={() => setStatusPrompt('RESOLVED')}
                      className="rounded bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 px-2.5 py-1 font-medium hover:bg-emerald-600/30 transition-colors"
                    >
                      Resolve Incident
                    </button>
                  </>
                )}

                {incident.status === 'RESOLVED' && (
                  <>
                    <button
                      onClick={() => setStatusPrompt('CLOSED')}
                      className="rounded bg-surface-elevated border border-border px-2.5 py-1 font-medium text-foreground hover:bg-muted transition-colors"
                    >
                      Finalize Closure
                    </button>
                    <button
                      onClick={() => setStatusPrompt('REOPEN')}
                      className="rounded bg-amber-600/20 text-amber-400 border border-amber-500/30 px-2.5 py-1 font-medium hover:bg-amber-600/30 transition-colors flex items-center gap-1"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reopen
                    </button>
                  </>
                )}

                {incident.status === 'CLOSED' && (
                  <button
                    onClick={() => setStatusPrompt('REOPEN')}
                    className="rounded bg-amber-600/20 text-amber-400 border border-amber-500/30 px-2.5 py-1 font-medium hover:bg-amber-600/30 transition-colors flex items-center gap-1"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reopen Incident
                  </button>
                )}
              </div>

              {/* Assignee Dropdown */}
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-primary" />
                <span className="text-muted-foreground">Assignee:</span>
                <select
                  value={assignedAnalystId}
                  onChange={(e) => handleAssign(e.target.value)}
                  className="rounded border border-border bg-surface-elevated px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary max-w-[170px]"
                >
                  <option value="unassigned">Unassigned (Queue)</option>
                  {analysts.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.username}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Mandatory Closure / Reopen Note Prompt Form */}
            {statusPrompt && (
              <div className="border-b border-border bg-surface-elevated/80 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between font-semibold text-foreground">
                  <span>
                    {statusPrompt === 'REOPEN'
                      ? 'Reopen Incident Justification'
                      : statusPrompt === 'RESOLVED'
                      ? 'Mandatory Resolution Rationale'
                      : 'Mandatory Incident Closure Rationale'}
                  </span>
                  <button onClick={() => setStatusPrompt(null)} className="text-muted-foreground hover:text-foreground">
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
                  className="w-full rounded border border-border bg-surface px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setStatusPrompt(null)}
                    className="rounded border border-border bg-surface px-2.5 py-1 text-xs text-foreground"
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
                    className="rounded bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    {isSubmittingStatus ? 'Submitting...' : 'Confirm'}
                  </button>
                </div>
              </div>
            )}

            {/* Tab Navigation */}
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
                      'flex items-center gap-2 border-b-2 px-4 py-2.5 transition-colors',
                      isActive
                        ? 'border-primary text-foreground'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Body Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* TAB 1: OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* Description Box */}
                  <div className="rounded-lg border border-border bg-surface p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                      Incident Summary & Hypothesis
                    </h3>
                    <p className="text-xs text-foreground leading-relaxed whitespace-pre-wrap">
                      {incident.description}
                    </p>
                  </div>

                  {/* Impact Grid: Endpoints, Users, MITRE */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Affected Endpoints */}
                    <div className="rounded-lg border border-border bg-surface p-4 space-y-2">
                      <div className="flex items-center justify-between border-b border-border pb-2">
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
                            <div key={idx} className="rounded bg-surface-elevated p-2 text-xs font-mono">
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
                    <div className="rounded-lg border border-border bg-surface p-4 space-y-2">
                      <div className="flex items-center justify-between border-b border-border pb-2">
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
                            <div key={idx} className="flex items-center gap-2 rounded bg-surface-elevated px-2.5 py-1.5 text-xs font-mono text-foreground">
                              <span className="h-1.5 w-1.5 rounded-full bg-severity-high" />
                              <span>{u}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* MITRE ATT&CK Matrix */}
                    <div className="rounded-lg border border-border bg-surface p-4 space-y-2">
                      <div className="flex items-center justify-between border-b border-border pb-2">
                        <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                          <Layers className="h-4 w-4 text-primary" />
                          MITRE ATT&CK ({incident.mitre_techniques.length})
                        </span>
                      </div>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto">
                        {incident.mitre_techniques.length === 0 ? (
                          <p className="text-xs text-muted-foreground italic">No tactics mapped</p>
                        ) : (
                          incident.mitre_techniques.map((m, idx) => (
                            <div key={idx} className="rounded bg-surface-elevated p-2 text-xs">
                              <div className="font-mono text-primary font-semibold">{m.technique_id}</div>
                              <div className="text-[11px] text-foreground">{m.technique_name || m.tactic}</div>
                              <div className="text-[10px] text-muted-foreground">{m.tactic}</div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Containment Strategy Box */}
                  <div className="rounded-lg border border-border bg-surface p-4 space-y-2">
                    <div className="flex items-center justify-between border-b border-border pb-2">
                      <h3 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4 text-purple-400" />
                        Threat Containment & Isolation Protocol
                      </h3>
                      <button
                        onClick={handleSaveContainment}
                        disabled={isSavingContainment}
                        className="rounded border border-border bg-surface-elevated px-2.5 py-1 text-xs text-foreground hover:bg-muted font-medium transition-colors disabled:opacity-50"
                      >
                        {isSavingContainment ? 'Saving...' : 'Save Notes'}
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      placeholder="Specify host isolation status, active firewall blocks, revoked session tokens, and remediation steps taken..."
                      value={containmentNotes}
                      onChange={(e) => setContainmentNotes(e.target.value)}
                      className="w-full rounded border border-border bg-surface-elevated px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: ASSOCIATED ALERTS */}
              {activeTab === 'alerts' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">
                        Correlated Security Detections
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        All detection engine alerts linked to this incident.
                      </p>
                    </div>
                    <button
                      onClick={() => setShowAssociateModal(true)}
                      className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm"
                    >
                      <PlusCircle className="h-4 w-4" />
                      <span>Associate More Alerts</span>
                    </button>
                  </div>

                  <div className="rounded-lg border border-border bg-surface overflow-hidden">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-border bg-surface-elevated text-muted-foreground font-mono">
                          <th className="px-4 py-2.5">Severity</th>
                          <th className="px-4 py-2.5">Alert Title / ID</th>
                          <th className="px-4 py-2.5">Host / User</th>
                          <th className="px-4 py-2.5">Status</th>
                          <th className="px-4 py-2.5">Triggered</th>
                          <th className="px-4 py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {alerts.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-muted-foreground italic">
                              No alerts associated with this incident.
                            </td>
                          </tr>
                        ) : (
                          alerts.map((al) => (
                            <tr key={al.alert_id} className="hover:bg-surface-elevated/50 transition-colors">
                              <td className="px-4 py-3 whitespace-nowrap">
                                <SeverityBadge severity={al.severity} />
                              </td>
                              <td className="px-4 py-3">
                                <div className="font-medium text-foreground line-clamp-1">{al.title}</div>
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
                                  className="text-muted-foreground hover:text-severity-high transition-colors p-1"
                                  title="Remove from incident"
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
                  <h3 className="text-sm font-semibold text-foreground">
                    Chronological Audit Trail & Investigation Timeline
                  </h3>
                  <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
                    {incident.timeline.map((entry, idx) => (
                      <div key={idx} className="relative">
                        <div className="absolute -left-6 top-1 h-3 w-3 rounded-full border-2 border-primary bg-background" />
                        <div className="rounded-lg border border-border bg-surface p-3 space-y-1">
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
                    <h3 className="text-sm font-semibold text-foreground">
                      Analyst Investigation Notes & Hypotheses
                    </h3>
                  </div>

                  {/* Comment stream */}
                  <div className="space-y-3">
                    {incident.comments.length === 0 ? (
                      <div className="rounded-lg border border-border bg-surface p-8 text-center text-xs text-muted-foreground italic">
                        No investigation notes added yet. Document evidence, artifact hashes, and containment notes below.
                      </div>
                    ) : (
                      incident.comments.map((c, idx) => (
                        <div key={idx} className="rounded-lg border border-border bg-surface p-3.5 space-y-1.5">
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
                  <form onSubmit={handleAddComment} className="rounded-lg border border-border bg-surface p-4 space-y-2">
                    <label className="block text-xs font-medium text-foreground">
                      Add Investigation Finding / Forensic Note:
                    </label>
                    <textarea
                      rows={3}
                      required
                      placeholder="Document IP addresses, suspicious parent-child process chains, payload hashes, or next containment actions..."
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      className="w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={isSubmittingComment || !newComment.trim()}
                        className="flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>{isSubmittingComment ? 'Posting...' : 'Post Finding'}</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </>
        )}

        {/* Association Modal */}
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
      </div>
    </div>
  );
};
