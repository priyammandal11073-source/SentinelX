import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  ShieldAlert,
  Server,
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
import { useToast } from '../components/toast/ToastContext';
import { AnimatedCounter, LivePulse } from '../components/common';
import { HostTopologyWidget } from '../components/topology';
import {
  staggerContainerVariants,
  staggerItemVariants,
  useReducedMotionPreference,
  getAccessibleVariants,
} from '../lib/motion';
import { cn } from '../lib/utils';

interface DashboardPageProps {
  onNavigate?: (moduleId: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { authFetch } = useAuth();
  const { onMetricsUpdate, onAlertNew, onAlertStatus, onEndpointStatus, isConnected } = useSocket();
  const { toast } = useToast();

  // Time range selector
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d'>('24h');

  // Live backend data
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [trends, setTrends] = useState<AlertTrendPoint[]>([]);
  const [topEndpoints, setTopEndpoints] = useState<AffectedEndpointStat[]>([]);
  const [recentActivity, setRecentActivity] = useState<SecurityActivityItem[]>([]);
  const [priorityAlerts, setPriorityAlerts] = useState<IAlert[]>([]);
  const [highlightedAlertId, setHighlightedAlertId] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Investigation Modal
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);

  // Prevent re-playing entrance animations on subsequent minor refreshes
  const hasMountedRef = useRef(false);
  const isReduced = useReducedMotionPreference();
  const accessibleStaggerContainer = getAccessibleVariants(staggerContainerVariants, isReduced);
  const accessibleStaggerItem = getAccessibleVariants(staggerItemVariants, isReduced);

  useEffect(() => {
    hasMountedRef.current = true;
  }, []);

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
      setHighlightedAlertId(newAlert.alert_id);
      setTimeout(() => {
        setHighlightedAlertId((curr) => (curr === newAlert.alert_id ? null : curr));
      }, 1400);

      if (newAlert.severity === 'CRITICAL') {
        toast.error(`Critical Alert Detected: ${newAlert.title}`);
      }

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
                'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-mono font-medium border select-none',
                isConnected
                  ? 'border-status-online/30 bg-status-online/15 text-status-online'
                  : 'border-severity-critical/30 bg-severity-critical/15 text-severity-critical'
              )}
            >
              <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', isConnected ? 'bg-status-online' : 'bg-severity-critical')} />
              {isConnected ? 'Live telemetry' : 'Polling sync'}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Real-time telemetry, threat detection pipeline, and active incident queue.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Time Window Buttons in an Emil Kowalski-crafted Segmented Control */}
          <div className="relative flex items-center p-1 rounded-lg border border-border/80 bg-surface text-xs select-none">
            {(['24h', '7d', '30d'] as const).map((r) => {
              const isSelected = timeRange === r;
              return (
                <button
                  key={r}
                  onClick={() => setTimeRange(r)}
                  className={cn(
                    'relative z-10 rounded-md px-3 py-1 text-xs font-mono font-medium transition-colors duration-fast select-none',
                    isSelected
                      ? 'text-primary-foreground font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {isSelected && (
                    <motion.div
                      layoutId="dashboard-time-pill"
                      className="absolute inset-0 z-[-1] rounded-md bg-primary shadow-sm"
                      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                    />
                  )}
                  {r === '24h' ? '24 Hours' : r === '7d' ? '7 Days' : '30 Days'}
                </button>
              );
            })}
          </div>

          <button
            onClick={async () => {
              await loadDashboardData();
              toast.info('Dashboard telemetry refreshed');
            }}
            disabled={isLoading}
            className="h-8 flex items-center gap-1.5 px-3 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-xs font-medium text-foreground transition-colors duration-fast disabled:opacity-50 active:scale-[0.98]"
            title="Refresh dashboard metrics"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform duration-500', isLoading && 'animate-spin')} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Error notification banner */}
      {error && (
        <div className="rounded-xl border border-severity-critical/40 bg-severity-critical/10 p-3.5 text-xs text-foreground flex items-center justify-between shadow-sm animate-card-reveal">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 text-severity-critical shrink-0" />
            <span className="font-medium">{error}</span>
          </div>
          <button
            onClick={() => loadDashboardData()}
            className="underline underline-offset-2 hover:text-primary font-medium"
          >
            Retry
          </button>
        </div>
      )}

      {/* Metric Cards Grid with Staggered Entrance Animations */}
      <motion.div
        variants={accessibleStaggerContainer}
        initial={hasMountedRef.current ? false : 'initial'}
        animate="animate"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        {/* Metric 1: Ingested Events */}
        <motion.div
          variants={accessibleStaggerItem}
          className="rounded-xl border border-glass-border glass-regular glass-specular p-4 shadow-glass-subtle hover:border-glass-border-highlight hover:-translate-y-0.5 transition-[transform,border-color] duration-fast group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Total ingested events
            </span>
            <div className="rounded-lg p-2 bg-surface-elevated text-muted-foreground border border-border">
              <Activity className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight tabular-nums text-foreground">
              {isLoading && !metrics ? (
                '...'
              ) : (
                <AnimatedCounter value={totalEvents} flashOnChange />
              )}
            </span>
            <span className="flex items-center gap-1.5 text-xs font-mono font-medium text-status-online tabular-nums">
              <LivePulse color="emerald" size="xs" />
              Live
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground font-mono">
            Avg velocity: <span className="text-foreground font-medium tabular-nums">{avgEps} EPS</span>
          </p>
        </motion.div>

        {/* Metric 2: Active Alerts */}
        <motion.div
          variants={accessibleStaggerItem}
          onClick={() => onNavigate && onNavigate('alerts')}
          className="rounded-xl border border-glass-border glass-regular glass-specular p-4 shadow-glass-subtle hover:border-primary/40 hover:-translate-y-0.5 transition-[transform,border-color] duration-fast cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground group-hover:text-foreground transition-colors duration-fast">
              Active alerts
            </span>
            <div className="rounded-lg p-2 bg-surface-elevated text-severity-medium border border-border">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight tabular-nums text-foreground">
              {isLoading && !metrics ? (
                '...'
              ) : (
                <AnimatedCounter value={activeAlerts} flashOnChange />
              )}
            </span>
            <span className="text-xs text-muted-foreground font-mono tabular-nums">
              {metrics?.alerts_by_status?.NEW ?? 0} new
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground font-mono tabular-nums">
            {criticalAlerts} Critical, {highAlerts} High, {mediumAlerts} Med, {lowAlerts} Low
          </p>
        </motion.div>

        {/* Metric 3: Critical Incidents */}
        <motion.div
          variants={accessibleStaggerItem}
          className="rounded-xl border border-glass-border glass-regular glass-specular p-4 shadow-glass-subtle hover:border-glass-border-highlight hover:-translate-y-0.5 transition-[transform,border-color] duration-fast group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Critical detections
            </span>
            <div className="rounded-lg p-2 bg-surface-elevated text-severity-critical border border-border">
              <ShieldAlert className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight tabular-nums text-severity-critical">
              {isLoading && !metrics ? (
                '...'
              ) : (
                <AnimatedCounter value={criticalAlerts} flashOnChange />
              )}
            </span>
            <span className="text-xs text-muted-foreground font-mono">
              Immediate triage
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground font-mono tabular-nums">
            SLA target: &lt; 15m response
          </p>
        </motion.div>

        {/* Metric 4: Monitored Endpoints */}
        <motion.div
          variants={accessibleStaggerItem}
          className="rounded-xl border border-glass-border glass-regular glass-specular p-4 shadow-glass-subtle hover:border-glass-border-highlight hover:-translate-y-0.5 transition-[transform,border-color] duration-fast group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Monitored endpoints
            </span>
            <div className="rounded-lg p-2 bg-surface-elevated text-status-online border border-border">
              <Server className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight tabular-nums text-foreground">
              {isLoading && !metrics ? (
                '...'
              ) : (
                <>
                  <AnimatedCounter value={onlineEndpoints} /> / {totalEndpoints}
                </>
              )}
            </span>
            <span className="flex items-center gap-1.5 text-xs font-mono font-medium text-status-online tabular-nums">
              <LivePulse color="emerald" size="xs" />
              {endpointOnlinePct}% Online
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground font-mono tabular-nums">
            {offlineEndpoints} offline or pending
          </p>
        </motion.div>
      </motion.div>

      {/* Live Host Topology & Event Bus - Signature SOC Interactive Instrument */}
      <motion.div
        variants={accessibleStaggerItem}
        initial={hasMountedRef.current ? false : 'initial'}
        animate="animate"
        className="w-full"
      >
        <HostTopologyWidget
          onSelectHost={(_hostId) => {
            if (onNavigate) onNavigate('endpoints');
          }}
        />
      </motion.div>

      {/* Main Content Sections: Alert Queue & Telemetry Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Priority Alert Queue - 2 cols */}
        <div className="lg:col-span-2 rounded-xl border border-glass-border glass-regular glass-specular p-5 shadow-glass-subtle space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Priority Alert Queue
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Active alerts generated by detection rule engine requiring analyst triage.
              </p>
            </div>
            {onNavigate && (
              <button
                onClick={() => onNavigate('alerts')}
                className="h-7 px-2.5 rounded-lg border border-border bg-surface hover:bg-surface-elevated flex items-center gap-1.5 text-xs font-medium text-primary transition-colors duration-fast"
              >
                <span>View all alerts</span>
                <ChevronRight className="h-3.5 w-3.5" />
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
                  className={cn(
                    'flex flex-col sm:flex-row sm:items-center justify-between py-2.5 gap-2 px-3 rounded-lg transition-colors duration-fast',
                    'hover:bg-surface-elevated',
                    al.alert_id === highlightedAlertId && 'animate-alert-highlight'
                  )}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <SeverityBadge severity={al.severity} />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-foreground line-clamp-1">
                        {al.title}
                      </div>
                      <div className="text-xs text-muted-foreground font-mono mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span>Host:</span>
                        <span className="text-foreground font-medium">{hostname}</span>
                        {mitreTech && (
                          <>
                            <span className="text-border">|</span>
                            <span>MITRE:</span>
                            <span className="text-primary font-medium">{mitreTech}</span>
                          </>
                        )}
                        <span className="text-border">|</span>
                        <StatusBadge status={al.status} />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-right shrink-0">
                    <span className="text-xs font-mono text-muted-foreground" title={new Date(al.created_at).toISOString()}>
                      {dateStr}
                    </span>
                    <button
                      onClick={() => setSelectedAlertId(al.alert_id)}
                      className="h-7 px-2.5 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-xs font-medium text-foreground transition-colors duration-fast"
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
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5 text-primary" />
                Detection velocity trend ({timeRange})
              </span>
              <span className="text-xs font-mono text-muted-foreground">
                Peak: <span className="text-primary font-medium">{maxTrendValue}</span> detections/bucket
              </span>
            </div>

            {trends.length > 0 ? (
              <div className="h-28 w-full flex items-end gap-1.5 pt-4 bg-surface-elevated/40 rounded-lg p-3 border border-border/80">
                {trends.map((t, idx) => {
                  const pct = Math.max(8, Math.round((t.total / maxTrendValue) * 100));
                  const isPeak = t.total === maxTrendValue;
                  return (
                    <div
                      key={idx}
                      className="flex-1 flex flex-col items-center group relative h-full justify-end"
                    >
                      {/* Emil Kowalski Hover Micro-Card Tooltip */}
                      <div className="absolute bottom-full mb-2 hidden group-hover:flex flex-col items-center z-30 pointer-events-none">
                        <div className="rounded-lg border border-glass-border-highlight glass-prominent p-2 shadow-xl text-[10px] font-mono whitespace-nowrap space-y-0.5">
                          <div className="font-semibold text-foreground text-[11px]">{t.timestamp}</div>
                          <div className="text-primary font-medium">{t.total} total detections</div>
                          <div className="flex items-center gap-1.5 text-muted-foreground pt-0.5 border-t border-border/60">
                            <span className="text-severity-critical">Crit: {t.CRITICAL}</span>
                            <span>&bull;</span>
                            <span className="text-severity-high">High: {t.HIGH}</span>
                          </div>
                        </div>
                        <div className="h-1 w-1 rotate-45 bg-surface-elevated border-r border-b border-border -mt-0.5" />
                      </div>

                      <motion.div
                        initial={{ scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={{ type: 'spring', stiffness: 350, damping: 28, delay: idx * 0.02 }}
                        style={{ height: `${pct}%`, transformOrigin: 'bottom' }}
                        className={cn(
                          'w-full rounded-t-sm transition-colors duration-fast cursor-pointer',
                          isPeak
                            ? 'bg-primary border-t border-primary-foreground/30 shadow-[0_0_8px_rgba(59,130,246,0.35)]'
                            : 'bg-primary/45 group-hover:bg-primary/75'
                        )}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="h-20 flex items-center justify-center text-xs text-muted-foreground font-mono bg-surface-elevated/40 rounded-lg border border-border/80">
                Telemetry baseline accumulating...
              </div>
            )}
          </div>
        </div>

        {/* Right Rail: Affected Endpoints & Pipeline Health */}
        <div className="space-y-4">
          {/* Top Affected Endpoints */}
          <div className="rounded-xl border border-glass-border glass-regular glass-specular p-4 shadow-glass-subtle">
            <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2 flex items-center justify-between">
              <span>Top Affected Endpoints</span>
              <Server className="h-3.5 w-3.5 text-muted-foreground" />
            </h2>
            <div className="mt-3 space-y-1.5">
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
                      className="flex items-center justify-between py-1.5 px-2.5 rounded-lg hover:bg-surface-elevated text-xs transition-colors duration-fast"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-foreground font-medium">{ep.hostname}</span>
                        <SeverityBadge severity={highestSev} />
                      </div>
                      <span className="font-mono text-muted-foreground text-xs">
                        {ep.total_alerts} alert{ep.total_alerts > 1 ? 's' : ''}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Pipeline Telemetry & Health */}
          <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-foreground border-b border-border pb-2">
              Pipeline Health
            </h2>
            <div className="mt-3 space-y-2.5">
              <div className="flex items-center justify-between py-1 px-2 rounded-lg bg-surface-elevated text-xs">
                <span className="text-muted-foreground font-medium">Backend API (Express)</span>
                <span className="font-mono text-xs text-status-online flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-status-online" />
                  Port 3000
                </span>
              </div>

              <div className="flex items-center justify-between py-1 px-2 rounded-lg bg-surface-elevated text-xs">
                <span className="text-muted-foreground font-medium">Detection Engine (FastAPI)</span>
                <span className="font-mono text-xs text-status-online flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-status-online" />
                  Port 8000
                </span>
              </div>

              <div className="flex items-center justify-between py-1 px-2 rounded-lg bg-surface-elevated text-xs">
                <span className="text-muted-foreground font-medium">Storage Engine (MongoDB)</span>
                <span className="font-mono text-xs text-status-online flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-status-online" />
                  Port 27017
                </span>
              </div>

              <div className="flex items-center justify-between py-1 px-2 rounded-lg bg-surface-elevated text-xs">
                <span className="text-muted-foreground font-medium">Socket.IO Stream</span>
                <span
                  className={cn(
                    'font-mono text-xs flex items-center gap-1.5',
                    isConnected ? 'text-status-online' : 'text-severity-critical'
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      isConnected ? 'bg-status-online' : 'bg-severity-critical'
                    )}
                  />
                  {isConnected ? 'Connected' : 'Reconnecting'}
                </span>
              </div>
            </div>
          </div>

          {/* Recent Security Activity Stream */}
          <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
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
                  <div key={idx} className="flex items-start gap-2.5 py-1">
                    <div className="p-1.5 rounded-lg bg-surface-elevated text-muted-foreground border border-border mt-0.5 shrink-0">
                      <UserCheck className="h-3 w-3" />
                    </div>
                    <div>
                      <div className="text-foreground">
                        <span className="font-medium">{act.actor}</span> {act.status.toLowerCase()}:{' '}
                        <span className="text-muted-foreground">{act.title}</span>
                      </div>
                      <div className="text-xs text-muted-foreground font-mono mt-0.5">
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
      <AnimatePresence>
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
      </AnimatePresence>
    </div>
  );
};
