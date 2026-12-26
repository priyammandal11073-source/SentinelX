import { Alert } from '../models/Alert.js';
import { Agent } from '../models/Agent.js';
import { Endpoint } from '../models/Endpoint.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import { AuditLog } from '../models/AuditLog.js';

export interface DashboardMetrics {
  total_alerts: number;
  critical_and_high_alerts: number;
  open_triage_alerts: number;
  active_alerts_by_severity: {
    CRITICAL: number;
    HIGH: number;
    MEDIUM: number;
    LOW: number;
    INFORMATIONAL: number;
  };
  alerts_by_status: {
    NEW: number;
    ACKNOWLEDGED: number;
    UNDER_INVESTIGATION: number;
    CONFIRMED_TRUE_POSITIVE: number;
    RESOLVED: number;
    CLOSED_FALSE_POSITIVE: number;
    ESCALATED: number;
  };
  agent_status: {
    online: number;
    offline: number;
    degraded: number;
    total: number;
  };
  total_events: number;
  ingestion_velocity_eps: number;
  time_window: string;
}

export interface AlertTrendPoint {
  timestamp: string;
  total: number;
  CRITICAL: number;
  HIGH: number;
  MEDIUM: number;
  LOW: number;
  INFORMATIONAL: number;
}

export interface AffectedEndpointStat {
  hostname: string;
  total_alerts: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  last_alert_at: Date;
  latest_title?: string;
}

export function parseTimeWindowToDate(window: string = '24h'): { startDate: Date; durationSeconds: number } {
  const now = Date.now();
  let durationSeconds = 86400; // 24h default

  switch (window.toLowerCase()) {
    case '1h':
      durationSeconds = 3600;
      break;
    case '6h':
      durationSeconds = 21600;
      break;
    case '24h':
      durationSeconds = 86400;
      break;
    case '7d':
      durationSeconds = 604800;
      break;
    case '30d':
      durationSeconds = 2592000;
      break;
    default:
      durationSeconds = 86400;
  }

  return {
    startDate: new Date(now - durationSeconds * 1000),
    durationSeconds,
  };
}

export async function getDashboardMetrics(timeWindow: string = '24h'): Promise<DashboardMetrics> {
  const { startDate, durationSeconds } = parseTimeWindowToDate(timeWindow);

  const [
    severityAggregation,
    statusAggregation,
    totalAlertsCount,
    agentsAggregation,
    totalEndpointsCount,
    eventsCountInWindow,
    totalEventsCount,
  ] = await Promise.all([
    // 1. Severity Distribution
    Alert.aggregate([
      { $match: { created_at: { $gte: startDate } } },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    // 2. Status Distribution
    Alert.aggregate([
      { $match: { created_at: { $gte: startDate } } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    // 3. Total alerts count (all-time)
    Alert.countDocuments(),
    // 4. Agent health status
    Agent.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    // 5. Total registered endpoints
    Endpoint.countDocuments(),
    // 6. Events in time window (for EPS)
    SecurityEvent.countDocuments({ '@timestamp': { $gte: startDate } }),
    // 7. Total all-time security events
    SecurityEvent.countDocuments(),
  ]);

  // Map severity counts
  const active_alerts_by_severity = {
    CRITICAL: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
    INFORMATIONAL: 0,
  };
  for (const item of severityAggregation) {
    if (item._id in active_alerts_by_severity) {
      active_alerts_by_severity[item._id as keyof typeof active_alerts_by_severity] = item.count;
    }
  }

  // Map status counts
  const alerts_by_status = {
    NEW: 0,
    ACKNOWLEDGED: 0,
    UNDER_INVESTIGATION: 0,
    CONFIRMED_TRUE_POSITIVE: 0,
    RESOLVED: 0,
    CLOSED_FALSE_POSITIVE: 0,
    ESCALATED: 0,
  };
  for (const item of statusAggregation) {
    if (item._id in alerts_by_status) {
      alerts_by_status[item._id as keyof typeof alerts_by_status] = item.count;
    }
  }

  // Map agent status counts
  const agent_status = {
    online: 0,
    offline: 0,
    degraded: 0,
    total: 0,
  };
  for (const item of agentsAggregation) {
    const statusKey = String(item._id).toLowerCase();
    if (statusKey === 'online') agent_status.online += item.count;
    else if (statusKey === 'offline') agent_status.offline += item.count;
    else if (statusKey === 'degraded') agent_status.degraded += item.count;
    agent_status.total += item.count;
  }
  if (agent_status.total === 0 && totalEndpointsCount > 0) {
    agent_status.total = totalEndpointsCount;
  }

  const critical_and_high_alerts =
    active_alerts_by_severity.CRITICAL + active_alerts_by_severity.HIGH;
  const open_triage_alerts =
    alerts_by_status.NEW + alerts_by_status.ACKNOWLEDGED + alerts_by_status.UNDER_INVESTIGATION;

  const ingestion_velocity_eps = parseFloat(
    (eventsCountInWindow / Math.max(durationSeconds, 1)).toFixed(2)
  );

  return {
    total_alerts: totalAlertsCount,
    critical_and_high_alerts,
    open_triage_alerts,
    active_alerts_by_severity,
    alerts_by_status,
    agent_status,
    total_events: totalEventsCount,
    ingestion_velocity_eps,
    time_window: timeWindow,
  };
}

export async function getAlertTrends(timeWindow: string = '24h'): Promise<AlertTrendPoint[]> {
  const { startDate } = parseTimeWindowToDate(timeWindow);
  const isHourly = timeWindow === '1h' || timeWindow === '6h' || timeWindow === '24h';

  const dateFormat = isHourly ? '%Y-%m-%dT%H:00:00.000Z' : '%Y-%m-%d';

  const trendAggregation = await Alert.aggregate([
    { $match: { created_at: { $gte: startDate } } },
    {
      $group: {
        _id: {
          bucket: { $dateToString: { format: dateFormat, date: '$created_at' } },
          severity: '$severity',
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { '_id.bucket': 1 } },
  ]);

  const bucketMap: Record<string, AlertTrendPoint> = {};

  for (const item of trendAggregation) {
    const bucket = item._id.bucket;
    const severity = item._id.severity as 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';

    if (!bucketMap[bucket]) {
      bucketMap[bucket] = {
        timestamp: bucket,
        total: 0,
        CRITICAL: 0,
        HIGH: 0,
        MEDIUM: 0,
        LOW: 0,
        INFORMATIONAL: 0,
      };
    }

    if (severity in bucketMap[bucket]) {
      bucketMap[bucket][severity] += item.count;
    }
    bucketMap[bucket].total += item.count;
  }

  return Object.values(bucketMap).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

export async function getTopAffectedEndpoints(limit: number = 5): Promise<AffectedEndpointStat[]> {
  const safeLimit = Math.max(1, Math.min(100, Number.isFinite(limit) ? Math.floor(limit) : 5));
  const topEndpoints = await Alert.aggregate([
    {
      $group: {
        _id: '$trigger_summary.hostname',
        total_alerts: { $sum: 1 },
        critical_count: {
          $sum: { $cond: [{ $eq: ['$severity', 'CRITICAL'] }, 1, 0] },
        },
        high_count: {
          $sum: { $cond: [{ $eq: ['$severity', 'HIGH'] }, 1, 0] },
        },
        medium_count: {
          $sum: { $cond: [{ $eq: ['$severity', 'MEDIUM'] }, 1, 0] },
        },
        low_count: {
          $sum: { $cond: [{ $eq: ['$severity', 'LOW'] }, 1, 0] },
        },
        last_alert_at: { $max: '$created_at' },
        latest_title: { $last: '$title' },
      },
    },
    { $sort: { total_alerts: -1, critical_count: -1 } },
    { $limit: safeLimit },
  ]);

  return topEndpoints.map((item) => ({
    hostname: item._id || 'Unknown Host',
    total_alerts: item.total_alerts,
    critical_count: item.critical_count,
    high_count: item.high_count,
    medium_count: item.medium_count,
    low_count: item.low_count,
    last_alert_at: item.last_alert_at,
    latest_title: item.latest_title,
  }));
}

export async function getRecentSecurityActivity(limit: number = 10, canReadAudit: boolean = false) {
  const safeLimit = Math.max(1, Math.min(100, Number.isFinite(limit) ? Math.floor(limit) : 10));
  const [auditLogs, recentAlerts] = await Promise.all([
    canReadAudit
      ? AuditLog.find()
          .sort({ timestamp: -1 })
          .limit(safeLimit)
          .select('actor action target_resource status timestamp metadata')
      : Promise.resolve([]),
    Alert.find()
      .sort({ created_at: -1 })
      .limit(safeLimit)
      .select('alert_id title severity status created_at trigger_summary'),
  ]);

  const activity = [
    ...auditLogs.map((log) => ({
      id: log._id.toString(),
      type: 'AUDIT',
      title: log.action.replace(/_/g, ' '),
      actor: log.actor?.username || 'System',
      target: log.target_resource?.collection_name,
      status: log.status,
      timestamp: log.timestamp,
      details: log.metadata || {},
    })),
    ...recentAlerts.map((alt) => ({
      id: alt.alert_id,
      type: 'ALERT',
      title: alt.title,
      actor: alt.trigger_summary?.user_name || 'System',
      target: alt.trigger_summary?.hostname || 'Endpoint',
      status: alt.status,
      severity: alt.severity,
      timestamp: alt.created_at,
      details: { hostname: alt.trigger_summary?.hostname },
    })),
  ];

  return activity.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, safeLimit);
}

