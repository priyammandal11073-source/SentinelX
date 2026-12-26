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

export class ApiJsonParseError extends Error {
  public readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiJsonParseError';
    this.status = status;
  }
}

/**
 * Safely parses a Fetch Response body as JSON.
 * - Handles 204 No Content and empty bodies without fabricating data.
 * - Rejects malformed JSON or HTML/non-JSON responses with a predictable, non-sensitive error.
 */
export async function safeParseJson<T = any>(
  res: Response,
  options: { allowEmpty?: boolean } = {}
): Promise<T> {
  if (res.status === 204) {
    if (options.allowEmpty) {
      return undefined as T;
    }
    throw new ApiJsonParseError('Unexpected empty response (HTTP 204)', res.status);
  }

  let rawText: string;
  try {
    rawText = await res.text();
  } catch {
    throw new ApiJsonParseError(`Failed to read response body (HTTP ${res.status})`, res.status);
  }

  if (!rawText || !rawText.trim()) {
    if (options.allowEmpty) {
      return undefined as T;
    }
    throw new ApiJsonParseError(`Empty JSON response from server (HTTP ${res.status})`, res.status);
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    throw new ApiJsonParseError(`Invalid JSON response from server (HTTP ${res.status})`, res.status);
  }
}


type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

export async function getAlerts(
  authFetch: Fetcher,
  params: AlertFilterParams = {},
  signal?: AbortSignal
): Promise<{
  alerts: IAlert[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}> {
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

  const res = await authFetch(`${API_BASE}/api/v1/alerts?${query.toString()}`, { signal });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || `Failed to load alerts (${res.status})`);
  }
  const body = await safeParseJson(res);
  const list = Array.isArray(body.data) ? body.data : [];
  return {
    alerts: list,
    total: body.pagination?.total ?? list.length,
    page: body.pagination?.page ?? (params.page || 1),
    limit: body.pagination?.limit ?? (params.limit || 50),
    total_pages: body.pagination?.total_pages ?? 1,
  };
}

export async function getAlertDetails(
  authFetch: Fetcher,
  alertId: string
): Promise<{ alert: IAlert; related_alerts: Partial<IAlert>[] }> {
  const res = await authFetch(`${API_BASE}/api/v1/alerts/${encodeURIComponent(alertId)}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch alert details');
  }
  const body = await safeParseJson(res);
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
  const res = await authFetch(`${API_BASE}/api/v1/alerts/${encodeURIComponent(alertId)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, note }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update alert status');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function assignAlert(
  authFetch: Fetcher,
  alertId: string,
  analystId?: string | null,
  note?: string
): Promise<IAlert> {
  const res = await authFetch(`${API_BASE}/api/v1/alerts/${encodeURIComponent(alertId)}/assign`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ analyst_id: analystId, note }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to assign analyst');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function getAnalysts(authFetch: Fetcher): Promise<IAnalyst[]> {
  const res = await authFetch(`${API_BASE}/api/v1/alerts/analysts`);
  if (!res.ok) {
    return [];
  }
  const body = await safeParseJson(res);
  return body.data || [];
}

export async function getDashboardMetrics(
  authFetch: Fetcher,
  timeWindow: string = '24h',
  signal?: AbortSignal
): Promise<DashboardMetrics> {
  const res = await authFetch(`${API_BASE}/api/v1/dashboard/metrics?time_window=${encodeURIComponent(timeWindow)}`, { signal });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to load dashboard metrics (${res.status})`);
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function getAlertTrends(
  authFetch: Fetcher,
  timeWindow: string = '24h',
  signal?: AbortSignal
): Promise<AlertTrendPoint[]> {
  const res = await authFetch(`${API_BASE}/api/v1/dashboard/trends?time_window=${encodeURIComponent(timeWindow)}`, { signal });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to load alert trends (${res.status})`);
  }
  const body = await safeParseJson(res);
  return Array.isArray(body.data) ? body.data : [];
}

export async function getTopEndpoints(
  authFetch: Fetcher,
  limit: number = 5,
  signal?: AbortSignal
): Promise<AffectedEndpointStat[]> {
  const res = await authFetch(`${API_BASE}/api/v1/dashboard/top-endpoints?limit=${encodeURIComponent(String(limit))}`, { signal });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to load top endpoints (${res.status})`);
  }
  const body = await safeParseJson(res);
  return Array.isArray(body.data) ? body.data : [];
}

export async function getRecentActivity(
  authFetch: Fetcher,
  limit: number = 10,
  signal?: AbortSignal
): Promise<SecurityActivityItem[]> {
  const res = await authFetch(`${API_BASE}/api/v1/dashboard/recent-activity?limit=${encodeURIComponent(String(limit))}`, { signal });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to load recent activity (${res.status})`);
  }
  const body = await safeParseJson(res);
  return Array.isArray(body.data) ? body.data : [];
}

// ----------------------------------------------------
// Incident Management & Investigation APIs (Stage 7)
// ----------------------------------------------------

export async function getIncidents(
  authFetch: Fetcher,
  params: IncidentFilterParams = {},
  signal?: AbortSignal
): Promise<{
  incidents: IIncident[];
  pagination: { total: number; page: number; limit: number; total_pages: number };
}> {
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

  const res = await authFetch(`${API_BASE}/api/v1/incidents?${query.toString()}`, { signal });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to load incidents (${res.status})`);
  }
  const body = await safeParseJson(res);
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
}

export async function getIncidentDetails(
  authFetch: Fetcher,
  id: string
): Promise<{ incident: IIncident; alerts: IAlert[] }> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(id)}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch incident details');
  }
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
  return body.data;
}

export async function updateIncidentStatus(
  authFetch: Fetcher,
  id: string,
  status: string,
  note?: string
): Promise<IIncident> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, note }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update incident status');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function assignIncident(
  authFetch: Fetcher,
  id: string,
  analystId?: string | null,
  note?: string
): Promise<IIncident> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(id)}/assign`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ analyst_id: analystId, note }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to assign incident');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function addAlertsToIncident(
  authFetch: Fetcher,
  id: string,
  alertIds: string[]
): Promise<IIncident> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(id)}/alerts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ alert_ids: alertIds }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to associate alerts with incident');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function removeAlertFromIncident(
  authFetch: Fetcher,
  id: string,
  alertId: string
): Promise<IIncident> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(id)}/alerts/${encodeURIComponent(alertId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to remove alert from incident');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function addIncidentComment(
  authFetch: Fetcher,
  id: string,
  content: string
): Promise<IIncident> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(id)}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to add comment');
  }
  const body = await safeParseJson(res);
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
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(id)}/details`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update incident details');
  }
  const body = await safeParseJson(res);
  return body.data;
}

// ==========================================
// Endpoint Management APIs (Stage 8)
// ==========================================

export async function getEndpoints(
  authFetch: Fetcher,
  params: EndpointFilterParams = {},
  signal?: AbortSignal
): Promise<{
  endpoints: IEndpoint[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
  metrics: EndpointMetrics;
}> {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.os_family) query.set('os_family', params.os_family);
  if (params.status) query.set('status', params.status);
  if (params.health) query.set('health', params.health);
  if (params.sort_by) query.set('sort_by', params.sort_by);
  if (params.sort_order) query.set('sort_order', params.sort_order);
  if (params.page) query.set('page', params.page.toString());
  if (params.limit) query.set('limit', params.limit.toString());

  const res = await authFetch(`${API_BASE}/api/v1/endpoints?${query.toString()}`, { signal });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to load endpoints (${res.status})`);
  }
  const body = await safeParseJson(res);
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
}

export async function getEndpoint(
  authFetch: Fetcher,
  endpointId: string
): Promise<IEndpoint> {
  const res = await authFetch(`${API_BASE}/api/v1/endpoints/${encodeURIComponent(endpointId)}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch endpoint details');
  }
  const body = await safeParseJson(res);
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

  const res = await authFetch(`${API_BASE}/api/v1/endpoints/${encodeURIComponent(endpointId)}/events?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch endpoint events');
  }
  const body = await safeParseJson(res);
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

  const res = await authFetch(`${API_BASE}/api/v1/endpoints/${encodeURIComponent(endpointId)}/alerts?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch endpoint alerts');
  }
  const body = await safeParseJson(res);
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
  const res = await authFetch(`${API_BASE}/api/v1/endpoints/${encodeURIComponent(endpointId)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_disabled: isDisabled }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update endpoint status');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function rotateEndpointKey(
  authFetch: Fetcher,
  endpointId: string
): Promise<{ agent_id: string; agent_api_key: string; rotated_at: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/endpoints/${encodeURIComponent(endpointId)}/rotate-key`, {
    method: 'POST',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to rotate agent API key');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function revokeEndpointAgent(
  authFetch: Fetcher,
  endpointId: string
): Promise<{ agent_id: string; status: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/endpoints/${encodeURIComponent(endpointId)}/revoke`, {
    method: 'POST',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to revoke agent credentials');
  }
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/indicators/${encodeURIComponent(id)}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch indicator details');
  }
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
  return body.data;
}

export async function updateIndicator(
  authFetch: Fetcher,
  id: string,
  payload: Partial<IThreatIndicator>
): Promise<IThreatIndicator> {
  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/indicators/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update indicator');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function addIndicatorNote(
  authFetch: Fetcher,
  id: string,
  content: string
): Promise<IThreatIndicator> {
  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/indicators/${encodeURIComponent(id)}/notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to add note');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function deleteIndicator(
  authFetch: Fetcher,
  id: string
): Promise<{ deletedId: string; message: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/indicators/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to delete indicator');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function getThreatFeeds(authFetch: Fetcher): Promise<IThreatFeed[]> {
  const res = await authFetch(`${API_BASE}/api/v1/threat-intel/feeds`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch threat feeds');
  }
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
  return body.data;
}

// ==================== STAGE 14: DETECTION RULES ====================

export async function getDetectionRules(
  authFetch: Fetcher,
  params: RuleFilterParams = {},
  signal?: AbortSignal
): Promise<{
  rules: IDetectionRule[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}> {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.severity) query.set('severity', params.severity);
  if (params.status) query.set('status', params.status);
  if (params.rule_type) query.set('rule_type', params.rule_type);
  if (params.tactic) query.set('tactic', params.tactic);
  if (params.page) query.set('page', params.page.toString());
  if (params.limit) query.set('limit', params.limit.toString());

  const res = await authFetch(`${API_BASE}/api/v1/rules?${query.toString()}`, { signal });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to load detection rules (${res.status})`);
  }
  const body = await safeParseJson(res);
  const list = Array.isArray(body.data) ? body.data : [];
  return {
    rules: list,
    total: body.pagination?.total ?? list.length,
    page: body.pagination?.page ?? (params.page || 1),
    limit: body.pagination?.limit ?? (params.limit || 20),
    total_pages: body.pagination?.total_pages ?? 1,
  };
}

export async function getDetectionRuleById(
  authFetch: Fetcher,
  id: string
): Promise<IDetectionRule> {
  const res = await authFetch(`${API_BASE}/api/v1/rules/${encodeURIComponent(id)}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch detection rule');
  }
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
  return body.data;
}

export async function updateDetectionRule(
  authFetch: Fetcher,
  id: string,
  payload: Partial<IDetectionRule> & { change_summary?: string }
): Promise<IDetectionRule> {
  const res = await authFetch(`${API_BASE}/api/v1/rules/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update detection rule');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function restoreRuleVersion(
  authFetch: Fetcher,
  id: string,
  version: number
): Promise<IDetectionRule> {
  const res = await authFetch(`${API_BASE}/api/v1/rules/${encodeURIComponent(id)}/restore-version`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ version }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to restore rule version');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function deleteDetectionRule(
  authFetch: Fetcher,
  id: string
): Promise<{ message: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/rules/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to delete detection rule');
  }
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const url = tags && tags.length > 0
    ? `${API_BASE}/api/v1/hunting/saved?tags=${encodeURIComponent(tags.join(','))}`
    : `${API_BASE}/api/v1/hunting/saved`;
  const res = await authFetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || `Failed to load saved hunt queries (${res.status})`);
  }
  const body = await safeParseJson(res);
  return body.data || [];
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
  const body = await safeParseJson(res);
  return body.data;
}

export async function updateSavedHuntQuery(
  authFetch: Fetcher,
  id: string,
  payload: Partial<{ name: string; description?: string; query: IStructuredHuntQuery; is_shared?: boolean; tags?: string[] }>
): Promise<IThreatHuntQuery> {
  const res = await authFetch(`${API_BASE}/api/v1/hunting/saved/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update hunt query');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function deleteSavedHuntQuery(
  authFetch: Fetcher,
  id: string
): Promise<{ message: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/hunting/saved/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to delete hunt query');
  }
  const body = await safeParseJson(res);
  return body.data;
}

// ==================== STAGE 14: MITRE ATT&CK ====================

export async function getMitreOverview(
  authFetch: Fetcher,
  signal?: AbortSignal
): Promise<MitreCoverageOverview> {
  const res = await authFetch(`${API_BASE}/api/v1/mitre/overview`, { signal });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch MITRE ATT&CK overview');
  }
  const body = await safeParseJson(res);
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
  const url = `${API_BASE}/api/v1/incidents/${encodeURIComponent(incidentId)}/forensics/timeline${qs ? `?${qs}` : ''}`;
  const res = await authFetch(url);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch unified investigation timeline');
  }
  const body = await safeParseJson(res);
  return {
    entries: body.data || [],
    pagination: body.pagination || { total: 0, page: 1, limit: 50, total_pages: 1 },
  };
}

export async function getIncidentEvidence(
  authFetch: Fetcher,
  incidentId: string
): Promise<IInvestigationEvidence[]> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(incidentId)}/evidence`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch incident evidence');
  }
  const body = await safeParseJson(res);
  return body.data || [];
}

export async function createIncidentEvidence(
  authFetch: Fetcher,
  incidentId: string,
  payload: CreateEvidencePayload
): Promise<IInvestigationEvidence> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(incidentId)}/evidence`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to preserve evidence');
  }
  const body = await safeParseJson(res);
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
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(incidentId)}/evidence/${encodeURIComponent(evidenceId)}/verify`, {
    method: 'POST',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to verify evidence cryptographic integrity');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function deleteIncidentEvidence(
  authFetch: Fetcher,
  incidentId: string,
  evidenceId: string
): Promise<{ message: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(incidentId)}/evidence/${encodeURIComponent(evidenceId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to delete evidence');
  }
  const body = await safeParseJson(res);
  return body;
}

export async function getProcessTree(
  authFetch: Fetcher,
  incidentId: string
): Promise<IProcessTreeResponse> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(incidentId)}/forensics/processes`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to generate process execution trees');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function getRelationshipGraph(
  authFetch: Fetcher,
  incidentId: string
): Promise<IRelationshipGraph> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(incidentId)}/forensics/graph`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to compute relationship graph');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function getIncidentFindings(
  authFetch: Fetcher,
  incidentId: string
): Promise<IInvestigationFinding[]> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(incidentId)}/findings`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch investigation findings');
  }
  const body = await safeParseJson(res);
  return body.data || [];
}

export async function createIncidentFinding(
  authFetch: Fetcher,
  incidentId: string,
  payload: CreateFindingPayload
): Promise<IInvestigationFinding> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(incidentId)}/findings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to create finding');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function updateIncidentFinding(
  authFetch: Fetcher,
  incidentId: string,
  findingId: string,
  payload: Partial<CreateFindingPayload>
): Promise<IInvestigationFinding> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(incidentId)}/findings/${encodeURIComponent(findingId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update finding');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function deleteIncidentFinding(
  authFetch: Fetcher,
  incidentId: string,
  findingId: string
): Promise<{ message: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(incidentId)}/findings/${encodeURIComponent(findingId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to delete finding');
  }
  const body = await safeParseJson(res);
  return body;
}

export async function getForensicReport(
  authFetch: Fetcher,
  incidentId: string
): Promise<IForensicReport> {
  const res = await authFetch(`${API_BASE}/api/v1/incidents/${encodeURIComponent(incidentId)}/forensics/report`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to generate forensic investigation dossier report');
  }
  const body = await safeParseJson(res);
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
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.category) query.set('category', params.category);
  if (params.severity) query.set('severity', params.severity);
  if (params.enabled !== undefined) query.set('enabled', String(params.enabled));
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));

  const res = await authFetch(`${API_BASE}/api/v1/playbooks?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || `Failed to load playbooks (${res.status})`);
  }
  const body = await safeParseJson(res);
  return {
    playbooks: body.data || [],
    total: body.pagination?.total || 0,
    page: body.pagination?.page || 1,
    limit: body.pagination?.limit || 20,
    total_pages: body.pagination?.total_pages || 1,
  };
}

export async function getPlaybook(
  authFetch: Fetcher,
  id: string
): Promise<IResponsePlaybook> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/${encodeURIComponent(id)}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch playbook');
  }
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
  return body.data;
}

export async function updatePlaybook(
  authFetch: Fetcher,
  id: string,
  payload: Partial<CreatePlaybookPayload> & { change_summary?: string }
): Promise<IResponsePlaybook> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update playbook');
  }
  const body = await res.json().catch(() => ({}));
  return body.data;
}

export async function togglePlaybookEnabled(
  authFetch: Fetcher,
  id: string,
  enabled: boolean
): Promise<IResponsePlaybook> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/${encodeURIComponent(id)}/toggle`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update playbook status');
  }
  const body = await res.json().catch(() => ({}));
  return body.data;
}

export async function deletePlaybook(
  authFetch: Fetcher,
  id: string
): Promise<{ message: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to delete playbook');
  }
  const body = await res.json().catch(() => ({}));
  return body;
}

export async function requestPlaybookExecution(
  authFetch: Fetcher,
  playbookId: string,
  payload: RequestExecutionPayload
): Promise<IPlaybookExecution> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/${encodeURIComponent(playbookId)}/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to trigger playbook execution');
  }
  const body = await safeParseJson(res);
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
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.playbook_id) query.set('playbook_id', params.playbook_id);
  if (params.target_id) query.set('target_id', params.target_id);
  if (params.target_type) query.set('target_type', params.target_type);
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));

  const res = await authFetch(`${API_BASE}/api/v1/playbooks/executions?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || `Failed to load playbook executions (${res.status})`);
  }
  const body = await safeParseJson(res);
  return {
    executions: body.data || [],
    total: body.pagination?.total || 0,
    page: body.pagination?.page || 1,
    limit: body.pagination?.limit || 20,
    total_pages: body.pagination?.total_pages || 1,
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
  const body = await safeParseJson(res);
  return body.data || [];
}

export async function getPlaybookExecution(
  authFetch: Fetcher,
  executionId: string
): Promise<IPlaybookExecution> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/executions/${encodeURIComponent(executionId)}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch execution details');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function approvePlaybookExecution(
  authFetch: Fetcher,
  executionId: string,
  rationale: string
): Promise<IPlaybookExecution> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/executions/${encodeURIComponent(executionId)}/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rationale }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to approve playbook execution');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function rejectPlaybookExecution(
  authFetch: Fetcher,
  executionId: string,
  rationale: string
): Promise<IPlaybookExecution> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/executions/${encodeURIComponent(executionId)}/reject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rationale }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to reject playbook execution');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function cancelPlaybookExecution(
  authFetch: Fetcher,
  executionId: string,
  reason: string
): Promise<IPlaybookExecution> {
  const res = await authFetch(`${API_BASE}/api/v1/playbooks/executions/${encodeURIComponent(executionId)}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to cancel playbook execution');
  }
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
  return {
    reports: body.data || [],
    total: body.meta?.total || 0,
  };
}

export async function getReportById(authFetch: Fetcher, id: string): Promise<IGeneratedReport> {
  const res = await authFetch(`${API_BASE}/api/v1/reports/${encodeURIComponent(id)}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to retrieve report');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function downloadReportFile(
  authFetch: Fetcher,
  id: string,
  format: 'pdf' | 'csv' | 'json'
): Promise<{ blob: Blob; fileName: string; sha256: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/reports/${encodeURIComponent(id)}/download/${encodeURIComponent(format)}`);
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
  const res = await authFetch(`${API_BASE}/api/v1/reports/${encodeURIComponent(id)}`, {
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
  const body = await safeParseJson(res);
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
  const res = await authFetch(`${API_BASE}/api/v1/compliance/controls/${encodeURIComponent(controlId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to update compliance control');
  }
  const body = await safeParseJson(res);
  return body.data;
}

// --------------------------------------------------------------------------
// System Administration (Stage 18)
// --------------------------------------------------------------------------

export async function listAdminUsers(
  authFetch: Fetcher,
  params: { page?: number; limit?: number; search?: string; role_id?: string; status?: string } = {},
  signal?: AbortSignal
): Promise<{ users: AdminUser[]; pagination: PaginationMeta }> {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));
  if (params.search) query.set('search', params.search);
  if (params.role_id) query.set('role_id', params.role_id);
  if (params.status) query.set('status', params.status);

  const res = await authFetch(`${API_BASE}/api/v1/admin/users?${query.toString()}`, { signal });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to list users');
  }
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const res = await authFetch(`${API_BASE}/api/v1/admin/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to update user');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function resetAdminUserPassword(
  authFetch: Fetcher,
  userId: string,
  password: string
): Promise<{ success: boolean; message: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/users/${encodeURIComponent(userId)}/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to reset password');
  }
  return safeParseJson(res);
}

export async function listAdminRoles(authFetch: Fetcher): Promise<AdminRole[]> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/roles`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to list roles');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function getPermissionCatalog(authFetch: Fetcher): Promise<PermissionCatalogItem[]> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/permissions`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to retrieve permissions');
  }
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const res = await authFetch(`${API_BASE}/api/v1/admin/roles/${encodeURIComponent(roleId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to update role');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function deleteAdminRole(
  authFetch: Fetcher,
  roleId: string
): Promise<{ success: boolean; message: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/roles/${encodeURIComponent(roleId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to delete role');
  }
  return safeParseJson(res);
}

export async function getAdminSettings(authFetch: Fetcher): Promise<AdminSystemSetting[]> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/settings`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to get system settings');
  }
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
  return body.data;
}

export async function getSystemHealth(authFetch: Fetcher): Promise<SystemHealthData> {
  const res = await authFetch(`${API_BASE}/api/v1/admin/system-health`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to get system health');
  }
  const body = await safeParseJson(res);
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
  } = {},
  signal?: AbortSignal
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

  const res = await authFetch(`${API_BASE}/api/v1/admin/audit-logs?${query.toString()}`, { signal });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to list audit logs');
  }
  const body = await safeParseJson(res);
  return { logs: body.data, pagination: body.pagination };
}

// ==========================================
// LOG SOURCES WORKSPACE API
// ==========================================

export async function getLogSources(
  authFetch: Fetcher,
  params: LogSourceFilterParams = {}
): Promise<{
  sources: ILogSource[];
  pagination: { page: number; limit: number; total: number; total_pages: number };
  metrics: LogSourceMetrics;
}> {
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
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to load log sources (${res.status})`);
  }
  const body = await safeParseJson(res);
  return {
    sources: body.data || [],
    pagination: body.pagination,
    metrics: body.metrics,
  };
}

export async function getLogSourceMetrics(authFetch: Fetcher): Promise<LogSourceMetrics> {
  const res = await authFetch(`${API_BASE}/api/v1/log-sources/metrics`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to load log source metrics (${res.status})`);
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function getLogSource(authFetch: Fetcher, id: string): Promise<LogSourceDetails> {
  const res = await authFetch(`${API_BASE}/api/v1/log-sources/${encodeURIComponent(id)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to load log source details (${res.status})`);
  }
  const body = await safeParseJson(res);
  return body.data;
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
  const body = await safeParseJson(res);
  return body.data;
}

export async function updateLogSource(
  authFetch: Fetcher,
  id: string,
  payload: UpdateLogSourcePayload
): Promise<LogSourceDetails> {
  const res = await authFetch(`${API_BASE}/api/v1/log-sources/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Failed to update log source');
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function toggleLogSourceStatus(
  authFetch: Fetcher,
  id: string,
  isEnabled: boolean
): Promise<LogSourceDetails> {
  const res = await authFetch(`${API_BASE}/api/v1/log-sources/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_enabled: isEnabled }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to update log source status (${res.status})`);
  }
  const body = await safeParseJson(res);
  return body.data;
}

export async function deleteLogSource(authFetch: Fetcher, id: string): Promise<{ success: boolean; message: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/log-sources/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to delete log source (${res.status})`);
  }
  return safeParseJson(res);
}

export async function getLogSourceEvents(
  authFetch: Fetcher,
  id: string,
  params: { page?: number; limit?: number; severity?: string; search?: string } = {}
) {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));
  if (params.severity && params.severity !== 'ALL') query.set('severity', params.severity);
  if (params.search) query.set('search', params.search);

  const res = await authFetch(`${API_BASE}/api/v1/log-sources/${encodeURIComponent(id)}/events?${query.toString()}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to load log source events (${res.status})`);
  }
  const body = await safeParseJson(res);
  return { events: body.data || [], pagination: body.pagination };
}

export async function createAgentEnrollmentToken(
  authFetch: Fetcher,
  payload: { description?: string; expires_in_hours?: number } = {}
): Promise<{ token: string; token_prefix: string; expires_at: string; description?: string }> {
  const res = await authFetch(`${API_BASE}/api/v1/agents/tokens`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Failed to generate agent enrollment token (${res.status})`);
  }
  const body = await safeParseJson(res);
  return body.data;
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
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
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
  const body = await safeParseJson(res);
  return body.data;
}

export async function getUiAuditHistory(authFetch: Fetcher): Promise<AuditHistoryItem[]> {
  const res = await authFetch(`${API_BASE}/api/v1/ui-audit/history`);
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody?.error?.message || `Failed to fetch UI audit history: ${res.status}`);
  }
  const body = await safeParseJson(res);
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
  const res = await authFetch(`${API_BASE}/api/v1/auth/login-activity?limit=${encodeURIComponent(String(limit))}`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || 'Failed to load login activity');
  return body.data?.activity || [];
}

export async function getSecurityAlerts(
  authFetch: Fetcher,
  limit = 30
): Promise<{ alerts: AccountSecurityAlertItem[]; unread_count: number }> {
  const res = await authFetch(`${API_BASE}/api/v1/auth/security-alerts?limit=${encodeURIComponent(String(limit))}`);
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






