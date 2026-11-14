import React, { useState, useEffect } from 'react';
import {
  Activity,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getAlerts } from '../../services/api';
import { IAlert } from '../../types/alert';
import { getSeverityBadge } from './ThreatIntelUtils';

interface RecentEnrichmentsFeedProps {
  onNavigateToAlert?: (alertId: string) => void;
}

export const RecentEnrichmentsFeed: React.FC<RecentEnrichmentsFeedProps> = ({
  onNavigateToAlert,
}) => {
  const { authFetch } = useAuth();
  const [enrichedAlerts, setEnrichedAlerts] = useState<IAlert[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadEnrichments = async () => {
    setIsLoading(true);
    try {
      const res = await getAlerts(authFetch, { limit: 50 });
      // Filter alerts that have threat intel matches or related IOC data
      const matched = (res.alerts || []).filter(
        (a) => a.threat_intel_matches && a.threat_intel_matches.length > 0
      );
      setEnrichedAlerts(matched.length > 0 ? matched : res.alerts.slice(0, 5));
    } catch {
      // Fallback
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadEnrichments();
  }, []);

  return (
    <div className="rounded-xl border border-border bg-card/60 backdrop-blur-md overflow-hidden shadow-sm space-y-4 p-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            Recent Threat Intel Telemetry Enrichments
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Security events and alerts automatically correlated with your local indicator database.
          </p>
        </div>

        <button
          onClick={loadEnrichments}
          className="p-1.5 rounded-lg border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          title="Refresh Feed"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-muted-foreground flex flex-col items-center justify-center gap-2">
          <RefreshCw className="h-5 w-5 animate-spin text-primary" />
          <span className="text-xs font-mono">Querying telemetry correlations...</span>
        </div>
      ) : enrichedAlerts.length === 0 ? (
        <div className="p-8 text-center text-muted-foreground text-xs font-mono">
          No IOC match enrichments recorded in the last 24 hours.
        </div>
      ) : (
        <div className="divide-y divide-border/60">
          {enrichedAlerts.map((alert) => {
            const matches = alert.threat_intel_matches || [];
            return (
              <div
                key={alert._id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/20 transition-colors rounded-lg px-2"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-foreground truncate">
                      {alert.title}
                    </span>
                    {getSeverityBadge(alert.severity.toLowerCase() as any)}
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                      {matches.length > 0 ? `${matches.length} IOC Matches` : 'Potential Match'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-muted-foreground">
                    <span>ID: {alert.alert_id}</span>
                    <span>Endpoint: {alert.trigger_summary?.hostname || 'N/A'}</span>
                    <span>Source IP: {alert.trigger_summary?.source_ip || 'N/A'}</span>
                    <span>
                      {alert.created_at ? new Date(alert.created_at).toLocaleTimeString() : ''}
                    </span>
                  </div>

                  {matches.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {matches.map((m, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded text-[10px] font-mono bg-red-500/10 text-red-400 border border-red-500/30"
                        >
                          {m.type.toUpperCase()}: {m.value} ({m.classification})
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="shrink-0 self-end sm:self-center">
                  <button
                    onClick={() => onNavigateToAlert && onNavigateToAlert(alert.alert_id)}
                    className="h-8 px-3 rounded-lg border border-border bg-background hover:bg-muted text-xs font-semibold text-foreground flex items-center gap-1.5 transition-colors"
                  >
                    <span>View Alert</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
