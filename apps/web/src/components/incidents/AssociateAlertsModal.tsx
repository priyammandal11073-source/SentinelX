import React, { useState, useEffect } from 'react';
import { X, Search, PlusCircle, AlertTriangle, Layers } from 'lucide-react';
import { IAlert } from '../../types/alert';
import { IIncident } from '../../types/incident';
import { getAlerts, addAlertsToIncident } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { SeverityBadge } from '../alerts/SeverityBadge';
import { StatusBadge } from '../alerts/StatusBadge';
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
      const updated = await addAlertsToIncident(
        authFetch,
        incident.incident_id,
        Array.from(selectedIds)
      );
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to associate alerts');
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xl p-4 overflow-y-auto animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl glass-floating rounded-2xl border border-black/[0.1] dark:border-white/[0.15] p-6 shadow-glass-floating space-y-4 animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
          <div className="flex items-center gap-3">
            <div className="rounded-xl p-2 bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 shadow-[0_0_12px_rgba(59,130,246,0.25)]">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Associate Alerts to Incident
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 font-mono font-medium">
                {incident.incident_id} &mdash; {incident.title}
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
          <div className="rounded-xl border border-severity-high/40 bg-severity-high/10 backdrop-blur-md p-3 text-xs text-severity-high flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search alerts by title, rule ID, or hostname..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="glass-input w-full rounded-xl pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 font-mono"
          />
        </div>

        {/* List */}
        <div className="max-h-72 overflow-y-auto divide-y divide-glass-border/40 border border-glass-border rounded-xl bg-glass-subtle/30">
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
                    : 'cursor-pointer hover:bg-glass-interactive'
                )}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    disabled={isAlreadyGrouped}
                    onChange={() => !isAlreadyGrouped && toggleSelect(al.alert_id)}
                    className="h-4 w-4 rounded border-glass-border bg-glass-subtle text-primary focus:ring-primary/40"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={al.severity} />
                      <span className="font-medium text-foreground line-clamp-1">{al.title}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-[11px] text-muted-foreground font-mono">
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
        <div className="flex items-center justify-between pt-3 border-t border-glass-border text-xs">
          <span className="text-muted-foreground font-medium">
            {selectedIds.size} alert{selectedIds.size === 1 ? '' : 's'} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="glass-pill px-4 py-1.5 text-foreground hover:border-glass-highlight transition-all active:scale-[0.98]"
            >
              Cancel
            </button>
            <button
              onClick={handleAssociate}
              disabled={selectedIds.size === 0 || isSubmitting}
              className="rounded-full flex items-center gap-1.5 border border-primary/50 bg-primary px-4 py-1.5 font-bold text-white hover:bg-primary/90 transition-all disabled:opacity-50 shadow-md shadow-primary/30 active:scale-[0.98]"
            >
              <PlusCircle className="h-4 w-4" />
              <span>{isSubmitting ? 'Associating...' : 'Associate Alerts'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
