import React, { useState, useEffect } from 'react';
import {
  X,
  Shield,
  Clock,
  Server,
  User as UserIcon,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  CheckCircle2,
  AlertTriangle,
  PlayCircle,
  XCircle,
  RotateCcw,
  UserCheck,
  ShieldAlert,
} from 'lucide-react';
import { IAlert, IAnalyst } from '../../types/alert';
import { SeverityBadge } from './SeverityBadge';
import { StatusBadge } from './StatusBadge';
import { CreateIncidentModal } from '../incidents/CreateIncidentModal';
import { getAlertDetails, updateAlertStatus, assignAlert, getAnalysts } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { cn } from '../../lib/utils';

interface AlertDetailsModalProps {
  alertId: string;
  onClose: () => void;
  onAlertUpdated?: (updated: IAlert) => void;
  onSelectAlert?: (newAlertId: string) => void;
}

export const AlertDetailsModal: React.FC<AlertDetailsModalProps> = ({
  alertId,
  onClose,
  onAlertUpdated,
  onSelectAlert,
}) => {
  const { authFetch } = useAuth();
  const [alert, setAlert] = useState<IAlert | null>(null);
  const [relatedAlerts, setRelatedAlerts] = useState<Partial<IAlert>[]>([]);
  const [analysts, setAnalysts] = useState<IAnalyst[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Tabs
  const [activeTab, setActiveTab] = useState<'evidence' | 'timeline' | 'related'>('evidence');
  const [expandedEvidence, setExpandedEvidence] = useState<Record<string, boolean>>({});
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Action prompts
  const [promptAction, setPromptAction] = useState<'RESOLVED' | 'CLOSED_FALSE_POSITIVE' | null>(null);
  const [actionNote, setActionNote] = useState<string>('');
  const [isSubmittingAction, setIsSubmittingAction] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showCreateIncident, setShowCreateIncident] = useState<boolean>(false);

  // Load details
  useEffect(() => {
    let mounted = true;
    (async () => {
      setIsLoading(true);
      setError(null);
      try {
        const [details, analystsList] = await Promise.all([
          getAlertDetails(authFetch, alertId),
          getAnalysts(authFetch),
        ]);
        if (mounted) {
          setAlert(details.alert);
          setRelatedAlerts(details.related_alerts);
          setAnalysts(analystsList);
          // Auto-expand first evidence item
          if (details.alert.evidence?.length > 0) {
            setExpandedEvidence({ [details.alert.evidence[0].event_uuid]: true });
          }
        }
      } catch (err: any) {
        if (mounted) {
          setError(err.message || 'Failed to load alert details');
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [alertId, authFetch]);

  // Handle ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const handleStatusChange = async (newStatus: string, note?: string) => {
    if (!alert) return;
    setIsSubmittingAction(true);
    setActionError(null);
    try {
      const updated = await updateAlertStatus(authFetch, alert.alert_id, newStatus, note);
      setAlert(updated);
      setPromptAction(null);
      setActionNote('');
      if (onAlertUpdated) onAlertUpdated(updated);
    } catch (err: any) {
      setActionError(err.message || 'Status transition failed');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleAssignAnalyst = async (analystId: string) => {
    if (!alert) return;
    try {
      const targetId = analystId === 'unassigned' ? null : analystId;
      const updated = await assignAlert(authFetch, alert.alert_id, targetId);
      setAlert(updated);
      if (onAlertUpdated) onAlertUpdated(updated);
    } catch (err: any) {
      setActionError(err.message || 'Failed to update assignment');
    }
  };

  const toggleEvidence = (uuid: string) => {
    setExpandedEvidence((prev) => ({ ...prev, [uuid]: !prev[uuid] }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xl p-4 sm:p-6 overflow-y-auto animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="relative flex flex-col w-full max-w-4xl max-h-[90vh] glass-prominent glass-specular rounded-2xl border border-black/[0.1] dark:border-white/[0.15] shadow-glass-prominent overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Loading state */}
        {isLoading && (
          <div className="flex flex-col items-center justify-center p-16 space-y-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 dark:border-blue-400 border-t-transparent" />
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 font-semibold">Loading investigation workspace...</span>
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="p-8 text-center space-y-4">
            <AlertTriangle className="h-10 w-10 text-rose-600 dark:text-rose-400 mx-auto" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Failed to Load Alert</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono font-medium">{error}</p>
            <button
              onClick={onClose}
              className="rounded-xl px-4 py-1.5 text-xs font-bold border border-black/[0.1] dark:border-white/[0.1] bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] text-slate-800 dark:text-white"
            >
              Close
            </button>
          </div>
        )}

        {alert && (
          <>
            {/* Modal Header */}
            <div className="flex flex-col border-b border-black/[0.08] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.02] p-4 sm:p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <SeverityBadge severity={alert.severity} size="md" />
                    <StatusBadge status={alert.status} size="md" />
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400 font-semibold">
                      ID: <span className="text-slate-900 dark:text-slate-100 font-bold">{alert.alert_id}</span>
                    </span>
                    <button
                      onClick={() => copyToClipboard(alert.alert_id, 'alert_id')}
                      title="Copy Alert ID"
                      className="text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                    >
                      {copiedText === 'alert_id' ? <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    </button>
                  </div>
                  <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                    {alert.title}
                  </h1>
                  <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                    Rule:{' '}
                    <span className="font-mono text-blue-600 dark:text-blue-400 font-bold">{alert.rule_id}</span>{' '}
                    &bull; Confidence:{' '}
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">{alert.confidence}%</span>
                  </p>
                </div>

                <button
                  onClick={onClose}
                  className="rounded-full p-1.5 text-slate-500 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-all active:scale-[0.98]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Action Bar */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-glass-border pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  {/* Acknowledge */}
                  {alert.status === 'NEW' && (
                    <button
                      onClick={() => handleStatusChange('ACKNOWLEDGED')}
                      className="rounded-full flex items-center gap-1.5 border border-amber-500/40 bg-amber-500/15 backdrop-blur-md px-3.5 py-1 text-xs font-bold text-amber-600 dark:text-amber-300 hover:bg-amber-500/25 transition-all shadow-sm active:scale-[0.98]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Acknowledge
                    </button>
                  )}

                  {/* Start Investigation */}
                  {(alert.status === 'NEW' || alert.status === 'ACKNOWLEDGED') && (
                    <button
                      onClick={() => handleStatusChange('UNDER_INVESTIGATION')}
                      className="rounded-full flex items-center gap-1.5 border border-purple-500/40 bg-purple-500/15 backdrop-blur-md px-3.5 py-1 text-xs font-bold text-purple-600 dark:text-purple-300 hover:bg-purple-500/25 transition-all shadow-sm active:scale-[0.98]"
                    >
                      <PlayCircle className="h-3.5 w-3.5" />
                      Investigate
                    </button>
                  )}

                  {/* Resolve */}
                  {alert.status !== 'RESOLVED' && alert.status !== 'CLOSED_FALSE_POSITIVE' && (
                    <button
                      onClick={() => {
                        setPromptAction('RESOLVED');
                        setActionNote('');
                        setActionError(null);
                      }}
                      className="rounded-full flex items-center gap-1.5 border border-emerald-500/40 bg-emerald-500/15 backdrop-blur-md px-3.5 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/25 transition-all shadow-sm active:scale-[0.98]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Resolve Alert
                    </button>
                  )}

                  {/* False Positive */}
                  {alert.status !== 'CLOSED_FALSE_POSITIVE' && (
                    <button
                      onClick={() => {
                        setPromptAction('CLOSED_FALSE_POSITIVE');
                        setActionNote('');
                        setActionError(null);
                      }}
                      className="glass-pill flex items-center gap-1.5 px-3.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-all shadow-sm active:scale-[0.98]"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      False Positive
                    </button>
                  )}

                  {/* Re-open */}
                  {(alert.status === 'RESOLVED' || alert.status === 'CLOSED_FALSE_POSITIVE') && (
                    <button
                      onClick={() => handleStatusChange('UNDER_INVESTIGATION')}
                      className="glass-pill flex items-center gap-1.5 px-3.5 py-1 text-xs font-medium text-foreground hover:border-glass-highlight transition-all shadow-sm active:scale-[0.98]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Re-open
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Analyst Assignment Dropdown */}
                  <div className="flex items-center gap-1.5">
                    <UserCheck className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">Assigned:</span>
                    <select
                      value={
                        alert.assigned_to && typeof alert.assigned_to === 'object'
                          ? alert.assigned_to._id
                          : (alert.assigned_to as string) || 'unassigned'
                      }
                      onChange={(e) => handleAssignAnalyst(e.target.value)}
                      className="glass-input rounded-lg border border-glass-border bg-glass-subtle px-2.5 py-1 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    >
                      <option value="unassigned" className="bg-surface text-foreground">Unassigned</option>
                      {analysts.map((analyst) => (
                        <option key={analyst._id} value={analyst._id} className="bg-surface text-foreground">
                          {analyst.username} ({analyst.profile?.first_name || 'Analyst'})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Create Incident Button */}
                  <button
                    onClick={() => setShowCreateIncident(true)}
                    className="flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/20 backdrop-blur-md px-3 py-1 text-xs font-semibold text-primary hover:bg-primary/30 shadow-glass-glow-primary transition-all"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>Escalate to Incident</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Prompt Dialog for Closure / False Positive Rationale */}
            {promptAction && (
              <div className="border-b border-glass-border bg-amber-500/10 backdrop-blur-md p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                    {promptAction === 'CLOSED_FALSE_POSITIVE'
                      ? 'False Positive Rationale Required'
                      : 'Resolution Rationale Required'}
                  </span>
                  <button
                    onClick={() => setPromptAction(null)}
                    className="text-muted-foreground hover:text-foreground text-xs"
                  >
                    Cancel
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {promptAction === 'CLOSED_FALSE_POSITIVE'
                    ? 'Explain why this alert was deemed benign or expected system behavior.'
                    : 'Document remediation actions taken and verification steps.'}
                </p>
                <textarea
                  rows={2}
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder="Enter detailed rationale..."
                  className="w-full glass-input rounded-lg border border-glass-border bg-glass-subtle p-2 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
                {actionError && <p className="text-[11px] text-severity-critical">{actionError}</p>}
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setPromptAction(null)}
                    className="rounded-lg px-2.5 py-1 text-xs border border-glass-border bg-glass-subtle hover:bg-glass-interactive text-muted-foreground hover:text-foreground"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleStatusChange(promptAction, actionNote)}
                    disabled={isSubmittingAction || !actionNote.trim()}
                    className="rounded-lg px-3 py-1 text-xs font-bold bg-primary text-white hover:bg-primary/90 disabled:opacity-50 shadow-sm"
                  >
                    {isSubmittingAction ? 'Submitting...' : 'Confirm Decision'}
                  </button>
                </div>
              </div>
            )}

            {/* Metadata Overview Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 sm:p-5 border-b border-glass-border bg-glass-subtle/30 text-xs font-mono">
              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground uppercase flex items-center gap-1">
                  <Server className="h-3 w-3" /> Endpoint
                </span>
                <span className="font-semibold text-foreground block truncate">
                  {alert.trigger_summary?.hostname || 'Unknown'}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  IP: {alert.trigger_summary?.source_ip || 'N/A'}
                </span>
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground uppercase flex items-center gap-1">
                  <UserIcon className="h-3 w-3" /> Account
                </span>
                <span className="font-semibold text-foreground block truncate">
                  {alert.trigger_summary?.user_name || 'SYSTEM'}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Process: {alert.trigger_summary?.process_name || 'N/A'}
                </span>
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground uppercase flex items-center gap-1">
                  <Clock className="h-3 w-3" /> Timestamp
                </span>
                <span className="text-foreground block">
                  {new Date(alert.created_at).toLocaleString()}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Updated: {new Date(alert.updated_at).toLocaleTimeString()}
                </span>
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] text-muted-foreground uppercase flex items-center gap-1">
                  <Shield className="h-3 w-3" /> MITRE ATT&CK
                </span>
                {alert.mitre_mappings?.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {alert.mitre_mappings.map((m, idx) => (
                      <a
                        key={idx}
                        href={`https://attack.mitre.org/techniques/${m.technique_id.replace('.', '/')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 text-primary hover:underline"
                      >
                        <span>{m.technique_id}</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    ))}
                  </div>
                ) : (
                  <span className="text-muted-foreground">N/A</span>
                )}
              </div>
            </div>

            {/* Tab Navigation */}
            <div className="flex items-center border-b border-glass-border bg-glass-subtle/40 px-4">
              <button
                onClick={() => setActiveTab('evidence')}
                className={cn(
                  'px-3 py-2.5 text-xs font-medium border-b-2 transition-all',
                  activeTab === 'evidence'
                    ? 'border-primary text-primary font-semibold'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                Supporting Evidence ({alert.evidence?.length || 0})
              </button>
              <button
                onClick={() => setActiveTab('timeline')}
                className={cn(
                  'px-3 py-2.5 text-xs font-medium border-b-2 transition-all',
                  activeTab === 'timeline'
                    ? 'border-primary text-primary font-semibold'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                Investigation Timeline ({alert.triage_history?.length || 0})
              </button>
              <button
                onClick={() => setActiveTab('related')}
                className={cn(
                  'px-3 py-2.5 text-xs font-medium border-b-2 transition-all',
                  activeTab === 'related'
                    ? 'border-primary text-primary font-semibold'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                Related Alerts ({relatedAlerts.length})
              </button>
            </div>

            {/* Tab Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {/* TAB 1: Evidence */}
              {activeTab === 'evidence' && (
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    Telemetry events ingested and evaluated by the detection rule engine matching trigger conditions:
                  </p>

                  {alert.evidence?.length === 0 ? (
                    <div className="p-8 text-center text-xs text-muted-foreground font-mono">
                      No discrete event records attached.
                    </div>
                  ) : (
                    alert.evidence.map((item, idx) => {
                      const isExpanded = !!expandedEvidence[item.event_uuid];
                      return (
                        <div
                          key={item.event_uuid || idx}
                          className="glass-subtle rounded-xl border border-glass-border overflow-hidden text-xs transition-all hover:border-glass-border-highlight"
                        >
                          <div
                            onClick={() => toggleEvidence(item.event_uuid)}
                            className="flex items-center justify-between p-3 cursor-pointer hover:bg-glass-interactive transition-colors select-none"
                          >
                            <div className="flex items-center gap-2">
                              {isExpanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                              <span className="rounded bg-background/60 border border-glass-border/40 px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                                Event {item.event_code}
                              </span>
                              <span className="font-semibold text-foreground">{item.action}</span>
                              <span className="text-muted-foreground truncate hidden sm:inline">
                                &bull; {item.description}
                              </span>
                            </div>
                            <span className="text-[11px] font-mono text-muted-foreground">
                              {new Date(item.timestamp).toLocaleTimeString()}
                            </span>
                          </div>

                          {isExpanded && (
                            <div className="border-t border-glass-border bg-background/40 p-3 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] uppercase font-mono text-muted-foreground">
                                  Raw Event Payload (CES 1.0.0)
                                </span>
                                <button
                                  onClick={() => copyToClipboard(JSON.stringify(item.data || item, null, 2), item.event_uuid)}
                                  className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                                >
                                  {copiedText === item.event_uuid ? <Check className="h-3 w-3 text-status-online" /> : <Copy className="h-3 w-3" />}
                                  <span>{copiedText === item.event_uuid ? 'Copied' : 'Copy JSON'}</span>
                                </button>
                              </div>
                              <pre className="max-h-60 overflow-x-auto rounded-xl glass-solid-backing p-3 font-mono text-[11px] text-foreground leading-relaxed">
                                {JSON.stringify(item.data && Object.keys(item.data).length > 0 ? item.data : item, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* TAB 2: Timeline */}
              {activeTab === 'timeline' && (
                <div className="space-y-4">
                  <p className="text-xs text-muted-foreground">
                    Chronological audit record of analyst decisions, triage transitions, and status mutations:
                  </p>

                  <div className="relative border-l border-glass-border pl-4 space-y-5 ml-2">
                    {/* Creation step */}
                    <div className="relative">
                      <div className="absolute -left-[21px] top-0.5 h-2.5 w-2.5 rounded-full bg-primary shadow-glass-glow-primary" />
                      <div className="text-xs">
                        <span className="font-semibold text-foreground">Alert Synthesized by Detection Engine</span>
                        <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                          {new Date(alert.created_at).toLocaleString()} &bull; Initial state: <span className="text-primary font-medium">NEW</span>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1">
                          {alert.trigger_summary?.details || 'Detection rule matched incoming telemetry stream.'}
                        </p>
                      </div>
                    </div>

                    {/* Subsequent Triage steps */}
                    {alert.triage_history?.map((step, idx) => (
                      <div key={idx} className="relative">
                        <div className="absolute -left-[21px] top-0.5 h-2.5 w-2.5 rounded-full bg-glass-border-highlight" />
                        <div className="text-xs">
                          <span className="font-semibold text-foreground">
                            {step.action.replace(/_/g, ' ')}
                          </span>
                          <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                            By: <span className="text-foreground">{step.author}</span> &bull; {new Date(step.timestamp).toLocaleString()}
                          </div>
                          {step.notes && (
                            <div className="mt-1.5 rounded-lg border border-glass-border bg-glass-subtle/50 p-2 font-mono text-[11px] text-foreground">
                              {step.notes}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 3: Related Alerts */}
              {activeTab === 'related' && (
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    Co-occurring alerts matching host <span className="font-mono text-foreground">{alert.trigger_summary?.hostname}</span> or user within temporal proximity:
                  </p>

                  {relatedAlerts.length === 0 ? (
                    <div className="p-8 text-center text-xs text-muted-foreground font-mono">
                      No related alerts detected for this host or user in this timeframe.
                    </div>
                  ) : (
                    relatedAlerts.map((rel) => (
                      <div
                        key={rel.alert_id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-xl border border-glass-border bg-glass-subtle hover:bg-glass-interactive transition-all gap-2"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <SeverityBadge severity={rel.severity || 'LOW'} />
                            <StatusBadge status={rel.status || 'NEW'} />
                            <span className="text-xs font-medium text-foreground">{rel.title}</span>
                          </div>
                          <span className="text-[11px] font-mono text-muted-foreground">
                            ID: {rel.alert_id} &bull; {new Date(rel.created_at || '').toLocaleString()}
                          </span>
                        </div>
                        {onSelectAlert && rel.alert_id && (
                          <button
                            onClick={() => onSelectAlert(rel.alert_id!)}
                            className="glass-interactive rounded-lg border border-glass-border px-2.5 py-1 text-xs font-medium text-foreground hover:text-primary transition-all"
                          >
                            Investigate
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-glass-border bg-glass-subtle/40 p-3 px-5">
              <span className="text-[11px] font-mono text-muted-foreground">
                Fingerprint: <span className="text-foreground">{alert.suppression_fingerprint?.slice(0, 16)}...</span>
              </span>
              <button
                onClick={onClose}
                className="glass-interactive rounded-lg border border-glass-border px-4 py-1.5 text-xs font-medium text-foreground hover:bg-glass-interactive transition-all"
              >
                Close
              </button>
            </div>
          </>
        )}
      </div>

      {showCreateIncident && alert && (
        <CreateIncidentModal
          onClose={() => setShowCreateIncident(false)}
          initialAlertIds={[alert.alert_id]}
          initialTitle={alert.title}
          initialSeverity={alert.severity as any}
          onSuccess={(_created) => {
            setShowCreateIncident(false);
            window.alert('Incident successfully created and linked to this alert.');
          }}
        />
      )}
    </div>
  );
};
