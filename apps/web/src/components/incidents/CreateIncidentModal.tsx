import React, { useState, useEffect } from 'react';
import { X, ShieldAlert, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  IncidentSeverity,
  IncidentPriority,
  IncidentClassification,
  IIncident,
} from '../../types/incident';
import { IAnalyst } from '../../types/alert';
import { createIncident, getAnalysts } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

interface CreateIncidentModalProps {
  onClose: () => void;
  onSuccess: (incident: IIncident) => void;
  initialAlertIds?: string[];
  initialTitle?: string;
  initialSeverity?: IncidentSeverity;
}

export const CreateIncidentModal: React.FC<CreateIncidentModalProps> = ({
  onClose,
  onSuccess,
  initialAlertIds = [],
  initialTitle = '',
  initialSeverity = 'HIGH',
}) => {
  const { authFetch } = useAuth();

  const [title, setTitle] = useState<string>(initialTitle);
  const [description, setDescription] = useState<string>('');
  const [severity, setSeverity] = useState<IncidentSeverity>(initialSeverity);
  const [priority, setPriority] = useState<IncidentPriority>('P2');
  const [classification, setClassification] =
    useState<IncidentClassification>('SECURITY_INCIDENT');
  const [assignedTo, setAssignedTo] = useState<string>('');
  const [alertIdsInput, setAlertIdsInput] = useState<string>(initialAlertIds.join(', '));

  const [analysts, setAnalysts] = useState<IAnalyst[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getAnalysts(authFetch)
      .then((data) => setAnalysts(data || []))
      .catch((err) => console.warn('Failed to load analysts:', err));
  }, [authFetch]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Incident title is required');
      return;
    }
    if (!description.trim()) {
      setError('Incident description is required');
      return;
    }

    const parsedAlertIds = alertIdsInput
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    setIsSubmitting(true);
    setError(null);

    try {
      const created = await createIncident(authFetch, {
        title: title.trim(),
        description: description.trim(),
        severity,
        priority,
        classification,
        assigned_to: assignedTo && assignedTo !== 'unassigned' ? assignedTo : null,
        alert_ids: parsedAlertIds,
      });

      onSuccess(created);
    } catch (err: any) {
      setError(err.message || 'Failed to create incident');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xl p-4 overflow-y-auto animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl glass-floating rounded-2xl border border-black/[0.1] dark:border-white/[0.15] p-6 shadow-glass-floating animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl p-2 bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 shadow-[0_0_12px_rgba(244,63,94,0.3)]">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">Declare Security Incident</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 font-medium mt-0.5">
                Escalate correlated detections into an active SOC incident workspace.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-muted-foreground hover:bg-glass-interactive hover:text-foreground transition-all active:scale-[0.98]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-severity-high/40 bg-severity-high/10 backdrop-blur-md p-3 text-xs text-severity-high flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
          {/* Title */}
          <div>
            <label className="block font-medium text-foreground mb-1">
              Incident Title <span className="text-severity-critical">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Credential Dumping and Lateral Movement across DC01"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="glass-input w-full rounded-xl px-3 py-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block font-medium text-foreground mb-1">
              Description & Scope <span className="text-severity-critical">*</span>
            </label>
            <textarea
              required
              rows={3}
              placeholder="Describe initial detection observations, impacted assets, and hypothesized threat vector..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="glass-input w-full rounded-xl px-3 py-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 leading-relaxed"
            />
          </div>

          {/* Severity & Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-muted-foreground mb-1">Severity</label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as IncidentSeverity)}
                className="glass-input w-full rounded-xl px-2.5 py-1.5 text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
              >
                <option value="CRITICAL" className="bg-surface text-foreground">CRITICAL</option>
                <option value="HIGH" className="bg-surface text-foreground">HIGH</option>
                <option value="MEDIUM" className="bg-surface text-foreground">MEDIUM</option>
                <option value="LOW" className="bg-surface text-foreground">LOW</option>
                <option value="INFORMATIONAL" className="bg-surface text-foreground">INFORMATIONAL</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-muted-foreground mb-1">Priority / SLA</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as IncidentPriority)}
                className="glass-input w-full rounded-xl px-2.5 py-1.5 text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
              >
                <option value="P1" className="bg-surface text-foreground">P1 - Critical (&lt; 15m)</option>
                <option value="P2" className="bg-surface text-foreground">P2 - High (&lt; 1h)</option>
                <option value="P3" className="bg-surface text-foreground">P3 - Moderate (&lt; 4h)</option>
                <option value="P4" className="bg-surface text-foreground">P4 - Low (&lt; 24h)</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-muted-foreground mb-1">Classification</label>
              <select
                value={classification}
                onChange={(e) => setClassification(e.target.value as IncidentClassification)}
                className="glass-input w-full rounded-xl px-2.5 py-1.5 text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
              >
                <option value="SECURITY_INCIDENT" className="bg-surface text-foreground">Security Incident</option>
                <option value="TRUE_POSITIVE" className="bg-surface text-foreground">True Positive</option>
                <option value="BENIGN_SUSPICIOUS" className="bg-surface text-foreground">Benign Suspicious</option>
                <option value="UNCLASSIFIED" className="bg-surface text-foreground">Unclassified</option>
              </select>
            </div>
          </div>

          {/* Assigned Analyst */}
          <div>
            <label className="block font-medium text-muted-foreground mb-1">Assign Incident Responder</label>
            <select
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              className="glass-input w-full rounded-xl px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="" className="bg-surface text-foreground">Leave Unassigned (Queue)</option>
              {analysts.map((a) => (
                <option key={a._id} value={a._id} className="bg-surface text-foreground">
                  {a.username} ({a.profile?.first_name} {a.profile?.last_name || ''})
                </option>
              ))}
            </select>
          </div>

          {/* Associated Alerts */}
          <div>
            <label className="block font-medium text-muted-foreground mb-1">
              Associated Alert IDs (Comma separated)
            </label>
            <input
              type="text"
              placeholder="e.g. alt_01, alt_02"
              value={alertIdsInput}
              onChange={(e) => setAlertIdsInput(e.target.value)}
              className="glass-input w-full rounded-xl px-3 py-2 text-foreground font-mono placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
            />
            <p className="mt-1 text-[11px] text-muted-foreground">
              Affected endpoints, compromised accounts, and MITRE tactics will be automatically aggregated.
            </p>
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-glass-border">
            <button
              type="button"
              onClick={onClose}
              className="glass-pill px-4 py-1.5 text-xs text-foreground transition-all active:scale-[0.98]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-full flex items-center gap-1.5 border border-severity-critical/50 bg-severity-critical/20 hover:bg-severity-critical/30 backdrop-blur-md px-4 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-300 transition-all disabled:opacity-50 shadow-glass-glow-critical active:scale-[0.98]"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{isSubmitting ? 'Declaring...' : 'Declare Incident'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
