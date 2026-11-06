import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  AlertTriangle,
  ShieldAlert,
  Server,
  ArrowUpRight,
  RefreshCw,
  ChevronRight,
  UserCheck,
  Radio,
  BarChart3,
  CheckCircle2,
} from 'lucide-react';
import {
  DashboardMetrics,
  AlertTrendPoint,
  AffectedEndpointStat,
  SecurityActivityItem,
} from '../types/dashboard';
import { IAlert } from '../types/alert';
import {
  getDashboardMetrics,
  getAlertTrends,
  getTopEndpoints,
  getRecentActivity,
  getAlerts,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { SeverityBadge } from '../components/alerts/SeverityBadge';
import { StatusBadge } from '../components/alerts/StatusBadge';
import { AlertDetailsModal } from '../components/alerts/AlertDetailsModal';
import { cn } from '../lib/utils';

interface DashboardPageProps {
  onNavigate?: (moduleId: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { authFetch } = useAuth();
  const { onMetricsUpdate, onAlertNew, onAlertStatus, onEndpointStatus, isConnected } = useSocket();

  // Time range selector
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d'>('24h');

  // Live backend data
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [trends, setTrends] = useState<AlertTrendPoint[]>([]);
  const [topEndpoints, setTopEndpoints] = useState<AffectedEndpointStat[]>([]);
  const [recentActivity, setRecentActivity] = useState<SecurityActivityItem[]>([]);
  const [priorityAlerts, setPriorityAlerts] = useState<IAlert[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Investigation Modal
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);

  // Fetch all dashboard data
  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [metricsRes, trendsRes, endpointsRes, activityRes, alertsRes] = await Promise.all([
        getDashboardMetrics(authFetch, timeRange),
        getAlertTrends(authFetch, timeRange),
        getTopEndpoints(authFetch, 5),
        getRecentActivity(authFetch, 8),
        getAlerts(authFetch, { limit: 5, sort_by: 'created_at', sort_order: 'desc' }),
      ]);

      setMetrics(metricsRes);
      setTrends(trendsRes || []);
      setTopEndpoints(endpointsRes || []);
      setRecentActivity(activityRes || []);
      setPriorityAlerts(alertsRes.alerts || []);
    } catch (err: any) {
      console.error('Failed to load dashboard data:', err);
      setError(err.message || 'Failed to communicate with SentinelX analytics APIs');
    } finally {
      setIsLoading(false);
    }
  }, [authFetch, timeRange]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Real-time socket handlers
  useEffect(() => {
    const unsubMetrics = onMetricsUpdate((updatedMetrics: DashboardMetrics) => {
      setMetrics(updatedMetrics);
    });

    const unsubAlertNew = onAlertNew((newAlert: IAlert) => {
      setPriorityAlerts((prev) => [newAlert, ...prev.slice(0, 4)]);
      // Increment active alerts in metric card
      setMetrics((prev: DashboardMetrics | null) => {
        if (!prev) return prev;
        const sev = newAlert.severity;
        return {
          ...prev,
          total_alerts: prev.total_alerts + 1,
          open_triage_alerts: prev.open_triage_alerts + 1,
          critical_and_high_alerts:
            sev === 'CRITICAL' || sev === 'HIGH'
              ? prev.critical_and_high_alerts + 1
              : prev.critical_and_high_alerts,
          active_alerts_by_severity: {
            ...prev.active_alerts_by_severity,
            [sev]: (prev.active_alerts_by_severity[sev] || 0) + 1,
          },
        };
      });
    });

    const unsubAlertStatus = onAlertStatus((data: { alert_id: string; status: any }) => {
      setPriorityAlerts((prev) =>
        prev.map((al) => (al.alert_id === data.alert_id ? { ...al, status: data.status } : al))
      );
    });

    const unsubEndpointStatus = onEndpointStatus((endpointData: any) => {
      if (endpointData?.online !== undefined && endpointData?.total !== undefined) {
        setMetrics((prev: DashboardMetrics | null) => {
          if (!prev) return prev;
          return {
            ...prev,
            agent_status: {
              ...prev.agent_status,
              total: endpointData.total,
              online: endpointData.online,
              offline: endpointData.total - endpointData.online,
            },
          };
        });
      }
    });

    return () => {
      unsubMetrics();
      unsubAlertNew();
      unsubAlertStatus();
      unsubEndpointStatus();
    };
  }, [onMetricsUpdate, onAlertNew, onAlertStatus, onEndpointStatus]);

  // Derived metrics with fallbacks
  const totalEvents = metrics?.total_events ?? 0;
  const avgEps = metrics?.ingestion_velocity_eps ?? 0;
  const activeAlerts = metrics?.open_triage_alerts ?? metrics?.total_alerts ?? 0;
  const criticalAlerts = metrics?.active_alerts_by_severity?.CRITICAL ?? 0;
  const highAlerts = metrics?.active_alerts_by_severity?.HIGH ?? 0;
  const mediumAlerts = metrics?.active_alerts_by_severity?.MEDIUM ?? 0;
  const lowAlerts = metrics?.active_alerts_by_severity?.LOW ?? 0;
  const totalEndpoints = metrics?.agent_status?.total ?? 0;
  const onlineEndpoints = metrics?.agent_status?.online ?? 0;
  const offlineEndpoints = metrics?.agent_status?.offline ?? 0;
  const endpointOnlinePct = totalEndpoints > 0 ? Math.round((onlineEndpoints / totalEndpoints) * 100) : 100;

  // Simple trend peak value
  const maxTrendValue = Math.max(...trends.map((t) => t.total), 1);

  return (
    <div className="space-y-6">
      {/* Top Banner / Headline */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              Security Operations Overview
            </h1>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-mono font-medium border',
                isConnected
                  ? 'border-status-online/30 bg-status-online/10 text-status-online'
                  : 'border-status-offline/30 bg-status-offline/10 text-status-offline'
              )}
            >
              <Radio className={cn('h-2.5 w-2.5', isConnected && 'animate-pulse')} />
              {isConnected ? 'Live Telemetry' : 'Polling Sync'}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time telemetry, threat detection pipeline, and active incident queue.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Time Window Buttons */}
          <div className="flex items-center gap-1 rounded-sm border border-border bg-surface-elevated p-1 text-xs">
            {(['24h', '7d', '30d'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setTimeRange(r)}
                className={cn(
                  'rounded px-2 py-0.5 text-[11px] font-mono font-medium transition-colors',
                  timeRange === r
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {r === '24h' ? '24 Hours' : r === '7d' ? '7 Days' : '30 Days'}
              </button>
            ))}
          </div>

          <button
            onClick={() => loadDashboardData()}
            disabled={isLoading}
            className="flex items-center gap-1.5 rounded-sm border border-border bg-surface-elevated px-2.5 py-1 text-xs text-foreground hover:bg-muted transition-colors disabled:opacity-50"
            title="Refresh dashboard metrics"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-muted-foreground', isLoading && 'animate-spin')} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Error notification banner */}
      {error && (
        <div className="rounded-md border border-severity-high/30 bg-severity-high/10 p-3 text-xs text-foreground flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-severity-high" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => loadDashboardData()}
            className="underline underline-offset-2 hover:text-foreground"
          >
            Retry
          </button>
        </div>
      )}

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Ingested Events */}
        <div className="rounded-lg border border-border bg-surface p-4 shadow-sm hover:border-muted-foreground/30 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Total Ingested Events
            </span>
            <div className="rounded p-1 bg-surface-elevated text-primary">
              <Activity className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tracking-tight text-foreground">
              {isLoading && !metrics ? '...' : totalEvents.toLocaleString()}
            </span>
            <span className="flex items-center text-xs font-medium text-status-online">
              <ArrowUpRight className="h-3 w-3" />
              Live
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground font-mono">
            Avg velocity: {avgEps} EPS
          </p>
        </div>

        {/* Metric 2: Active Alerts */}
        <div
          onClick={() => onNavigate && onNavigate('alerts')}
          className="rounded-lg border border-border bg-surface p-4 shadow-sm hover:border-muted-foreground/30 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider group-hover:text-foreground">
              Active Alerts
            </span>
            <div className="rounded p-1 bg-surface-elevated text-severity-high">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tracking-tight text-foreground">
              {isLoading && !metrics ? '...' : activeAlerts}
            </span>
            <span className="text-xs text-muted-foreground">
              {metrics?.alerts_by_status?.NEW ?? 0} new
            </span>
          </div>
          <p className="mt-1 text-[11px] text-severity-high font-mono">
            {criticalAlerts} Critical, {highAlerts} High, {mediumAlerts} Med, {lowAlerts} Low
          </p>
        </div>

        {/* Metric 3: Critical Incidents */}
        <div className="rounded-lg border border-border bg-surface p-4 shadow-sm hover:border-muted-foreground/30 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Critical Detections
            </span>
            <div className="rounded p-1 bg-surface-elevated text-severity-critical">
              <ShieldAlert className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tracking-tight text-severity-critical">
              {isLoading && !metrics ? '...' : criticalAlerts}
            </span>
            <span className="text-xs text-muted-foreground">
              Requires immediate action
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground font-mono">
            SLA target: &lt; 15m response
          </p>
        </div>

        {/* Metric 4: Monitored Endpoints */}
        <div className="rounded-lg border border-border bg-surface p-4 shadow-sm hover:border-muted-foreground/30 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Monitored Endpoints
            </span>
            <div className="rounded p-1 bg-surface-elevated text-status-online">
              <Server className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tracking-tight text-foreground">
              {isLoading && !metrics ? '...' : `${onlineEndpoints} / ${totalEndpoints}`}
            </span>
            <span className="text-xs font-medium text-status-online">
              {endpointOnlinePct}% Online
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground font-mono">
            {offlineEndpoints} offline / disconnected
          </p>
        </div>
      </div>

      {/* Main Content Sections: Alert Queue & Telemetry Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Priority Alert Queue - 2 cols */}
        <div className="lg:col-span-2 rounded-lg border border-border bg-surface p-4 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Priority Alert Queue
              </h2>
              <p className="text-xs text-muted-foreground">
                Active alerts generated by detection rule engine requiring analyst triage.
              </p>
            </div>
            {onNavigate && (
              <button
                onClick={() => onNavigate('alerts')}
                className="flex items-center gap-1 rounded-sm bg-surface-elevated px-2 py-1 text-[11px] font-mono text-primary hover:text-primary/80 border border-border transition-colors"
              >
                <span>View All Alerts</span>
                <ChevronRight className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Alert Queue Listing */}
          <div className="divide-y divide-border overflow-hidden">
            {isLoading && priorityAlerts.length === 0 && (
              <div className="py-8 text-center text-xs text-muted-foreground font-mono">
                Loading priority alerts...
              </div>
            )}

            {!isLoading && priorityAlerts.length === 0 && (
              <div className="py-8 text-center text-xs text-muted-foreground">
                <CheckCircle2 className="h-6 w-6 text-status-online mx-auto mb-1.5" />
                No active priority alerts requiring triage.
              </div>
            )}

            {priorityAlerts.map((al) => {
              const hostname = al.trigger_summary?.hostname || al.endpoint_details?.hostname || 'Unknown Host';
              const mitreTech = al.mitre_mappings?.[0]?.technique_id;
              const dateStr = new Date(al.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

              return (
                <div
                  key={al.alert_id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between py-2.5 gap-2 hover:bg-surface-elevated/50 px-2 rounded-md transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <SeverityBadge severity={al.severity} />
                    <div>
                      <div className="text-xs font-medium text-foreground line-clamp-1">
                        {al.title}
                      </div>
                      <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                        Endpoint: <span className="text-foreground">{hostname}</span>
                        {mitreTech && (
                          <>
                            {' | MITRE: '}
                            <span className="text-primary">{mitreTech}</span>
                          </>
                        )}
                        {' | '}
                        <StatusBadge status={al.status} />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-right">
                    <span className="text-[11px] font-mono text-muted-foreground" title={new Date(al.created_at).toISOString()}>
                      {dateStr}
                    </span>
                    <button
                      onClick={() => setSelectedAlertId(al.alert_id)}
                      className="rounded border border-border bg-surface-elevated px-2 py-1 text-[11px] text-foreground hover:bg-muted font-medium transition-colors"
                    >
                      Investigate
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Trend Chart: Alert Volumes Over Time */}
          <div className="border-t border-border pt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-foreground flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5 text-primary" />
                Detection Velocity Trend ({timeRange})
              </span>
              <span className="text-[10px] font-mono text-muted-foreground">
                Peak: {maxTrendValue} detections/bucket
              </span>
            </div>

            {trends.length > 0 ? (
              <div className="h-20 w-full flex items-end gap-1 pt-2 bg-surface-elevated/30 rounded p-2">
                {trends.map((t, idx) => {
                  const pct = Math.max(8, Math.round((t.total / maxTrendValue) * 100));
                  return (
                    <div
                      key={idx}
                      className="flex-1 flex flex-col items-center group relative h-full justify-end"
                    >
                      <div
                        style={{ height: `${pct}%` }}
                        className="w-full rounded-t bg-primary/70 hover:bg-primary transition-all cursor-pointer"
                        title={`${t.timestamp}: ${t.total} alerts (Critical: ${t.CRITICAL}, High: ${t.HIGH})`}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="h-16 flex items-center justify-center text-xs text-muted-foreground font-mono bg-surface-elevated/20 rounded">
                Telemetry baseline accumulating...
              </div>
            )}
          </div>
        </div>

        {/* Right Rail: Affected Endpoints & Pipeline Health */}
        <div className="space-y-4">
          {/* Top Affected Endpoints */}
          <div className="rounded-lg border border-border bg-surface p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2 flex items-center justify-between">
              <span>Top Affected Endpoints</span>
              <Server className="h-3.5 w-3.5 text-muted-foreground" />
            </h2>
            <div className="mt-3 space-y-2">
              {topEndpoints.length === 0 ? (
                <p className="text-xs text-muted-foreground py-2 text-center">
                  No compromised endpoints detected.
                </p>
              ) : (
                topEndpoints.map((ep, idx) => {
                  const highestSev =
                    ep.critical_count > 0
                      ? 'CRITICAL'
                      : ep.high_count > 0
                      ? 'HIGH'
                      : ep.medium_count > 0
                      ? 'MEDIUM'
                      : 'LOW';

                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-surface-elevated text-xs transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-foreground font-medium">{ep.hostname}</span>
                        <SeverityBadge severity={highestSev} />
                      </div>
                      <span className="font-mono text-muted-foreground text-[11px]">
                        {ep.total_alerts} alert{ep.total_alerts > 1 ? 's' : ''}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Pipeline Health */}
          <div className="rounded-lg border border-border bg-surface p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2">
              Pipeline Health
            </h2>
            <div className="mt-3 space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Backend API (Express)</span>
                  <span className="text-status-online font-mono font-medium">Ready :3000</span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-surface-elevated overflow-hidden">
                  <div className="h-full bg-status-online rounded-full w-full"></div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Detection Engine (FastAPI)</span>
                  <span className="text-status-online font-mono font-medium">Ready :8000</span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-surface-elevated overflow-hidden">
                  <div className="h-full bg-status-online rounded-full w-full"></div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Storage (MongoDB)</span>
                  <span className="text-status-online font-mono font-medium">:27017</span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-surface-elevated overflow-hidden">
                  <div className="h-full bg-status-online rounded-full w-full"></div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Socket.IO Broadcast Stream</span>
                  <span
                    className={cn(
                      'font-mono font-medium',
                      isConnected ? 'text-status-online' : 'text-status-offline'
                    )}
                  >
                    {isConnected ? 'Active Room Sync' : 'Reconnecting...'}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-surface-elevated overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full',
                      isConnected ? 'bg-status-online w-full' : 'bg-status-offline w-1/3'
                    )}
                  ></div>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Security Activity Stream */}
          <div className="rounded-lg border border-border bg-surface p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2">
              Recent Triage Activity
            </h2>
            <div className="mt-3 space-y-2.5 text-xs">
              {recentActivity.length === 0 ? (
                <p className="text-xs text-muted-foreground py-2 text-center">
                  No recent analyst activity logged.
                </p>
              ) : (
                recentActivity.slice(0, 5).map((act, idx) => (
                  <div key={idx} className="flex items-start gap-2 py-1">
                    <UserCheck className="h-3.5 w-3.5 text-primary mt-0.5 shrink-0" />
                    <div>
                      <div className="text-foreground">
                        <span className="font-semibold">{act.actor}</span> {act.status.toLowerCase()}:{' '}
                        <span className="text-muted-foreground">{act.title}</span>
                      </div>
                      <div className="text-[10px] text-muted-foreground font-mono mt-0.5">
                        {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        {act.details?.note && ` — "${act.details.note}"`}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Investigation Workspace Modal */}
      {selectedAlertId && (
        <AlertDetailsModal
          alertId={selectedAlertId}
          onClose={() => setSelectedAlertId(null)}
          onAlertUpdated={(updated) => {
            setPriorityAlerts((prev) =>
              prev.map((a) => (a.alert_id === updated.alert_id ? updated : a))
            );
          }}
          onSelectAlert={(nextId) => setSelectedAlertId(nextId)}
        />
      )}
    </div>
  );
};
