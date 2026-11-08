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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Security Operations Overview
            </h1>
            <span
              className={cn(
                'inline-flex items-center gap-2 rounded-full px-2.5 py-0.5 text-[10px] font-mono font-bold border backdrop-blur-md shadow-sm transition-all',
                isConnected
                  ? 'border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-500/20 dark:text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.25)]'
                  : 'border-rose-600/30 bg-rose-500/10 text-rose-700 dark:border-rose-400/40 dark:bg-rose-500/20 dark:text-rose-300'
              )}
            >
              <span className="relative flex h-2 w-2 shrink-0">
                {isConnected && (
                  <span className="animate-radar absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-80" />
                )}
                <span className={cn('relative inline-flex rounded-full h-2 w-2', isConnected ? 'bg-emerald-500' : 'bg-rose-500')} />
              </span>
              {isConnected ? 'Live Telemetry' : 'Polling Sync'}
            </span>
          </div>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1">
            Real-time telemetry, threat detection pipeline, and active incident queue.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Time Window Buttons in a Signature Glass Pill Container */}
          <div className="glass-container rounded-full flex items-center gap-1 p-1 text-xs">
            {(['24h', '7d', '30d'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setTimeRange(r)}
                className={cn(
                  'rounded-full px-3 py-1 text-[11px] font-mono font-bold transition-all duration-200 active:scale-[0.98]',
                  timeRange === r
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30 border border-blue-500'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                )}
              >
                {r === '24h' ? '24 Hours' : r === '7d' ? '7 Days' : '30 Days'}
              </button>
            ))}
          </div>

          <button
            onClick={() => loadDashboardData()}
            disabled={isLoading}
            className="glass-pill rounded-full flex items-center gap-1.5 px-3.5 py-1.5 text-xs text-slate-800 dark:text-white font-semibold transition-all duration-150 shadow-glass-subtle hover:border-glass-highlight active:scale-[0.98] disabled:opacity-50"
            title="Refresh dashboard metrics"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-slate-600 dark:text-slate-300 transition-transform duration-500', isLoading && 'animate-spin')} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Error notification banner */}
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 backdrop-blur-md p-3.5 text-xs text-slate-900 dark:text-white flex items-center justify-between shadow-sm animate-card-reveal">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="font-semibold">{error}</span>
          </div>
          <button
            onClick={() => loadDashboardData()}
            className="underline underline-offset-2 hover:text-blue-600 dark:hover:text-blue-400 font-bold"
          >
            Retry
          </button>
        </div>
      )}

      {/* Metric Cards Grid with Staggered Entrance Animations and Hover Lifts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Ingested Events */}
        <div className="glass-regular glass-specular rounded-2xl p-4 shadow-glass-regular hover:shadow-glass-interactive hover:-translate-y-1 transition-all duration-200 group animate-card-reveal stagger-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Ingested Events
            </span>
            <div className="rounded-xl p-2 bg-blue-500/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 border border-blue-500/20 dark:border-blue-400/30 shadow-[0_0_12px_rgba(59,130,246,0.2)] group-hover:scale-105 transition-transform duration-200">
              <Activity className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-slate-900 dark:text-white">
              {isLoading && !metrics ? '...' : totalEvents.toLocaleString()}
            </span>
            <span className="flex items-center text-xs font-bold text-emerald-600 dark:text-emerald-400">
              <ArrowUpRight className="h-3 w-3" />
              Live
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 font-mono font-semibold">
            Avg velocity: <span className="text-slate-900 dark:text-slate-200 font-bold">{avgEps} EPS</span>
          </p>
        </div>

        {/* Metric 2: Active Alerts */}
        <div
          onClick={() => onNavigate && onNavigate('alerts')}
          className="glass-regular glass-specular rounded-2xl p-4 shadow-glass-regular hover:border-blue-400/40 hover:shadow-glass-interactive hover:-translate-y-1 transition-all duration-200 cursor-pointer group animate-card-reveal stagger-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
              Active Alerts
            </span>
            <div className="rounded-xl p-2 bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400 border border-amber-500/20 dark:border-amber-400/30 shadow-[0_0_12px_rgba(245,158,11,0.2)] group-hover:scale-105 transition-transform duration-200">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-slate-900 dark:text-white">
              {isLoading && !metrics ? '...' : activeAlerts}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {metrics?.alerts_by_status?.NEW ?? 0} new
            </span>
          </div>
          <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300 font-mono font-semibold">
            {criticalAlerts} Critical, {highAlerts} High, {mediumAlerts} Med, {lowAlerts} Low
          </p>
        </div>

        {/* Metric 3: Critical Incidents */}
        <div
          className={cn(
            'glass-regular glass-specular rounded-2xl p-4 shadow-glass-regular hover:shadow-glass-interactive hover:-translate-y-1 transition-all duration-200 group animate-card-reveal stagger-3',
            criticalAlerts > 0 && 'animate-threat-pulse'
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Critical Detections
            </span>
            <div className="rounded-xl p-2 bg-rose-500/10 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400 border border-rose-500/20 dark:border-rose-400/30 shadow-[0_0_12px_rgba(244,63,94,0.25)] group-hover:scale-105 transition-transform duration-200">
              <ShieldAlert className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-rose-600 dark:text-rose-400">
              {isLoading && !metrics ? '...' : criticalAlerts}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Immediate triage
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 font-mono font-semibold">
            SLA target: &lt; 15m response
          </p>
        </div>

        {/* Metric 4: Monitored Endpoints */}
        <div className="glass-regular glass-specular rounded-2xl p-4 shadow-glass-regular hover:shadow-glass-interactive hover:-translate-y-1 transition-all duration-200 group animate-card-reveal stagger-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Monitored Endpoints
            </span>
            <div className="rounded-xl p-2 bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 border border-emerald-500/20 dark:border-emerald-400/30 shadow-[0_0_12px_rgba(16,185,129,0.25)] group-hover:scale-105 transition-transform duration-200">
              <Server className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-slate-900 dark:text-white">
              {isLoading && !metrics ? '...' : `${onlineEndpoints} / ${totalEndpoints}`}
            </span>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
              {endpointOnlinePct}% Online
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 font-mono font-semibold">
            {offlineEndpoints} offline / disconnected
          </p>
        </div>
      </div>

      {/* Main Content Sections: Alert Queue & Telemetry Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Priority Alert Queue - 2 cols */}
        <div className="lg:col-span-2 glass-regular glass-specular rounded-2xl p-5 shadow-glass-regular space-y-4">
          <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Priority Alert Queue
              </h2>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                Active alerts generated by detection rule engine requiring analyst triage.
              </p>
            </div>
            {onNavigate && (
              <button
                onClick={() => onNavigate('alerts')}
                className="glass-pill flex items-center gap-1.5 px-3 py-1 text-[11px] font-mono font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-all duration-150 shadow-sm"
              >
                <span>View All Alerts</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Alert Queue Listing */}
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06] overflow-hidden">
            {isLoading && priorityAlerts.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 font-mono">
                Loading priority alerts...
              </div>
            )}

            {!isLoading && priorityAlerts.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-600 dark:text-slate-300 font-semibold">
                <CheckCircle2 className="h-6 w-6 text-emerald-500 dark:text-emerald-400 mx-auto mb-1.5" />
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
                  className="flex flex-col sm:flex-row sm:items-center justify-between py-3 gap-2 hover:bg-blue-500/[0.06] dark:hover:bg-blue-500/[0.12] px-3 rounded-xl transition-all duration-150"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <SeverityBadge severity={al.severity} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                        {al.title}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span>Endpoint:</span>
                        <span className="text-slate-900 dark:text-slate-200 font-bold">{hostname}</span>
                        {mitreTech && (
                          <>
                            <span className="text-slate-400 dark:text-slate-600">|</span>
                            <span>MITRE:</span>
                            <span className="text-blue-600 dark:text-blue-400 font-bold">{mitreTech}</span>
                          </>
                        )}
                        <span className="text-slate-400 dark:text-slate-600">|</span>
                        <StatusBadge status={al.status} />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-right shrink-0">
                    <span className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400" title={new Date(al.created_at).toISOString()}>
                      {dateStr}
                    </span>
                    <button
                      onClick={() => setSelectedAlertId(al.alert_id)}
                      className="glass-pill px-3 py-1 text-[11px] text-slate-900 dark:text-white font-bold transition-all duration-150 shadow-glass-subtle hover:border-blue-400/50 active:scale-[0.98]"
                    >
                      Investigate
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Trend Chart: Alert Volumes Over Time */}
          <div className="border-t border-black/[0.08] dark:border-white/[0.08] pt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                Detection Velocity Trend ({timeRange})
              </span>
              <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-400">
                Peak: <span className="text-blue-600 dark:text-blue-400">{maxTrendValue}</span> detections/bucket
              </span>
            </div>

            {trends.length > 0 ? (
              <div className="h-22 w-full flex items-end gap-1.5 pt-2 bg-black/[0.02] dark:bg-white/[0.02] rounded-xl p-3 border border-black/[0.06] dark:border-white/[0.08]">
                {trends.map((t, idx) => {
                  const pct = Math.max(10, Math.round((t.total / maxTrendValue) * 100));
                  return (
                    <div
                      key={idx}
                      className="flex-1 flex flex-col items-center group relative h-full justify-end"
                    >
                      <div
                        style={{ height: `${pct}%` }}
                        className="w-full rounded-t-md bg-gradient-to-t from-blue-600/50 via-blue-500/80 to-blue-400 dark:from-blue-600/60 dark:via-blue-500 dark:to-cyan-400 border-t border-cyan-300 dark:border-cyan-200 hover:brightness-125 transition-[height,filter] duration-300 ease-out cursor-pointer shadow-[0_0_8px_rgba(59,130,246,0.25)]"
                        title={`${t.timestamp}: ${t.total} alerts (Critical: ${t.CRITICAL}, High: ${t.HIGH})`}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="h-16 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 font-mono bg-black/[0.02] dark:bg-white/[0.02] rounded-xl border border-black/[0.06] dark:border-white/[0.08]">
                Telemetry baseline accumulating...
              </div>
            )}
          </div>
        </div>

        {/* Right Rail: Affected Endpoints & Pipeline Health */}
        <div className="space-y-4">
          {/* Top Affected Endpoints */}
          <div className="glass-regular glass-specular rounded-2xl p-4 shadow-glass-regular">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white border-b border-black/[0.08] dark:border-white/[0.08] pb-2 flex items-center justify-between">
              <span>Top Affected Endpoints</span>
              <Server className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            </h2>
            <div className="mt-3 space-y-2">
              {topEndpoints.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-2 text-center font-medium">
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
                      className="flex items-center justify-between py-1.5 px-2.5 rounded-xl hover:bg-blue-500/[0.06] dark:hover:bg-blue-500/[0.12] text-xs transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-slate-900 dark:text-slate-100 font-bold">{ep.hostname}</span>
                        <SeverityBadge severity={highestSev} />
                      </div>
                      <span className="font-mono text-slate-600 dark:text-slate-400 text-[11px] font-bold">
                        {ep.total_alerts} alert{ep.total_alerts > 1 ? 's' : ''}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Pipeline Health */}
          <div className="glass-regular glass-specular rounded-2xl p-4 shadow-glass-regular">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white border-b border-black/[0.08] dark:border-white/[0.08] pb-2">
              Pipeline Health
            </h2>
            <div className="mt-3 space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Backend API (Express)</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-mono font-bold">Ready :3000</span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full w-full shadow-[0_0_8px_rgba(16,185,129,0.4)]"></div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Detection Engine (FastAPI)</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-mono font-bold">Ready :8000</span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full w-full shadow-[0_0_8px_rgba(16,185,129,0.4)]"></div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Storage (MongoDB)</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-mono font-bold">:27017</span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full w-full shadow-[0_0_8px_rgba(16,185,129,0.4)]"></div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Socket.IO Broadcast Stream</span>
                  <span
                    className={cn(
                      'font-mono font-bold',
                      isConnected ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    )}
                  >
                    {isConnected ? 'Active Room Sync' : 'Reconnecting...'}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] overflow-hidden">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-300',
                      isConnected ? 'bg-emerald-500 w-full shadow-[0_0_8px_rgba(16,185,129,0.4)]' : 'bg-rose-500 w-1/3'
                    )}
                  ></div>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Security Activity Stream */}
          <div className="glass-regular glass-specular rounded-2xl p-4 shadow-glass-regular">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white border-b border-black/[0.08] dark:border-white/[0.08] pb-2">
              Recent Triage Activity
            </h2>
            <div className="mt-3 space-y-2.5 text-xs">
              {recentActivity.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-2 text-center font-medium">
                  No recent analyst activity logged.
                </p>
              ) : (
                recentActivity.slice(0, 5).map((act, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 py-1">
                    <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 border border-blue-500/20 dark:border-blue-400/30 mt-0.5 shrink-0">
                      <UserCheck className="h-3 w-3" />
                    </div>
                    <div>
                      <div className="text-slate-900 dark:text-white">
                        <span className="font-bold">{act.actor}</span> {act.status.toLowerCase()}:{' '}
                        <span className="text-slate-600 dark:text-slate-300 font-medium">{act.title}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono font-semibold mt-0.5">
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
