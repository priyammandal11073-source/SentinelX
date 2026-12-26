import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Shield,
  Clock,
  Server,
  User as UserIcon,
  ExternalLink,
  ChevronRight,
  Check,
  CheckCircle2,
  AlertTriangle,
  PlayCircle,
  XCircle,
  RotateCcw,
  UserCheck,
  ShieldAlert,
} from '../icons';
import { IAlert, IAnalyst } from '../../types/alert';
import { SeverityBadge } from './SeverityBadge';
import { StatusBadge } from './StatusBadge';
import { CopyButton, CopyStateIcon } from '../common/CopyButton';
import { AnimatedSelect } from '../common/AnimatedSelect';
import { CreateIncidentModal } from '../incidents/CreateIncidentModal';
import { useToast } from '../toast/ToastContext';
import { getAlertDetails, updateAlertStatus, assignAlert, getAnalysts } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { modalBackdropVariants, modalDialogVariants, tabPanelVariants, SPRINGS, useReducedMotionPreference, getAccessibleVariants } from '../../lib/motion';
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
  const { toast } = useToast();
  const [alert, setAlert] = useState<IAlert | null>(null);
  const [relatedAlerts, setRelatedAlerts] = useState<Partial<IAlert>[]>([]);
  const [analysts, setAnalysts] = useState<IAnalyst[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Tabs
  const [activeTab, setActiveTab] = useState<'evidence' | 'timeline' | 'related' | 'threat-intel'>('evidence');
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

  // Handle ESC key (defer when child CreateIncidentModal is open)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showCreateIncident) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, showCreateIncident]);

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
      toast.success(`Alert transitioned to ${newStatus}`);
    } catch (err: any) {
      const msg = err.message || 'Status transition failed';
      setActionError(msg);
      toast.error(msg);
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
      toast.success(targetId ? 'Analyst assigned successfully' : 'Alert unassigned');
    } catch (err: any) {
      const msg = err.message || 'Failed to update assignment';
      setActionError(msg);
      toast.error(msg);
    }
  };

  const toggleEvidence = (uuid: string) => {
    setExpandedEvidence((prev) => ({ ...prev, [uuid]: !prev[uuid] }));
  };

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
        aria-label="Alert investigation details"
        variants={accessibleDialog}
        initial="initial"
        animate="animate"
        exit="exit"
        className="relative flex flex-col w-full max-w-4xl max-h-[90vh] rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Loading state */}
        {isLoading && (
          <div className="flex flex-col items-center justify-center p-16 space-y-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#4A111A]/25 dark:border-[#FFF0DC]/20 border-t-transparent" />
            <span className="text-xs font-mono text-[#4A111A]/80 dark:text-[#FFF0DC]/70 font-semibold">Loading investigation workspace...</span>
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="p-8 text-center space-y-4">
            <AlertTriangle className="h-10 w-10 text-[#790B13] dark:text-[#FFF0DC] mx-auto" />
            <h3 className="text-sm font-bold text-[#0B090A] dark:text-[#FFF0DC]">Failed to Load Alert</h3>
            <p className="text-xs text-[#4A111A]/80 dark:text-[#FFF0DC]/70 font-mono font-medium">{error}</p>
            <button
              onClick={onClose}
              className="rounded-lg px-4 py-1.5 text-xs font-bold border border-[#0B090A]/[0.1] dark:border-[#FFF0DC]/[0.1] bg-[#0B090A]/[0.04] dark:bg-[#FFF0DC]/[0.06] hover:bg-[#0B090A]/[0.08] dark:hover:bg-[#FFF0DC]/[0.1] text-[#171416] dark:text-[#FFF0DC] inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Close
            </button>
          </div>
        )}

        {alert && (
          <>
            {/* Modal Header */}
            <div className="flex flex-col border-b border-[#0B090A]/[0.08] dark:border-[#FFF0DC]/[0.08] bg-[#0B090A]/[0.02] dark:bg-[#FFF0DC]/[0.02] p-4 sm:p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <SeverityBadge severity={alert.severity} size="md" />
                    <StatusBadge status={alert.status} size="md" />
                    <span className="text-xs font-mono text-muted-foreground font-medium">
                      ID: <span className="text-foreground font-semibold">{alert.alert_id}</span>
                    </span>
                    <CopyButton value={alert.alert_id} label="Alert ID" />
                  </div>
                  <h1 className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
                    {alert.title}
                  </h1>
                  <p className="text-xs text-muted-foreground font-medium">
                    Rule:{' '}
                    <span className="font-mono text-primary font-semibold">{alert.rule_id}</span>{' '}
                    &bull; Confidence:{' '}
                    <span className="font-mono font-semibold text-foreground">{alert.confidence}%</span>
                  </p>
                </div>

                <button
                  onClick={onClose}
                  className="h-7 w-7 min-h-[28px] min-w-[28px] inline-flex items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-elevated hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  aria-label="Close modal"
                >
                  <X className="h-4 w-4 shrink-0" />
                </button>
              </div>

              {/* Action Bar */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  {/* Acknowledge */}
                  {alert.status === 'NEW' && (
                    <button
                      onClick={() => handleStatusChange('ACKNOWLEDGED')}
                      className="h-7 inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none rounded-lg border border-severity-medium/30 bg-severity-medium/15 hover:bg-severity-medium/25 px-3 text-xs font-medium text-severity-medium active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-severity-medium"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      Acknowledge
                    </button>
                  )}

                  {/* Start Investigation */}
                  {(alert.status === 'NEW' || alert.status === 'ACKNOWLEDGED') && (
                    <button
                      onClick={() => handleStatusChange('UNDER_INVESTIGATION')}
                      className="h-7 inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none rounded-lg border border-[var(--line)] bg-primary/15 hover:bg-primary/25 px-3 text-xs font-medium text-primary active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <PlayCircle className="h-3.5 w-3.5 shrink-0" />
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
                      className="h-7 inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none rounded-lg border border-status-online/30 bg-status-online/15 hover:bg-status-online/25 px-3 text-xs font-medium text-status-online active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-status-online"
                    >
                      <Check className="h-3.5 w-3.5 shrink-0" />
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
                      className="h-7 inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none rounded-lg border border-border bg-surface hover:bg-surface-elevated px-3 text-xs font-medium text-muted-foreground hover:text-foreground active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <XCircle className="h-3.5 w-3.5 shrink-0" />
                      False Positive
                    </button>
                  )}

                  {/* Re-open */}
                  {(alert.status === 'RESOLVED' || alert.status === 'CLOSED_FALSE_POSITIVE') && (
                    <button
                      onClick={() => handleStatusChange('UNDER_INVESTIGATION')}
                      className="h-7 inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none rounded-lg border border-border bg-surface hover:bg-surface-elevated px-3 text-xs font-medium text-foreground active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                      Re-open
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Analyst Assignment Dropdown */}
                  <div className="flex items-center gap-1.5">
                    <UserCheck className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">Assigned:</span>
                    <AnimatedSelect
                      value={
                        alert.assigned_to && typeof alert.assigned_to === 'object'
                          ? alert.assigned_to._id
                          : (alert.assigned_to as string) || 'unassigned'
                      }
                      onChange={(val) => handleAssignAnalyst(val)}
                      options={[
                        { value: 'unassigned', label: 'Unassigned' },
                        ...analysts.map((analyst) => ({
                          value: analyst._id,
                          label: `${analyst.username} (${analyst.profile?.first_name || 'Analyst'})`,
                        })),
                      ]}
                      aria-label="Assign alert to analyst"
                    />
                  </div>

                  {/* Create Incident Button */}
                  <button
                    onClick={() => setShowCreateIncident(true)}
                    className="h-8 inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none rounded-lg border border-[var(--line)] bg-primary/15 hover:bg-primary/25 px-3 text-xs font-medium text-primary transition-all active:scale-[0.975] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                    <span>Escalate to Incident</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Prompt Dialog for Closure / False Positive Rationale */}
            <AnimatePresence>
              {promptAction && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                  className="overflow-hidden border-b border-glass-border bg-[#4A111A]/10 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#4A111A] dark:text-[#FFF0DC]">
                      {promptAction === 'CLOSED_FALSE_POSITIVE'
                        ? 'False Positive Rationale Required'
                        : 'Resolution Rationale Required'}
                    </span>
                    <button
                      onClick={() => setPromptAction(null)}
                      className="text-muted-foreground hover:text-foreground text-xs inline-flex items-center justify-center whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                      className="rounded-lg px-2.5 py-1 text-xs border border-glass-border bg-glass-subtle hover:bg-glass-interactive text-muted-foreground hover:text-foreground inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => handleStatusChange(promptAction, actionNote)}
                      disabled={isSubmittingAction || !actionNote.trim()}
                      className="rounded-lg px-3 py-1 text-xs font-bold bg-primary text-[#FFF0DC] hover:bg-primary/90 disabled:opacity-50 shadow-sm inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      {isSubmittingAction ? 'Submitting...' : 'Confirm Decision'}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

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
                    {alert.mitre_mappings.map((m, idx) => {
                      const isValidTechnique = /^T\d{4}(\.\d{3})?$/i.test(m.technique_id || '');
                      return isValidTechnique ? (
                        <a
                          key={idx}
                          href={`https://attack.mitre.org/techniques/${m.technique_id.toUpperCase().replace('.', '/')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-primary hover:underline"
                        >
                          <span>{m.technique_id}</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      ) : (
                        <span
                          key={idx}
                          className="inline-flex items-center text-muted-foreground font-mono"
                        >
                          {m.technique_id}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <span className="text-muted-foreground">N/A</span>
                )}
              </div>
            </div>

            {/* Threat Intelligence Enrichment Banner */}
            {alert.threat_intel_matches && alert.threat_intel_matches.length > 0 && (
              <div className="mx-4 sm:mx-5 my-3 p-3.5 rounded-xl border border-[var(--line)] bg-[#790B13]/10 dark:bg-[#2B090E]/20 text-xs">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5 font-bold text-[#790B13] uppercase tracking-wider text-[11px]">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>Threat Intelligence Match Detected ({alert.threat_intel_matches.length})</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground font-mono">Automated IOC Correlation</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {alert.threat_intel_matches.map((m: any, idx: number) => (
                    <div key={idx} className="p-2.5 rounded-lg border border-border bg-[var(--card)] font-mono text-[11px] space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-foreground truncate">{m.value}</span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] uppercase font-bold text-[#790B13] bg-[#790B13]/15 border border-[var(--line)]">
                          {m.severity}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-muted-foreground text-[10px]">
                        <span>Type: {m.type?.toUpperCase()} &bull; {m.classification}</span>
                        <span>Conf: {m.confidence}%</span>
                      </div>
                      <div className="text-[10px] text-muted-foreground truncate">
                        Source: <strong className="text-foreground">{m.source}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab Navigation with sliding indicator */}
            <div className="flex items-center border-b border-border bg-surface px-4 gap-1">
              {[
                { id: 'evidence' as const, label: `Supporting Evidence (${alert.evidence?.length || 0})` },
                ...(alert.threat_intel_matches && alert.threat_intel_matches.length > 0
                  ? [{ id: 'threat-intel' as const, label: `Threat Intel (${alert.threat_intel_matches.length})` }]
                  : []),
                { id: 'timeline' as const, label: `Investigation Timeline (${alert.triage_history?.length || 0})` },
                { id: 'related' as const, label: `Related Alerts (${relatedAlerts.length})` },
              ].map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      'relative px-3.5 py-2.5 text-xs font-medium transition-colors select-none inline-flex items-center justify-center leading-none active:scale-[0.98] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                      isActive ? 'text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <span>{tab.label}</span>
                    {isActive && (
                      <motion.div
                        layoutId={isReduced ? undefined : 'alert-tab-indicator'}
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                        transition={SPRINGS.tab}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Tab Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeTab}
                  variants={getAccessibleVariants(tabPanelVariants, isReduced)}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                >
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
                              <motion.span
                                animate={{ rotate: isExpanded ? 90 : 0 }}
                                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                                className="text-muted-foreground shrink-0"
                              >
                                <ChevronRight className="h-4 w-4" />
                              </motion.span>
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

                          <div
                            className={cn(
                              'grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
                              isReduced && 'transition-none',
                              isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                            )}
                            aria-hidden={!isExpanded}
                          >
                            <div className="overflow-hidden min-h-0">
                              <div className="border-t border-glass-border bg-background/40 p-3 space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] uppercase font-mono text-muted-foreground">
                                    Raw Event Payload (CES 1.0.0)
                                  </span>
                                  <button
                                    onClick={() => copyToClipboard(JSON.stringify(item.data || item, null, 2), item.event_uuid)}
                                    className="inline-flex items-center justify-center gap-1 whitespace-nowrap select-none leading-none text-[11px] text-muted-foreground hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                                  >
                                    <CopyStateIcon copied={copiedText === item.event_uuid} size="sm" />
                                    <span>{copiedText === item.event_uuid ? 'Copied' : 'Copy JSON'}</span>
                                  </button>
                                </div>
                                <pre className="max-h-60 overflow-x-auto rounded-xl glass-solid-backing p-3 font-mono text-[11px] text-foreground leading-relaxed">
                                  {JSON.stringify(item.data && Object.keys(item.data).length > 0 ? item.data : item, null, 2)}
                                </pre>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* TAB: Threat Intel Matches */}
              {activeTab === 'threat-intel' && (
                <div className="space-y-3 font-mono text-xs">
                  <p className="text-xs text-muted-foreground font-sans">
                    Threat indicators matching observables extracted from this alert's trigger telemetry:
                  </p>
                  {(alert.threat_intel_matches || []).length === 0 ? (
                    <div className="p-8 text-center text-muted-foreground font-mono">
                      No threat intel matches recorded.
                    </div>
                  ) : (
                    (alert.threat_intel_matches || []).map((m: any, idx: number) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-4 space-y-2 hover:border-[var(--glass-border-highlight)] transition-colors"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-foreground text-sm">{m.value}</span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-[#790B13]/15 text-[#790B13] border border-[var(--line)]">
                              {m.severity}
                            </span>
                            <span className="px-2 py-0.5 rounded text-[10px] uppercase font-semibold bg-primary/10 text-primary border border-[var(--line)]">
                              {m.type}
                            </span>
                          </div>
                          <span className="text-[11px] text-muted-foreground">
                            Conf: <strong className="text-foreground">{m.confidence}%</strong>
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] text-muted-foreground pt-1 border-t border-border/40">
                          <div>
                            Classification: <strong className="text-foreground uppercase">{m.classification}</strong>
                          </div>
                          <div>
                            Source: <strong className="text-foreground">{m.source}</strong>
                          </div>
                          <div>
                            Matched: <strong className="text-foreground">{m.matchedAt ? new Date(m.matchedAt).toLocaleTimeString() : 'Recent'}</strong>
                          </div>
                        </div>

                        {m.tags && m.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {m.tags.map((t: string, i: number) => (
                              <span key={i} className="px-1.5 py-0.5 rounded bg-muted text-muted-foreground text-[10px]">
                                #{t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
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
                            className="glass-interactive rounded-lg border border-glass-border px-2.5 py-1 text-xs font-medium text-foreground hover:text-primary active:scale-[0.975] transition-all inline-flex items-center justify-center whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                          >
                            Investigate
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-glass-border bg-glass-subtle/40 p-3 px-5">
              <span className="text-[11px] font-mono text-muted-foreground">
                Fingerprint: <span className="text-foreground">{alert.suppression_fingerprint?.slice(0, 16)}...</span>
              </span>
              <button
                onClick={onClose}
                className="glass-interactive rounded-lg border border-glass-border px-4 py-1.5 text-xs font-medium text-foreground hover:bg-glass-interactive active:scale-[0.975] transition-all inline-flex items-center justify-center whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
              >
                Close
              </button>
            </div>
          </>
        )}
      </motion.div>

      {showCreateIncident && alert && (
        <CreateIncidentModal
          onClose={() => setShowCreateIncident(false)}
          initialAlertIds={[alert.alert_id]}
          initialTitle={alert.title}
          initialSeverity={alert.severity as any}
          onSuccess={(created) => {
            setShowCreateIncident(false);
            toast.success(`Incident ${created.incident_id} linked to alert ${alert.alert_id}.`);
            if (onAlertUpdated) onAlertUpdated(alert);
          }}
        />
      )}
    </motion.div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
