import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  socSectionVariants,
  staggerContainerVariants,
  staggerItemVariants,
  useReducedMotionPreference,
  getAccessibleVariants,
} from '../lib/motion';
import {
  ShieldAlert,
  Zap,
  Server,
  Activity,
  CheckCircle2,
  AlertTriangle,
} from '../components/icons';
import {
  DashboardMetrics,
  AlertTrendPoint,
  AffectedEndpointStat,
  SecurityActivityItem,
} from '../types/dashboard';
import { IAlert } from '../types/alert';
import { IIncident } from '../types/incident';
import { IEndpoint } from '../types/endpoint';
import {
  getDashboardMetrics,
  getAlertTrends,
  getTopEndpoints,
  getRecentActivity,
  getAlerts,
  getIncidents,
  getEndpoints,
  getMitreOverview,
} from '../services/api';
import { MitreCoverageOverview } from '../types/detection';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { AlertDetailsModal } from '../components/alerts/AlertDetailsModal';
import { CreateIncidentModal } from '../components/incidents/CreateIncidentModal';
import { HostTopologyWidget } from '../components/topology';
import { DashboardHeader, TimeRange } from '../components/dashboard/DashboardHeader';
import { KpiSparklineCard } from '../components/dashboard/KpiSparklineCard';
import { ThreatActivityChart } from '../components/dashboard/ThreatActivityChart';
import { TopEndpointsPanel } from '../components/dashboard/TopEndpointsPanel';
import { MitreCoverageCard, type MitreTacticSummary } from '../components/dashboard/MitreCoverageCard';
import { AlertSeverityDonutCard } from '../components/dashboard/AlertSeverityDonutCard';
import { RecentActivityFeed } from '../components/dashboard/RecentActivityFeed';
import { ActiveIncidentsTable } from '../components/dashboard/ActiveIncidentsTable';

interface DashboardPageProps {
  onNavigate?: (moduleId: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { authFetch } = useAuth();
  const { onMetricsUpdate, onAlertNew, onAlertStatus, onEndpointStatus } = useSocket();
  const isReduced = useReducedMotionPreference();
  const sectionVars = getAccessibleVariants(socSectionVariants, isReduced);
  const staggerVars = getAccessibleVariants(staggerContainerVariants, isReduced);
  const itemVars = getAccessibleVariants(staggerItemVariants, isReduced);

  // Active time range state
  const [timeRange, setTimeRange] = useState<TimeRange>('24h');

  // Live backend data
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [trends, setTrends] = useState<AlertTrendPoint[]>([]);
  const [topEndpoints, setTopEndpoints] = useState<AffectedEndpointStat[]>([]);
  const [topologyEndpoints, setTopologyEndpoints] = useState<IEndpoint[]>([]);
  const [recentActivity, setRecentActivity] = useState<SecurityActivityItem[]>([]);
  const [priorityAlerts, setPriorityAlerts] = useState<IAlert[]>([]);
  const [incidents, setIncidents] = useState<IIncident[]>([]);
  const [mitreOverview, setMitreOverview] = useState<MitreCoverageOverview | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Investigation & Incident Modals
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);
  const [isCreateIncidentOpen, setIsCreateIncidentOpen] = useState<boolean>(false);
  const [isTopologyExpanded, setIsTopologyExpanded] = useState<boolean>(false);

  const loadAbortRef = useRef<AbortController | null>(null);

  // Prevent re-playing entrance animations on quick refetch
  const hasMountedRef = useRef(false);
  useEffect(() => {
    hasMountedRef.current = true;
    return () => {
      loadAbortRef.current?.abort();
    };
  }, []);

  // Fetch all dashboard data from SentinelX APIs
  const loadDashboardData = useCallback(async () => {
    loadAbortRef.current?.abort();
    const controller = new AbortController();
    loadAbortRef.current = controller;

    setIsLoading(true);
    setError(null);
    try {
      const [
        metricsRes,
        trendsRes,
        endpointsRes,
        activityRes,
        alertsRes,
        incidentsRes,
        mitreRes,
        liveEndpointsRes,
      ] = await Promise.all([
        getDashboardMetrics(authFetch, timeRange, controller.signal),
        getAlertTrends(authFetch, timeRange, controller.signal),
        getTopEndpoints(authFetch, 5, controller.signal),
        getRecentActivity(authFetch, 10, controller.signal),
        getAlerts(authFetch, { limit: 10, sort_by: 'created_at', sort_order: 'desc' }, controller.signal),
        getIncidents(authFetch, { limit: 10, sort_by: 'created_at', sort_order: 'desc' }, controller.signal),
        getMitreOverview(authFetch, controller.signal).catch(() => null),
        getEndpoints(authFetch, { limit: 4, sort_by: 'last_seen_at', sort_order: 'desc' }, controller.signal).catch(
          () => null
        ),
      ]);

      if (controller.signal.aborted) return;

      setMetrics(metricsRes);
      setTrends(trendsRes || []);
      setTopEndpoints(endpointsRes || []);
      setTopologyEndpoints(liveEndpointsRes?.endpoints || []);
      setRecentActivity(activityRes || []);
      setPriorityAlerts(alertsRes?.alerts || []);
      setIncidents(incidentsRes?.incidents || []);
      setMitreOverview(mitreRes);
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) return;
      console.error('Failed to load dashboard data:', err);
      setError(err.message || 'Failed to communicate with SentinelX analytics APIs');
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, [authFetch, timeRange]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Real-time Socket.IO subscriptions
  useEffect(() => {
    const unsubMetrics = onMetricsUpdate((updatedMetrics: DashboardMetrics) => {
      setMetrics(updatedMetrics);
    });

    const unsubAlertNew = onAlertNew((newAlert: IAlert) => {
      if (!newAlert?.alert_id) return;
      let isDuplicate = false;
      setPriorityAlerts((prev) => {
        if (prev.some((al) => al.alert_id === newAlert.alert_id)) {
          isDuplicate = true;
          return prev.map((al) => (al.alert_id === newAlert.alert_id ? newAlert : al));
        }
        return [newAlert, ...prev.slice(0, 9)];
      });

      setMetrics((prev: DashboardMetrics | null) => {
        if (!prev || isDuplicate) return prev;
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

  // Derived metrics from real backend telemetry (no synthetic fallbacks)
  const totalAlertsCount = metrics?.total_alerts ?? 0;
  const activeIncidentsList = incidents.filter((i) => i.status !== 'RESOLVED' && i.status !== 'CLOSED');
  const activeIncidentsCount = activeIncidentsList.length;
  const p1IncidentsCount = activeIncidentsList.filter((i) => i.priority === 'P1').length;
  const investigatingIncidentsCount = activeIncidentsList.filter(
    (i) => i.status === 'INVESTIGATING' || i.status === 'OPEN'
  ).length;
  const totalEndpointsCount = metrics?.agent_status?.total ?? 0;
  const onlineEndpointsCount = metrics?.agent_status?.online ?? 0;
  const offlineEndpointsCount = metrics?.agent_status?.offline ?? 0;
  const degradedEndpointsCount = metrics?.agent_status?.degraded ?? 0;
  const systemHealthPct =
    totalEndpointsCount > 0
      ? Math.round((onlineEndpointsCount / totalEndpointsCount) * 100)
      : 0;
  const epsValue = metrics?.ingestion_velocity_eps ?? 0;
  const epsFormatted = Number.isInteger(epsValue) ? epsValue.toLocaleString() : epsValue.toFixed(1);

  const severityCounts = {
    CRITICAL: metrics?.active_alerts_by_severity?.CRITICAL ?? 0,
    HIGH: metrics?.active_alerts_by_severity?.HIGH ?? 0,
    MEDIUM: metrics?.active_alerts_by_severity?.MEDIUM ?? 0,
    LOW: metrics?.active_alerts_by_severity?.LOW ?? 0,
    INFORMATIONAL: metrics?.active_alerts_by_severity?.INFORMATIONAL ?? 0,
  };

  // Sparkline data sequences from real series only
  const alertSparkline =
    trends.length >= 2 ? trends.map((t) => t.total) : [totalAlertsCount, totalAlertsCount];

  const incidentSparkline = [activeIncidentsCount, activeIncidentsCount];
  const endpointSparkline = [onlineEndpointsCount, onlineEndpointsCount];
  const healthSparkline = [systemHealthPct, systemHealthPct];

  // Top covered MITRE tactics derived from real overview (Strict 6-Color Brand Palette)
  const tacticColors = ['#790B13', '#4A111A', '#2B090E', '#790B13'];
  const topMitreTactics: MitreTacticSummary[] = React.useMemo(() => {
    if (!mitreOverview?.techniques) return [];
    const counts = new Map<string, number>();
    for (const tech of mitreOverview.techniques) {
      if (tech.coverage_status === 'COVERED' || tech.coverage_status === 'ALERTS_ACTIVE') {
        const label = tech.tactic_name || tech.tactic;
        counts.set(label, (counts.get(label) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, count], idx) => ({
        name,
        count,
        color: tacticColors[idx % tacticColors.length],
      }));
  }, [mitreOverview]);

  return (
    <div
      data-sx-scene="monitor"
      className="-m-6 min-h-[calc(100vh-3.5rem)] bg-transparent p-5 sm:p-6 text-foreground relative flex flex-col space-y-4 sm:space-y-5 pb-14 transition-colors duration-200"
    >
      {/* Subtle Ambient Command-Grid Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(121,11,19,0.14),transparent)]"
      />

      {/* Row 1: Dashboard Header & Time-Range Selector */}
      <motion.div
        variants={sectionVars}
        initial={isReduced ? false : 'hidden'}
        animate="visible"
        custom={0}
      >
        <DashboardHeader
          timeRange={timeRange}
          onTimeRangeChange={setTimeRange}
          onCreateIncident={() => setIsCreateIncidentOpen(true)}
          isLoading={isLoading}
        />
      </motion.div>

      {/* Offline / Error Banner Notification */}
      {error && (
        <div className="p-3.5 rounded-2xl border border-[var(--line)] bg-[#790B13]/10 text-xs font-mono text-[var(--red)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span className="truncate">Telemetry unavailable: {error}</span>
          </div>
          <button
            type="button"
            onClick={() => loadDashboardData()}
            className="px-2.5 py-1 rounded-lg bg-[#790B13]/20 hover:bg-[#790B13]/30 font-semibold cursor-pointer transition-colors duration-150 shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Row 2: 4 KPI Metric Cards with Inline Sparklines (4-Column Staggered Grid) */}
      <motion.div
        variants={staggerVars}
        initial={isReduced ? false : 'hidden'}
        animate="visible"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-4 relative z-10"
      >
        {/* KPI 1: Total Alerts */}
        <motion.div variants={itemVars}>
          <KpiSparklineCard
            title="Total Alerts"
            value={totalAlertsCount}
            icon={ShieldAlert}
            iconColor="var(--sx-amber)"
            sparklineColor="var(--sx-amber)"
            sparklineData={alertSparkline}
            badge={`${severityCounts.CRITICAL} Critical`}
            trend={{ value: `${metrics?.open_triage_alerts ?? 0} open`, isNeutral: true }}
            supportingText={`${severityCounts.HIGH} high severity`}
            onClick={() => onNavigate?.('alerts')}
          />
        </motion.div>

        {/* KPI 2: Active Incidents */}
        <motion.div variants={itemVars}>
          <KpiSparklineCard
            title="Active Incidents"
            value={activeIncidentsCount}
            icon={Zap}
            iconColor="var(--sx-red-text)"
            sparklineColor="var(--sx-red-text)"
            sparklineData={incidentSparkline}
            badge={`${p1IncidentsCount} P1`}
            trend={{ value: `${investigatingIncidentsCount} Investigating`, isNeutral: true }}
            supportingText={activeIncidentsCount > 0 ? 'Active case queue' : 'No open incidents'}
            onClick={() => onNavigate?.('incidents')}
          />
        </motion.div>

        {/* KPI 3: Monitored Endpoints */}
        <motion.div variants={itemVars}>
          <KpiSparklineCard
            title="Monitored Endpoints"
            value={totalEndpointsCount}
            icon={Server}
            iconColor="var(--sx-blue)"
            sparklineColor="var(--sx-blue)"
            sparklineData={endpointSparkline}
            badge={`${onlineEndpointsCount}/${totalEndpointsCount} Online`}
            trend={{
              value:
                totalEndpointsCount === 0
                  ? 'No agents'
                  : offlineEndpointsCount === 0
                    ? '100% Online'
                    : `${offlineEndpointsCount} Offline`,
              isPositive: totalEndpointsCount > 0 && offlineEndpointsCount === 0,
              isNeutral: totalEndpointsCount === 0,
            }}
            supportingText={
              totalEndpointsCount === 0
                ? 'Enroll an endpoint agent'
                : offlineEndpointsCount === totalEndpointsCount
                  ? 'All agents offline'
                  : offlineEndpointsCount > 0
                    ? `${offlineEndpointsCount} offline sensor(s)`
                    : degradedEndpointsCount > 0
                      ? `${degradedEndpointsCount} degraded sensor(s)`
                      : 'All sensors healthy'
            }
            onClick={() => onNavigate?.('endpoints')}
          />
        </motion.div>

        {/* KPI 4: System Health */}
        <motion.div variants={itemVars}>
          <KpiSparklineCard
            title="System Health"
            value={systemHealthPct}
            valueSuffix="%"
            icon={CheckCircle2}
            iconColor="var(--sx-green)"
            sparklineColor="var(--sx-green)"
            sparklineData={healthSparkline}
            badge={error ? 'Offline' : degradedEndpointsCount > 0 ? 'Degraded' : totalEndpointsCount > 0 ? 'Nominal' : 'Standby'}
            trend={{
              value: metrics ? `${epsFormatted} EPS` : '— EPS',
              isPositive: Boolean(metrics) && !error,
              isNeutral: !metrics,
            }}
            supportingText={
              metrics
                ? `${(metrics.total_events ?? 0).toLocaleString()} events indexed`
                : 'Awaiting telemetry'
            }
          />
        </motion.div>
      </motion.div>

      {/* Row 3: Primary Analytics (12-Column Split: 7 Cols + 5 Cols) */}
      <motion.div
        variants={sectionVars}
        initial={isReduced ? false : 'hidden'}
        animate="visible"
        custom={0.08}
        className="grid grid-cols-1 lg:grid-cols-12 gap-4 relative z-10"
      >
        {/* Threat Activity Chart (7 Columns) */}
        <div className="lg:col-span-7">
          <ThreatActivityChart
            trends={trends}
            onViewAlerts={() => onNavigate?.('alerts')}
          />
        </div>

        {/* Top Affected Endpoints (5 Columns) */}
        <div className="lg:col-span-5">
          <TopEndpointsPanel
            endpoints={topEndpoints}
            onNavigateEndpoints={(hostname) =>
              onNavigate?.(hostname ? `endpoints?search=${encodeURIComponent(hostname)}` : 'endpoints')
            }
          />
        </div>
      </motion.div>

      {/* Row 4: Secondary Analytics (3 Coordinated Panels — 4 Cols Each) */}
      <motion.div
        variants={sectionVars}
        initial={isReduced ? false : 'hidden'}
        animate="visible"
        custom={0.12}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 relative z-10"
      >
        {/* Panel 1: MITRE ATT&CK Coverage (4 Cols) */}
        <div className="lg:col-span-4">
          <MitreCoverageCard
            coveragePercent={mitreOverview?.coverage_percent ?? 0}
            coveredTechniques={mitreOverview?.covered_techniques ?? 0}
            totalTechniques={mitreOverview?.total_techniques ?? 0}
            topTactics={topMitreTactics}
            onViewDetails={() => onNavigate?.('mitre-attack')}
          />
        </div>

        {/* Panel 2: Alert Severity Donut Breakdown (4 Cols) */}
        <div className="lg:col-span-4">
          <AlertSeverityDonutCard
            counts={severityCounts}
            totalAlerts={totalAlertsCount}
            onViewAlerts={() => onNavigate?.('alerts')}
          />
        </div>

        {/* Panel 3: Recent Activity Feed (4 Cols) */}
        <div className="md:col-span-2 lg:col-span-4">
          <RecentActivityFeed
            activity={recentActivity}
            onSelectAlert={(alertId) => setSelectedAlertId(alertId)}
            onViewActivity={() => onNavigate?.('events')}
          />
        </div>
      </motion.div>

      {/* Row 5: Active Incidents Table (Full Width) */}
      <motion.div
        variants={sectionVars}
        initial={isReduced ? false : 'hidden'}
        animate="visible"
        custom={0.16}
        className="relative z-10"
      >
        <ActiveIncidentsTable
          incidents={incidents}
          onInvestigateIncident={(inc) => {
            if (inc.alert_ids && inc.alert_ids.length > 0) {
              setSelectedAlertId(inc.alert_ids[0]);
            } else if (priorityAlerts.length > 0) {
              setSelectedAlertId(priorityAlerts[0].alert_id);
            } else if (onNavigate) {
              onNavigate('incidents');
            }
          }}
          onNavigateIncidents={() => onNavigate?.('incidents')}
        />
      </motion.div>

      {/* Infrastructure Topology Section (Collapsible Accordion) */}
      <motion.div
        variants={sectionVars}
        initial={isReduced ? false : 'hidden'}
        animate="visible"
        custom={0.20}
        className="relative z-10"
      >
        <div className="soc-card space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--line)] pb-3.5">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-foreground tracking-tight flex items-center gap-2">
                <Activity className="w-[18px] h-[18px] text-muted-foreground" strokeWidth={1.75} />
                <span>Host Mesh &amp; Sensor Topology</span>
              </h3>
              <p className="text-xs text-muted-foreground font-mono mt-0.5">
                Real-time node status and network adjacency visualization
              </p>
            </div>
            <button
              onClick={() => setIsTopologyExpanded(!isTopologyExpanded)}
              aria-expanded={isTopologyExpanded}
              className="sx-btn-card"
            >
              {isTopologyExpanded ? 'Collapse Topology' : 'Expand Topology'}
            </button>
          </div>

          <div
            aria-hidden={!isTopologyExpanded}
            className={`grid ${
              isReduced
                ? 'transition-opacity duration-150'
                : 'transition-[grid-template-rows,opacity] duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)]'
            } ${
              isTopologyExpanded
                ? 'grid-rows-[1fr] opacity-100'
                : 'grid-rows-[0fr] opacity-0 pointer-events-none'
            }`}
          >
            <div className="overflow-hidden min-h-0">
              <div
                className={`pt-2 ${
                  isReduced
                    ? ''
                    : `transition-[clip-path] duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)] ${
                        isTopologyExpanded
                          ? '[clip-path:inset(0%_0%_0%_0%)]'
                          : '[clip-path:inset(0%_0%_100%_0%)]'
                      }`
                }`}
              >
                <HostTopologyWidget
                  endpoints={topologyEndpoints}
                  pipelineEps={metrics?.ingestion_velocity_eps ?? null}
                  onSelectHost={(hostId) => {
                    if (onNavigate) {
                      onNavigate(hostId ? `endpoints?search=${encodeURIComponent(hostId)}` : 'endpoints');
                    }
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Investigation Details Modal */}
      <AnimatePresence>
        {selectedAlertId && (
          <AlertDetailsModal
            alertId={selectedAlertId}
            onClose={() => setSelectedAlertId(null)}
            onAlertUpdated={() => loadDashboardData()}
          />
        )}
      </AnimatePresence>

      {/* Create Incident Modal */}
      <AnimatePresence>
        {isCreateIncidentOpen && (
          <CreateIncidentModal
            onClose={() => setIsCreateIncidentOpen(false)}
            onSuccess={() => {
              setIsCreateIncidentOpen(false);
              loadDashboardData();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default DashboardPage;
