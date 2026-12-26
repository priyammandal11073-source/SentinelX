import { Types } from 'mongoose';
import { Alert, IAlert, AlertSeverity, AlertStatus, VALID_ALERT_TRANSITIONS } from '../models/Alert.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/errors.js';
import { escapeRegex } from '../utils/regex.js';
import { recordAudit } from './auditService.js';
import { broadcastNewAlert, broadcastAlertStatus } from './socketService.js';
import { enrichAlertWithThreatIntel } from './threatIntelService.js';
import { getSettingBoolean } from './settingsRuntimeService.js';

export interface ListAlertsFilter {
  search?: string;
  status?: AlertStatus | AlertStatus[];
  severity?: AlertSeverity | AlertSeverity[];
  mitre_technique?: string;
  hostname?: string;
  user_name?: string;
  source_ip?: string;
  assigned_to?: string;
  from?: Date;
  to?: Date;
  sort_by?: 'created_at' | 'severity' | 'status';
  sort_order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export async function listAlerts(filter: ListAlertsFilter = {}) {
  const query: Record<string, any> = {};

  // Text search across title, rule_id, hostname, user_name, source_ip
  if (filter.search && filter.search.trim()) {
    const s = escapeRegex(filter.search.trim());
    const regex = { $regex: s, $options: 'i' };
    query.$or = [
      { title: regex },
      { alert_id: regex },
      { rule_id: regex },
      { 'trigger_summary.hostname': regex },
      { 'trigger_summary.user_name': regex },
      { 'trigger_summary.source_ip': regex },
      { 'mitre_mappings.technique_id': regex },
      { 'mitre_mappings.technique_name': regex },
    ];
  }

  // Status filter (single or array)
  if (filter.status) {
    if (Array.isArray(filter.status)) {
      query.status = { $in: filter.status };
    } else if (typeof filter.status === 'string' && filter.status.includes(',')) {
      query.status = { $in: filter.status.split(',').map((s) => s.trim()) };
    } else {
      query.status = filter.status;
    }
  }

  // Severity filter (single or array)
  if (filter.severity) {
    if (Array.isArray(filter.severity)) {
      query.severity = { $in: filter.severity };
    } else if (typeof filter.severity === 'string' && filter.severity.includes(',')) {
      query.severity = { $in: filter.severity.split(',').map((s) => s.trim()) };
    } else {
      query.severity = filter.severity;
    }
  }

  // MITRE Technique filter
  if (filter.mitre_technique) {
    query['mitre_mappings.technique_id'] = { $regex: escapeRegex(filter.mitre_technique.trim()), $options: 'i' };
  }

  // Hostname filter
  if (filter.hostname) {
    query['trigger_summary.hostname'] = { $regex: escapeRegex(filter.hostname.trim()), $options: 'i' };
  }

  // User name filter
  if (filter.user_name) {
    query['trigger_summary.user_name'] = { $regex: escapeRegex(filter.user_name.trim()), $options: 'i' };
  }

  // Source IP filter
  if (filter.source_ip) {
    query['trigger_summary.source_ip'] = { $regex: escapeRegex(filter.source_ip.trim()), $options: 'i' };
  }

  // Analyst assignment filter
  if (filter.assigned_to) {
    if (filter.assigned_to === 'unassigned' || filter.assigned_to === 'none') {
      query.assigned_to = { $in: [null, undefined] };
    } else if (Types.ObjectId.isValid(filter.assigned_to)) {
      query.assigned_to = new Types.ObjectId(filter.assigned_to);
    }
  }

  // Date range filter
  if (filter.from || filter.to) {
    query.created_at = {};
    if (filter.from) query.created_at.$gte = filter.from;
    if (filter.to) query.created_at.$lte = filter.to;
  }

  // Sorting (strict runtime allowlist prevents arbitrary MongoDB sort field injection)
  const ALLOWED_ALERT_SORT_FIELDS = new Set([
    'created_at',
    'updated_at',
    'severity',
    'status',
    'risk_score',
    'rule_name',
  ]);
  const sortDirection: 1 | -1 = filter.sort_order === 'asc' ? 1 : -1;
  const rawSortBy = typeof filter.sort_by === 'string' ? filter.sort_by.trim() : '';
  const sortField = ALLOWED_ALERT_SORT_FIELDS.has(rawSortBy) ? rawSortBy : 'created_at';
  const sortOption: Record<string, 1 | -1> = { [sortField]: sortDirection };

  const page = Math.max(filter.page || 1, 1);
  const limit = Math.min(filter.limit || 50, 200);
  const skip = (page - 1) * limit;

  const [alerts, total] = await Promise.all([
    Alert.find(query)
      .populate('assigned_to', 'username email profile')
      .sort(sortOption)
      .skip(skip)
      .limit(limit),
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
  const alert = await Alert.findOne({ alert_id: alertId }).populate(
    'assigned_to',
    'username email profile'
  );
  if (!alert) {
    throw ApiError.notFound(`Alert with ID '${alertId}' not found`);
  }
  return alert;
}

export async function getAlertDetails(alertId: string) {
  const alert = await getAlertById(alertId);

  // Discover related alerts on the same host or user within +/- 24 hours
  const relatedQuery: Record<string, any> = {
    alert_id: { $ne: alert.alert_id },
    $or: [{ 'trigger_summary.hostname': alert.trigger_summary.hostname }],
  };

  if (alert.trigger_summary.user_name) {
    relatedQuery.$or.push({ 'trigger_summary.user_name': alert.trigger_summary.user_name });
  }

  const relatedAlerts = await Alert.find(relatedQuery)
    .sort({ created_at: -1 })
    .limit(5)
    .select('alert_id title severity status created_at trigger_summary');

  return {
    alert,
    related_alerts: relatedAlerts,
  };
}

export async function updateAlertStatus(
  alertId: string,
  newStatus: AlertStatus,
  note?: string,
  authorUsername = 'analyst'
) {
  const alert = await Alert.findOne({ alert_id: alertId });
  if (!alert) {
    throw ApiError.notFound(`Alert with ID '${alertId}' not found`);
  }

  const currentStatus = alert.status;

  // Verify transition validity if status is changing
  if (currentStatus !== newStatus) {
    const allowed = VALID_ALERT_TRANSITIONS[currentStatus] || [];
    if (!allowed.includes(newStatus)) {
      throw ApiError.badRequest(
        `Invalid status transition from '${currentStatus}' to '${newStatus}'. Allowed transitions: [${allowed.join(', ')}]`
      );
    }
  }

  // Enforce mandatory rationale for false-positive decisions
  if (newStatus === 'CLOSED_FALSE_POSITIVE' && (!note || !note.trim())) {
    throw ApiError.badRequest('Closing an alert as CLOSED_FALSE_POSITIVE mandates an explanatory note');
  }

  // Enforce mandatory closure reason for resolved alerts
  if ((newStatus === 'RESOLVED' || newStatus === 'CONFIRMED_TRUE_POSITIVE') && (!note || !note.trim())) {
    throw ApiError.badRequest(`Transitioning alert to '${newStatus}' mandates a resolution reason note`);
  }

  alert.status = newStatus;
  alert.updated_at = new Date();
  alert.triage_history.push({
    author: authorUsername,
    action: `STATUS_CHANGED_TO_${newStatus}`,
    notes: note || `Status transitioned from ${currentStatus} to ${newStatus}`,
    timestamp: new Date(),
  });

  await alert.save();
  await alert.populate('assigned_to', 'username email profile');

  // Audit log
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
      previous_status: currentStatus,
      new_status: newStatus,
      note,
    },
  });

  // Real-time broadcast
  broadcastAlertStatus(alert);

  return alert;
}

export async function assignAlert(
  alertId: string,
  analystId?: string | null,
  note?: string,
  authorUsername = 'analyst'
) {
  const alert = await Alert.findOne({ alert_id: alertId });
  if (!alert) {
    throw ApiError.notFound(`Alert with ID '${alertId}' not found`);
  }

  let assignedUser = null;
  if (analystId && analystId !== 'unassigned') {
    if (!Types.ObjectId.isValid(analystId)) {
      throw ApiError.badRequest('Invalid analyst user ID');
    }
    assignedUser = await User.findById(analystId);
    if (!assignedUser) {
      throw ApiError.notFound('Analyst user account not found');
    }
    alert.assigned_to = assignedUser._id;
  } else {
    alert.assigned_to = undefined;
  }

  alert.updated_at = new Date();
  const actionText = assignedUser
    ? `ASSIGNED_TO_${assignedUser.username.toUpperCase()}`
    : 'ALERT_UNASSIGNED';

  alert.triage_history.push({
    author: authorUsername,
    action: actionText,
    notes: note || (assignedUser ? `Assigned to ${assignedUser.username}` : 'Unassigned from analyst'),
    timestamp: new Date(),
  });

  await alert.save();
  await alert.populate('assigned_to', 'username email profile');

  // Audit log
  await recordAudit({
    actor: { username: authorUsername, ip_address: '127.0.0.1' },
    action: 'ALERT_ASSIGNED',
    target_resource: {
      collection_name: 'alerts',
      resource_id: alert.alert_id,
    },
    status: 'SUCCESS',
    metadata: {
      alert_id: alert.alert_id,
      assigned_to: assignedUser ? assignedUser.username : null,
      note,
    },
  });

  // Real-time broadcast
  broadcastAlertStatus(alert);

  return alert;
}

async function runDownstreamAlertProcessing(alert: any): Promise<void> {
  const currentState = alert.processing_state || {};
  const updates: Record<string, any> = {};
  let tiMatchesChanged = false;

  // 1. Threat Intelligence Enrichment (idempotent per alert)
  if (!currentState.ti_enriched) {
    try {
      await enrichAlertWithThreatIntel(alert);
      tiMatchesChanged = true;
      currentState.ti_enriched = true;
      updates['processing_state.ti_enriched'] = true;
    } catch {
      // Non-blocking: leave ti_enriched false so a retry can re-attempt enrichment
    }
  }

  if (tiMatchesChanged || Object.keys(updates).length > 0) {
    try {
      if (tiMatchesChanged && Array.isArray(alert.threat_intel_matches)) {
        updates.threat_intel_matches = alert.threat_intel_matches;
      }
      await Alert.updateOne({ _id: alert._id }, { $set: updates });
    } catch {
      // Continue downstream processing even if state flag write momentarily fails
    }
  }

  // 2. Audit Log (atomically claimed once per alert across concurrent retries)
  if (!currentState.audit_logged) {
    const claimedAudit = await Alert.findOneAndUpdate(
      { _id: alert._id, 'processing_state.audit_logged': { $ne: true } },
      { $set: { 'processing_state.audit_logged': true } },
      { new: true }
    );
    if (claimedAudit) {
      try {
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
        currentState.audit_logged = true;
      } catch {
        // Release claim so a subsequent retry can record the audit entry
        await Alert.updateOne({ _id: alert._id }, { $set: { 'processing_state.audit_logged': false } }).catch(() => {});
      }
    } else {
      currentState.audit_logged = true;
    }
  }

  // 3. Real-time Socket.IO Broadcast (only after durable persistence, atomically claimed once)
  if (!currentState.broadcast_sent) {
    const claimedBroadcast = await Alert.findOneAndUpdate(
      { _id: alert._id, 'processing_state.broadcast_sent': { $ne: true } },
      { $set: { 'processing_state.broadcast_sent': true } },
      { new: true }
    );
    if (claimedBroadcast) {
      try {
        broadcastNewAlert(alert);
        currentState.broadcast_sent = true;
      } catch {
        // Release claim so a subsequent retry can emit the notification
        await Alert.updateOne({ _id: alert._id }, { $set: { 'processing_state.broadcast_sent': false } }).catch(() => {});
      }
    } else {
      currentState.broadcast_sent = true;
    }
  }

  alert.processing_state = currentState;
}

export async function createInternalAlert(payload: any) {
  const autoSuppress = await getSettingBoolean('alert_auto_suppress_duplicates', true);
  const incomingAlertId = payload.alert_id || `alt_${Date.now().toString(36)}`;

  // 1. Check exact alert_id match first (handles retries and Python fallback-persisted alerts)
  const existingById = await Alert.findOne({ alert_id: incomingAlertId }).populate(
    'assigned_to',
    'username email profile'
  );
  if (existingById) {
    await runDownstreamAlertProcessing(existingById);
    return { alert: existingById, deduplicated: true };
  }

  // 2. Check for duplicate alert via suppression fingerprint when duplicate suppression is enabled
  if (autoSuppress && payload.suppression_fingerprint) {
    const existing = await Alert.findOne({
      suppression_fingerprint: payload.suppression_fingerprint,
      created_at: { $gte: new Date(Date.now() - 300 * 1000) },
    }).populate('assigned_to', 'username email profile');

    if (existing) {
      await runDownstreamAlertProcessing(existing);
      return { alert: existing, deduplicated: true };
    }
  }

  // 3. Persist new alert durably before executing downstream enrichment, audit, and broadcast
  const alert = new Alert({
    alert_id: incomingAlertId,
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
    processing_state: {
      ti_enriched: false,
      audit_logged: false,
      broadcast_sent: false,
    },
  });

  try {
    await alert.save();
  } catch (err: any) {
    // Handle concurrent insert race condition on unique alert_id gracefully
    if (err?.code === 11000) {
      const winner = await Alert.findOne({ alert_id: incomingAlertId }).populate(
        'assigned_to',
        'username email profile'
      );
      if (winner) {
        await runDownstreamAlertProcessing(winner);
        return { alert: winner, deduplicated: true };
      }
    }
    throw err;
  }

  await runDownstreamAlertProcessing(alert);

  return { alert, deduplicated: false };
}

export async function listAnalysts() {
  return User.find({ status: 'ACTIVE' })
    .select('_id username email profile role_id')
    .populate('role_id', 'name');
}
