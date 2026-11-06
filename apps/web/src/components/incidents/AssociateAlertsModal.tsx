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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl rounded-lg border border-border bg-surface p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-primary" />
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Associate Alerts to Incident
              </h2>
              <p className="text-xs text-muted-foreground font-mono">
                {incident.incident_id} &mdash; {incident.title}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="rounded-md border border-severity-high/30 bg-severity-high/10 p-3 text-xs text-severity-high flex items-center gap-2">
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
            className="w-full rounded-md border border-border bg-surface-elevated pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {/* List */}
        <div className="max-h-72 overflow-y-auto divide-y divide-border border border-border rounded-md bg-surface-elevated/20">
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
                    : 'cursor-pointer hover:bg-surface-elevated/70'
                )}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    disabled={isAlreadyGrouped}
                    onChange={() => !isAlreadyGrouped && toggleSelect(al.alert_id)}
                    className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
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
        <div className="flex items-center justify-between pt-3 border-t border-border text-xs">
          <span className="text-muted-foreground">
            {selectedIds.size} alert{selectedIds.size === 1 ? '' : 's'} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-foreground hover:bg-muted"
            >
              Cancel
            </button>
            <button
              onClick={handleAssociate}
              disabled={selectedIds.size === 0 || isSubmitting}
              className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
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
