import crypto from 'crypto';
import { Types } from 'mongoose';
import {
  Incident,
  IIncident,
  IncidentSeverity,
  IncidentPriority,
  IncidentStatus,
  IncidentClassification,
  VALID_INCIDENT_TRANSITIONS,
  IAffectedEndpoint,
  IIncidentTimelineEntry,
} from '../models/Incident.js';
import { IMitreTechnique } from '../models/DetectionRule.js';
import { Alert, IAlert } from '../models/Alert.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/errors.js';
import { createSafeRegExp } from '../utils/regex.js';
import { recordAudit } from './auditService.js';
import {
  broadcastNewIncident,
  broadcastIncidentStatus,
  broadcastIncidentAssignment,
  broadcastIncidentUpdated,
} from './socketService.js';

export interface ServiceActor {
  user_id: string;
  username: string;
  role: string;
  ip_address?: string;
  user_agent?: string;
}

export interface CreateIncidentParams {
  title: string;
  description: string;
  severity?: IncidentSeverity;
  priority?: IncidentPriority;
  classification?: IncidentClassification;
  assigned_to?: string | null;
  alert_ids?: string[];
}

export interface IncidentFilterParams {
  search?: string;
  severity?: string;
  priority?: string;
  status?: string;
  classification?: string;
  assigned_to?: string;
  from?: string;
  to?: string;
  sort_by?: 'created_at' | 'severity' | 'priority' | 'status';
  sort_order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

const SEVERITY_WEIGHT: Record<IncidentSeverity, number> = {
  CRITICAL: 5,
  HIGH: 4,
  MEDIUM: 3,
  LOW: 2,
  INFORMATIONAL: 1,
};

/**
 * Generates a unique collision-resistant incident ID formatted as INC-YYYYMMDD-XXXX.
 */
export async function generateUniqueIncidentId(): Promise<string> {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  for (let attempt = 0; attempt < 5; attempt++) {
    const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const candidateId = `INC-${dateStr}-${randomSuffix}`;
    const exists = await Incident.exists({ incident_id: candidateId });
    if (!exists) {
      return candidateId;
    }
  }
  // Fallback with timestamp
  const tsSuffix = Date.now().toString(36).toUpperCase().slice(-4);
  return `INC-${dateStr}-${tsSuffix}`;
}

/**
 * Creates a new security incident and associates initial alerts if provided.
 */
export async function createIncident(
  params: CreateIncidentParams,
  actor: ServiceActor
): Promise<IIncident> {
  if (!params.title || !params.title.trim()) {
    throw ApiError.badRequest('Incident title is required');
  }
  if (!params.description || !params.description.trim()) {
    throw ApiError.badRequest('Incident description is required');
  }

  const incidentId = await generateUniqueIncidentId();
  const alertIds = Array.from(new Set(params.alert_ids || []));

  let affectedEndpoints: IAffectedEndpoint[] = [];
  let affectedUsers: string[] = [];
  let mitreTechniques: IMitreTechnique[] = [];
  let computedSeverity: IncidentSeverity = params.severity || 'MEDIUM';

  if (alertIds.length > 0) {
    const alerts = await Alert.find({ alert_id: { $in: alertIds } });
    if (alerts.length !== alertIds.length) {
      const foundIds = new Set(alerts.map((a) => a.alert_id));
      const missing = alertIds.filter((id) => !foundIds.has(id));
      throw ApiError.badRequest(`One or more alerts do not exist: ${missing.join(', ')}`);
    }

    // Check duplicate association
    for (const alt of alerts) {
      if (alt.incident_id) {
        throw ApiError.badRequest(
          `Alert '${alt.alert_id}' is already associated with an incident`
        );
      }
    }

    // Extract endpoints, users, MITRE mappings
    const endpointMap = new Map<string, IAffectedEndpoint>();
    const userSet = new Set<string>();
    const mitreMap = new Map<string, IMitreTechnique>();
    let maxWeight = params.severity ? SEVERITY_WEIGHT[params.severity] : 1;

    for (const alt of alerts) {
      const host = alt.trigger_summary?.hostname || alt.endpoint_details?.hostname;
      if (host && !endpointMap.has(host)) {
        endpointMap.set(host, {
          hostname: host,
          ip: alt.trigger_summary?.source_ip,
          os: alt.endpoint_details?.os_version,
        });
      }

      const user = alt.trigger_summary?.user_name || alt.endpoint_details?.user_name;
      if (user) {
        userSet.add(user);
      }

      for (const m of alt.mitre_mappings || []) {
        if (!mitreMap.has(m.technique_id)) {
          mitreMap.set(m.technique_id, {
            tactic: m.tactic,
            technique_id: m.technique_id,
            technique_name: m.technique_name || m.technique_id,
          });
        }
      }

      if (!params.severity) {
        const altWeight = SEVERITY_WEIGHT[alt.severity] || 1;
        if (altWeight > maxWeight) {
          maxWeight = altWeight;
          computedSeverity = alt.severity;
        }
      }
    }

    affectedEndpoints = Array.from(endpointMap.values());
    affectedUsers = Array.from(userSet);
    mitreTechniques = Array.from(mitreMap.values());
  }

  // Determine priority if not specified
  let priority: IncidentPriority = params.priority || 'P3';
  if (!params.priority) {
    if (computedSeverity === 'CRITICAL') priority = 'P1';
    else if (computedSeverity === 'HIGH') priority = 'P2';
    else if (computedSeverity === 'MEDIUM') priority = 'P3';
    else priority = 'P4';
  }

  // Handle assignment
  let assignedToId: Types.ObjectId | null = null;
  let assignedByName: string | null = null;
  if (params.assigned_to) {
    const assignee = await User.findById(params.assigned_to);
    if (!assignee) {
      throw ApiError.badRequest(`Assignee user ID '${params.assigned_to}' not found`);
    }
    assignedToId = assignee._id;
    assignedByName = assignee.username;
  }

  const initialTimeline: IIncidentTimelineEntry[] = [
    {
      timestamp: new Date(),
      type: 'CREATED',
      author: actor.username,
      title: 'Incident Created',
      description: `Incident declared with ${alertIds.length} initial alert(s).`,
      data: { initial_alerts: alertIds },
    },
  ];

  if (assignedToId && assignedByName) {
    initialTimeline.push({
      timestamp: new Date(),
      type: 'ASSIGNMENT',
      author: actor.username,
      title: 'Incident Assigned',
      description: `Incident assigned to ${assignedByName}.`,
      data: { assigned_to: assignedToId.toString() },
    });
  }

  const incident = await Incident.create({
    incident_id: incidentId,
    title: params.title.trim(),
    description: params.description.trim(),
    severity: computedSeverity,
    priority,
    status: 'NEW',
    classification: params.classification || 'UNCLASSIFIED',
    assigned_to: assignedToId,
    assigned_by: assignedToId ? new Types.ObjectId(actor.user_id) : null,
    assigned_at: assignedToId ? new Date() : null,
    created_by: new Types.ObjectId(actor.user_id),
    alert_ids: alertIds,
    affected_endpoints: affectedEndpoints,
    affected_users: affectedUsers,
    mitre_techniques: mitreTechniques,
    timeline: initialTimeline,
    comments: [],
  });

  // Link unlinked alerts to this incident without overwriting alerts already linked to another incident
  if (alertIds.length > 0) {
    await Alert.updateMany(
      { alert_id: { $in: alertIds }, $or: [{ incident_id: null }, { incident_id: { $exists: false } }] },
      { $set: { incident_id: incident._id } }
    );
  }

  // Audit Log
  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'INCIDENT_CREATED',
    target_resource: {
      collection_name: 'incidents',
      resource_id: incident.incident_id,
    },
    status: 'SUCCESS',
    metadata: {
      severity: incident.severity,
      priority: incident.priority,
      alert_count: alertIds.length,
    },
  });

  // Real-time broadcast
  broadcastNewIncident(incident);

  return (await Incident.findById(incident._id)
    .populate('assigned_to', 'username email profile')
    .populate('created_by', 'username email profile')) as IIncident;
}

/**
 * Lists incidents with server-side multi-field filtering, search, sorting, and pagination.
 */
export async function listIncidents(params: IncidentFilterParams = {}): Promise<{
  incidents: IIncident[];
  pagination: { total: number; page: number; limit: number; total_pages: number };
}> {
  const query: Record<string, any> = {};

  // Text/Multi-field search
  if (params.search && params.search.trim()) {
    const s = params.search.trim();
    const regex = createSafeRegExp(s, 'i');
    query.$or = [
      { incident_id: regex },
      { title: regex },
      { description: regex },
      { 'affected_endpoints.hostname': regex },
      { affected_users: regex },
      { alert_ids: regex },
    ];
  }

  if (params.severity && params.severity !== 'ALL') {
    query.severity = params.severity;
  }
  if (params.priority && params.priority !== 'ALL') {
    query.priority = params.priority;
  }
  if (params.status && params.status !== 'ALL') {
    query.status = params.status;
  }
  if (params.classification && params.classification !== 'ALL') {
    query.classification = params.classification;
  }
  if (params.assigned_to) {
    if (params.assigned_to === 'unassigned') {
      query.assigned_to = null;
    } else if (Types.ObjectId.isValid(params.assigned_to)) {
      query.assigned_to = new Types.ObjectId(params.assigned_to);
    }
  }

  if (params.from || params.to) {
    query.created_at = {};
    if (params.from) query.created_at.$gte = new Date(params.from);
    if (params.to) query.created_at.$lte = new Date(params.to);
  }

  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 25));
  const skip = (page - 1) * limit;

  const ALLOWED_INCIDENT_SORT_FIELDS = new Set([
    'created_at',
    'updated_at',
    'severity',
    'priority',
    'status',
    'title',
  ]);
  const sortDirection: 1 | -1 = params.sort_order === 'asc' ? 1 : -1;
  const rawSortBy = typeof params.sort_by === 'string' ? params.sort_by.trim() : '';
  const sortField = ALLOWED_INCIDENT_SORT_FIELDS.has(rawSortBy) ? rawSortBy : 'created_at';
  const sortOptions: Record<string, 1 | -1> = { [sortField]: sortDirection };

  const [incidents, total] = await Promise.all([
    Incident.find(query)
      .sort(sortOptions)
      .skip(skip)
      .limit(limit)
      .populate('assigned_to', 'username email profile')
      .populate('created_by', 'username email profile'),
    Incident.countDocuments(query),
  ]);

  return {
    incidents,
    pagination: {
      total,
      page,
      limit,
      total_pages: Math.ceil(total / limit) || 1,
    },
  };
}

/**
 * Retrieves full incident details and resolves its associated alerts.
 */
export async function getIncidentDetails(
  idOrIncidentId: string
): Promise<{ incident: IIncident; alerts: IAlert[] }> {
  const query = Types.ObjectId.isValid(idOrIncidentId)
    ? { $or: [{ _id: idOrIncidentId }, { incident_id: idOrIncidentId }] }
    : { incident_id: idOrIncidentId };

  const incident = await Incident.findOne(query)
    .populate('assigned_to', 'username email profile')
    .populate('created_by', 'username email profile')
    .populate('comments.user_id', 'username email profile');

  if (!incident) {
    throw ApiError.notFound(`Incident '${idOrIncidentId}' not found`);
  }

  let alerts: IAlert[] = [];
  if (incident.alert_ids && incident.alert_ids.length > 0) {
    alerts = await Alert.find({ alert_id: { $in: incident.alert_ids } }).sort({
      created_at: -1,
    });
  }

  return { incident, alerts };
}

/**
 * Transitions incident status enforcing the state transition matrix and mandatory closure rationale.
 */
export async function updateIncidentStatus(
  idOrIncidentId: string,
  newStatus: IncidentStatus,
  note: string | undefined,
  actor: ServiceActor
): Promise<IIncident> {
  const query = Types.ObjectId.isValid(idOrIncidentId)
    ? { $or: [{ _id: idOrIncidentId }, { incident_id: idOrIncidentId }] }
    : { incident_id: idOrIncidentId };

  const incident = await Incident.findOne(query);
  if (!incident) {
    throw ApiError.notFound(`Incident '${idOrIncidentId}' not found`);
  }

  const currentStatus = incident.status;
  if (currentStatus === newStatus) {
    return incident;
  }

  const allowedTransitions = VALID_INCIDENT_TRANSITIONS[currentStatus] || [];
  if (!allowedTransitions.includes(newStatus)) {
    throw ApiError.badRequest(
      `Invalid incident status transition from '${currentStatus}' to '${newStatus}'. Allowed transitions: [${allowedTransitions.join(', ')}]`
    );
  }

  // Mandate explanation/notes on closure or resolution
  if ((newStatus === 'CLOSED' || newStatus === 'RESOLVED') && (!note || !note.trim())) {
    throw ApiError.badRequest(
      `Transitioning incident to '${newStatus}' mandates a closure/resolution note.`
    );
  }

  const now = new Date();
  const isReopen =
    (currentStatus === 'RESOLVED' || currentStatus === 'CLOSED') &&
    newStatus === 'INVESTIGATING';

  incident.status = newStatus;

  if (newStatus === 'RESOLVED') {
    incident.resolved_at = now;
    incident.closure_notes = note ? note.trim() : undefined;
  } else if (newStatus === 'CLOSED') {
    incident.closed_at = now;
    incident.closed_by = new Types.ObjectId(actor.user_id);
    incident.closure_notes = note ? note.trim() : undefined;
  }

  // Timeline audit entry
  incident.timeline.push({
    timestamp: now,
    type: isReopen ? 'REOPENED' : 'STATUS_CHANGE',
    author: actor.username,
    title: isReopen ? 'Incident Reopened' : `Status changed to ${newStatus}`,
    description:
      note?.trim() || `Incident status transitioned from ${currentStatus} to ${newStatus}.`,
    data: { previous_status: currentStatus, new_status: newStatus },
  });

  await incident.save();

  // Audit Log
  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: isReopen ? 'INCIDENT_REOPENED' : 'INCIDENT_STATUS_CHANGED',
    target_resource: {
      collection_name: 'incidents',
      resource_id: incident.incident_id,
    },
    status: 'SUCCESS',
    change_delta: {
      before: { status: currentStatus },
      after: { status: newStatus, note },
    },
  });

  // Real-time broadcast
  broadcastIncidentStatus({
    incident_id: incident.incident_id,
    status: newStatus,
    updated_at: incident.updated_at,
  });

  return (await Incident.findById(incident._id)
    .populate('assigned_to', 'username email profile')
    .populate('created_by', 'username email profile')) as IIncident;
}

/**
 * Assigns an incident to an analyst or unassigns it.
 */
export async function assignIncident(
  idOrIncidentId: string,
  analystId: string | null | undefined,
  note: string | undefined,
  actor: ServiceActor
): Promise<IIncident> {
  const query = Types.ObjectId.isValid(idOrIncidentId)
    ? { $or: [{ _id: idOrIncidentId }, { incident_id: idOrIncidentId }] }
    : { incident_id: idOrIncidentId };

  const incident = await Incident.findOne(query);
  if (!incident) {
    throw ApiError.notFound(`Incident '${idOrIncidentId}' not found`);
  }

  let assignedUserId: Types.ObjectId | null = null;
  let assignedUsername = 'Unassigned';

  if (analystId && analystId !== 'unassigned') {
    const user = await User.findById(analystId);
    if (!user) {
      throw ApiError.badRequest(`Analyst user '${analystId}' not found`);
    }
    assignedUserId = user._id;
    assignedUsername = user.username;
  }

  incident.assigned_to = assignedUserId;
  incident.assigned_by = assignedUserId ? new Types.ObjectId(actor.user_id) : null;
  incident.assigned_at = assignedUserId ? new Date() : null;

  incident.timeline.push({
    timestamp: new Date(),
    type: 'ASSIGNMENT',
    author: actor.username,
    title: assignedUserId ? 'Analyst Assigned' : 'Incident Unassigned',
    description:
      note?.trim() ||
      (assignedUserId
        ? `Incident assigned to ${assignedUsername}.`
        : 'Incident removed from previous assignee.'),
    data: {
      assigned_to: assignedUserId ? assignedUserId.toString() : null,
      assignee_username: assignedUsername,
    },
  });

  await incident.save();

  // Audit Log
  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'INCIDENT_ASSIGNMENT_CHANGED',
    target_resource: {
      collection_name: 'incidents',
      resource_id: incident.incident_id,
    },
    status: 'SUCCESS',
    metadata: {
      assigned_to: assignedUsername,
      note,
    },
  });

  // Real-time broadcast
  broadcastIncidentAssignment({
    incident_id: incident.incident_id,
    assigned_to: assignedUserId ? assignedUserId.toString() : null,
    assignee_username: assignedUsername,
  });

  return (await Incident.findById(incident._id)
    .populate('assigned_to', 'username email profile')
    .populate('created_by', 'username email profile')) as IIncident;
}

/**
 * Associates additional alerts to an existing incident, preventing duplicates and re-aggregating telemetry.
 */
export async function addAlertsToIncident(
  idOrIncidentId: string,
  newAlertIds: string[],
  actor: ServiceActor
): Promise<IIncident> {
  const query = Types.ObjectId.isValid(idOrIncidentId)
    ? { $or: [{ _id: idOrIncidentId }, { incident_id: idOrIncidentId }] }
    : { incident_id: idOrIncidentId };

  const incident = await Incident.findOne(query);
  if (!incident) {
    throw ApiError.notFound(`Incident '${idOrIncidentId}' not found`);
  }

  const existingSet = new Set(incident.alert_ids);
  const toAdd = Array.from(new Set(newAlertIds)).filter((id) => !existingSet.has(id));

  if (toAdd.length === 0) {
    return incident;
  }

  const alerts = await Alert.find({ alert_id: { $in: toAdd } });
  if (alerts.length !== toAdd.length) {
    const foundIds = new Set(alerts.map((a) => a.alert_id));
    const missing = toAdd.filter((id) => !foundIds.has(id));
    throw ApiError.badRequest(`One or more alerts do not exist: ${missing.join(', ')}`);
  }

  // Prevent duplicate association to other incidents
  for (const alt of alerts) {
    if (alt.incident_id && alt.incident_id.toString() !== incident._id.toString()) {
      throw ApiError.badRequest(
        `Alert '${alt.alert_id}' is already associated with another incident`
      );
    }
  }

  // Add alert IDs
  incident.alert_ids.push(...toAdd);

  // Re-aggregate endpoints, users, MITRE mappings
  const endpointMap = new Map<string, IAffectedEndpoint>();
  for (const ep of incident.affected_endpoints) {
    endpointMap.set(ep.hostname, ep);
  }
  const userSet = new Set<string>(incident.affected_users);
  const mitreMap = new Map<string, IMitreTechnique>();
  for (const m of incident.mitre_techniques) {
    mitreMap.set(m.technique_id, m);
  }

  let currentWeight = SEVERITY_WEIGHT[incident.severity] || 1;

  for (const alt of alerts) {
    const host = alt.trigger_summary?.hostname || alt.endpoint_details?.hostname;
    if (host && !endpointMap.has(host)) {
      endpointMap.set(host, {
        hostname: host,
        ip: alt.trigger_summary?.source_ip,
        os: alt.endpoint_details?.os_version,
      });
    }

    const user = alt.trigger_summary?.user_name || alt.endpoint_details?.user_name;
    if (user) {
      userSet.add(user);
    }

    for (const m of alt.mitre_mappings || []) {
      if (!mitreMap.has(m.technique_id)) {
        mitreMap.set(m.technique_id, {
          tactic: m.tactic,
          technique_id: m.technique_id,
          technique_name: m.technique_name || m.technique_id,
        });
      }
    }

    const altWeight = SEVERITY_WEIGHT[alt.severity] || 1;
    if (altWeight > currentWeight) {
      currentWeight = altWeight;
      incident.severity = alt.severity;
    }
  }

  incident.affected_endpoints = Array.from(endpointMap.values());
  incident.affected_users = Array.from(userSet);
  incident.mitre_techniques = Array.from(mitreMap.values());

  incident.timeline.push({
    timestamp: new Date(),
    type: 'ALERT_ADDED',
    author: actor.username,
    title: 'Alerts Associated',
    description: `Added ${toAdd.length} alert(s) to incident: ${toAdd.join(', ')}`,
    data: { added_alerts: toAdd },
  });

  await incident.save();

  // Link unlinked alerts in Alert collection without hijacking alerts owned by another incident
  await Alert.updateMany(
    { alert_id: { $in: toAdd }, $or: [{ incident_id: null }, { incident_id: { $exists: false } }] },
    { $set: { incident_id: incident._id } }
  );

  // Audit Log
  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'INCIDENT_ALERTS_ASSOCIATED',
    target_resource: {
      collection_name: 'incidents',
      resource_id: incident.incident_id,
    },
    status: 'SUCCESS',
    metadata: { added_alerts: toAdd },
  });

  broadcastIncidentUpdated(incident);

  return (await Incident.findById(incident._id)
    .populate('assigned_to', 'username email profile')
    .populate('created_by', 'username email profile')) as IIncident;
}

/**
 * Removes an alert from an incident and unlinks it.
 */
export async function removeAlertFromIncident(
  idOrIncidentId: string,
  alertId: string,
  actor: ServiceActor
): Promise<IIncident> {
  const query = Types.ObjectId.isValid(idOrIncidentId)
    ? { $or: [{ _id: idOrIncidentId }, { incident_id: idOrIncidentId }] }
    : { incident_id: idOrIncidentId };

  const incident = await Incident.findOne(query);
  if (!incident) {
    throw ApiError.notFound(`Incident '${idOrIncidentId}' not found`);
  }

  if (!incident.alert_ids.includes(alertId)) {
    throw ApiError.badRequest(`Alert '${alertId}' is not associated with this incident`);
  }

  incident.alert_ids = incident.alert_ids.filter((id) => id !== alertId);

  incident.timeline.push({
    timestamp: new Date(),
    type: 'ALERT_REMOVED',
    author: actor.username,
    title: 'Alert Removed',
    description: `Removed alert '${alertId}' from incident.`,
    data: { removed_alert: alertId },
  });

  await incident.save();

  // Unlink in Alert collection
  await Alert.updateOne({ alert_id: alertId }, { $unset: { incident_id: 1 } });

  // Audit Log
  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'INCIDENT_ALERT_REMOVED',
    target_resource: {
      collection_name: 'incidents',
      resource_id: incident.incident_id,
    },
    status: 'SUCCESS',
    metadata: { removed_alert: alertId },
  });

  broadcastIncidentUpdated(incident);

  return (await Incident.findById(incident._id)
    .populate('assigned_to', 'username email profile')
    .populate('created_by', 'username email profile')) as IIncident;
}

/**
 * Adds an analyst investigation comment and records a timeline event.
 */
export async function addIncidentComment(
  idOrIncidentId: string,
  content: string,
  actor: ServiceActor
): Promise<IIncident> {
  if (!content || !content.trim()) {
    throw ApiError.badRequest('Comment content cannot be empty');
  }

  const query = Types.ObjectId.isValid(idOrIncidentId)
    ? { $or: [{ _id: idOrIncidentId }, { incident_id: idOrIncidentId }] }
    : { incident_id: idOrIncidentId };

  const incident = await Incident.findOne(query);
  if (!incident) {
    throw ApiError.notFound(`Incident '${idOrIncidentId}' not found`);
  }

  const comment = {
    author: actor.username,
    user_id: new Types.ObjectId(actor.user_id),
    content: content.trim(),
    created_at: new Date(),
  };

  incident.comments.push(comment);

  incident.timeline.push({
    timestamp: new Date(),
    type: 'COMMENT',
    author: actor.username,
    title: 'Analyst Comment Added',
    description: content.trim(),
  });

  await incident.save();

  // Audit Log
  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'INCIDENT_COMMENT_ADDED',
    target_resource: {
      collection_name: 'incidents',
      resource_id: incident.incident_id,
    },
    status: 'SUCCESS',
  });

  broadcastIncidentUpdated(incident);

  return (await Incident.findById(incident._id)
    .populate('assigned_to', 'username email profile')
    .populate('created_by', 'username email profile')
    .populate('comments.user_id', 'username email profile')) as IIncident;
}

/**
 * Updates incident classification, priority, or containment notes.
 */
export async function updateIncidentDetails(
  idOrIncidentId: string,
  updates: {
    classification?: IncidentClassification;
    priority?: IncidentPriority;
    containment_notes?: string;
  },
  actor: ServiceActor
): Promise<IIncident> {
  const query = Types.ObjectId.isValid(idOrIncidentId)
    ? { $or: [{ _id: idOrIncidentId }, { incident_id: idOrIncidentId }] }
    : { incident_id: idOrIncidentId };

  const incident = await Incident.findOne(query);
  if (!incident) {
    throw ApiError.notFound(`Incident '${idOrIncidentId}' not found`);
  }

  if (updates.classification && updates.classification !== incident.classification) {
    incident.timeline.push({
      timestamp: new Date(),
      type: 'CLASSIFICATION_CHANGE',
      author: actor.username,
      title: 'Classification Updated',
      description: `Classification changed from ${incident.classification} to ${updates.classification}.`,
      data: {
        previous: incident.classification,
        updated: updates.classification,
      },
    });
    incident.classification = updates.classification;
  }

  if (updates.priority) {
    incident.priority = updates.priority;
  }

  if (updates.containment_notes !== undefined) {
    incident.containment_notes = updates.containment_notes?.trim() || undefined;
    incident.timeline.push({
      timestamp: new Date(),
      type: 'CONTAINMENT',
      author: actor.username,
      title: 'Containment Notes Updated',
      description: updates.containment_notes?.trim() || 'Containment notes cleared.',
    });
  }

  await incident.save();

  // Audit Log
  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'INCIDENT_DETAILS_UPDATED',
    target_resource: {
      collection_name: 'incidents',
      resource_id: incident.incident_id,
    },
    status: 'SUCCESS',
    metadata: updates,
  });

  broadcastIncidentUpdated(incident);

  return (await Incident.findById(incident._id)
    .populate('assigned_to', 'username email profile')
    .populate('created_by', 'username email profile')) as IIncident;
}
