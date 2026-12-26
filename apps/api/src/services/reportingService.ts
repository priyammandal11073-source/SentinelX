import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  GeneratedReport,
  IGeneratedReport,
  ReportType,
  IReportExportItem,
} from '../models/GeneratedReport.js';
import {
  ComplianceMapping,
  IComplianceMapping,
  COMPLIANCE_DISCLAIMER,
  CoverageStatus,
  ComplianceFramework,
} from '../models/ComplianceMapping.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import { Alert } from '../models/Alert.js';
import { Incident } from '../models/Incident.js';
import { Endpoint } from '../models/Endpoint.js';
import { Agent } from '../models/Agent.js';
import { DetectionRule } from '../models/DetectionRule.js';
import { ThreatIndicator } from '../models/ThreatIndicator.js';
import { ThreatFeed } from '../models/ThreatFeed.js';
import { InvestigationEvidence } from '../models/InvestigationEvidence.js';
import { InvestigationFinding } from '../models/InvestigationFinding.js';
import { ResponsePlaybook } from '../models/ResponsePlaybook.js';
import { PlaybookExecution } from '../models/PlaybookExecution.js';
import { AuditLog } from '../models/AuditLog.js';
import { getMitreCoverageOverview } from './mitreService.js';
import { generatePdfReport, PdfTableSection } from './pdfGenerator.js';
import { buildMultiSectionCsv } from './csvGenerator.js';
import { recordAudit } from './auditService.js';
import { ApiError } from '../utils/errors.js';

// Resolve local storage directory
export const REPORT_STORAGE_DIR = typeof __dirname !== 'undefined'
  ? path.resolve(__dirname, '../../storage/reports')
  : path.resolve(process.cwd(), 'storage/reports');
const STORAGE_DIR = REPORT_STORAGE_DIR;

function ensureStorageDir(): void {
  if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
  }
}

export interface ReportDateRange {
  startDate: Date;
  endDate: Date;
  periodText: string;
}

export function resolveDateRange(
  timeWindow: '24h' | '7d' | '30d' | '90d' | 'custom' = '7d',
  customStart?: string | Date,
  customEnd?: string | Date
): ReportDateRange {
  const now = new Date();
  let startDate: Date;
  let endDate = new Date(now);

  switch (timeWindow) {
    case '24h':
      startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      return { startDate, endDate, periodText: 'Last 24 Hours' };
    case '7d':
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return { startDate, endDate, periodText: 'Last 7 Days' };
    case '30d':
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      return { startDate, endDate, periodText: 'Last 30 Days' };
    case '90d':
      startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      return { startDate, endDate, periodText: 'Last 90 Days' };
    case 'custom': {
      if (!customStart) {
        throw ApiError.badRequest('customStart date is required for custom time window');
      }
      startDate = new Date(customStart);
      if (isNaN(startDate.getTime())) {
        throw ApiError.badRequest('Invalid customStart date format');
      }
      if (customEnd) {
        endDate = new Date(customEnd);
        if (isNaN(endDate.getTime())) {
          throw ApiError.badRequest('Invalid customEnd date format');
        }
      }
      if (startDate > endDate) {
        throw ApiError.badRequest('Start date must be earlier than or equal to end date');
      }
      return {
        startDate,
        endDate,
        periodText: `${startDate.toISOString().slice(0, 10)} to ${endDate.toISOString().slice(0, 10)}`,
      };
    }
    default:
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return { startDate, endDate, periodText: 'Last 7 Days' };
  }
}

// ---------------------------------------------------------------------------
// 8 Server-Side Aggregation Engines (Data Integrity Compliant)
// ---------------------------------------------------------------------------

interface AggregatedReportResult {
  title: string;
  summaryMetrics: Record<string, any>;
  dataPreview: Record<string, any>;
  sections: PdfTableSection[];
}

export async function aggregateSocOverview(
  startDate: Date,
  endDate: Date,
  filters: Record<string, any> = {}
): Promise<AggregatedReportResult> {
  const dateMatch = { created_at: { $gte: startDate, $lte: endDate } };
  const eventDateMatch = { '@timestamp': { $gte: startDate, $lte: endDate } };

  const [eventCount, alertStats, incidentStats, endpointStats, recentAlertTrends] = await Promise.all([
    SecurityEvent.countDocuments(eventDateMatch),
    Alert.aggregate([
      { $match: dateMatch },
      {
        $facet: {
          by_severity: [{ $group: { _id: '$severity', count: { $sum: 1 } } }],
          by_status: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          total: [{ $count: 'count' }],
        },
      },
    ]),
    Incident.aggregate([
      { $match: dateMatch },
      {
        $facet: {
          by_status: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          by_priority: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
          total: [{ $count: 'count' }],
        },
      },
    ]),
    Agent.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),
    Alert.aggregate([
      { $match: dateMatch },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$created_at' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 14 },
    ]),
  ]);

  const totalAlerts = alertStats[0]?.total[0]?.count || 0;
  const totalIncidents = incidentStats[0]?.total[0]?.count || 0;

  const endpointMap = (endpointStats || []).reduce((acc: any, curr: any) => {
    acc[curr._id] = curr.count;
    return acc;
  }, {});

  const totalEndpoints = (endpointMap.ONLINE || 0) + (endpointMap.OFFLINE || 0) + (endpointMap.STALE || 0) + (endpointMap.DEGRADED || 0);

  const summaryMetrics = {
    events_ingested: eventCount,
    total_alerts: totalAlerts,
    total_incidents: totalIncidents,
    active_endpoints: endpointMap.ONLINE || 0,
    total_endpoints: totalEndpoints,
    offline_endpoints: endpointMap.OFFLINE || 0,
  };

  const severityBreakdown = (alertStats[0]?.by_severity || []).map((s: any) => [s._id || 'UNKNOWN', s.count]);
  const statusBreakdown = (alertStats[0]?.by_status || []).map((s: any) => [s._id || 'UNKNOWN', s.count]);
  const incidentPriorityBreakdown = (incidentStats[0]?.by_priority || []).map((p: any) => [p._id || 'P4', p.count]);
  const trendsBreakdown = recentAlertTrends.map((t: any) => [t._id, t.count]);

  const sections: PdfTableSection[] = [
    {
      title: 'Alerts by Severity',
      headers: ['Severity Tier', 'Alert Count'],
      rows: severityBreakdown.length > 0 ? severityBreakdown : [['No Alerts in Window', 0]],
    },
    {
      title: 'Incident Priority Distribution',
      headers: ['Priority Level', 'Incident Count'],
      rows: incidentPriorityBreakdown.length > 0 ? incidentPriorityBreakdown : [['No Incidents Declared', 0]],
    },
    {
      title: 'Daily Alert Ingestion Trend',
      headers: ['Date (UTC)', 'Triggered Alerts'],
      rows: trendsBreakdown.length > 0 ? trendsBreakdown : [['No Trend Data', 0]],
    },
  ];

  return {
    title: 'SOC Operational Overview & Security Health',
    summaryMetrics,
    dataPreview: {
      alertStats: alertStats[0],
      incidentStats: incidentStats[0],
      endpointMap,
      eventCount,
      recentAlertTrends,
    },
    sections,
  };
}

export async function aggregateAlertSummary(
  startDate: Date,
  endDate: Date,
  filters: Record<string, any> = {}
): Promise<AggregatedReportResult> {
  const match: Record<string, any> = { created_at: { $gte: startDate, $lte: endDate } };
  if (filters.severity) match.severity = filters.severity;
  if (filters.status) match.status = filters.status;

  const [alertAgg, topRulesAgg, falsePositiveStats] = await Promise.all([
    Alert.aggregate([
      { $match: match },
      {
        $facet: {
          by_severity: [{ $group: { _id: '$severity', count: { $sum: 1 } } }],
          by_status: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          total: [{ $count: 'count' }],
        },
      },
    ]),
    Alert.aggregate([
      { $match: match },
      {
        $group: {
          _id: { rule_id: '$rule_id', title: '$title' },
          count: { $sum: 1 },
          severity: { $first: '$severity' },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
    Alert.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          resolved: {
            $sum: { $cond: [{ $in: ['$status', ['RESOLVED', 'CLOSED_FALSE_POSITIVE']] }, 1, 0] },
          },
          false_positives: {
            $sum: {
              $cond: [{ $eq: ['$status', 'CLOSED_FALSE_POSITIVE'] }, 1, 0],
            },
          },
        },
      },
    ]),
  ]);

  const total = alertAgg[0]?.total[0]?.count || 0;
  const fpCount = falsePositiveStats[0]?.false_positives || 0;
  const resolvedCount = falsePositiveStats[0]?.resolved || 0;
  const fpRatePercent = total > 0 ? Number(((fpCount / total) * 100).toFixed(1)) : 0;

  const summaryMetrics = {
    total_alerts: total,
    resolved_alerts: resolvedCount,
    false_positives: fpCount,
    fp_rate_percent: `${fpRatePercent}%`,
    critical_alerts: alertAgg[0]?.by_severity?.find((s: any) => s._id === 'CRITICAL')?.count || 0,
    high_alerts: alertAgg[0]?.by_severity?.find((s: any) => s._id === 'HIGH')?.count || 0,
  };

  const topRulesRows = (topRulesAgg || []).map((r: any) => [
    r._id.rule_id || 'UNKNOWN',
    r._id.title || 'Untitled Detection',
    r.severity,
    r.count,
  ]);

  const statusRows = (alertAgg[0]?.by_status || []).map((s: any) => [s._id, s.count]);

  const sections: PdfTableSection[] = [
    {
      title: 'Top Triggered Detection Rules',
      headers: ['Rule ID', 'Detection Rule Title', 'Severity', 'Trigger Count'],
      rows: topRulesRows.length > 0 ? topRulesRows : [['None', 'No triggered rules', 'N/A', 0]],
    },
    {
      title: 'Alert Status Disposition',
      headers: ['Alert Lifecycle Status', 'Count'],
      rows: statusRows.length > 0 ? statusRows : [['None', 0]],
    },
  ];

  return {
    title: 'Detection Alert Summary & Triage Effectiveness',
    summaryMetrics,
    dataPreview: {
      alertAgg: alertAgg[0],
      topRules: topRulesAgg,
      fpStats: falsePositiveStats[0] || null,
    },
    sections,
  };
}

export async function aggregateIncidentReport(
  startDate: Date,
  endDate: Date,
  filters: Record<string, any> = {}
): Promise<AggregatedReportResult> {
  const match: Record<string, any> = { created_at: { $gte: startDate, $lte: endDate } };
  if (filters.priority) match.priority = filters.priority;
  if (filters.status) match.status = filters.status;

  const [incidentAgg, findingsAgg, resolvedIncidents] = await Promise.all([
    Incident.aggregate([
      { $match: match },
      {
        $facet: {
          by_priority: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
          by_status: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          total: [{ $count: 'count' }],
        },
      },
    ]),
    InvestigationFinding.aggregate([
      { $match: { created_at: { $gte: startDate, $lte: endDate } } },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
        },
      },
    ]),
    Incident.find({
      ...match,
      status: { $in: ['RESOLVED', 'CLOSED'] },
      resolved_at: { $exists: true, $ne: null },
    }).select('created_at resolved_at priority').lean(),
  ]);

  const totalIncidents = incidentAgg[0]?.total[0]?.count || 0;

  // Compute MTTR (Mean Time to Resolution)
  let mttrMinutes: number | null = null;
  let mttrText = 'N/A (No Resolved Incidents)';
  if (resolvedIncidents.length > 0) {
    const totalMinutes = resolvedIncidents.reduce((acc, inc: any) => {
      const start = new Date(inc.created_at).getTime();
      const end = new Date(inc.resolved_at).getTime();
      return acc + Math.max(0, (end - start) / (1000 * 60));
    }, 0);
    mttrMinutes = Math.round(totalMinutes / resolvedIncidents.length);
    const hrs = Math.floor(mttrMinutes / 60);
    const mins = mttrMinutes % 60;
    mttrText = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
  }

  const totalFindings = (findingsAgg || []).reduce((acc: number, f: any) => acc + f.count, 0);

  const summaryMetrics = {
    total_incidents: totalIncidents,
    resolved_incidents: resolvedIncidents.length,
    mttr_time: mttrText,
    critical_p1: incidentAgg[0]?.by_priority?.find((p: any) => p._id === 'P1')?.count || 0,
    forensic_findings: totalFindings,
  };

  const priorityRows = (incidentAgg[0]?.by_priority || []).map((p: any) => [p._id, p.count]);
  const statusRows = (incidentAgg[0]?.by_status || []).map((s: any) => [s._id, s.count]);
  const findingsRows = (findingsAgg || []).map((f: any) => [f._id || 'GENERAL', f.count]);

  const sections: PdfTableSection[] = [
    {
      title: 'Incidents by Priority SLA',
      headers: ['Priority Tier', 'Volume'],
      rows: priorityRows.length > 0 ? priorityRows : [['None', 0]],
    },
    {
      title: 'Incident Lifecycle Status',
      headers: ['Status', 'Count'],
      rows: statusRows.length > 0 ? statusRows : [['None', 0]],
    },
    {
      title: 'Forensic Findings Classifications',
      headers: ['Finding Classification', 'Recorded Findings'],
      rows: findingsRows.length > 0 ? findingsRows : [['No Findings in Window', 0]],
    },
  ];

  return {
    title: 'Incident Management, MTTR & Forensic Findings',
    summaryMetrics,
    dataPreview: {
      incidentAgg: incidentAgg[0],
      findingsAgg,
      resolvedCount: resolvedIncidents.length,
      mttrMinutes,
    },
    sections,
  };
}

export async function aggregateEndpointHealth(
  startDate: Date,
  endDate: Date,
  filters: Record<string, any> = {}
): Promise<AggregatedReportResult> {
  const [statusStats, osStats, agentStats, investigatingCount, recentEventsPerEndpoint] = await Promise.all([
    Agent.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Endpoint.aggregate([{ $group: { _id: '$os_family', count: { $sum: 1 } } }]),
    Agent.aggregate([{ $group: { _id: '$version', count: { $sum: 1 } } }]),
    Endpoint.countDocuments({ is_investigating: true }),
    SecurityEvent.aggregate([
      { $match: { '@timestamp': { $gte: startDate, $lte: endDate } } },
      { $group: { _id: '$endpoint_id', event_count: { $sum: 1 } } },
      { $sort: { event_count: -1 } },
      { $limit: 10 },
    ]),
  ]);

  const statusMap = (statusStats || []).reduce((acc: any, curr: any) => {
    acc[curr._id] = curr.count;
    return acc;
  }, {});

  const total = (statusMap.ONLINE || 0) + (statusMap.OFFLINE || 0) + (statusMap.STALE || 0) + (statusMap.DEGRADED || 0);

  const summaryMetrics = {
    total_endpoints: total,
    online_healthy: statusMap.ONLINE || 0,
    offline_endpoints: statusMap.OFFLINE || 0,
    stale_endpoints: statusMap.STALE || 0,
    investigating_flagged: investigatingCount,
  };

  const osRows = (osStats || []).map((o: any) => [o._id || 'Unknown OS', o.count]);
  const agentRows = (agentStats || []).map((a: any) => [a._id || 'v1.0.0', a.count]);
  const topIngestionRows = (recentEventsPerEndpoint || []).map((e: any) => [e._id || 'Unknown', e.event_count]);

  const sections: PdfTableSection[] = [
    {
      title: 'Operating System Fleet Breakdown',
      headers: ['Operating System', 'Endpoint Count'],
      rows: osRows.length > 0 ? osRows : [['None', 0]],
    },
    {
      title: 'Installed Agent Version Distribution',
      headers: ['Agent Version', 'Active Installs'],
      rows: agentRows.length > 0 ? agentRows : [['None', 0]],
    },
    {
      title: 'Top Endpoints by Telemetry Volume',
      headers: ['Endpoint ID', 'Events Ingested in Period'],
      rows: topIngestionRows.length > 0 ? topIngestionRows : [['No Events', 0]],
    },
  ];

  return {
    title: 'Endpoint Fleet Health & Telemetry Compliance',
    summaryMetrics,
    dataPreview: {
      statusMap,
      osStats,
      agentStats,
      investigatingCount,
      recentEventsPerEndpoint,
    },
    sections,
  };
}

export async function aggregateThreatIntelligence(
  startDate: Date,
  endDate: Date,
  filters: Record<string, any> = {}
): Promise<AggregatedReportResult> {
  const [totalIocs, iocByType, activeIocs, totalFeeds, activeFeeds] = await Promise.all([
    ThreatIndicator.countDocuments(),
    ThreatIndicator.aggregate([{ $group: { _id: '$type', count: { $sum: 1 } } }]),
    ThreatIndicator.countDocuments({ status: 'active' }),
    ThreatFeed.countDocuments(),
    ThreatFeed.countDocuments({ status: 'active' }),
  ]);

  const hasIntelData = totalIocs > 0 || totalFeeds > 0;

  const summaryMetrics = {
    total_indicators: hasIntelData ? totalIocs : 'unavailable',
    active_indicators: hasIntelData ? activeIocs : 'unavailable',
    total_threat_feeds: hasIntelData ? totalFeeds : 'unavailable',
    active_threat_feeds: hasIntelData ? activeFeeds : 'unavailable',
    threat_intel_state: hasIntelData ? 'ACTIVE' : 'unavailable (no feeds configured)',
  };

  const iocTypeRows = (iocByType || []).map((t: any) => [t._id?.toUpperCase() || 'UNKNOWN', t.count]);

  const sections: PdfTableSection[] = [
    {
      title: 'Threat Indicator (IOC) Inventory by Type',
      headers: ['Indicator Type', 'Total Records'],
      rows:
        iocTypeRows.length > 0
          ? iocTypeRows
          : [['Threat Intel Feeds Not Configured / Populated', 'unavailable']],
    },
  ];

  return {
    title: 'Threat Intelligence Feeds & IOC Inventory',
    summaryMetrics,
    dataPreview: {
      totalIocs,
      iocByType,
      totalFeeds,
      activeFeeds,
      isAvailable: hasIntelData,
    },
    sections,
  };
}

export async function aggregateDetectionCoverage(
  startDate: Date,
  endDate: Date,
  filters: Record<string, any> = {}
): Promise<AggregatedReportResult> {
  const [ruleStats, mitreOverview, triggerStats] = await Promise.all([
    DetectionRule.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          total_triggers: { $sum: { $ifNull: ['$execution_stats.trigger_count', 0] } },
        },
      },
    ]),
    getMitreCoverageOverview(),
    Alert.countDocuments({ created_at: { $gte: startDate, $lte: endDate } }),
  ]);

  const ruleMap = (ruleStats || []).reduce((acc: any, curr: any) => {
    acc[curr._id] = curr.count;
    acc.total_triggers = (acc.total_triggers || 0) + curr.total_triggers;
    return acc;
  }, {});

  const totalRules = (ruleMap.ENABLED || 0) + (ruleMap.DISABLED || 0) + (ruleMap.TESTING || 0);

  const summaryMetrics = {
    total_rules: totalRules,
    enabled_rules: ruleMap.ENABLED || 0,
    mitre_coverage_pct: `${mitreOverview.coverage_percent}%`,
    covered_techniques: mitreOverview.covered_techniques,
    uncovered_techniques: mitreOverview.total_techniques - mitreOverview.covered_techniques,
    period_triggers: triggerStats,
  };

  const tacticBreakdown = (mitreOverview.tactics || []).map((tactic) => {
    const techniquesInTactic = mitreOverview.techniques.filter((t) => t.tactic === tactic.id);
    const coveredInTactic = techniquesInTactic.filter((t) => t.detection_rules.length > 0).length;
    const pct = techniquesInTactic.length > 0 ? Math.round((coveredInTactic / techniquesInTactic.length) * 100) : 0;
    return [tactic.name, `${coveredInTactic}/${techniquesInTactic.length}`, `${pct}%`];
  });

  const sections: PdfTableSection[] = [
    {
      title: 'MITRE ATT&CK Tactic Coverage Matrix',
      headers: ['Tactic Category', 'Techniques Covered', 'Coverage Percentage'],
      rows: tacticBreakdown,
    },
  ];

  return {
    title: 'Detection Rules & MITRE ATT&CK Coverage Audit',
    summaryMetrics,
    dataPreview: {
      totalRules,
      enabledRules: ruleMap.ENABLED || 0,
      mitreOverview,
    },
    sections,
  };
}

export async function aggregateAnalystActivity(
  startDate: Date,
  endDate: Date,
  filters: Record<string, any> = {}
): Promise<AggregatedReportResult> {
  const [alertsByAnalyst, incidentsByAnalyst, playbooksByAnalyst, evidenceByAnalyst] = await Promise.all([
    Alert.aggregate([
      { $match: { updated_at: { $gte: startDate, $lte: endDate }, assigned_to: { $exists: true, $ne: null } } },
      { $lookup: { from: 'users', localField: 'assigned_to', foreignField: '_id', as: 'assignee' } },
      { $unwind: '$assignee' },
      { $group: { _id: '$assignee.username', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: { updated_at: { $gte: startDate, $lte: endDate }, assigned_to: { $exists: true, $ne: null } } },
      { $lookup: { from: 'users', localField: 'assigned_to', foreignField: '_id', as: 'assignee' } },
      { $unwind: '$assignee' },
      { $group: { _id: '$assignee.username', count: { $sum: 1 } } },
    ]),
    PlaybookExecution.aggregate([
      { $match: { created_at: { $gte: startDate, $lte: endDate } } },
      { $group: { _id: '$requested_by.username', count: { $sum: 1 } } },
    ]),
    InvestigationEvidence.aggregate([
      { $match: { created_at: { $gte: startDate, $lte: endDate }, collected_by: { $exists: true, $ne: '' } } },
      { $group: { _id: '$collected_by', count: { $sum: 1 } } },
    ]),
  ]);

  // Aggregate stats into a unified analyst roster
  const analystMap: Record<string, { alerts: number; incidents: number; playbooks: number; evidence: number }> = {};

  const ensureAnalyst = (name: string) => {
    if (!name) return;
    if (!analystMap[name]) {
      analystMap[name] = { alerts: 0, incidents: 0, playbooks: 0, evidence: 0 };
    }
  };

  for (const a of alertsByAnalyst) {
    if (a._id) {
      ensureAnalyst(a._id);
      analystMap[a._id].alerts = a.count;
    }
  }
  for (const i of incidentsByAnalyst) {
    if (i._id) {
      ensureAnalyst(i._id);
      analystMap[i._id].incidents = i.count;
    }
  }
  for (const p of playbooksByAnalyst) {
    if (p._id) {
      ensureAnalyst(p._id);
      analystMap[p._id].playbooks = p.count;
    }
  }
  for (const e of evidenceByAnalyst) {
    if (e._id) {
      ensureAnalyst(e._id);
      analystMap[e._id].evidence = e.count;
    }
  }

  const analystRows = Object.entries(analystMap).map(([username, stats]) => [
    username,
    stats.alerts,
    stats.incidents,
    stats.playbooks,
    stats.evidence,
  ]);

  const summaryMetrics = {
    active_analysts: Object.keys(analystMap).length,
    alerts_triaged: alertsByAnalyst.reduce((acc, a) => acc + a.count, 0),
    incidents_led: incidentsByAnalyst.reduce((acc, i) => acc + i.count, 0),
    playbooks_triggered: playbooksByAnalyst.reduce((acc, p) => acc + p.count, 0),
  };

  const sections: PdfTableSection[] = [
    {
      title: 'Analyst Security Operations Breakdown',
      headers: ['Analyst Username', 'Alerts Triaged', 'Incidents Managed', 'Playbooks Run', 'Evidence Collected'],
      rows: analystRows.length > 0 ? analystRows : [['No Attributed Activity in Period', 0, 0, 0, 0]],
    },
  ];

  return {
    title: 'SOC Analyst Operational Performance & Governance',
    summaryMetrics,
    dataPreview: {
      analystMap,
      alertsByAnalyst,
      incidentsByAnalyst,
    },
    sections,
  };
}

export async function aggregateAuditReport(
  startDate: Date,
  endDate: Date,
  filters: Record<string, any> = {}
): Promise<AggregatedReportResult> {
  const match: Record<string, any> = { timestamp: { $gte: startDate, $lte: endDate } };
  if (filters.action) match.action = filters.action;
  if (filters.status) match.status = filters.status;

  const [auditStats, actionStats, recentActions] = await Promise.all([
    AuditLog.aggregate([
      { $match: match },
      {
        $facet: {
          by_status: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          total: [{ $count: 'count' }],
        },
      },
    ]),
    AuditLog.aggregate([
      { $match: match },
      { $group: { _id: '$action', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
    AuditLog.find(match).sort({ timestamp: -1 }).limit(15).lean(),
  ]);

  const totalAudit = auditStats[0]?.total[0]?.count || 0;
  const successCount = auditStats[0]?.by_status?.find((s: any) => s._id === 'SUCCESS')?.count || 0;
  const failureCount = auditStats[0]?.by_status?.find((s: any) => s._id === 'FAILURE')?.count || 0;

  const summaryMetrics = {
    total_audit_events: totalAudit,
    successful_actions: successCount,
    failed_attempts: failureCount,
    success_rate_pct: totalAudit > 0 ? `${Math.round((successCount / totalAudit) * 100)}%` : '100%',
  };

  const topActionsRows = (actionStats || []).map((a: any) => [a._id, a.count]);
  const recentActionRows = (recentActions || []).map((rec: any) => [
    new Date(rec.timestamp).toISOString(),
    rec.actor?.username || 'ANONYMOUS',
    rec.action,
    rec.target_resource?.collection_name || 'SYSTEM',
    rec.status,
  ]);

  const sections: PdfTableSection[] = [
    {
      title: 'Top Administrative Actions by Frequency',
      headers: ['Action Type', 'Recorded Frequency'],
      rows: topActionsRows.length > 0 ? topActionsRows : [['None', 0]],
    },
    {
      title: 'Recent Security & Compliance Audit Log',
      headers: ['Timestamp (UTC)', 'Actor', 'Action', 'Target Collection', 'Outcome'],
      rows: recentActionRows.length > 0 ? recentActionRows : [['No Audit Events in Period', '-', '-', '-', '-']],
    },
  ];

  return {
    title: 'Immutable Security Audit & Administrative Trail',
    summaryMetrics,
    dataPreview: {
      totalAudit,
      successCount,
      failureCount,
      topActions: actionStats,
      recentActions,
    },
    sections,
  };
}

/**
 * Dispatches to the appropriate server-side aggregator based on ReportType.
 */
export async function generateReportData(
  reportType: ReportType,
  startDate: Date,
  endDate: Date,
  filters: Record<string, any> = {}
): Promise<AggregatedReportResult> {
  switch (reportType) {
    case 'SOC_OVERVIEW':
      return aggregateSocOverview(startDate, endDate, filters);
    case 'ALERT_SUMMARY':
      return aggregateAlertSummary(startDate, endDate, filters);
    case 'INCIDENT_REPORT':
      return aggregateIncidentReport(startDate, endDate, filters);
    case 'ENDPOINT_HEALTH':
      return aggregateEndpointHealth(startDate, endDate, filters);
    case 'THREAT_INTELLIGENCE':
      return aggregateThreatIntelligence(startDate, endDate, filters);
    case 'DETECTION_COVERAGE':
      return aggregateDetectionCoverage(startDate, endDate, filters);
    case 'ANALYST_ACTIVITY':
      return aggregateAnalystActivity(startDate, endDate, filters);
    case 'AUDIT_REPORT':
      return aggregateAuditReport(startDate, endDate, filters);
    default:
      throw ApiError.badRequest(`Unsupported report type: ${reportType}`);
  }
}

// ---------------------------------------------------------------------------
// File Generation, Hashing & Storage
// ---------------------------------------------------------------------------

function computeSha256(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export async function createAndSaveReport(
  reportType: ReportType,
  timeWindow: '24h' | '7d' | '30d' | '90d' | 'custom',
  customStart: string | undefined,
  customEnd: string | undefined,
  filters: Record<string, any> = {},
  actor: { user_id?: string; username: string; role: string; ip_address: string }
): Promise<IGeneratedReport> {
  ensureStorageDir();

  const { startDate, endDate, periodText } = resolveDateRange(timeWindow, customStart, customEnd);
  const dataResult = await generateReportData(reportType, startDate, endDate, filters);

  const reportId = `RPT-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const baseFilename = `${reportType.toLowerCase()}_${reportId}`;

  // 1. Generate JSON Dossier
  const jsonDossier = {
    schema_version: '1.0',
    platform: 'SentinelX Security Operations Platform',
    report_id: reportId,
    report_type: reportType,
    title: dataResult.title,
    generated_at: new Date().toISOString(),
    generated_by: { username: actor.username, role: actor.role },
    period: { time_window: timeWindow, start_date: startDate.toISOString(), end_date: endDate.toISOString(), period_text: periodText },
    filters,
    summary_metrics: dataResult.summaryMetrics,
    data_preview: dataResult.dataPreview,
    disclaimer: COMPLIANCE_DISCLAIMER,
  };
  const jsonBuffer = Buffer.from(JSON.stringify(jsonDossier, null, 2), 'utf-8');
  const jsonFilename = `${baseFilename}.json`;
  const jsonToken = crypto.randomBytes(24).toString('hex');
  const jsonHash = computeSha256(jsonBuffer);
  fs.writeFileSync(path.join(STORAGE_DIR, `${jsonToken}.json`), jsonBuffer);

  const jsonExport: IReportExportItem = {
    file_name: jsonFilename,
    file_size: jsonBuffer.byteLength,
    storage_token: `${jsonToken}.json`,
    sha256_hash: jsonHash,
    exported_at: new Date(),
  };

  // 2. Generate CSV Document (with strict Formula Injection Sanitization)
  const csvString = buildMultiSectionCsv(
    dataResult.title,
    {
      'Report ID': reportId,
      'Report Type': reportType,
      'Period': periodText,
      'Generated By': actor.username,
      'Generated At': new Date().toISOString(),
      ...dataResult.summaryMetrics,
    },
    dataResult.sections.map((s) => ({
      sectionTitle: s.title,
      headers: s.headers,
      rows: s.rows,
    }))
  );
  const csvBuffer = Buffer.from(csvString, 'utf-8');
  const csvFilename = `${baseFilename}.csv`;
  const csvToken = crypto.randomBytes(24).toString('hex');
  const csvHash = computeSha256(csvBuffer);
  fs.writeFileSync(path.join(STORAGE_DIR, `${csvToken}.csv`), csvBuffer);

  const csvExport: IReportExportItem = {
    file_name: csvFilename,
    file_size: csvBuffer.byteLength,
    storage_token: `${csvToken}.csv`,
    sha256_hash: csvHash,
    exported_at: new Date(),
  };

  // 3. Generate PDF Binary Document
  const pdfBuffer = generatePdfReport({
    reportId,
    title: dataResult.title,
    reportType,
    periodText,
    generatedBy: actor.username,
    generatedAt: new Date(),
    summaryKpis: dataResult.summaryMetrics,
    sections: dataResult.sections,
    disclaimer: COMPLIANCE_DISCLAIMER,
  });
  const pdfFilename = `${baseFilename}.pdf`;
  const pdfToken = crypto.randomBytes(24).toString('hex');
  const pdfHash = computeSha256(pdfBuffer);
  fs.writeFileSync(path.join(STORAGE_DIR, `${pdfToken}.pdf`), pdfBuffer);

  const pdfExport: IReportExportItem = {
    file_name: pdfFilename,
    file_size: pdfBuffer.byteLength,
    storage_token: `${pdfToken}.pdf`,
    sha256_hash: pdfHash,
    exported_at: new Date(),
  };

  // 4. Save Record to MongoDB
  const reportDoc = new GeneratedReport({
    report_id: reportId,
    report_type: reportType,
    title: dataResult.title,
    description: `Generated ${reportType} report covering ${periodText}`,
    parameters: {
      time_window: timeWindow,
      start_date: startDate,
      end_date: endDate,
      filters,
    },
    summary_metrics: dataResult.summaryMetrics,
    data_preview: dataResult.dataPreview,
    generated_by: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
    },
    generated_at: new Date(),
    exports: {
      pdf: pdfExport,
      csv: csvExport,
      json: jsonExport,
    },
    status: 'COMPLETED',
    is_archived: false,
  });

  const saved = await reportDoc.save();

  // 5. Audit Log
  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address,
    },
    action: 'REPORT_GENERATED',
    target_resource: { collection_name: 'generated_reports', resource_id: reportId },
    status: 'SUCCESS',
    metadata: {
      report_type: reportType,
      time_window: timeWindow,
      pdf_hash: pdfHash,
      csv_hash: csvHash,
    },
  });

  return saved;
}

export const generateReportAndFiles = createAndSaveReport;

/**
 * Path-traversal safe report file streaming locator.
 */
export async function getReportDownloadFile(
  reportId: string,
  format: 'pdf' | 'csv' | 'json',
  actor: { user_id?: string; username: string; role: string; ip_address: string },
  canReadAudit = false
): Promise<{ filePath: string; fileName: string; mimeType: string; hash: string }> {
  ensureStorageDir();

  const report = await GeneratedReport.findOne({ report_id: reportId });
  if (!report) {
    throw ApiError.notFound(`Report with ID '${reportId}' not found`);
  }

  if (report.report_type === 'AUDIT_REPORT' && !canReadAudit && actor.role !== 'ADMIN') {
    throw ApiError.forbidden(
      'Access forbidden: AUDIT_REPORT requires ADMIN role or audit:READ permission',
      'FORBIDDEN_INSUFFICIENT_ROLE'
    );
  }

  const exportItem = report.exports[format];
  if (!exportItem || !exportItem.storage_token) {
    throw ApiError.notFound(`Export format '${format}' not generated for report '${reportId}'`);
  }

  // Strict Path Traversal Defense
  const sanitizedToken = path.basename(exportItem.storage_token);
  if (sanitizedToken !== exportItem.storage_token || sanitizedToken.includes('..')) {
    throw ApiError.badRequest('Invalid storage token path traversal attempt detected');
  }

  const resolvedStorageDir = path.resolve(STORAGE_DIR);
  const resolvedPath = path.resolve(resolvedStorageDir, sanitizedToken);

  if (!resolvedPath.startsWith(resolvedStorageDir)) {
    throw ApiError.forbidden('Access denied: Path traversal detected outside storage root');
  }

  if (!fs.existsSync(resolvedPath)) {
    throw ApiError.notFound(`Stored report file was not found on local disk`);
  }

  // Record Audit on Download
  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address,
    },
    action: 'REPORT_DOWNLOADED',
    target_resource: { collection_name: 'generated_reports', resource_id: reportId },
    status: 'SUCCESS',
    metadata: { format, file_name: exportItem.file_name },
  });

  const mimeTypes: Record<string, string> = {
    pdf: 'application/pdf',
    csv: 'text/csv; charset=utf-8',
    json: 'application/json; charset=utf-8',
  };

  return {
    filePath: resolvedPath,
    fileName: exportItem.file_name,
    mimeType: mimeTypes[format] || 'application/octet-stream',
    hash: exportItem.sha256_hash,
  };
}

/**
 * List previously generated reports with optional filtering.
 */
export async function listGeneratedReports(params: {
  report_type?: string;
  limit?: number;
  skip?: number;
  excludeAuditReports?: boolean;
}): Promise<{ reports: IGeneratedReport[]; total: number }> {
  const query: Record<string, any> = { is_archived: false };
  if (params.report_type) {
    query.report_type = params.report_type;
  } else if (params.excludeAuditReports) {
    query.report_type = { $ne: 'AUDIT_REPORT' };
  }

  const limit = Math.min(Math.max(params.limit || 50, 1), 100);
  const skip = Math.max(params.skip || 0, 0);

  const [reports, total] = await Promise.all([
    GeneratedReport.find(query)
      .sort({ generated_at: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    GeneratedReport.countDocuments(query),
  ]);

  return { reports: reports as unknown as IGeneratedReport[], total };
}

/**
 * Fetch a single report document by report_id.
 */
export async function getGeneratedReportById(reportId: string): Promise<IGeneratedReport> {
  const report = await GeneratedReport.findOne({ report_id: reportId }).lean();
  if (!report) {
    throw ApiError.notFound(`Report with ID '${reportId}' not found`);
  }
  return report as unknown as IGeneratedReport;
}

/**
 * Delete a report record and clean up stored files.
 */
export async function deleteGeneratedReport(
  reportId: string,
  actor: { user_id?: string; username: string; role: string; ip_address: string }
): Promise<void> {
  const report = await GeneratedReport.findOne({ report_id: reportId });
  if (!report) {
    throw ApiError.notFound(`Report with ID '${reportId}' not found`);
  }

  // Remove stored files if present
  const tokens = [
    report.exports.pdf?.storage_token,
    report.exports.csv?.storage_token,
    report.exports.json?.storage_token,
  ].filter(Boolean) as string[];

  for (const token of tokens) {
    try {
      const sanitized = path.basename(token);
      const filePath = path.resolve(STORAGE_DIR, sanitized);
      if (filePath.startsWith(path.resolve(STORAGE_DIR)) && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      // Ignore file deletion errors to allow DB record removal
    }
  }

  await GeneratedReport.deleteOne({ report_id: reportId });

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address,
    },
    action: 'REPORT_DELETED',
    target_resource: { collection_name: 'generated_reports', resource_id: reportId },
    status: 'SUCCESS',
    metadata: {
      report_type: report.report_type,
      title: report.title,
    },
  });
}

export interface ReportPreviewResult {
  report_type: ReportType;
  title: string;
  period_text: string;
  start_date: Date;
  end_date: Date;
  summary_metrics: Record<string, any>;
  data_preview: Record<string, any>;
  sections: PdfTableSection[];
  disclaimer: string;
}

/**
 * Live report preview without persisting files to disk.
 */
export async function previewReportData(
  reportType: ReportType,
  timeWindow: '24h' | '7d' | '30d' | '90d' | 'custom' = '7d',
  customStart?: string,
  customEnd?: string,
  filters: Record<string, any> = {}
): Promise<ReportPreviewResult> {
  const { startDate, endDate, periodText } = resolveDateRange(timeWindow, customStart, customEnd);
  const data = await generateReportData(reportType, startDate, endDate, filters);

  return {
    report_type: reportType,
    title: data.title,
    period_text: periodText,
    start_date: startDate,
    end_date: endDate,
    summary_metrics: data.summaryMetrics,
    data_preview: data.dataPreview,
    sections: data.sections,
    disclaimer: COMPLIANCE_DISCLAIMER,
  };
}

// ---------------------------------------------------------------------------
// Compliance Service: Baselines & Dynamic Live Evidence Enrichment
// ---------------------------------------------------------------------------

export interface ComplianceMatrixResult {
  disclaimer: string;
  stats: {
    total_controls: number;
    implemented_count: number;
    partial_count: number;
    unsupported_count: number;
    overall_coverage_pct: number;
  };
  controls: Array<Record<string, any>>;
}

export async function getComplianceControlsWithEvidence(
  framework?: ComplianceFramework,
  status?: CoverageStatus
): Promise<ComplianceMatrixResult> {
  const query: Record<string, any> = {};
  if (framework) query.framework = framework;
  if (status) query.coverage_status = status;

  const controls = await ComplianceMapping.find(query).sort({ framework: 1, control_id: 1 }).lean();

  // Gather live platform telemetry for evidence enrichment
  const now = new Date();
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [
    events24h,
    activeRulesCount,
    activeAlertsCount,
    openIncidentsCount,
    auditLogsCount,
    evidenceCount,
    activePlaybooksCount,
    mitreStats,
  ] = await Promise.all([
    SecurityEvent.countDocuments({ '@timestamp': { $gte: dayAgo } }),
    DetectionRule.countDocuments({ status: 'ENABLED' }),
    Alert.countDocuments({ status: { $in: ['NEW', 'ACKNOWLEDGED', 'UNDER_INVESTIGATION', 'ESCALATED'] } }),
    Incident.countDocuments({ status: { $in: ['NEW', 'OPEN', 'INVESTIGATING', 'CONTAINED'] } }),
    AuditLog.countDocuments({ timestamp: { $gte: dayAgo } }),
    InvestigationEvidence.countDocuments(),
    ResponsePlaybook.countDocuments({ enabled: true }),
    getMitreCoverageOverview(),
  ]);

  const liveEvidencePool = {
    events_ingested_24h: events24h,
    enabled_detection_rules: activeRulesCount,
    active_alerts: activeAlertsCount,
    open_incidents: openIncidentsCount,
    audit_events_24h: auditLogsCount,
    forensic_evidence_items: evidenceCount,
    active_playbooks: activePlaybooksCount,
    mitre_coverage_pct: `${mitreStats.coverage_percent}%`,
  };

  const enriched = controls.map((ctrl) => {
    const liveEvidence: Record<string, any> = {};
    if (ctrl.mapped_modules?.includes('events')) {
      liveEvidence.events_ingested_24h = liveEvidencePool.events_ingested_24h;
    }
    if (ctrl.mapped_modules?.includes('rules')) {
      liveEvidence.enabled_rules = liveEvidencePool.enabled_detection_rules;
      liveEvidence.mitre_coverage = liveEvidencePool.mitre_coverage_pct;
    }
    if (ctrl.mapped_modules?.includes('alerts')) {
      liveEvidence.active_alerts = liveEvidencePool.active_alerts;
    }
    if (ctrl.mapped_modules?.includes('incidents')) {
      liveEvidence.open_incidents = liveEvidencePool.open_incidents;
    }
    if (ctrl.mapped_modules?.includes('audit')) {
      liveEvidence.audit_events_24h = liveEvidencePool.audit_events_24h;
    }
    if (ctrl.mapped_modules?.includes('forensics')) {
      liveEvidence.forensic_evidence_items = liveEvidencePool.forensic_evidence_items;
    }
    if (ctrl.mapped_modules?.includes('playbooks')) {
      liveEvidence.active_playbooks = liveEvidencePool.active_playbooks;
    }

    return {
      ...ctrl,
      live_evidence: liveEvidence,
    };
  });

  // Calculate compliance statistics
  const total = controls.length;
  const implemented = controls.filter((c) => c.coverage_status === 'IMPLEMENTED').length;
  const partial = controls.filter((c) => c.coverage_status === 'PARTIAL').length;
  const unsupported = controls.filter((c) => c.coverage_status === 'UNSUPPORTED').length;
  const coveragePercent = total > 0 ? Math.round(((implemented + partial * 0.5) / total) * 100) : 0;

  return {
    disclaimer: COMPLIANCE_DISCLAIMER,
    stats: {
      total_controls: total,
      implemented_count: implemented,
      partial_count: partial,
      unsupported_count: unsupported,
      overall_coverage_pct: coveragePercent,
    },
    controls: enriched,
  };
}

export async function updateComplianceControlMapping(
  controlId: string,
  framework: ComplianceFramework,
  updates: {
    coverage_status?: CoverageStatus;
    rationale?: string;
    linked_rule_ids?: string[];
  },
  actor: { user_id?: string; username: string; role: string; ip_address: string }
): Promise<IComplianceMapping> {
  const control = await ComplianceMapping.findOne({ framework, control_id: controlId });
  if (!control) {
    throw ApiError.notFound(`Control '${controlId}' not found in framework '${framework}'`);
  }

  const beforeDelta = {
    coverage_status: control.coverage_status,
    rationale: control.rationale,
    linked_rule_ids: control.linked_rule_ids,
  };

  if (updates.coverage_status) control.coverage_status = updates.coverage_status;
  if (updates.rationale) control.rationale = updates.rationale.trim();
  if (updates.linked_rule_ids !== undefined) control.linked_rule_ids = updates.linked_rule_ids;

  control.last_reviewed_by = actor.username;
  control.last_reviewed_at = new Date();

  const saved = await control.save();

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address,
    },
    action: 'COMPLIANCE_CONTROL_UPDATED',
    target_resource: { collection_name: 'compliance_mappings', resource_id: `${framework}:${controlId}` },
    status: 'SUCCESS',
    change_delta: {
      before: beforeDelta,
      after: {
        coverage_status: saved.coverage_status,
        rationale: saved.rationale,
        linked_rule_ids: saved.linked_rule_ids,
      },
    },
  });

  return saved;
}
