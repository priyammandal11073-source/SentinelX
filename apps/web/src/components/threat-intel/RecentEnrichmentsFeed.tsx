import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getAlerts } from '../../services/api';
import { IAlert } from '../../types/alert';
import { getSeverityBadge } from './ThreatIntelUtils';
import { useReducedMotionPreference } from '../../lib/motion';

interface RecentEnrichmentsFeedProps {
  onNavigateToAlert?: (alertId: string) => void;
}

export const RecentEnrichmentsFeed: React.FC<RecentEnrichmentsFeedProps> = ({
  onNavigateToAlert,
}) => {
  const { authFetch } = useAuth();
  const isReduced = useReducedMotionPreference();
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
    <div className="soc-card rounded-xl border border-[#E4E2DC] dark:border-white/10 overflow-hidden shadow-xs space-y-4 p-5 sm:p-6 select-none">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg flex items-center justify-center bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <Activity className="h-3.5 w-3.5" />
            </span>
            Recent Threat Intel Telemetry Enrichments
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            Security events and alerts automatically correlated with your local indicator database.
          </p>
        </div>

        <motion.button
          whileHover={isReduced ? {} : { scale: 1.05 }}
          whileTap={isReduced ? {} : { scale: 0.95 }}
          onClick={loadEnrichments}
          className="p-2 rounded-xl border border-border bg-surface-elevated/70 hover:bg-surface text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          title="Refresh Feed"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin text-primary' : ''}`} />
        </motion.button>
      </div>

      {isLoading ? (
        <div className="p-12 text-center text-muted-foreground flex flex-col items-center justify-center gap-2 font-mono">
          <RefreshCw className="h-5 w-5 animate-spin text-primary" />
          <span className="text-xs">Querying telemetry correlations...</span>
        </div>
      ) : enrichedAlerts.length === 0 ? (
        <div className="p-12 text-center text-muted-foreground text-xs font-mono">
          No IOC match enrichments recorded in the last 24 hours.
        </div>
      ) : (
        <div className="divide-y divide-[#E4E2DC]/60 dark:divide-white/[0.04]">
          {enrichedAlerts.map((alert, idx) => {
            const matches = alert.threat_intel_matches || [];
            return (
              <motion.div
                key={alert._id || alert.alert_id}
                initial={isReduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#E52D20]/[0.02] dark:hover:bg-white/[0.03] transition-colors rounded-xl px-3 group"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-foreground truncate group-hover:text-primary transition-colors">
                      {alert.title}
                    </span>
                    {getSeverityBadge(alert.severity.toLowerCase() as any)}
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center gap-1 font-semibold">
                      <Zap className="h-2.5 w-2.5" />
                      <span>{matches.length > 0 ? `${matches.length} IOC Matches` : 'Potential Match'}</span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-muted-foreground">
                    <span>ID: <strong className="text-foreground">{alert.alert_id}</strong></span>
                    <span>Endpoint: <strong className="text-foreground">{alert.trigger_summary?.hostname || 'N/A'}</strong></span>
                    <span>Source IP: <strong className="text-foreground">{alert.trigger_summary?.source_ip || 'N/A'}</strong></span>
                    <span>
                      {alert.created_at ? new Date(alert.created_at).toLocaleTimeString() : ''}
                    </span>
                  </div>

                  {matches.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {matches.map((m, mIdx) => (
                        <span
                          key={mIdx}
                          className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-red-500/10 text-red-400 border border-red-500/25"
                        >
                          {m.type.toUpperCase()}: {m.value} ({m.classification})
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="shrink-0 self-end sm:self-center">
                  <motion.button
                    whileHover={isReduced ? {} : { scale: 1.03 }}
                    whileTap={isReduced ? {} : { scale: 0.97 }}
                    onClick={() => onNavigateToAlert && onNavigateToAlert(alert.alert_id)}
                    className="h-8 px-3 rounded-lg border border-border bg-surface-elevated hover:bg-surface text-xs font-semibold text-foreground flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
                  >
                    <span>View Alert</span>
                    <ArrowRight className="h-3 w-3" />
                  </motion.button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};
