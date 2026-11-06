import { Alert, IAlert, AlertSeverity, AlertStatus } from '../models/Alert.js';
import { ApiError } from '../utils/errors.js';
import { recordAudit } from './auditService.js';

export interface ListAlertsFilter {
  status?: AlertStatus;
  severity?: AlertSeverity;
  hostname?: string;
  user_name?: string;
  assigned_to?: string;
  from?: Date;
  to?: Date;
  page?: number;
  limit?: number;
}

export async function listAlerts(filter: ListAlertsFilter = {}) {
  const query: Record<string, any> = {};

  if (filter.status) query.status = filter.status;
  if (filter.severity) query.severity = filter.severity;
  if (filter.hostname) {
    query['trigger_summary.hostname'] = { $regex: filter.hostname, $options: 'i' };
  }
  if (filter.user_name) {
    query['trigger_summary.user_name'] = { $regex: filter.user_name, $options: 'i' };
  }
  if (filter.assigned_to) {
    query.assigned_to = filter.assigned_to;
  }
  if (filter.from || filter.to) {
    query.created_at = {};
    if (filter.from) query.created_at.$gte = filter.from;
    if (filter.to) query.created_at.$lte = filter.to;
  }

  const page = Math.max(filter.page || 1, 1);
  const limit = Math.min(filter.limit || 50, 200);
  const skip = (page - 1) * limit;

  const [alerts, total] = await Promise.all([
    Alert.find(query).sort({ created_at: -1 }).skip(skip).limit(limit),
    Alert.countDocuments(query),
  ]);

  return {
    alerts,
    total,
    page,
    limit,
    total_pages: Math.ceil(total / limit),
  };
}

export async function getAlertById(alertId: string) {
  const alert = await Alert.findOne({ alert_id: alertId });
  if (!alert) {
    throw ApiError.notFound(`Alert with ID '${alertId}' not found`);
  }
  return alert;
}

export async function updateAlertStatus(
  alertId: string,
  status: AlertStatus,
  note?: string,
  authorUsername = 'analyst'
) {
  if (status === 'CLOSED_FALSE_POSITIVE' && (!note || !note.trim())) {
    throw ApiError.badRequest('Closing an alert as CLOSED_FALSE_POSITIVE mandates an explanatory note');
  }

  const alert = await Alert.findOne({ alert_id: alertId });
  if (!alert) {
    throw ApiError.notFound(`Alert with ID '${alertId}' not found`);
  }

  alert.status = status;
  alert.updated_at = new Date();
  alert.triage_history.push({
    author: authorUsername,
    action: `STATUS_CHANGED_TO_${status}`,
    notes: note || `Status transitioned to ${status}`,
    timestamp: new Date(),
  });

  await alert.save();

  await recordAudit({
    actor: { username: authorUsername, ip_address: '127.0.0.1' },
    action: 'ALERT_STATUS_UPDATED',
    target_resource: {
      collection_name: 'alerts',
      resource_id: alert.alert_id,
    },
    status: 'SUCCESS',
    metadata: {
      alert_id: alert.alert_id,
      new_status: status,
      note,
    },
  });

  return alert;
}

export async function createInternalAlert(payload: any) {
  // Check for duplicate alert via suppression fingerprint
  if (payload.suppression_fingerprint) {
    const existing = await Alert.findOne({
      suppression_fingerprint: payload.suppression_fingerprint,
      created_at: { $gte: new Date(Date.now() - 300 * 1000) },
    });
    if (existing) {
      return { alert: existing, deduplicated: true };
    }
  }

  const alert = new Alert({
    alert_id: payload.alert_id || `alt_${Date.now().toString(36)}`,
    rule_id: payload.rule_id,
    title: payload.title,
    severity: payload.severity || 'MEDIUM',
    confidence: payload.confidence ?? 80,
    status: payload.status || 'NEW',
    agent_id: payload.agent_id,
    endpoint_id: payload.endpoint_id,
    endpoint_details: payload.endpoint_details || {},
    trigger_event_ids: payload.trigger_event_ids || [],
    trigger_summary: payload.trigger_summary,
    evidence: payload.evidence || [],
    mitre_mappings: payload.mitre_mappings || [],
    suppression_fingerprint: payload.suppression_fingerprint,
  });

  await alert.save();

  await recordAudit({
    actor: { username: 'detection-engine', ip_address: '127.0.0.1' },
    action: 'ALERT_CREATED',
    target_resource: {
      collection_name: 'alerts',
      resource_id: alert.alert_id,
    },
    status: 'SUCCESS',
    metadata: {
      alert_id: alert.alert_id,
      rule_id: alert.rule_id,
      severity: alert.severity,
      title: alert.title,
    },
  });

  return { alert, deduplicated: false };
}

