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

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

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
    throw new Error(errorData.error?.message || 'Failed to fetch alerts');
  }
  const body = await res.json();
  return {
    alerts: body.data || [],
    total: body.pagination?.total || 0,
    page: body.pagination?.page || 1,
    limit: body.pagination?.limit || 50,
    total_pages: body.pagination?.total_pages || 1,
  };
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
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch dashboard metrics');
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
    return [];
  }
  const body = await res.json();
  return body.data || [];
}

export async function getTopEndpoints(
  authFetch: Fetcher,
  limit: number = 5
): Promise<AffectedEndpointStat[]> {
  const res = await authFetch(`${API_BASE}/api/v1/dashboard/top-endpoints?limit=${limit}`);
  if (!res.ok) {
    return [];
  }
  const body = await res.json();
  return body.data || [];
}

export async function getRecentActivity(
  authFetch: Fetcher,
  limit: number = 10
): Promise<SecurityActivityItem[]> {
  const res = await authFetch(`${API_BASE}/api/v1/dashboard/recent-activity?limit=${limit}`);
  if (!res.ok) {
    return [];
  }
  const body = await res.json();
  return body.data || [];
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
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch incidents');
  }
  const body = await res.json();
  return {
    incidents: body.data || [],
    pagination: body.pagination || { total: 0, page: 1, limit: 25, total_pages: 1 },
  };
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
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to fetch endpoints');
  }
  const body = await res.json();
  return {
    endpoints: body.data || [],
    total: body.pagination?.total || 0,
    page: body.pagination?.page || 1,
    limit: body.pagination?.limit || 25,
    total_pages: body.pagination?.total_pages || 1,
    metrics: body.metrics || {
      total: 0,
      online: 0,
      offline: 0,
      degraded: 0,
      disabled: 0,
      revoked: 0,
    },
  };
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


