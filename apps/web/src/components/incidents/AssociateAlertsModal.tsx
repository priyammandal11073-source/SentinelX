import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { X, Search, PlusCircle, AlertTriangle, Layers } from '../icons';
import { IAlert } from '../../types/alert';
import { IIncident } from '../../types/incident';
import { getAlerts, addAlertsToIncident } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import { SeverityBadge } from '../alerts/SeverityBadge';
import { StatusBadge } from '../alerts/StatusBadge';
import {
  modalBackdropVariants,
  modalDialogVariants,
  useReducedMotionPreference,
  getAccessibleVariants,
} from '../../lib/motion';
import { cn } from '../../lib/utils';

interface AssociateAlertsModalProps {
  incident: IIncident;
  onClose: () => void;
  onSuccess: (updated: IIncident) => void;
}

export const AssociateAlertsModal: React.FC<AssociateAlertsModalProps> = ({
  incident,
  onClose,
  onSuccess,
}) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();
  const [availableAlerts, setAvailableAlerts] = useState<IAlert[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsLoading(true);
    getAlerts(authFetch, { limit: 100, sort_by: 'created_at', sort_order: 'desc' })
      .then((res) => {
        const existingSet = new Set(incident.alert_ids);
        // Exclude alerts already associated to THIS incident
        const filtered = (res.alerts || []).filter((a) => !existingSet.has(a.alert_id));
        setAvailableAlerts(filtered);
      })
      .catch((err) => {
        setError(err.message || 'Failed to fetch available alerts');
      })
      .finally(() => setIsLoading(false));
  }, [authFetch, incident.alert_ids]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const toggleSelect = (alertId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(alertId)) {
        next.delete(alertId);
      } else {
        next.add(alertId);
      }
      return next;
    });
  };

  const handleAssociate = async () => {
    if (selectedIds.size === 0) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const count = selectedIds.size;
      const updated = await addAlertsToIncident(
        authFetch,
        incident.incident_id,
        Array.from(selectedIds)
      );
      toast.success(`${count} alert${count > 1 ? 's' : ''} associated with incident`);
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      const msg = err.message || 'Failed to associate alerts';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredList = availableAlerts.filter((a) => {
    if (!search.trim()) return true;
    const s = search.toLowerCase();
    const titleMatch = a.title?.toLowerCase().includes(s);
    const ruleMatch = a.rule_id?.toLowerCase().includes(s);
    const hostMatch = (a.trigger_summary?.hostname || '').toLowerCase().includes(s);
    const idMatch = a.alert_id.toLowerCase().includes(s);
    return titleMatch || ruleMatch || hostMatch || idMatch;
  });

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
        aria-label="Associate Alerts to Incident"
        variants={accessibleDialog}
        initial="initial"
        animate="animate"
        exit="exit"
        className="relative w-full max-w-2xl glass-prominent rounded-2xl p-6 shadow-xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-3">
            <div className="rounded-lg p-2 bg-surface-elevated text-primary border border-border">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground tracking-tight">
                Associate Alerts to Incident
              </h2>
              <p className="text-xs text-muted-foreground font-mono">
                {incident.incident_id} &mdash; {incident.title}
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
          <div className="rounded-xl border border-severity-high/40 bg-severity-high/10 p-3 text-xs text-severity-high flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            placeholder="Search alerts by title, rule ID, or hostname..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-full rounded-lg border border-border bg-surface-elevated pl-9 pr-4 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground/50 font-mono transition-colors"
          />
        </div>

        {/* List */}
        <div className="max-h-72 overflow-y-auto divide-y divide-border border border-border rounded-lg bg-surface-elevated/40">
          {isLoading && (
            <div className="p-8 text-center text-xs text-muted-foreground font-mono">
              Loading security alerts...
            </div>
          )}

          {!isLoading && filteredList.length === 0 && (
            <div className="p-8 text-center text-xs text-muted-foreground">
              No matching unassociated alerts found.
            </div>
          )}

          {filteredList.map((al) => {
            const isChecked = selectedIds.has(al.alert_id);
            const isAlreadyGrouped = Boolean(al.incident_id);

            return (
              <div
                key={al.alert_id}
                onClick={() => !isAlreadyGrouped && toggleSelect(al.alert_id)}
                className={cn(
                  'flex items-center justify-between p-3 transition-colors text-xs select-none',
                  isAlreadyGrouped
                    ? 'opacity-40 cursor-not-allowed bg-muted/20'
                    : 'cursor-pointer hover:bg-surface-elevated'
                )}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    disabled={isAlreadyGrouped}
                    onChange={() => !isAlreadyGrouped && toggleSelect(al.alert_id)}
                    className="h-4 w-4 rounded border-border bg-surface text-primary focus:ring-primary/40"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={al.severity} />
                      <span className="font-medium text-foreground line-clamp-1">{al.title}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground font-mono">
                      <span>{al.alert_id}</span>
                      <span>&bull;</span>
                      <span>Host: {al.trigger_summary?.hostname || 'Unknown'}</span>
                      {isAlreadyGrouped && (
                        <span className="text-severity-high italic">(Belongs to another incident)</span>
                      )}
                    </div>
                  </div>
                </div>
                <StatusBadge status={al.status} />
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-border text-xs">
          <span className="text-muted-foreground font-medium">
            {selectedIds.size} alert{selectedIds.size === 1 ? '' : 's'} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="h-8 px-3 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-xs font-medium text-foreground inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Cancel
            </button>
            <button
              onClick={handleAssociate}
              disabled={selectedIds.size === 0 || isSubmitting}
              className="h-8 px-3.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all disabled:opacity-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <PlusCircle className="h-4 w-4 shrink-0" />
              <span>{isSubmitting ? 'Associating...' : 'Associate Alerts'}</span>
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
