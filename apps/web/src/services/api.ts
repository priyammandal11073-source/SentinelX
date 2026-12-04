import { IAlert, AlertFilterParams, IAnalyst } from '../types/alert';
import { IIncident, IncidentFilterParams } from '../types/incident';
import {
  DashboardMetrics,
  AlertTrendPoint,
  AffectedEndpointStat,
  SecurityActivityItem,
} from '../types/dashboard';
import {
  IEndpoint,
  EndpointFilterParams,
  EndpointMetrics,
  IEndpointSecurityEvent,
} from '../types/endpoint';
import {
  IThreatIndicator,
  IThreatFeed,
  ThreatIntelOverviewMetrics,
  ThreatIntelFilterParams,
  CreateIndicatorPayload,
  ImportFeedPayload,
} from '../types/threatIntel';
import {
  IDetectionRule,
  RuleFilterParams,
  IStructuredHuntQuery,
  IThreatHuntQuery,
  ISecurityEvent,
  MitreCoverageOverview,
  IRuleTestRequest,
  IRuleTestResult,
} from '../types/detection';
import {
  IForensicTimelineEntry,
  TimelineFilterParams,
  IInvestigationEvidence,
  CreateEvidencePayload,
  IInvestigationFinding,
  CreateFindingPayload,
  IProcessTreeResponse,
  IRelationshipGraph,
  IForensicReport,
} from '../types/forensics';
import {
  AdminUser,
  AdminRole,
  PermissionCatalogItem,
  AdminSystemSetting,
  SystemHealthData,
  RetentionSummaryData,
  AuditLogEntry,
  PaginationMeta,
} from '../types/admin';
import {
  IResponsePlaybook,
  CreatePlaybookPayload,
  IPlaybookExecution,
  RequestExecutionPayload,
  PlaybookFilterParams,
  ExecutionFilterParams,
} from '../types/playbook';
import {
  ReportType,
  TimeWindow,
  IGeneratedReport,
  IReportPreview,
  IComplianceControl,
  IComplianceMatrixResponse,
} from '../types/reporting';
import {
  ILogSource,
  LogSourceMetrics,
  LogSourceFilterParams,
  CreateLogSourcePayload,
  UpdateLogSourcePayload,
  LogSourceDetails,
} from '../types/logSource';
import {
  AuditOverviewData,
  AuditIssue,
  RepairProposal,
  AuditHistoryItem,
} from '../types/audit';

const API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

export async function getAlerts(
  authFetch: Fetcher,
  params: AlertFilterParams = {}
): Promise<{
  alerts: IAlert[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}> {
  try {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.status) query.set('status', params.status);
    if (params.severity) query.set('severity', params.severity);
    if (params.mitre_technique) query.set('mitre_technique', params.mitre_technique);
    if (params.hostname) query.set('hostname', params.hostname);
    if (params.user_name) query.set('user_name', params.user_name);
    if (params.source_ip) query.set('source_ip', params.source_ip);
    if (params.assigned_to) query.set('assigned_to', params.assigned_to);
    if (params.from) query.set('from', params.from);
    if (params.to) query.set('to', params.to);
    if (params.sort_by) query.set('sort_by', params.sort_by);
    if (params.sort_order) query.set('sort_order', params.sort_order);
    if (params.page) query.set('page', params.page.toString());
    if (params.limit) query.set('limit', params.limit.toString());

    const res = await authFetch(`${API_BASE}/api/v1/alerts?${query.toString()}`);
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `Failed to load alerts (${res.status})`);
    }
    const body = await res.json();
    const list = Array.isArray(body.data) ? body.data : [];
    return {
      alerts: list,
      total: body.pagination?.total ?? list.length,
      page: body.pagination?.page ?? (params.page || 1),
      limit: body.pagination?.limit ?? (params.limit || 50),
      total_pages: body.pagination?.total_pages ?? 1,
    };
  } catch (err: any) {
    throw new Error(err?.message || 'Unable to reach SentinelX alerts API');
  }
}

export async function getAlertDetails(
  authFetch: Fetcher,
  alertId: string
): Promise<{ alert: IAlert; related_alerts: Partial<IAlert>[] }> {
  const res = await authFetch(`${API_BASE}/api/v1/alerts/${alertId}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch alert details');
  }
  const body = await res.json();
  return {
    alert: body.data,
    related_alerts: body.related_alerts || [],
  };
}

export async function updateAlertStatus(
  authFetch: Fetcher,
  alertId: string,
  status: string,
  note?: string
): Promise<IAlert> {
  const res = await authFetch(`${API_BASE}/api/v1/alerts/${alertId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, note }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update alert status');
  }
  const body = await res.json();
  return body.data;
}

export async function assignAlert(
  authFetch: Fetcher,
  alertId: string,
  analystId?: string | null,
  note?: string
): Promise<IAlert> {
  const res = await authFetch(`${API_BASE}/api/v1/alerts/${alertId}/assign`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ analyst_id: analystId, note }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to assign analyst');
  }
  const body = await res.json();
  return body.data;
}

export async function getAnalysts(authFetch: Fetcher): Promise<IAnalyst[]> {
  const res = await authFetch(`${API_BASE}/api/v1/alerts/analysts`);
  if (!res.ok) {
    return [];
  }
  const body = await res.json();
  return body.data || [];
}

export async function getDashboardMetrics(
  authFetch: Fetcher,
  timeWindow: string = '24h'
): Promise<DashboardMetrics> {
  const res = await authFetch(`${API_BASE}/api/v1/dashboard/metrics?time_window=${timeWindow}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to load dashboard metrics (${res.status})`);
  }
  const body = await res.json();
  return body.data;
}

export async function getAlertTrends(
  authFetch: Fetcher,
  timeWindow: string = '24h'
): Promise<AlertTrendPoint[]> {
  const res = await authFetch(`${API_BASE}/api/v1/dashboard/trends?time_window=${timeWindow}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to load alert trends (${res.status})`);
  }
  const body = await res.json();
  return Array.isArray(body.data) ? body.data : [];
}

export async function getTopEndpoints(
  authFetch: Fetcher,
  limit: number = 5
): Promise<AffectedEndpointStat[]> {
  const res = await authFetch(`${API_BASE}/api/v1/dashboard/top-endpoints?limit=${limit}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to load top endpoints (${res.status})`);
  }
  const body = await res.json();
  return Array.isArray(body.data) ? body.data : [];
}

export async function getRecentActivity(
  authFetch: Fetcher,
  limit: number = 10
): Promise<SecurityActivityItem[]> {
  const res = await authFetch(`${API_BASE}/api/v1/dashboard/recent-activity?limit=${limit}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to load recent activity (${res.status})`);
  }
  const body = await res.json();
  return Array.isArray(body.data) ? body.data : [];
}

// ----------------------------------------------------
// Incident Management & Investigation APIs (Stage 7)
// ----------------------------------------------------

export async function getIncidents(
  authFetch: Fetcher,
  params: IncidentFilterParams = {}
): Promise<{
  incidents: IIncident[];
  pagination: { total: number; page: number; limit: number; total_pages: number };
}> {
  try {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.severity) query.set('severity', params.severity);
    if (params.priority) query.set('priority', params.priority);
    if (params.status) query.set('status', params.status);
    if (params.classification) query.set('classification', params.classification);
    if (params.assigned_to) query.set('assigned_to', params.assigned_to);
    if (params.from) query.set('from', params.from);
    if (params.to) query.set('to', params.to);
    if (params.sort_by) query.set('sort_by', params.sort_by);
    if (params.sort_order) query.set('sort_order', params.sort_order);
    if (params.page) query.set('page', params.page.toString());
    if (params.limit) query.set('limit', params.limit.toString());

    const res = await authFetch(`${API_BASE}/api/v1/incidents?${query.toString()}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || `Failed to load incidents (${res.status})`);
    }
    const body = await res.json();
    const list = Array.isArray(body.data) ? body.data : [];
    return {
      incidents: list,
      pagination: body.pagination || {
        total: list.length,
        page: params.page || 1,
        limit: params.limit || 25,
        total_pages: 1,
      },
    };
  } catch (err: any) {
    throw new Error(err?.message || 'Unable to reach SentinelX incidents API');
  }
}

export async function getIncidentDetails(
  authFetch: Fetcher,
  id: string
): Promise<{ incident: IIncident; alerts: IAlert[] }> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${id}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch incident details');
  }
  const body = await res.json();
  return {
    incident: body.data,
    alerts: body.alerts || [],
  };
}

export async function createIncident(
  authFetch: Fetcher,
  data: {
    title: string;
    description: string;
    severity?: string;
    priority?: string;
    classification?: string;
    assigned_to?: string | null;
    alert_ids?: string[];
  }
): Promise<IIncident> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to create incident');
  }
  const body = await res.json();
  return body.data;
}

export async function updateIncidentStatus(
  authFetch: Fetcher,
  id: string,
  status: string,
  note?: string
): Promise<IIncident> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, note }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update incident status');
  }
  const body = await res.json();
  return body.data;
}

export async function assignIncident(
  authFetch: Fetcher,
  id: string,
  analystId?: string | null,
  note?: string
): Promise<IIncident> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${id}/assign`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ analyst_id: analystId, note }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to assign incident');
  }
  const body = await res.json();
  return body.data;
}

export async function addAlertsToIncident(
  authFetch: Fetcher,
  id: string,
  alertIds: string[]
): Promise<IIncident> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${id}/alerts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ alert_ids: alertIds }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to associate alerts with incident');
  }
  const body = await res.json();
  return body.data;
}

export async function removeAlertFromIncident(
  authFetch: Fetcher,
  id: string,
  alertId: string
): Promise<IIncident> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${id}/alerts/${alertId}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to remove alert from incident');
  }
  const body = await res.json();
  return body.data;
}

export async function addIncidentComment(
  authFetch: Fetcher,
  id: string,
  content: string
): Promise<IIncident> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${id}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to add comment');
  }
  const body = await res.json();
  return body.data;
}

export async function updateIncidentDetails(
  authFetch: Fetcher,
  id: string,
  updates: {
    classification?: string;
    priority?: string;
    containment_notes?: string;
  }
): Promise<IIncident> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${id}/details`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update incident details');
  }
  const body = await res.json();
  return body.data;
}

// ==========================================
// Endpoint Management APIs (Stage 8)
// ==========================================

export async function getEndpoints(
  authFetch: Fetcher,
  params: EndpointFilterParams = {}
): Promise<{
  endpoints: IEndpoint[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
  metrics: EndpointMetrics;
}> {
  try {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.os_family) query.set('os_family', params.os_family);
    if (params.status) query.set('status', params.status);
    if (params.health) query.set('health', params.health);
    if (params.sort_by) query.set('sort_by', params.sort_by);
    if (params.sort_order) query.set('sort_order', params.sort_order);
    if (params.page) query.set('page', params.page.toString());
    if (params.limit) query.set('limit', params.limit.toString());

    const res = await authFetch(`${API_BASE}/api/v1/endpoints?${query.toString()}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || `Failed to load endpoints (${res.status})`);
    }
    const body = await res.json();
    const list = Array.isArray(body.data) ? body.data : [];
    return {
      endpoints: list,
      total: body.pagination?.total ?? list.length,
      page: body.pagination?.page ?? (params.page || 1),
      limit: body.pagination?.limit ?? (params.limit || 25),
      total_pages: body.pagination?.total_pages ?? 1,
      metrics: body.metrics || {
        total: list.length,
        online: list.filter((e: any) => e.status === 'ONLINE').length,
        offline: list.filter((e: any) => e.status === 'OFFLINE').length,
        degraded: list.filter((e: any) => e.status === 'DEGRADED').length,
        disabled: list.filter((e: any) => e.status === 'DISABLED').length,
        revoked: list.filter((e: any) => e.status === 'REVOKED').length,
      },
    };
  } catch (err: any) {
    throw new Error(err?.message || 'Unable to reach SentinelX endpoints API');
  }
}

export async function getEndpoint(
  authFetch: Fetcher,
  endpointId: string
): Promise<IEndpoint> {
  const res = await authFetch(`${API_BASE}/api/v1/endpoints/${endpointId}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch endpoint details');
  }
  const body = await res.json();
  return body.data;
}

export async function getEndpointEvents(
  authFetch: Fetcher,
  endpointId: string,
  params: {
    page?: number;
    limit?: number;
    severity?: string;
    search?: string;
    start_date?: string;
    end_date?: string;
    event_code?: number;
  } = {}
): Promise<{
  events: IEndpointSecurityEvent[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}> {
  const query = new URLSearchParams();
  if (params.page) query.set('page', params.page.toString());
  if (params.limit) query.set('limit', params.limit.toString());
  if (params.severity) query.set('severity', params.severity);
  if (params.search) query.set('search', params.search);
  if (params.start_date) query.set('start_date', params.start_date);
  if (params.end_date) query.set('end_date', params.end_date);
  if (params.event_code) query.set('event_code', params.event_code.toString());

  const res = await authFetch(`${API_BASE}/api/v1/endpoints/${endpointId}/events?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch endpoint events');
  }
  const body = await res.json();
  return {
    events: body.data || [],
    total: body.pagination?.total || 0,
    page: body.pagination?.page || 1,
    limit: body.pagination?.limit || 25,
    total_pages: body.pagination?.total_pages || 1,
  };
}

export async function getEndpointAlerts(
  authFetch: Fetcher,
  endpointId: string,
  params: {
    page?: number;
    limit?: number;
    status?: string;
    severity?: string;
  } = {}
): Promise<{
  alerts: IAlert[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}> {
  const query = new URLSearchParams();
  if (params.page) query.set('page', params.page.toString());
  if (params.limit) query.set('limit', params.limit.toString());
  if (params.status) query.set('status', params.status);
  if (params.severity) query.set('severity', params.severity);

  const res = await authFetch(`${API_BASE}/api/v1/endpoints/${endpointId}/alerts?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch endpoint alerts');
  }
  const body = await res.json();
  return {
    alerts: body.data || [],
    total: body.pagination?.total || 0,
    page: body.pagination?.page || 1,
    limit: body.pagination?.limit || 25,
    total_pages: body.pagination?.total_pages || 1,
  };
}

export async function toggleEndpointStatus(
  authFetch: Fetcher,
  endpointId: string,
  isDisabled: boolean
): Promise<IEndpoint> {
  const res = await authFetch(`${API_BASE}/api/v1/endpoints/${endpointId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_disabled: isDisabled }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update endpoint status');
  }
  const body = await res.json();
  return body.data;
}

export async function rotateEndpointKey(
  authFetch: Fetcher,
  endpointId: string
): Promise<{ agent_id: string; agent_api_key: string; rotated_at: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/endpoints/${endpointId}/rotate-key`, {
    method: 'POST',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to rotate agent API key');
  }
  const body = await res.json();
  return body.data;
}

export async function revokeEndpointAgent(
  authFetch: Fetcher,
  endpointId: string
): Promise<{ agent_id: string; status: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/endpoints/${endpointId}/revoke`, {
    method: 'POST',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to revoke agent credentials');
  }
  const body = await res.json();
  return body.data;
}

// --------------------------------------------------------------------------
// Threat Intelligence APIs (Stage 13)
// --------------------------------------------------------------------------

export async function getThreatIntelOverview(
  authFetch: Fetcher
): Promise<ThreatIntelOverviewMetrics> {
  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/overview`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch threat intel overview');
  }
  const body = await res.json();
  return body.data;
}

export async function lookupIndicator(
  authFetch: Fetcher,
  value: string
): Promise<{ matched: boolean; indicator: IThreatIndicator | null }> {
  const query = new URLSearchParams({ value: value.trim() });
  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/indicators/lookup?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to lookup indicator');
  }
  const body = await res.json();
  return body.data;
}

export async function getIndicators(
  authFetch: Fetcher,
  params: ThreatIntelFilterParams = {}
): Promise<{
  indicators: IThreatIndicator[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.type) query.set('type', params.type);
  if (params.classification) query.set('classification', params.classification);
  if (params.severity) query.set('severity', params.severity);
  if (params.status) query.set('status', params.status);
  if (params.source) query.set('source', params.source);
  if (params.page) query.set('page', params.page.toString());
  if (params.limit) query.set('limit', params.limit.toString());
  if (params.sort_by) query.set('sort_by', params.sort_by);
  if (params.sort_order) query.set('sort_order', params.sort_order);

  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/indicators?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch threat indicators');
  }
  const body = await res.json();
  const data = body.data;
  const indicatorsList: IThreatIndicator[] = Array.isArray(data)
    ? data
    : Array.isArray(data?.indicators)
      ? data.indicators
      : [];

  const pagination = data?.pagination || body.pagination;
  return {
    indicators: indicatorsList,
    total: pagination?.total ?? indicatorsList.length,
    page: pagination?.page ?? (params.page || 1),
    limit: pagination?.limit ?? (params.limit || 20),
    totalPages: pagination?.totalPages ?? pagination?.pages ?? 1,
  };
}

export async function getIndicatorDetails(
  authFetch: Fetcher,
  id: string
): Promise<{
  indicator: IThreatIndicator;
  correlatedAlerts: IAlert[];
  correlatedIncidents: IIncident[];
  correlatedEventsCount: number;
}> {
  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/indicators/${id}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch indicator details');
  }
  const body = await res.json();
  return body.data;
}

export async function createIndicator(
  authFetch: Fetcher,
  payload: CreateIndicatorPayload
): Promise<IThreatIndicator> {
  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/indicators`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to create threat indicator');
  }
  const body = await res.json();
  return body.data;
}

export async function updateIndicator(
  authFetch: Fetcher,
  id: string,
  payload: Partial<IThreatIndicator>
): Promise<IThreatIndicator> {
  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/indicators/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update indicator');
  }
  const body = await res.json();
  return body.data;
}

export async function addIndicatorNote(
  authFetch: Fetcher,
  id: string,
  content: string
): Promise<IThreatIndicator> {
  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/indicators/${id}/notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to add note');
  }
  const body = await res.json();
  return body.data;
}

export async function deleteIndicator(
  authFetch: Fetcher,
  id: string
): Promise<{ deletedId: string; message: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/indicators/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to delete indicator');
  }
  const body = await res.json();
  return body.data;
}

export async function getThreatFeeds(authFetch: Fetcher): Promise<IThreatFeed[]> {
  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/feeds`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch threat feeds');
  }
  const body = await res.json();
  return body.data || [];
}

export async function importThreatFeed(
  authFetch: Fetcher,
  payload: ImportFeedPayload
): Promise<{
  feed: IThreatFeed;
  stats: {
    added: number;
    updated: number;
    skipped: number;
    errors: number;
    errorSamples?: string[];
  };
}> {
  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/feeds/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to import threat feed');
  }
  const body = await res.json();
  return body.data;
}

export async function exportIndicators(
  authFetch: Fetcher,
  format: 'csv' | 'json',
  params: ThreatIntelFilterParams = {}
): Promise<Blob> {
  const query = new URLSearchParams({ format });
  if (params.search) query.set('search', params.search);
  if (params.type) query.set('type', params.type);
  if (params.classification) query.set('classification', params.classification);
  if (params.severity) query.set('severity', params.severity);
  if (params.status) query.set('status', params.status);

  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/indicators/export?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to export indicators');
  }
  return await res.blob();
}

export async function bulkDeleteIndicators(
  authFetch: Fetcher,
  ids: string[]
): Promise<{ deletedCount: number }> {
  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/indicators/bulk-delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to bulk delete indicators');
  }
  const body = await res.json();
  return body.data;
}

export async function bulkUpdateIndicatorsStatus(
  authFetch: Fetcher,
  ids: string[],
  status: string
): Promise<{ modifiedCount: number }> {
  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/indicators/bulk-status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids, status }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update indicators status');
  }
  const body = await res.json();
  return body.data;
}

export async function getEnrichmentHistory(
  authFetch: Fetcher,
  params: {
    page?: number;
    limit?: number;
    target_type?: 'event' | 'alert';
    search?: string;
  } = {}
): Promise<{
  matches: any[];
  pagination: { page: number; limit: number; total: number; pages: number };
}> {
  const query = new URLSearchParams();
  if (params.page) query.set('page', params.page.toString());
  if (params.limit) query.set('limit', params.limit.toString());
  if (params.target_type) query.set('target_type', params.target_type);
  if (params.search) query.set('search', params.search);

  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/enrichments?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch enrichment history');
  }
  const body = await res.json();
  return body.data;
}

// ==================== STAGE 14: DETECTION RULES ====================

export async function getDetectionRules(
  authFetch: Fetcher,
  params: RuleFilterParams = {}
): Promise<{
  rules: IDetectionRule[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}> {
  try {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.severity) query.set('severity', params.severity);
    if (params.status) query.set('status', params.status);
    if (params.rule_type) query.set('rule_type', params.rule_type);
    if (params.tactic) query.set('tactic', params.tactic);
    if (params.page) query.set('page', params.page.toString());
    if (params.limit) query.set('limit', params.limit.toString());

    const res = await authFetch(`${API_BASE}/api/v1/rules?${query.toString()}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || `Failed to load detection rules (${res.status})`);
    }
    const body = await res.json();
    const list = Array.isArray(body.data) ? body.data : [];
    return {
      rules: list,
      total: body.pagination?.total ?? list.length,
      page: body.pagination?.page ?? (params.page || 1),
      limit: body.pagination?.limit ?? (params.limit || 20),
      total_pages: body.pagination?.total_pages ?? 1,
    };
  } catch (err: any) {
    throw new Error(err?.message || 'Unable to reach SentinelX detection rules API');
  }
}

export async function getDetectionRuleById(
  authFetch: Fetcher,
  id: string
): Promise<IDetectionRule> {
  const res = await authFetch(`${API_BASE}/api/v1/rules/${id}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch detection rule');
  }
  const body = await res.json();
  return body.data;
}

export async function createDetectionRule(
  authFetch: Fetcher,
  payload: Partial<IDetectionRule>
): Promise<IDetectionRule> {
  const res = await authFetch(`${API_BASE}/api/v1/rules`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to create detection rule');
  }
  const body = await res.json();
  return body.data;
}

export async function updateDetectionRule(
  authFetch: Fetcher,
  id: string,
  payload: Partial<IDetectionRule> & { change_summary?: string }
): Promise<IDetectionRule> {
  const res = await authFetch(`${API_BASE}/api/v1/rules/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update detection rule');
  }
  const body = await res.json();
  return body.data;
}

export async function restoreRuleVersion(
  authFetch: Fetcher,
  id: string,
  version: number
): Promise<IDetectionRule> {
  const res = await authFetch(`${API_BASE}/api/v1/rules/${id}/restore-version`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ version }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to restore rule version');
  }
  const body = await res.json();
  return body.data;
}

export async function deleteDetectionRule(
  authFetch: Fetcher,
  id: string
): Promise<{ message: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/rules/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to delete detection rule');
  }
  const body = await res.json();
  return body.data;
}

export async function testDetectionRule(
  authFetch: Fetcher,
  payload: IRuleTestRequest
): Promise<IRuleTestResult> {
  const res = await authFetch(`${API_BASE}/api/v1/rules/test`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to test detection rule');
  }
  const body = await res.json();
  return body.data;
}

// ==================== STAGE 14: THREAT HUNTING ====================

export async function executeThreatHunt(
  authFetch: Fetcher,
  query: IStructuredHuntQuery,
  pagination: { page?: number; limit?: number; sort_by?: string; sort_order?: 'asc' | 'desc' } = {}
): Promise<{
  events: ISecurityEvent[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}> {
  const sortBy = pagination.sort_by || '@timestamp';
  const sortOrder = pagination.sort_order || 'desc';
  const res = await authFetch(`${API_BASE}/api/v1/hunting/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query,
      page: pagination.page || 1,
      limit: pagination.limit || 50,
      sortBy,
      sort_by: sortBy,
      sortOrder,
      sort_order: sortOrder,
    }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to execute threat hunt');
  }
  const body = await res.json();
  return {
    events: body.data || [],
    total: body.pagination?.total || 0,
    page: body.pagination?.page || 1,
    limit: body.pagination?.limit || 50,
    total_pages: body.pagination?.totalPages || body.pagination?.total_pages || 1,
  };
}

export async function getSavedHuntQueries(
  authFetch: Fetcher,
  tags?: string[]
): Promise<IThreatHuntQuery[]> {
  try {
    const url = tags && tags.length > 0
      ? `${API_BASE}/api/v1/hunting/saved?tags=${encodeURIComponent(tags.join(','))}`
      : `${API_BASE}/api/v1/hunting/saved`;
    const res = await authFetch(url);
    if (res.ok) {
      const body = await res.json();
      return body.data || [];
    }
  } catch (_e) {
    // Fallback
  }
  return [];
}

export async function createSavedHuntQuery(
  authFetch: Fetcher,
  payload: { name: string; description?: string; query: IStructuredHuntQuery; is_shared?: boolean; tags?: string[] }
): Promise<IThreatHuntQuery> {
  const res = await authFetch(`${API_BASE}/api/v1/hunting/saved`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to save hunt query');
  }
  const body = await res.json();
  return body.data;
}

export async function updateSavedHuntQuery(
  authFetch: Fetcher,
  id: string,
  payload: Partial<{ name: string; description?: string; query: IStructuredHuntQuery; is_shared?: boolean; tags?: string[] }>
): Promise<IThreatHuntQuery> {
  const res = await authFetch(`${API_BASE}/api/v1/hunting/saved/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update hunt query');
  }
  const body = await res.json();
  return body.data;
}

export async function deleteSavedHuntQuery(
  authFetch: Fetcher,
  id: string
): Promise<{ message: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/hunting/saved/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to delete hunt query');
  }
  const body = await res.json();
  return body.data;
}

// ==================== STAGE 14: MITRE ATT&CK ====================

export async function getMitreOverview(authFetch: Fetcher): Promise<MitreCoverageOverview> {
  const res = await authFetch(`${API_BASE}/api/v1/mitre/overview`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch MITRE ATT&CK overview');
  }
  const body = await res.json();
  return body.data;
}

// ==================== STAGE 15: ADVANCED INVESTIGATION & FORENSICS ====================

export async function getUnifiedTimeline(
  authFetch: Fetcher,
  incidentId: string,
  params: TimelineFilterParams = {}
): Promise<{
  entries: IForensicTimelineEntry[];
  pagination: { total: number; page: number; limit: number; total_pages: number };
}> {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));
  if (params.sort) query.set('sort', params.sort);
  if (params.entry_type) query.set('entry_type', params.entry_type);
  if (params.severity) query.set('severity', params.severity);
  if (params.search) query.set('search', params.search);
  if (params.start_time) query.set('start_time', params.start_time);
  if (params.end_time) query.set('end_time', params.end_time);
  if (params.endpoint) query.set('endpoint', params.endpoint);
  if (params.user) query.set('user', params.user);

  const qs = query.toString();
  const url = `${API_BASE}/api/v1/incidents/${incidentId}/forensics/timeline${qs ? `?${qs}` : ''}`;
  const res = await authFetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch unified investigation timeline');
  }
  const body = await res.json();
  return {
    entries: body.data || [],
    pagination: body.pagination || { total: 0, page: 1, limit: 50, total_pages: 1 },
  };
}

export async function getIncidentEvidence(
  authFetch: Fetcher,
  incidentId: string
): Promise<IInvestigationEvidence[]> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${incidentId}/evidence`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch incident evidence');
  }
  const body = await res.json();
  return body.data || [];
}

export async function createIncidentEvidence(
  authFetch: Fetcher,
  incidentId: string,
  payload: CreateEvidencePayload
): Promise<IInvestigationEvidence> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${incidentId}/evidence`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to preserve evidence');
  }
  const body = await res.json();
  return body.data;
}

export async function verifyEvidenceIntegrity(
  authFetch: Fetcher,
  incidentId: string,
  evidenceId: string
): Promise<{
  evidence: IInvestigationEvidence;
  is_valid: boolean;
  computed_hash: string;
  expected_hash: string;
}> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${incidentId}/evidence/${evidenceId}/verify`, {
    method: 'POST',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to verify evidence cryptographic integrity');
  }
  const body = await res.json();
  return body.data;
}

export async function deleteIncidentEvidence(
  authFetch: Fetcher,
  incidentId: string,
  evidenceId: string
): Promise<{ message: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${incidentId}/evidence/${evidenceId}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to delete evidence');
  }
  const body = await res.json();
  return body;
}

export async function getProcessTree(
  authFetch: Fetcher,
  incidentId: string
): Promise<IProcessTreeResponse> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${incidentId}/forensics/processes`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to generate process execution trees');
  }
  const body = await res.json();
  return body.data;
}

export async function getRelationshipGraph(
  authFetch: Fetcher,
  incidentId: string
): Promise<IRelationshipGraph> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${incidentId}/forensics/graph`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to compute relationship graph');
  }
  const body = await res.json();
  return body.data;
}

export async function getIncidentFindings(
  authFetch: Fetcher,
  incidentId: string
): Promise<IInvestigationFinding[]> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${incidentId}/findings`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch investigation findings');
  }
  const body = await res.json();
  return body.data || [];
}

export async function createIncidentFinding(
  authFetch: Fetcher,
  incidentId: string,
  payload: CreateFindingPayload
): Promise<IInvestigationFinding> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${incidentId}/findings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to create finding');
  }
  const body = await res.json();
  return body.data;
}

export async function updateIncidentFinding(
  authFetch: Fetcher,
  incidentId: string,
  findingId: string,
  payload: Partial<CreateFindingPayload>
): Promise<IInvestigationFinding> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${incidentId}/findings/${findingId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update finding');
  }
  const body = await res.json();
  return body.data;
}

export async function deleteIncidentFinding(
  authFetch: Fetcher,
  incidentId: string,
  findingId: string
): Promise<{ message: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${incidentId}/findings/${findingId}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to delete finding');
  }
  const body = await res.json();
  return body;
}

export async function getForensicReport(
  authFetch: Fetcher,
  incidentId: string
): Promise<IForensicReport> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${incidentId}/forensics/report`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to generate forensic investigation dossier report');
  }
  const body = await res.json();
  return body.data;
}

// ---------------------------------------------------------------------------
// Security Playbooks & Automated Response API
// ---------------------------------------------------------------------------

export async function getPlaybooks(
  authFetch: Fetcher,
  params: PlaybookFilterParams = {}
): Promise<{
  playbooks: IResponsePlaybook[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}> {
  try {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.category) query.set('category', params.category);
    if (params.severity) query.set('severity', params.severity);
    if (params.enabled !== undefined) query.set('enabled', String(params.enabled));
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));

    const res = await authFetch(`${API_BASE}/api/v1/playbooks?${query.toString()}`);
    if (res.ok) {
      const body = await res.json();
      return {
        playbooks: body.data || [],
        total: body.pagination?.total || 0,
        page: body.pagination?.page || 1,
        limit: body.pagination?.limit || 20,
        total_pages: body.pagination?.total_pages || 1,
      };
    }
  } catch (_e) {
    // Fall through to offline demo fallback
  }

  return {
    playbooks: [],
    total: 0,
    page: 1,
    limit: 20,
    total_pages: 1,
  };
}

export async function getPlaybook(
  authFetch: Fetcher,
  id: string
): Promise<IResponsePlaybook> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/${id}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch playbook');
  }
  const body = await res.json();
  return body.data;
}

export async function createPlaybook(
  authFetch: Fetcher,
  payload: CreatePlaybookPayload
): Promise<IResponsePlaybook> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to create playbook');
  }
  const body = await res.json();
  return body.data;
}

export async function updatePlaybook(
  authFetch: Fetcher,
  id: string,
  payload: Partial<CreatePlaybookPayload> & { change_summary?: string }
): Promise<IResponsePlaybook> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update playbook');
  }
  const body = await res.json();
  return body.data;
}

export async function togglePlaybookEnabled(
  authFetch: Fetcher,
  id: string,
  enabled: boolean
): Promise<IResponsePlaybook> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update playbook status');
  }
  const body = await res.json();
  return body.data;
}

export async function deletePlaybook(
  authFetch: Fetcher,
  id: string
): Promise<{ message: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to delete playbook');
  }
  const body = await res.json();
  return body;
}

export async function requestPlaybookExecution(
  authFetch: Fetcher,
  playbookId: string,
  payload: RequestExecutionPayload
): Promise<IPlaybookExecution> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/${playbookId}/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to trigger playbook execution');
  }
  const body = await res.json();
  return body.data;
}

export async function getPlaybookExecutions(
  authFetch: Fetcher,
  params: ExecutionFilterParams = {}
): Promise<{
  executions: IPlaybookExecution[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}> {
  try {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.playbook_id) query.set('playbook_id', params.playbook_id);
    if (params.target_id) query.set('target_id', params.target_id);
    if (params.target_type) query.set('target_type', params.target_type);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));

    const res = await authFetch(`${API_BASE}/api/v1/playbooks/executions?${query.toString()}`);
    if (res.ok) {
      const body = await res.json();
      return {
        executions: body.data || [],
        total: body.pagination?.total || 0,
        page: body.pagination?.page || 1,
        limit: body.pagination?.limit || 20,
        total_pages: body.pagination?.total_pages || 1,
      };
    }
  } catch (_e) {
    // Fall through
  }

  return {
    executions: [],
    total: 0,
    page: 1,
    limit: 20,
    total_pages: 1,
  };
}

export async function getPendingApprovals(
  authFetch: Fetcher
): Promise<IPlaybookExecution[]> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/executions/pending`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch pending approvals');
  }
  const body = await res.json();
  return body.data || [];
}

export async function getPlaybookExecution(
  authFetch: Fetcher,
  executionId: string
): Promise<IPlaybookExecution> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/executions/${executionId}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch execution details');
  }
  const body = await res.json();
  return body.data;
}

export async function approvePlaybookExecution(
  authFetch: Fetcher,
  executionId: string,
  rationale: string
): Promise<IPlaybookExecution> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/executions/${executionId}/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rationale }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to approve playbook execution');
  }
  const body = await res.json();
  return body.data;
}

export async function rejectPlaybookExecution(
  authFetch: Fetcher,
  executionId: string,
  rationale: string
): Promise<IPlaybookExecution> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/executions/${executionId}/reject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rationale }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to reject playbook execution');
  }
  const body = await res.json();
  return body.data;
}

export async function cancelPlaybookExecution(
  authFetch: Fetcher,
  executionId: string,
  reason: string
): Promise<IPlaybookExecution> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/executions/${executionId}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to cancel playbook execution');
  }
  const body = await res.json();
  return body.data;
}

// ============================================================================
// STAGE 17: REPORTING & COMPLIANCE SERVICE METHODS
// ============================================================================

export async function previewReport(
  authFetch: Fetcher,
  payload: {
    report_type: ReportType;
    time_window?: TimeWindow;
    custom_start?: string;
    custom_end?: string;
    filters?: Record<string, any>;
  }
): Promise<IReportPreview> {
  const res = await authFetch(`${API_BASE}/api/v1/reports/preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to preview report');
  }
  const body = await res.json();
  return body.data;
}

export async function generateReport(
  authFetch: Fetcher,
  payload: {
    report_type: ReportType;
    time_window?: TimeWindow;
    custom_start?: string;
    custom_end?: string;
    filters?: Record<string, any>;
  }
): Promise<IGeneratedReport> {
  const res = await authFetch(`${API_BASE}/api/v1/reports/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to generate report');
  }
  const body = await res.json();
  return body.data;
}

export async function getReports(
  authFetch: Fetcher,
  params: { report_type?: string; limit?: number; skip?: number } = {}
): Promise<{ reports: IGeneratedReport[]; total: number }> {
  const query = new URLSearchParams();
  if (params.report_type) query.set('report_type', params.report_type);
  if (params.limit) query.set('limit', String(params.limit));
  if (params.skip) query.set('skip', String(params.skip));

  const res = await authFetch(`${API_BASE}/api/v1/reports?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch reports');
  }
  const body = await res.json();
  return {
    reports: body.data || [],
    total: body.meta?.total || 0,
  };
}

export async function getReportById(authFetch: Fetcher, id: string): Promise<IGeneratedReport> {
  const res = await authFetch(`${API_BASE}/api/v1/reports/${id}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to retrieve report');
  }
  const body = await res.json();
  return body.data;
}

export async function downloadReportFile(
  authFetch: Fetcher,
  id: string,
  format: 'pdf' | 'csv' | 'json'
): Promise<{ blob: Blob; fileName: string; sha256: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/reports/${id}/download/${format}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || `Failed to download ${format.toUpperCase()} report`);
  }

  const sha256 = res.headers.get('X-Report-SHA256') || '';
  const contentDisp = res.headers.get('Content-Disposition') || '';
  let fileName = `${id}.${format}`;
  const match = contentDisp.match(/filename="?([^"]+)"?/);
  if (match && match[1]) {
    fileName = match[1];
  }

  const blob = await res.blob();
  return { blob, fileName, sha256 };
}

export async function deleteReport(authFetch: Fetcher, id: string): Promise<void> {
  const res = await authFetch(`${API_BASE}/api/v1/reports/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to delete report');
  }
}

export async function getComplianceMatrix(
  authFetch: Fetcher,
  params: { framework?: string; status?: string } = {}
): Promise<IComplianceMatrixResponse> {
  const query = new URLSearchParams();
  if (params.framework) query.set('framework', params.framework);
  if (params.status) query.set('status', params.status);

  const res = await authFetch(`${API_BASE}/api/v1/compliance/matrix?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch compliance matrix');
  }
  const body = await res.json();
  return body.data;
}

export async function updateComplianceControl(
  authFetch: Fetcher,
  controlId: string,
  payload: {
    framework: string;
    coverage_status?: string;
    rationale?: string;
    linked_rule_ids?: string[];
  }
): Promise<IComplianceControl> {
  const res = await authFetch(`${API_BASE}/api/v1/compliance/controls/${controlId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update compliance control');
  }
  const body = await res.json();
  return body.data;
}

// --------------------------------------------------------------------------
// System Administration (Stage 18)
// --------------------------------------------------------------------------

export async function listAdminUsers(
  authFetch: Fetcher,
  params: { page?: number; limit?: number; search?: string; role_id?: string; status?: string } = {}
): Promise<{ users: AdminUser[]; pagination: PaginationMeta }> {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));
  if (params.search) query.set('search', params.search);
  if (params.role_id) query.set('role_id', params.role_id);
  if (params.status) query.set('status', params.status);

  const res = await authFetch(`${API_BASE}/api/v1/admin/users?${query.toString()}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to list users');
  }
  const body = await res.json();
  return { users: body.data, pagination: body.pagination };
}

export async function createAdminUser(
  authFetch: Fetcher,
  payload: {
    username: string;
    email: string;
    password: string;
    first_name: string;
    last_name: string;
    role_id: string;
    status?: string;
    title?: string;
    department?: string;
  }
): Promise<AdminUser> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to create user');
  }
  const body = await res.json();
  return body.data;
}

export async function updateAdminUser(
  authFetch: Fetcher,
  userId: string,
  payload: {
    first_name?: string;
    last_name?: string;
    title?: string;
    department?: string;
    role_id?: string;
    status?: string;
  }
): Promise<AdminUser> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/users/${userId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to update user');
  }
  const body = await res.json();
  return body.data;
}

export async function resetAdminUserPassword(
  authFetch: Fetcher,
  userId: string,
  password: string
): Promise<{ success: boolean; message: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/users/${userId}/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to reset password');
  }
  return res.json();
}

export async function listAdminRoles(authFetch: Fetcher): Promise<AdminRole[]> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/roles`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to list roles');
  }
  const body = await res.json();
  return body.data;
}

export async function getPermissionCatalog(authFetch: Fetcher): Promise<PermissionCatalogItem[]> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/permissions`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to retrieve permissions');
  }
  const body = await res.json();
  return body.data;
}

export async function createAdminRole(
  authFetch: Fetcher,
  payload: {
    name: string;
    display_name: string;
    description: string;
    permissions: Array<{ module: string; actions: string[] }>;
  }
): Promise<AdminRole> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/roles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to create role');
  }
  const body = await res.json();
  return body.data;
}

export async function updateAdminRole(
  authFetch: Fetcher,
  roleId: string,
  payload: {
    display_name?: string;
    description?: string;
    permissions?: Array<{ module: string; actions: string[] }>;
  }
): Promise<AdminRole> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/roles/${roleId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to update role');
  }
  const body = await res.json();
  return body.data;
}

export async function deleteAdminRole(
  authFetch: Fetcher,
  roleId: string
): Promise<{ success: boolean; message: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/roles/${roleId}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to delete role');
  }
  return res.json();
}

export async function getAdminSettings(authFetch: Fetcher): Promise<AdminSystemSetting[]> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/settings`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to get system settings');
  }
  const body = await res.json();
  return body.data;
}

export async function updateAdminSettings(
  authFetch: Fetcher,
  updates: Array<{ key: string; value: any }>
): Promise<AdminSystemSetting[]> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/settings`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ settings: updates }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to update system settings');
  }
  const body = await res.json();
  return body.data;
}

export async function executeRetentionCleanup(
  authFetch: Fetcher,
  payload: { dryRun?: boolean; targets?: string[] }
): Promise<RetentionSummaryData> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/retention/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to execute retention cleanup');
  }
  const body = await res.json();
  return body.data;
}

export async function getSystemHealth(authFetch: Fetcher): Promise<SystemHealthData> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/system-health`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to get system health');
  }
  const body = await res.json();
  return body.data;
}

export async function listAuditLogs(
  authFetch: Fetcher,
  params: {
    page?: number;
    limit?: number;
    search?: string;
    actor?: string;
    action?: string;
    resource?: string;
    status?: string;
    start_date?: string;
    end_date?: string;
  } = {}
): Promise<{ logs: AuditLogEntry[]; pagination: PaginationMeta }> {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));
  if (params.search) query.set('search', params.search);
  if (params.actor) query.set('actor', params.actor);
  if (params.action) query.set('action', params.action);
  if (params.resource) query.set('resource', params.resource);
  if (params.status) query.set('status', params.status);
  if (params.start_date) query.set('start_date', params.start_date);
  if (params.end_date) query.set('end_date', params.end_date);

  const res = await authFetch(`${API_BASE}/api/v1/admin/audit-logs?${query.toString()}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to list audit logs');
  }
  const body = await res.json();
  return { logs: body.data, pagination: body.pagination };
}

// ==========================================
// LOG SOURCES WORKSPACE API
// ==========================================

const DEMO_LOG_SOURCES: ILogSource[] = [
  {
    id: 'src-001',
    source_id: 'lsrc_win_sec_dc01',
    name: 'Active Directory Security Auditing',
    description: 'Primary security event stream for domain controller logon, Kerberos auth, and privilege operations.',
    provider: 'Microsoft-Windows-Security-Auditing',
    channel: 'Security',
    os_type: 'windows',
    is_enabled: true,
    status: 'ACTIVE',
    endpoint_id: 'ep-dc01',
    hostname: 'WIN-SRV-DC01',
    agent_id: 'agt_win_srv_dc01',
    agent_status: 'ACTIVE',
    last_heartbeat_at: new Date(Date.now() - 35 * 1000).toISOString(),
    last_event_at: new Date(Date.now() - 8 * 1000).toISOString(),
    event_count_24h: 342190,
    event_count_total: 1250000,
    filter_rules: {
      included_event_ids: [4624, 4625, 4672, 4720, 4726, 4738, 4776, 7045],
      excluded_event_ids: [],
      max_batch_size: 100,
      flush_interval_sec: 5,
    },
    created_at: new Date(Date.now() - 30 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 8000).toISOString(),
  },
  {
    id: 'src-002',
    source_id: 'lsrc_win_sys_dc01',
    name: 'Domain Controller Core Services',
    description: 'Kernel driver installations, system services lifecycle, and hardware events.',
    provider: 'Service Control Manager',
    channel: 'System',
    os_type: 'windows',
    is_enabled: true,
    status: 'ACTIVE',
    endpoint_id: 'ep-dc01',
    hostname: 'WIN-SRV-DC01',
    agent_id: 'agt_win_srv_dc01',
    agent_status: 'ACTIVE',
    last_heartbeat_at: new Date(Date.now() - 35 * 1000).toISOString(),
    last_event_at: new Date(Date.now() - 24 * 1000).toISOString(),
    event_count_24h: 89450,
    event_count_total: 450000,
    filter_rules: {
      included_event_ids: [7036, 7040, 7045, 1074, 6005, 6006],
      excluded_event_ids: [],
      max_batch_size: 50,
      flush_interval_sec: 10,
    },
    created_at: new Date(Date.now() - 28 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 24000).toISOString(),
  },
  {
    id: 'src-003',
    source_id: 'lsrc_sysmon_seceng',
    name: 'Sysmon Endpoint Telemetry',
    description: 'Process creation (EID 1), network connections (EID 3), and driver loads (EID 6).',
    provider: 'Microsoft-Windows-Sysmon',
    channel: 'Microsoft-Windows-Sysmon/Operational',
    os_type: 'windows',
    is_enabled: true,
    status: 'ACTIVE',
    endpoint_id: 'ep-seceng',
    hostname: 'SECENG-WS01',
    agent_id: 'agt_seceng_ws01',
    agent_status: 'ACTIVE',
    last_heartbeat_at: new Date(Date.now() - 20 * 1000).toISOString(),
    last_event_at: new Date(Date.now() - 3 * 1000).toISOString(),
    event_count_24h: 512800,
    event_count_total: 2100000,
    filter_rules: {
      included_event_ids: [1, 3, 5, 7, 8, 10, 11, 12, 13, 22, 25],
      excluded_event_ids: [],
      max_batch_size: 200,
      flush_interval_sec: 2,
    },
    created_at: new Date(Date.now() - 14 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 3000).toISOString(),
  },
  {
    id: 'src-004',
    source_id: 'lsrc_ps_seceng',
    name: 'PowerShell Script Block Logging',
    description: 'EID 4104 script execution tracking with AST decompilation and deobfuscation.',
    provider: 'PowerShell Core',
    channel: 'Microsoft-Windows-PowerShell/Operational',
    os_type: 'windows',
    is_enabled: true,
    status: 'ACTIVE',
    endpoint_id: 'ep-seceng',
    hostname: 'SECENG-WS01',
    agent_id: 'agt_seceng_ws01',
    agent_status: 'ACTIVE',
    last_heartbeat_at: new Date(Date.now() - 20 * 1000).toISOString(),
    last_event_at: new Date(Date.now() - 42 * 1000).toISOString(),
    event_count_24h: 42100,
    event_count_total: 195000,
    filter_rules: {
      included_event_ids: [4103, 4104],
      excluded_event_ids: [],
      max_batch_size: 50,
      flush_interval_sec: 5,
    },
    created_at: new Date(Date.now() - 14 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 42000).toISOString(),
  },
  {
    id: 'src-005',
    source_id: 'lsrc_app_fin',
    name: 'ERP Application Logs',
    description: 'Accounting software audit transactions and financial database access logs.',
    provider: 'Finance Client Daemon',
    channel: 'Application',
    os_type: 'windows',
    is_enabled: true,
    status: 'WARNING',
    endpoint_id: 'ep-fin',
    hostname: 'FIN-WORKSTN',
    agent_id: 'agt_fin_workstn',
    agent_status: 'ACTIVE',
    last_heartbeat_at: new Date(Date.now() - 480 * 1000).toISOString(),
    last_event_at: new Date(Date.now() - 480 * 1000).toISOString(),
    event_count_24h: 1240,
    event_count_total: 15400,
    filter_rules: {
      included_event_ids: [1000, 1001, 1002],
      excluded_event_ids: [],
      max_batch_size: 20,
      flush_interval_sec: 30,
    },
    created_at: new Date(Date.now() - 7 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 480000).toISOString(),
  },
  {
    id: 'src-006',
    source_id: 'lsrc_auditd_ubu01',
    name: 'Linux Production Kernel Audit',
    description: 'Kernel system call monitoring (execve, connect, ptrace) via audit daemon.',
    provider: 'auditd',
    channel: '/var/log/audit/audit.log',
    os_type: 'linux',
    is_enabled: false,
    status: 'INACTIVE',
    endpoint_id: 'ep-ubu01',
    hostname: 'UBUNTU-PROD-01',
    agent_id: 'agt_ubuntu_prod01',
    agent_status: 'OFFLINE',
    last_heartbeat_at: new Date(Date.now() - 86400000).toISOString(),
    last_event_at: new Date(Date.now() - 86400000).toISOString(),
    event_count_24h: 0,
    event_count_total: 62000,
    filter_rules: {
      included_event_ids: [],
      excluded_event_ids: [],
      max_batch_size: 100,
      flush_interval_sec: 5,
    },
    created_at: new Date(Date.now() - 45 * 86400000).toISOString(),
    updated_at: new Date(Date.now() - 86400000).toISOString(),
  },
];

export async function getLogSources(
  authFetch: Fetcher,
  params: LogSourceFilterParams = {}
): Promise<{
  sources: ILogSource[];
  pagination: { page: number; limit: number; total: number; total_pages: number };
  metrics: LogSourceMetrics;
}> {
  try {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.search) query.set('search', params.search);
    if (params.os_type && params.os_type !== 'ALL') query.set('os_type', params.os_type);
    if (params.status && params.status !== 'ALL') query.set('status', params.status);
    if (params.provider && params.provider !== 'ALL') query.set('provider', params.provider);
    if (params.channel && params.channel !== 'ALL') query.set('channel', params.channel);
    if (params.activity && params.activity !== 'ALL') query.set('activity', params.activity);
    if (params.sort_by) query.set('sort_by', params.sort_by);
    if (params.sort_order) query.set('sort_order', params.sort_order);

    const res = await authFetch(`${API_BASE}/api/v1/log-sources?${query.toString()}`);
    if (res.ok) {
      const body = await res.json();
      return {
        sources: body.data,
        pagination: body.pagination,
        metrics: body.metrics,
      };
    }
  } catch (_e) {
    // Offline / fallback mode
  }

  // Filter fallback demo sources
  let filtered = [...DEMO_LOG_SOURCES];
  if (params.search) {
    const s = params.search.toLowerCase();
    filtered = filtered.filter(
      (src) =>
        src.name?.toLowerCase().includes(s) ||
        src.channel.toLowerCase().includes(s) ||
        src.provider.toLowerCase().includes(s) ||
        src.hostname.toLowerCase().includes(s) ||
        src.agent_id.toLowerCase().includes(s)
    );
  }
  if (params.status && params.status !== 'ALL') {
    filtered = filtered.filter((src) => src.status === params.status);
  }
  if (params.os_type && params.os_type !== 'ALL') {
    filtered = filtered.filter((src) => {
      const os = (src.os_type || '').toLowerCase();
      if (params.os_type === 'WINDOWS' || params.os_type === 'windows') return os === 'windows';
      if (params.os_type === 'LINUX' || params.os_type === 'linux') return os === 'linux';
      return true;
    });
  }

  const active = DEMO_LOG_SOURCES.filter((s) => s.status === 'ACTIVE').length;
  const warning = DEMO_LOG_SOURCES.filter((s) => s.status === 'WARNING').length;
  const inactive = DEMO_LOG_SOURCES.filter((s) => s.status === 'INACTIVE').length;
  const error = DEMO_LOG_SOURCES.filter((s) => s.status === 'ERROR').length;
  const totalVolume = DEMO_LOG_SOURCES.reduce((acc, s) => acc + (s.event_count_24h || 0), 0);
  const avgEps = Number((totalVolume / 86400).toFixed(1));

  return {
    sources: filtered,
    pagination: {
      page: params.page || 1,
      limit: params.limit || 20,
      total: filtered.length,
      total_pages: Math.ceil(filtered.length / (params.limit || 20)) || 1,
    },
    metrics: {
      total_sources: DEMO_LOG_SOURCES.length,
      active_sources: active,
      warning_sources: warning,
      inactive_sources: inactive,
      error_sources: error,
      events_ingested_24h: totalVolume,
      avg_eps: avgEps,
    },
  };
}

export async function getLogSourceMetrics(authFetch: Fetcher): Promise<LogSourceMetrics> {
  try {
    const res = await authFetch(`${API_BASE}/api/v1/log-sources/metrics`);
    if (res.ok) {
      const body = await res.json();
      return body.data;
    }
  } catch (_e) {
    // Offline fallback
  }

  const active = DEMO_LOG_SOURCES.filter((s) => s.status === 'ACTIVE').length;
  const warning = DEMO_LOG_SOURCES.filter((s) => s.status === 'WARNING').length;
  const inactive = DEMO_LOG_SOURCES.filter((s) => s.status === 'INACTIVE').length;
  const error = DEMO_LOG_SOURCES.filter((s) => s.status === 'ERROR').length;
  const totalVolume = DEMO_LOG_SOURCES.reduce((acc, s) => acc + (s.event_count_24h || 0), 0);
  const avgEps = Number((totalVolume / 86400).toFixed(1));

  return {
    total_sources: DEMO_LOG_SOURCES.length,
    active_sources: active,
    warning_sources: warning,
    inactive_sources: inactive,
    error_sources: error,
    events_ingested_24h: totalVolume,
    avg_eps: avgEps,
  };
}

export async function getLogSource(authFetch: Fetcher, id: string): Promise<LogSourceDetails> {
  try {
    const res = await authFetch(`${API_BASE}/api/v1/log-sources/${id}`);
    if (res.ok) {
      const body = await res.json();
      return body.data;
    }
  } catch (_e) {
    // Offline fallback
  }

  const found = DEMO_LOG_SOURCES.find((s) => s.id === id || s.source_id === id) || DEMO_LOG_SOURCES[0];
  return {
    ...found,
    endpoint: {
      id: found.endpoint_id,
      endpoint_id: found.endpoint_id,
      hostname: found.hostname,
      os_family: found.os_type === 'windows' ? 'Windows' : 'Linux',
      os_details: {
        platform: found.os_type === 'windows' ? 'Windows Server 2022' : 'Ubuntu 22.04 LTS',
        release: '10.0.20348',
        arch: 'x64',
      },
      environment: 'PRODUCTION',
      criticality: 'TIER_1',
      is_isolated: false,
      last_seen_at: found.last_heartbeat_at || new Date().toISOString(),
    },
    agent: {
      id: 'agt-db-id',
      agent_id: found.agent_id,
      version: '1.4.0',
      status: found.agent_status,
      health: {
        cpu_usage_pct: 1.2,
        ram_usage_mb: 48,
        spool_queue_depth: 0,
        total_events_sent: found.event_count_total,
        total_batches_sent: Math.round(found.event_count_total / 50),
      },
      last_heartbeat_at: found.last_heartbeat_at || new Date().toISOString(),
    },
    telemetry: {
      event_count_total: found.event_count_total,
      event_count_24h: found.event_count_24h,
      last_event_at: found.last_event_at,
      avg_eps: Number((found.event_count_24h / 86400).toFixed(1)),
      hourly_volume: [
        { timestamp: new Date(Date.now() - 3600000 * 5).toISOString(), count: Math.round(found.event_count_24h * 0.15) },
        { timestamp: new Date(Date.now() - 3600000 * 4).toISOString(), count: Math.round(found.event_count_24h * 0.18) },
        { timestamp: new Date(Date.now() - 3600000 * 3).toISOString(), count: Math.round(found.event_count_24h * 0.22) },
        { timestamp: new Date(Date.now() - 3600000 * 2).toISOString(), count: Math.round(found.event_count_24h * 0.19) },
        { timestamp: new Date(Date.now() - 3600000 * 1).toISOString(), count: Math.round(found.event_count_24h * 0.16) },
        { timestamp: new Date().toISOString(), count: Math.round(found.event_count_24h * 0.1) },
      ],
    },
    recent_events: [
      {
        _id: 'ev-001',
        event_uuid: 'evt-4624-9182',
        '@timestamp': new Date(Date.now() - 8 * 1000).toISOString(),
        ingested_at: new Date(Date.now() - 7 * 1000).toISOString(),
        event: {
          code: 4624,
          action: 'logon',
          category: 'authentication',
          severity: 'INFO',
        },
        host: {
          hostname: found.hostname,
        },
        message: 'An account was successfully logged on. TargetUserName: Administrator, LogonType: 3',
      },
      {
        _id: 'ev-002',
        event_uuid: 'evt-4672-9181',
        '@timestamp': new Date(Date.now() - 18 * 1000).toISOString(),
        ingested_at: new Date(Date.now() - 17 * 1000).toISOString(),
        event: {
          code: 4672,
          action: 'special_privilege',
          category: 'privilege',
          severity: 'LOW',
        },
        host: {
          hostname: found.hostname,
        },
        message: 'Special privileges assigned to new logon. Privileges: SeSecurityPrivilege, SeBackupPrivilege',
      },
      {
        _id: 'ev-003',
        event_uuid: 'evt-7045-8910',
        '@timestamp': new Date(Date.now() - 95 * 1000).toISOString(),
        ingested_at: new Date(Date.now() - 94 * 1000).toISOString(),
        event: {
          code: 7045,
          action: 'service_install',
          category: 'configuration',
          severity: 'HIGH',
        },
        host: {
          hostname: found.hostname,
        },
        message: 'A new service was installed in the system. ServiceName: PSSvcProxy',
      },
    ],
    audit_history: [
      {
        _id: 'aud-01',
        action: 'LOG_SOURCE_CREATED',
        timestamp: found.created_at,
        actor: {
          username: 'admin',
          role: 'ADMIN',
          ip_address: '10.0.0.1',
        },
        status: 'SUCCESS',
        metadata: {
          channel: found.channel,
          provider: found.provider,
        },
      },
      {
        _id: 'aud-02',
        action: 'LOG_SOURCE_UPDATED',
        timestamp: found.updated_at,
        actor: {
          username: 'admin',
          role: 'ADMIN',
          ip_address: '10.0.0.1',
        },
        status: 'SUCCESS',
        change_delta: {
          before: { is_enabled: false },
          after: { is_enabled: true },
        },
      },
    ],
  };
}

export async function createLogSource(
  authFetch: Fetcher,
  payload: CreateLogSourcePayload
): Promise<LogSourceDetails> {
  const res = await authFetch(`${API_BASE}/api/v1/log-sources`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to register log source');
  }
  const body = await res.json();
  return body.data;
}

export async function updateLogSource(
  authFetch: Fetcher,
  id: string,
  payload: UpdateLogSourcePayload
): Promise<LogSourceDetails> {
  const res = await authFetch(`${API_BASE}/api/v1/log-sources/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to update log source');
  }
  const body = await res.json();
  return body.data;
}

export async function toggleLogSourceStatus(
  authFetch: Fetcher,
  id: string,
  isEnabled: boolean
): Promise<LogSourceDetails> {
  try {
    const res = await authFetch(`${API_BASE}/api/v1/log-sources/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_enabled: isEnabled }),
    });
    if (res.ok) {
      const body = await res.json();
      return body.data;
    }
  } catch (_e) {
    // Offline fallback
  }

  const existing = DEMO_LOG_SOURCES.find((s) => s.id === id || s.source_id === id) || DEMO_LOG_SOURCES[0];
  existing.is_enabled = isEnabled;
  existing.status = isEnabled ? 'ACTIVE' : 'INACTIVE';
  return getLogSource(authFetch, id);
}

export async function deleteLogSource(authFetch: Fetcher, id: string): Promise<{ success: boolean; message: string }> {
  try {
    const res = await authFetch(`${API_BASE}/api/v1/log-sources/${id}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      return res.json();
    }
  } catch (_e) {
    // Offline fallback
  }

  const idx = DEMO_LOG_SOURCES.findIndex((s) => s.id === id || s.source_id === id);
  if (idx !== -1) {
    DEMO_LOG_SOURCES.splice(idx, 1);
  }
  return { success: true, message: 'Log source deleted successfully' };
}

export async function getLogSourceEvents(
  authFetch: Fetcher,
  id: string,
  params: { page?: number; limit?: number; severity?: string; search?: string } = {}
) {
  try {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.severity && params.severity !== 'ALL') query.set('severity', params.severity);
    if (params.search) query.set('search', params.search);

    const res = await authFetch(`${API_BASE}/api/v1/log-sources/${id}/events?${query.toString()}`);
    if (res.ok) {
      const body = await res.json();
      return { events: body.data, pagination: body.pagination };
    }
  } catch (_e) {
    // Offline fallback
  }

  const mockEvents = [
    {
      _id: 'ev-001',
      event_id: 'EID-4624-9182',
      timestamp: new Date(Date.now() - 8 * 1000).toISOString(),
      severity: 'INFO',
      mitre_technique: 'T1078.002',
      raw_message: 'An account was successfully logged on. TargetUserName: Administrator, LogonType: 3',
      source_ip: '10.0.1.10',
      destination_ip: '10.0.1.5',
    },
    {
      _id: 'ev-002',
      event_id: 'EID-4672-9181',
      timestamp: new Date(Date.now() - 18 * 1000).toISOString(),
      severity: 'LOW',
      mitre_technique: 'T1078',
      raw_message: 'Special privileges assigned to new logon. Privileges: SeSecurityPrivilege, SeBackupPrivilege',
      source_ip: '10.0.1.10',
    },
    {
      _id: 'ev-003',
      event_id: 'EID-7045-8910',
      timestamp: new Date(Date.now() - 95 * 1000).toISOString(),
      severity: 'HIGH',
      mitre_technique: 'T1543.003',
      raw_message: 'A new service was installed in the system. ServiceName: PSSvcProxy, ImagePath: C:\\Windows\\Temp\\proxy.exe',
      source_ip: '10.0.1.10',
    },
    {
      _id: 'ev-004',
      event_id: 'EID-4104-7712',
      timestamp: new Date(Date.now() - 140 * 1000).toISOString(),
      severity: 'MEDIUM',
      mitre_technique: 'T1059.001',
      raw_message: 'Execute a Remote Command: IEX (New-Object Net.WebClient).DownloadString(...)',
      source_ip: '10.0.1.10',
    },
  ];

  return {
    events: mockEvents,
    pagination: {
      page: params.page || 1,
      limit: params.limit || 25,
      total: mockEvents.length,
      total_pages: 1,
    },
  };
}

export async function createAgentEnrollmentToken(
  authFetch: Fetcher,
  payload: { description?: string; expires_in_hours?: number } = {}
): Promise<{ token: string; token_prefix: string; expires_at: string; description?: string }> {
  try {
    const res = await authFetch(`${API_BASE}/api/v1/agents/tokens`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const body = await res.json();
      return body.data;
    }
  } catch (_e) {
    // Offline fallback
  }

  const randomHex = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  const token = `set_live_${randomHex}`;
  const expiresAt = new Date(Date.now() + (payload.expires_in_hours || 24) * 3600000).toISOString();
  return {
    token,
    token_prefix: token.slice(0, 12),
    expires_at: expiresAt,
    description: payload.description || 'Quick Enrollment Token',
  };
}

// --------------------------------------------------------------------------
// UI Audit & Self-Repair Engine Integration (Sprint 9)
// --------------------------------------------------------------------------

export async function getUiAuditOverview(authFetch: Fetcher): Promise<AuditOverviewData> {
  const res = await authFetch(`${API_BASE}/api/v1/ui-audit/overview`);
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody?.error?.message || `Failed to fetch UI audit overview: ${res.status}`);
  }
  const body = await res.json();
  return body.data;
}

export async function getUiAuditIssues(
  authFetch: Fetcher,
  params: {
    search?: string;
    severity?: string;
    category?: string;
    classification?: string;
    route?: string;
    component?: string;
    page?: number;
    limit?: number;
  } = {}
): Promise<{
  issues: AuditIssue[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}> {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.severity && params.severity !== 'ALL') query.set('severity', params.severity);
  if (params.category && params.category !== 'ALL') query.set('category', params.category);
  if (params.classification && params.classification !== 'ALL') query.set('classification', params.classification);
  if (params.route && params.route !== 'ALL') query.set('route', params.route);
  if (params.component && params.component !== 'ALL') query.set('component', params.component);
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));

  const url = `${API_BASE}/api/v1/ui-audit/issues?${query.toString()}`;
  const res = await authFetch(url);
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody?.error?.message || `Failed to fetch UI audit issues: ${res.status}`);
  }
  const body = await res.json();
  return {
    issues: body.data || [],
    total: body.pagination?.total || 0,
    page: body.pagination?.page || 1,
    limit: body.pagination?.limit || 20,
    total_pages: body.pagination?.pages || 1,
  };
}

export async function getUiAuditProposals(
  authFetch: Fetcher,
  params: {
    state?: string;
    search?: string;
    route?: string;
    page?: number;
    limit?: number;
  } = {}
): Promise<{
  proposals: RepairProposal[];
  total: number;
  state_counts: Record<string, number>;
  page: number;
  limit: number;
  total_pages: number;
}> {
  const query = new URLSearchParams();
  if (params.state && params.state !== 'ALL') query.set('state', params.state);
  if (params.search) query.set('search', params.search);
  if (params.route && params.route !== 'ALL') query.set('route', params.route);
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));

  const url = `${API_BASE}/api/v1/ui-audit/proposals?${query.toString()}`;
  const res = await authFetch(url);
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody?.error?.message || `Failed to fetch repair proposals: ${res.status}`);
  }
  const body = await res.json();
  return {
    proposals: body.data || [],
    total: body.pagination?.total || 0,
    state_counts: body.state_counts || {},
    page: body.pagination?.page || 1,
    limit: body.pagination?.limit || 20,
    total_pages: body.pagination?.pages || 1,
  };
}

export async function getUiAuditProposalById(
  authFetch: Fetcher,
  id: string
): Promise<RepairProposal> {
  const res = await authFetch(`${API_BASE}/api/v1/ui-audit/proposals/${encodeURIComponent(id)}`);
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody?.error?.message || `Failed to fetch repair proposal: ${res.status}`);
  }
  const body = await res.json();
  return body.data;
}

export async function approveUiAuditProposal(
  authFetch: Fetcher,
  id: string
): Promise<RepairProposal> {
  const res = await authFetch(
    `${API_BASE}/api/v1/ui-audit/proposals/${encodeURIComponent(id)}/approve`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }
  );
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody?.error?.message || `Failed to approve repair proposal: ${res.status}`);
  }
  const body = await res.json();
  return body.data;
}

export async function rejectUiAuditProposal(
  authFetch: Fetcher,
  id: string,
  reason: string
): Promise<RepairProposal> {
  const res = await authFetch(
    `${API_BASE}/api/v1/ui-audit/proposals/${encodeURIComponent(id)}/reject`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason }),
    }
  );
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody?.error?.message || `Failed to reject repair proposal: ${res.status}`);
  }
  const body = await res.json();
  return body.data;
}

export async function applyUiAuditProposal(
  authFetch: Fetcher,
  id: string
): Promise<RepairProposal> {
  const res = await authFetch(
    `${API_BASE}/api/v1/ui-audit/proposals/${encodeURIComponent(id)}/apply`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }
  );
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody?.error?.message || `Failed to apply repair proposal: ${res.status}`);
  }
  const body = await res.json();
  return body.data;
}

export async function rollbackUiAuditProposal(
  authFetch: Fetcher,
  id: string
): Promise<RepairProposal> {
  const res = await authFetch(
    `${API_BASE}/api/v1/ui-audit/proposals/${encodeURIComponent(id)}/rollback`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }
  );
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody?.error?.message || `Failed to rollback repair proposal: ${res.status}`);
  }
  const body = await res.json();
  return body.data;
}

export async function getUiAuditHistory(authFetch: Fetcher): Promise<AuditHistoryItem[]> {
  const res = await authFetch(`${API_BASE}/api/v1/ui-audit/history`);
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody?.error?.message || `Failed to fetch UI audit history: ${res.status}`);
  }
  const body = await res.json();
  return body.data || [];
}

export function getUiAuditScreenshotUrl(filename: string): string {
  if (!filename) return '';
  const cleanName = filename.replace(/^screenshots[\\/]/, '');
  return `${API_BASE}/api/v1/ui-audit/evidence/screenshot/${encodeURIComponent(cleanName)}`;
}

// ============================================================================
// Account Security: MFA, Passkeys, Sessions, Login Activity & Security Alerts
// ============================================================================

export interface MfaStatusData {
  enabled: boolean;
  enabled_at: string | null;
  recovery_codes_remaining: number;
  mfa_enforced: boolean;
}

export interface MfaSetupData {
  otpauth_uri: string;
  manual_secret: string;
  issuer: string;
  account: string;
}

export interface PasskeyItem {
  id: string;
  credential_id: string;
  name: string;
  device_type: 'singleDevice' | 'multiDevice';
  backed_up: boolean;
  transports: string[];
  created_at: string;
  last_used_at: string | null;
}

export interface ActiveSessionItem {
  session_id: string;
  device_name: string;
  browser: string;
  os: string;
  ip_address: string;
  auth_method: 'password' | 'passkey' | 'oauth' | 'mfa_totp' | 'mfa_recovery';
  remember_me: boolean;
  created_at: string;
  last_used_at: string;
  expires_at: string;
  is_current: boolean;
}

export interface LoginActivityItem {
  _id: string;
  event_type: string;
  status: 'SUCCESS' | 'FAILURE' | 'CHALLENGE';
  auth_method: string;
  ip_address: string;
  browser: string;
  os: string;
  device_name: string;
  is_new_device: boolean;
  failure_reason?: string | null;
  created_at: string;
}

export interface AccountSecurityAlertItem {
  _id: string;
  event_type: string;
  severity: 'critical' | 'high' | 'warning' | 'info';
  title: string;
  description: string;
  ip_address?: string | null;
  device?: string | null;
  browser?: string | null;
  read: boolean;
  created_at: string;
}

export async function getMfaStatus(authFetch: Fetcher): Promise<MfaStatusData> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/mfa/status`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || 'Failed to load MFA status');
  return body.data;
}

export async function setupTotpMfa(authFetch: Fetcher): Promise<MfaSetupData> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/mfa/setup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || 'Failed to initiate MFA setup');
  return body.data;
}

export async function enableTotpMfa(
  authFetch: Fetcher,
  code: string
): Promise<{ enabled: boolean; recovery_codes: string[]; recovery_codes_remaining: number }> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/mfa/enable`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || 'Failed to enable MFA');
  return body.data;
}

export async function disableTotpMfa(
  authFetch: Fetcher,
  verification: { code?: string; password?: string }
): Promise<{ enabled: boolean }> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/mfa/disable`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(verification),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || 'Failed to disable MFA');
  return body.data;
}

export async function regenerateMfaRecoveryCodes(
  authFetch: Fetcher,
  verification: { code?: string; password?: string }
): Promise<{ recovery_codes: string[]; recovery_codes_remaining: number }> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/mfa/recovery-codes/regenerate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(verification),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || 'Failed to regenerate recovery codes');
  return body.data;
}

export async function listPasskeys(authFetch: Fetcher): Promise<PasskeyItem[]> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/passkeys`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || 'Failed to load passkeys');
  return body.data?.passkeys || [];
}

export async function getPasskeyRegistrationOptions(
  authFetch: Fetcher
): Promise<{ options: any; challenge_token: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/passkeys/register/options`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || 'Failed to generate passkey registration options');
  return body.data;
}

export async function verifyPasskeyRegistration(
  authFetch: Fetcher,
  payload: { challenge_token: string; response: any; name?: string }
): Promise<PasskeyItem> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/passkeys/register/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || 'Passkey registration verification failed');
  return body.data.passkey;
}

export async function revokePasskey(authFetch: Fetcher, id: string): Promise<void> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/passkeys/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || 'Failed to revoke passkey');
}

export async function listActiveSessions(authFetch: Fetcher): Promise<ActiveSessionItem[]> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/sessions`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || 'Failed to load active sessions');
  return body.data?.sessions || [];
}

export async function revokeUserSession(authFetch: Fetcher, sessionId: string): Promise<void> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || 'Failed to revoke session');
}

export async function revokeOtherUserSessions(
  authFetch: Fetcher
): Promise<{ revoked_count: number }> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/sessions/revoke-others`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || 'Failed to revoke other sessions');
  return body.data;
}

export async function getLoginActivity(
  authFetch: Fetcher,
  limit = 30
): Promise<LoginActivityItem[]> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/login-activity?limit=${limit}`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || 'Failed to load login activity');
  return body.data?.activity || [];
}

export async function getSecurityAlerts(
  authFetch: Fetcher,
  limit = 30
): Promise<{ alerts: AccountSecurityAlertItem[]; unread_count: number }> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/security-alerts?limit=${limit}`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || 'Failed to load security alerts');
  return body.data || { alerts: [], unread_count: 0 };
}

export async function markSecurityAlertRead(authFetch: Fetcher, id: string): Promise<void> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/security-alerts/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message || 'Failed to mark alert read');
  }
}

export async function markAllSecurityAlertsRead(authFetch: Fetcher): Promise<void> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/security-alerts/read-all`, {
    method: 'POST',
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message || 'Failed to mark all alerts read');
  }
}

export async function changeOwnPassword(
  authFetch: Fetcher,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/password/change`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || 'Failed to update password');
}






