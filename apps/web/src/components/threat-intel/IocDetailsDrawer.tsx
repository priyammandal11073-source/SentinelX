import React, { useState, useEffect } from 'react';
import {
  X,
  ExternalLink,
  Shield,
  Layers,
  MessageSquare,
  Send,
  Trash2,
  Activity,
} from '../icons';
import { useAuth } from '../../context/AuthContext';
import {
  getIndicatorDetails,
  updateIndicator,
  addIndicatorNote,
  deleteIndicator,
} from '../../services/api';
import {
  IThreatIndicator,
  IndicatorStatus,
  IndicatorSeverity,
} from '../../types/threatIntel';
import { AnimatedSelect, MotionDrawer, ConfirmActionModal, CopyStateIcon } from '../common';
import { useToast } from '../toast/ToastContext';
import { IAlert } from '../../types/alert';
import { IIncident } from '../../types/incident';
import {
  getTypeIcon,
  getSeverityBadge,
  getStatusBadge,
  getClassificationColor,
} from './ThreatIntelUtils';

interface IocDetailsDrawerProps {
  indicatorId: string | null;
  onClose: () => void;
  onUpdated: () => void;
  onDeleted: () => void;
}

export const IocDetailsDrawer: React.FC<IocDetailsDrawerProps> = ({
  indicatorId,
  onClose,
  onUpdated,
  onDeleted,
}) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();
  const [indicator, setIndicator] = useState<IThreatIndicator | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [correlatedAlerts, setCorrelatedAlerts] = useState<IAlert[]>([]);
  const [correlatedIncidents, setCorrelatedIncidents] = useState<IIncident[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Note submission state
  const [newNote, setNewNote] = useState('');
  const [isSubmittingNote, setIsSubmittingNote] = useState(false);

  const loadDetails = async () => {
    if (!indicatorId) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getIndicatorDetails(authFetch, indicatorId);
      setIndicator(data.indicator);
      setCorrelatedAlerts(data.correlatedAlerts || []);
      setCorrelatedIncidents(data.correlatedIncidents || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load indicator details');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (indicatorId) {
      loadDetails();
    } else {
      setIndicator(null);
    }
  }, [indicatorId]);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleStatusChange = async (newStatus: IndicatorStatus) => {
    if (!indicator) return;
    try {
      const updated = await updateIndicator(authFetch, indicator._id, { status: newStatus });
      setIndicator(updated);
      onUpdated();
    } catch (err: any) {
      alert(err.message || 'Failed to update status');
    }
  };

  const handleSeverityChange = async (newSeverity: IndicatorSeverity) => {
    if (!indicator) return;
    try {
      const updated = await updateIndicator(authFetch, indicator._id, { severity: newSeverity });
      setIndicator(updated);
      onUpdated();
    } catch (err: any) {
      alert(err.message || 'Failed to update severity');
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!indicator || !newNote.trim()) return;

    setIsSubmittingNote(true);
    try {
      const updated = await addIndicatorNote(authFetch, indicator._id, newNote.trim());
      setIndicator(updated);
      setNewNote('');
    } catch (err: any) {
      toast.error(err.message || 'Failed to add note');
    } finally {
      setIsSubmittingNote(false);
    }
  };

  const handleDelete = () => {
    if (!indicator) return;
    setConfirmDeleteOpen(true);
  };

  const executeDelete = async () => {
    if (!indicator) return;
    setIsDeleting(true);
    try {
      await deleteIndicator(authFetch, indicator._id);
      toast.success(`Indicator ${indicator.value} deleted.`);
      setConfirmDeleteOpen(false);
      onDeleted();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete indicator');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <MotionDrawer
      isOpen={Boolean(indicatorId)}
      onClose={onClose}
      maxWidthClassName="max-w-2xl"
      ariaLabel="Threat Indicator Details"
    >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border p-4 sm:p-5 bg-muted/30">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
              {indicator ? getTypeIcon(indicator.type, 'h-4 w-4') : <Shield className="h-4 w-4" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  {indicator?.type || 'Indicator'} Dossier
                </span>
                {indicator && getSeverityBadge(indicator.severity)}
                {indicator && getStatusBadge(indicator.status)}
              </div>
              <h2 className="text-sm sm:text-base font-bold font-mono text-foreground truncate mt-0.5">
                {indicator?.value || 'Loading...'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {indicator && (
              <button
                onClick={() => handleCopy(indicator.value)}
                className="p-1.5 rounded-lg border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground inline-flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                title="Copy Indicator"
              >
                <CopyStateIcon copied={copied} size="md" className="h-4 w-4" />
              </button>
            )}
            <button
              onClick={handleDelete}
              className="p-1.5 rounded-lg border border-border bg-background hover:bg-[#790B13]/15 text-muted-foreground hover:text-[#790B13] inline-flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              title="Delete Indicator"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground inline-flex items-center justify-center active:scale-95 transition-all cursor-pointer ml-1"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        {isLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-muted-foreground">
            <div className="h-6 w-6 border-2 border-primary border-t-transparent rounded-full animate-spin mb-2" />
            <span className="text-xs font-mono">Loading indicator intelligence...</span>
          </div>
        ) : error || !indicator ? (
          <div className="p-6 text-center text-[#790B13] text-xs">
            {error || 'Indicator not found'}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6 text-xs font-mono">
            {/* Quick Status / Severity Controls */}
            <div className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-sans font-semibold text-muted-foreground">
                <span>Manage Indicator Status & Priority</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <AnimatedSelect
                  value={indicator.status}
                  onChange={(val) => handleStatusChange(val as IndicatorStatus)}
                  options={[
                    { value: 'active', label: 'Status: Active' },
                    { value: 'expired', label: 'Status: Expired' },
                    { value: 'revoked', label: 'Status: Revoked' },
                    { value: 'false_positive', label: 'Status: False Positive' },
                  ]}
                  className="w-44 font-sans"
                  size="sm"
                />

                <AnimatedSelect
                  value={indicator.severity}
                  onChange={(val) => handleSeverityChange(val as IndicatorSeverity)}
                  options={[
                    { value: 'critical', label: 'Severity: Critical' },
                    { value: 'high', label: 'Severity: High' },
                    { value: 'medium', label: 'Severity: Medium' },
                    { value: 'low', label: 'Severity: Low' },
                    { value: 'info', label: 'Severity: Info' },
                  ]}
                  className="w-40 font-sans"
                  size="sm"
                />
              </div>
            </div>

            {/* Metadata Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-lg border border-border bg-[var(--card)] space-y-1">
                <span className="text-[10px] text-muted-foreground uppercase flex items-center gap-1 font-sans font-semibold">
                  Classification
                </span>
                <span
                  className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold uppercase border ${getClassificationColor(
                    indicator.classification
                  )}`}
                >
                  {indicator.classification}
                </span>
              </div>

              <div className="p-3 rounded-lg border border-border bg-[var(--card)] space-y-1">
                <span className="text-[10px] text-muted-foreground uppercase flex items-center gap-1 font-sans font-semibold">
                  Confidence
                </span>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 rounded-md bg-muted overflow-hidden">
                    <div
                      className="h-full bg-primary"
                      style={{ width: `${indicator.confidence}%` }}
                    />
                  </div>
                  <span className="font-bold text-foreground">{indicator.confidence}%</span>
                </div>
              </div>

              <div className="p-3 rounded-lg border border-border bg-[var(--card)] space-y-1">
                <span className="text-[10px] text-muted-foreground uppercase flex items-center gap-1 font-sans font-semibold">
                  Matches Count
                </span>
                <span className="font-bold text-foreground text-sm">
                  {indicator.matchCount} detections
                </span>
              </div>

              <div className="p-3 rounded-lg border border-border bg-[var(--card)] space-y-1">
                <span className="text-[10px] text-muted-foreground uppercase flex items-center gap-1 font-sans font-semibold">
                  Source Feed
                </span>
                <span className="text-foreground truncate block font-sans" title={indicator.source}>
                  {indicator.source}
                </span>
              </div>

              <div className="p-3 rounded-lg border border-border bg-[var(--card)] space-y-1">
                <span className="text-[10px] text-muted-foreground uppercase flex items-center gap-1 font-sans font-semibold">
                  First Seen
                </span>
                <span className="text-muted-foreground text-[11px]">
                  {indicator.firstSeen ? new Date(indicator.firstSeen).toLocaleDateString() : 'N/A'}
                </span>
              </div>

              <div className="p-3 rounded-lg border border-border bg-[var(--card)] space-y-1">
                <span className="text-[10px] text-muted-foreground uppercase flex items-center gap-1 font-sans font-semibold">
                  Last Seen
                </span>
                <span className="text-muted-foreground text-[11px]">
                  {indicator.lastSeen ? new Date(indicator.lastSeen).toLocaleDateString() : 'N/A'}
                </span>
              </div>
            </div>

            {/* MITRE ATT&CK & Tags */}
            <div className="space-y-3">
              <div className="space-y-1.5">
                <span className="text-[11px] font-sans font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5 text-primary" />
                  MITRE ATT&CK Techniques
                </span>
                {indicator.mitreTechniques && indicator.mitreTechniques.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {indicator.mitreTechniques.map((tech, idx) => {
                      const isValidTechnique = /^T\d{4}(\.\d{3})?$/i.test(tech || '');
                      return isValidTechnique ? (
                        <a
                          key={idx}
                          href={`https://attack.mitre.org/techniques/${tech.toUpperCase().replace('.', '/')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--line)] bg-primary/10 text-primary hover:bg-primary/20 text-xs font-semibold transition-colors"
                        >
                          <span>{tech}</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      ) : (
                        <span
                          key={idx}
                          className="inline-flex items-center px-2.5 py-1 rounded border border-border bg-muted/60 text-muted-foreground text-xs font-mono"
                        >
                          {tech}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <span className="text-muted-foreground text-[11px]">No MITRE techniques mapped</span>
                )}
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-sans font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-primary" />
                  Analyst Tags
                </span>
                {indicator.tags && indicator.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {indicator.tags.map((tag, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded border border-border bg-muted/60 text-muted-foreground text-[11px]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-muted-foreground text-[11px]">No tags assigned</span>
                )}
              </div>
            </div>

            {/* Correlated Alerts & Incidents */}
            <div className="space-y-3 pt-3 border-t border-border">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-sans font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-[#790B13]" />
                  Correlated Alerts ({correlatedAlerts.length})
                </h3>
              </div>

              {correlatedAlerts.length > 0 ? (
                <div className="space-y-2">
                  {correlatedAlerts.map((alert) => (
                    <div
                      key={alert._id}
                      className="p-3 rounded-lg border border-border bg-[var(--card)] hover:bg-muted/40 transition-colors flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-foreground text-xs truncate">
                            {alert.title}
                          </span>
                          {getSeverityBadge(alert.severity.toLowerCase() as any)}
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                          Alert ID: {alert.alert_id} · Host:{' '}
                          {alert.trigger_summary?.hostname || 'Unknown'} ·{' '}
                          {new Date(alert.created_at).toLocaleString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-center rounded-lg border border-border/60 bg-muted/10 text-muted-foreground text-xs">
                  No active alerts currently linked to this indicator.
                </div>
              )}

              {correlatedIncidents.length > 0 && (
                <div className="space-y-2 pt-2">
                  <h4 className="text-xs font-sans font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5 text-[#4A111A]" />
                    Correlated Incidents ({correlatedIncidents.length})
                  </h4>
                  {correlatedIncidents.map((inc) => (
                    <div
                      key={inc._id}
                      className="p-3 rounded-lg border border-border bg-[var(--card)] flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold text-foreground text-xs">{inc.title}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {inc.incident_id} · Priority: {inc.priority} · Status: {inc.status}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Analyst Notes & Timeline */}
            <div className="space-y-3 pt-3 border-t border-border">
              <h3 className="text-xs font-sans font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                <MessageSquare className="h-3.5 w-3.5 text-primary" />
                Analyst Notes & Activity History ({indicator.notes?.length || 0})
              </h3>

              {/* Add Note Input */}
              <form onSubmit={handleAddNote} className="space-y-2">
                <textarea
                  rows={2}
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Record an investigation observation or update rationale..."
                  className="w-full rounded-lg border border-border bg-background p-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isSubmittingNote || !newNote.trim()}
                    className="h-8 px-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Send className="h-3 w-3" />
                    <span>{isSubmittingNote ? 'Saving...' : 'Add Note'}</span>
                  </button>
                </div>
              </form>

              {/* Notes Timeline */}
              {indicator.notes && indicator.notes.length > 0 ? (
                <div className="space-y-2 pt-2">
                  {indicator.notes.map((note, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg border border-border bg-muted/20 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span className="font-bold text-foreground font-sans">
                          {note.author || 'Analyst'}
                        </span>
                        <span>{new Date(note.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="text-xs text-foreground whitespace-pre-wrap">{note.content}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-center rounded-lg border border-border/60 bg-muted/10 text-muted-foreground text-xs">
                  No analyst notes recorded yet.
                </div>
              )}
            </div>
          </div>
        )}

      <ConfirmActionModal
        isOpen={confirmDeleteOpen}
        title="Delete threat indicator"
        description={`Permanently remove indicator "${indicator?.value || ''}" from the threat intelligence repository?`}
        confirmLabel="Delete Indicator"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={executeDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </MotionDrawer>
  );
};
