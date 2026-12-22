import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { X, ShieldAlert, AlertTriangle, CheckCircle2 } from '../icons';
import {
  IncidentSeverity,
  IncidentPriority,
  IncidentClassification,
  IIncident,
} from '../../types/incident';
import { IAnalyst } from '../../types/alert';
import { createIncident, getAnalysts } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import { AnimatedSelect } from '../common/AnimatedSelect';
import {
  modalBackdropVariants,
  modalDialogVariants,
  useReducedMotionPreference,
  getAccessibleVariants,
} from '../../lib/motion';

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
  const { toast } = useToast();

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

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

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

      toast.success(`Incident ${created.incident_id} created successfully`);
      onSuccess(created);
    } catch (err: any) {
      const msg = err.message || 'Failed to create incident';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isReduced = useReducedMotionPreference();
  const accessibleBackdrop = getAccessibleVariants(modalBackdropVariants, isReduced);
  const accessibleDialog = getAccessibleVariants(modalDialogVariants, isReduced);

  return (
    <motion.div
      variants={accessibleBackdrop}
      initial="initial"
      animate="animate"
      exit="exit"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B090A]/50 dark:bg-[#0B090A]/70 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Declare Security Incident"
        variants={accessibleDialog}
        initial="initial"
        animate="animate"
        exit="exit"
        className="relative w-full max-w-2xl glass-prominent rounded-2xl p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg p-2 bg-surface-elevated text-severity-critical border border-border">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground tracking-tight">Declare Security Incident</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Escalate correlated detections into an active SOC incident workspace.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="h-7 w-7 min-h-[28px] min-w-[28px] inline-flex items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-elevated hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="Close modal"
          >
            <X className="h-4 w-4 shrink-0" />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-severity-high/40 bg-severity-high/10 p-3 text-xs text-severity-high flex items-center gap-2">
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
              <AnimatedSelect
                value={severity}
                onChange={(val) => setSeverity(val as IncidentSeverity)}
                options={[
                  { value: 'CRITICAL', label: 'CRITICAL' },
                  { value: 'HIGH', label: 'HIGH' },
                  { value: 'MEDIUM', label: 'MEDIUM' },
                  { value: 'LOW', label: 'LOW' },
                  { value: 'INFORMATIONAL', label: 'INFORMATIONAL' },
                ]}
                className="w-full"
                aria-label="Incident severity"
              />
            </div>

            <div>
              <label className="block font-medium text-muted-foreground mb-1">Priority / SLA</label>
              <AnimatedSelect
                value={priority}
                onChange={(val) => setPriority(val as IncidentPriority)}
                options={[
                  { value: 'P1', label: 'P1 - Critical (< 15m)' },
                  { value: 'P2', label: 'P2 - High (< 1h)' },
                  { value: 'P3', label: 'P3 - Moderate (< 4h)' },
                  { value: 'P4', label: 'P4 - Low (< 24h)' },
                ]}
                className="w-full"
                aria-label="Incident priority SLA"
              />
            </div>

            <div>
              <label className="block font-medium text-muted-foreground mb-1">Classification</label>
              <AnimatedSelect
                value={classification}
                onChange={(val) => setClassification(val as IncidentClassification)}
                options={[
                  { value: 'SECURITY_INCIDENT', label: 'Security Incident' },
                  { value: 'TRUE_POSITIVE', label: 'True Positive' },
                  { value: 'BENIGN_SUSPICIOUS', label: 'Benign Suspicious' },
                  { value: 'UNCLASSIFIED', label: 'Unclassified' },
                ]}
                className="w-full"
                aria-label="Incident classification"
              />
            </div>
          </div>

          {/* Assigned Analyst */}
          <div>
            <label className="block font-medium text-muted-foreground mb-1">Assign Incident Responder</label>
            <AnimatedSelect
              value={assignedTo}
              onChange={(val) => setAssignedTo(val)}
              options={[
                { value: '', label: 'Leave Unassigned (Queue)' },
                ...analysts.map((a) => ({
                  value: a._id,
                  label: `${a.username} (${a.profile?.first_name || 'Analyst'} ${a.profile?.last_name || ''})`,
                })),
              ]}
              className="w-full"
              aria-label="Assign incident responder"
            />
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
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-xs font-medium text-foreground transition-all active:scale-[0.975] inline-flex items-center justify-center whitespace-nowrap select-none leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-8 px-3.5 rounded-lg border border-[var(--line)] bg-severity-critical/15 hover:bg-severity-critical/25 text-severity-critical text-xs font-medium transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none active:scale-[0.975] disabled:opacity-50 disabled:pointer-events-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{isSubmitting ? 'Declaring...' : 'Declare Incident'}</span>
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};
