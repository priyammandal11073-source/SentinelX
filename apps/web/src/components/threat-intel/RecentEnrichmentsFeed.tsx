import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  RefreshCw,
  Zap,
  Server,
  Clock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { getAlerts, getEnrichmentHistory } from '../../services/api';
import { IAlert } from '../../types/alert';
import { IThreatIntelMatchLog } from '../../types/threatIntel';
import { getSeverityBadge, getTypeIcon, getClassificationColor } from './ThreatIntelUtils';
import { useReducedMotionPreference } from '../../lib/motion';

interface RecentEnrichmentsFeedProps {
  onNavigateToAlert?: (alertId: string) => void;
}

export const RecentEnrichmentsFeed: React.FC<RecentEnrichmentsFeedProps> = ({
  onNavigateToAlert,
}) => {
  const { authFetch } = useAuth();
  const { socket } = useSocket();
  const isReduced = useReducedMotionPreference();

  const [viewMode, setViewMode] = useState<'matches' | 'alerts'>('matches');
  const [matchLogs, setMatchLogs] = useState<IThreatIntelMatchLog[]>([]);
  const [enrichedAlerts, setEnrichedAlerts] = useState<IAlert[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadMatchLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getEnrichmentHistory(authFetch, { limit: 30 });
      setMatchLogs(res.matches || []);
    } catch {
      // Fallback
    } finally {
      setIsLoading(false);
    }
  }, [authFetch]);

  const loadAlerts = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getAlerts(authFetch, { limit: 50 });
      const matched = (res.alerts || []).filter(
        (a) => a.threat_intel_matches && a.threat_intel_matches.length > 0
      );
      setEnrichedAlerts(matched.length > 0 ? matched : res.alerts.slice(0, 5));
    } catch {
      // Fallback
    } finally {
      setIsLoading(false);
    }
  }, [authFetch]);

  const loadData = useCallback(() => {
    if (viewMode === 'matches') {
      loadMatchLogs();
    } else {
      loadAlerts();
    }
  }, [viewMode, loadMatchLogs, loadAlerts]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Real-time socket updates for live IOC matches
  useEffect(() => {
    if (!socket) return;
    const handleMatch = () => {
      loadData();
    };
    socket.on('threat-intel:match', handleMatch);
    return () => {
      socket.off('threat-intel:match', handleMatch);
    };
  }, [socket, loadData]);

  return (
    <div className="soc-card rounded-xl border border-[#E4E2DC] dark:border-white/10 overflow-hidden shadow-xs space-y-4 p-5 sm:p-6 select-none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg flex items-center justify-center bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <Activity className="h-3.5 w-3.5" />
            </span>
            Recent Threat Intel Telemetry Enrichments
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            Automated correlation feed matching endpoint security events and alerts with local indicators.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          {/* View mode toggle */}
          <div className="flex items-center p-0.5 rounded-lg border border-border bg-muted/40 text-[11px] font-mono">
            <button
              onClick={() => setViewMode('matches')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                viewMode === 'matches'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Match History ({matchLogs.length})
            </button>
            <button
              onClick={() => setViewMode('alerts')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                viewMode === 'alerts'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Correlated Alerts
            </button>
          </div>

          <motion.button
            whileHover={isReduced ? {} : { scale: 1.05 }}
            whileTap={isReduced ? {} : { scale: 0.95 }}
            onClick={loadData}
            className="p-2 rounded-xl border border-border bg-surface-elevated/70 hover:bg-surface text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            title="Refresh Feed"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin text-primary' : ''}`} />
          </motion.button>
        </div>
      </div>

      {isLoading ? (
        <div className="p-12 text-center text-muted-foreground flex flex-col items-center justify-center gap-2 font-mono">
          <RefreshCw className="h-5 w-5 animate-spin text-primary" />
          <span className="text-xs">Querying telemetry correlations...</span>
        </div>
      ) : viewMode === 'matches' ? (
        matchLogs.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground text-xs font-mono">
            No telemetry indicator match logs recorded in database yet.
          </div>
        ) : (
          <div className="divide-y divide-[#E4E2DC]/60 dark:divide-white/[0.04]">
            {matchLogs.map((log, idx) => (
              <motion.div
                key={log._id || idx}
                initial={isReduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: idx * 0.03, ease: [0.16, 1, 0.3, 1] }}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#E52D20]/[0.02] dark:hover:bg-white/[0.03] transition-colors rounded-xl px-3 group"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-muted-foreground">
                      {getTypeIcon(log.indicator_type, 'h-3.5 w-3.5 text-primary')}
                      <span className="uppercase font-bold">{log.indicator_type}</span>
                    </span>
                    <span className="font-mono text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                      {log.indicator_value}
                    </span>
                    {getSeverityBadge(log.severity)}
                    <span
                      className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded border ${getClassificationColor(
                        log.classification
                      )}`}
                    >
                      {log.classification}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-[var(--line)] flex items-center gap-1 font-semibold">
                      <Zap className="h-2.5 w-2.5" />
                      <span>{log.confidence}% Confidence</span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-muted-foreground">
                    <span className="flex items-center gap-1">
                      Target: <strong className="text-foreground uppercase">{log.target_type}</strong> (
                      <span className="truncate max-w-[140px]" title={log.target_id}>{log.target_id}</span>)
                    </span>
                    {log.endpoint_hostname && (
                      <span className="flex items-center gap-1">
                        <Server className="h-3 w-3 text-muted-foreground" />
                        Host: <strong className="text-foreground">{log.endpoint_hostname}</strong>
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3 text-muted-foreground" />
                      {new Date(log.matched_at).toLocaleString()}
                    </span>
                  </div>
                </div>

                {log.target_type === 'alert' && (
                  <div className="shrink-0 self-end sm:self-center">
                    <motion.button
                      whileHover={isReduced ? {} : { scale: 1.03 }}
                      whileTap={isReduced ? {} : { scale: 0.97 }}
                      onClick={() => onNavigateToAlert && onNavigateToAlert(log.target_id)}
                      className="h-8 px-3 rounded-lg border border-border bg-surface-elevated hover:bg-surface text-xs font-semibold text-foreground flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
                    >
                      <span>View Alert</span>
                      <ArrowRight className="h-3 w-3" />
                    </motion.button>
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        )
      ) : (
        enrichedAlerts.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground text-xs font-mono">
            No IOC match enrichments recorded in alerts in the last 24 hours.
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
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-[var(--line)] flex items-center gap-1 font-semibold">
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
                            className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-red-500/10 text-red-400 border border-[var(--line)]"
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
        )
      )}
    </div>
  );
};
