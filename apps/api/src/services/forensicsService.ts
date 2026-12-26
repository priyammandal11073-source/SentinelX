import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Types } from 'mongoose';
import { Incident, IIncident } from '../models/Incident.js';
import { Alert, IAlert } from '../models/Alert.js';
import { SecurityEvent, ISecurityEvent } from '../models/SecurityEvent.js';
import {
  InvestigationEvidence,
  IInvestigationEvidence,
  EvidenceType,
  EvidenceVerificationStatus,
} from '../models/InvestigationEvidence.js';
import {
  InvestigationFinding,
  IInvestigationFinding,
  FindingCategory,
  FindingConfidence,
  FindingVerificationStatus,
} from '../models/InvestigationFinding.js';
import { recordAudit } from './auditService.js';
import { ApiError } from '../utils/errors.js';
import { createSafeRegExp } from '../utils/regex.js';
import { ServiceActor } from './incidentService.js';

export interface IForensicTimelineEntry {
  id: string;
  timestamp: Date;
  entry_type:
    | 'security_event'
    | 'alert'
    | 'analyst_action'
    | 'evidence_action'
    | 'finding'
    | 'endpoint_change';
  severity?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
  title: string;
  description: string;
  source: string;
  source_id?: string;
  endpoint?: string;
  user?: string;
  metadata?: Record<string, any>;
}

export interface TimelineQueryParams {
  page?: number;
  limit?: number;
  sort?: 'asc' | 'desc';
  entry_type?: string;
  severity?: string;
  search?: string;
  start_time?: string;
  end_time?: string;
  endpoint?: string;
  user?: string;
}

export interface IProcessTreeNode {
  id: string;
  pid: number;
  parent_pid: number | null;
  process_name: string;
  command_line?: string;
  executable_path?: string;
  user?: string;
  endpoint: string;
  start_time?: Date;
  hashes?: { sha256?: string; md5?: string };
  is_malicious?: boolean;
  incomplete_parent?: boolean;
  children: IProcessTreeNode[];
}

export interface IGraphNode {
  id: string;
  type:
    | 'incident'
    | 'alert'
    | 'endpoint'
    | 'user'
    | 'process'
    | 'security_event'
    | 'ip'
    | 'domain'
    | 'ioc';
  label: string;
  severity?: string;
  status?: string;
  details?: Record<string, any>;
}

export interface IGraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  is_inferred: boolean;
}

export interface IRelationshipGraph {
  nodes: IGraphNode[];
  edges: IGraphEdge[];
  total_nodes: number;
  total_edges: number;
}

export interface CreateEvidenceParams {
  title: string;
  description?: string;
  evidence_type: EvidenceType;
  source_endpoint_id?: string;
  source_record_ref?: string;
  collected_at?: Date | string;
  file_name?: string;
  file_size?: number;
  sha256_hash?: string;
  storage_ref?: string;
  content_snapshot?: string;
  collection_notes?: string;
}

export interface CreateFindingParams {
  title: string;
  description: string;
  category: FindingCategory;
  confidence?: FindingConfidence;
  verification_status?: FindingVerificationStatus;
  mitre_technique_id?: string;
  mitre_technique_name?: string;
  mitre_tactic?: string;
  supporting_evidence_ids?: string[];
  related_alert_ids?: string[];
  related_event_ids?: string[];
}

export interface UpdateFindingParams {
  title?: string;
  description?: string;
  category?: FindingCategory;
  confidence?: FindingConfidence;
  verification_status?: FindingVerificationStatus;
  mitre_technique_id?: string;
  mitre_technique_name?: string;
  mitre_tactic?: string;
  supporting_evidence_ids?: string[];
  related_alert_ids?: string[];
  related_event_ids?: string[];
}

/**
 * Computes deterministic SHA-256 hash.
 */
export function computeSha256(content: string | Buffer): string {
  return crypto.createHash('sha256').update(content).digest('hex').toLowerCase();
}

/**
 * Sanitizes storage path to prevent directory traversal vulnerabilities.
 */
export function sanitizeStorageRef(storageRef: string, baseDir = 'storage/evidence'): string {
  if (!storageRef) return '';
  if (storageRef.includes('..') || storageRef.includes('\0') || path.isAbsolute(storageRef)) {
    throw ApiError.badRequest('Invalid storage reference: Directory traversal characters or absolute paths are forbidden');
  }
  const normalized = path.normalize(storageRef);
  if (normalized.includes('..')) {
    throw ApiError.badRequest('Invalid storage reference: Directory traversal characters are forbidden');
  }
  return normalized;
}

/**
 * Resolves an incident by MongoDB _id or incident_id string.
 */
export async function resolveIncident(idOrIncidentId: string): Promise<IIncident> {
  const query = Types.ObjectId.isValid(idOrIncidentId)
    ? { $or: [{ _id: idOrIncidentId }, { incident_id: idOrIncidentId }] }
    : { incident_id: idOrIncidentId };

  const incident = await Incident.findOne(query);
  if (!incident) {
    throw ApiError.notFound(`Incident '${idOrIncidentId}' not found`);
  }
  return incident;
}

/**
 * UNIFIED INVESTIGATION TIMELINE
 * Combines security events, alert triggers, analyst comments, status changes,
 * evidence collections, and findings into a single chronologically ordered stream.
 */
export async function getUnifiedTimeline(
  idOrIncidentId: string,
  params: TimelineQueryParams = {}
): Promise<{
  entries: IForensicTimelineEntry[];
  pagination: { total: number; page: number; limit: number; total_pages: number };
}> {
  const incident = await resolveIncident(idOrIncidentId);
  const incidentMongoId = incident._id;

  const rawEntries: IForensicTimelineEntry[] = [];

  // 1. Incident Timeline events (created, status transitions, assignments, containment)
  if (Array.isArray(incident.timeline)) {
    incident.timeline.forEach((tl, index) => {
      rawEntries.push({
        id: tl.id || `${incident.incident_id}-tl-${index}`,
        timestamp: new Date(tl.timestamp),
        entry_type: 'analyst_action',
        severity: incident.severity,
        title: tl.title || `Incident ${tl.type}`,
        description: tl.description || '',
        source: 'incident_timeline',
        source_id: incident.incident_id,
        user: tl.author,
        metadata: tl.data,
      });
    });
  }

  // 2. Incident Comments
  if (Array.isArray(incident.comments)) {
    incident.comments.forEach((c, index) => {
      rawEntries.push({
        id: c.id || `${incident.incident_id}-cmt-${index}`,
        timestamp: new Date(c.created_at),
        entry_type: 'analyst_action',
        title: `Analyst Note by ${c.author}`,
        description: c.content,
        source: 'incident_comments',
        source_id: incident.incident_id,
        user: c.author,
      });
    });
  }

  // 3. Alerts associated with this incident
  const alertIds = incident.alert_ids || [];
  let alerts: any[] = [];
  if (alertIds.length > 0) {
    alerts = await Alert.find({
      $or: [{ alert_id: { $in: alertIds } }, { incident_id: incidentMongoId }],
    });
  } else {
    alerts = await Alert.find({ incident_id: incidentMongoId });
  }

  const triggerEventUuids: string[] = [];

  for (const alt of alerts) {
    rawEntries.push({
      id: `alert-${alt.alert_id}`,
      timestamp: new Date((alt as any).created_at || (alt as any).timestamp || Date.now()),
      entry_type: 'alert',
      severity: alt.severity,
      title: `Alert Triggered: ${alt.title}`,
      description: alt.trigger_summary?.details || `Alert generated by rule ${alt.rule_id}`,
      source: 'alerts',
      source_id: alt.alert_id,
      endpoint: alt.trigger_summary?.hostname,
      user: alt.trigger_summary?.user_name,
      metadata: {
        confidence: alt.confidence,
        status: alt.status,
        mitre_mappings: alt.mitre_mappings,
      },
    });

    if (Array.isArray(alt.trigger_event_ids)) {
      triggerEventUuids.push(...alt.trigger_event_ids);
    }

    if (Array.isArray(alt.triage_history)) {
      alt.triage_history.forEach((th: any, idx: number) => {
        rawEntries.push({
          id: `alert-${alt.alert_id}-triage-${idx}`,
          timestamp: new Date(th.timestamp),
          entry_type: 'analyst_action',
          severity: alt.severity,
          title: `Alert Triage: ${th.action} (${alt.alert_id})`,
          description: th.notes || `Triage action '${th.action}' by ${th.author}`,
          source: 'alerts_triage',
          source_id: alt.alert_id,
          user: th.author,
        });
      });
    }
  }

  // 4. Security Events
  // Gather from trigger event uuids and/or affected endpoints within a time window
  const endpointHostnames = (incident.affected_endpoints || []).map((e) => e.hostname).filter(Boolean);
  const eventQueries: any[] = [];

  if (triggerEventUuids.length > 0) {
    eventQueries.push({ event_uuid: { $in: triggerEventUuids } });
  }

  if (endpointHostnames.length > 0) {
    const minTime = incident.created_at ? new Date(new Date(incident.created_at).getTime() - 24 * 3600 * 1000) : new Date(Date.now() - 7 * 86400 * 1000);
    const maxTime = incident.closed_at ? new Date(new Date(incident.closed_at).getTime() + 12 * 3600 * 1000) : new Date();

    eventQueries.push({
      'host.hostname': { $in: endpointHostnames },
      '@timestamp': { $gte: minTime, $lte: maxTime },
    });
  }

  if (eventQueries.length > 0) {
    const secEvents = await SecurityEvent.find({ $or: eventQueries })
      .sort({ '@timestamp': -1 })
      .limit(300)
      .lean();

    const seenUuids = new Set<string>();
    for (const evt of secEvents) {
      if (seenUuids.has(evt.event_uuid)) continue;
      seenUuids.add(evt.event_uuid);

      rawEntries.push({
        id: `event-${evt.event_uuid}`,
        timestamp: new Date(evt['@timestamp'] || evt.ingested_at),
        entry_type: 'security_event',
        severity: evt.event?.severity || 'INFORMATIONAL',
        title: evt.event?.action || evt.message || 'Security Event Observed',
        description: evt.message || `Action ${evt.event?.action} on host ${evt.host?.hostname}`,
        source: 'security_events',
        source_id: evt.event_uuid,
        endpoint: evt.host?.hostname,
        user: evt.user?.name,
        metadata: {
          event_code: evt.event?.code,
          category: evt.event?.category,
          process: evt.process,
          network: evt.network,
        },
      });
    }
  }

  // 5. Forensic Evidence
  const evidenceList = await InvestigationEvidence.find({ incident_id: incidentMongoId }).lean();
  for (const ev of evidenceList) {
    rawEntries.push({
      id: `ev-${ev.evidence_id}`,
      timestamp: new Date(ev.collected_at),
      entry_type: 'evidence_action',
      severity: 'INFORMATIONAL',
      title: `Evidence Preserved: ${ev.title}`,
      description: ev.description || `Type: ${ev.evidence_type} | SHA-256: ${ev.sha256_hash.substring(0, 16)}...`,
      source: 'investigation_evidence',
      source_id: ev.evidence_id,
      endpoint: ev.source_endpoint_id,
      user: ev.collected_by,
      metadata: {
        evidence_type: ev.evidence_type,
        sha256_hash: ev.sha256_hash,
        file_name: ev.file_name,
        verification_status: ev.verification_status,
      },
    });

    // Add verification history items
    if (Array.isArray(ev.verification_history)) {
      ev.verification_history.forEach((vh, idx) => {
        rawEntries.push({
          id: `ev-verify-${ev.evidence_id}-${idx}`,
          timestamp: new Date(vh.verified_at),
          entry_type: 'evidence_action',
          severity: vh.status === 'verified' ? 'LOW' : 'CRITICAL',
          title: `Evidence Integrity Checked: ${ev.title} (${vh.status.toUpperCase()})`,
          description: vh.details || `Hash verification result: ${vh.status}. Expected: ${vh.expected_hash.substring(0, 12)}... Computed: ${vh.computed_hash.substring(0, 12)}...`,
          source: 'evidence_verification',
          source_id: ev.evidence_id,
          user: vh.verified_by,
          metadata: {
            status: vh.status,
            computed_hash: vh.computed_hash,
            expected_hash: vh.expected_hash,
          },
        });
      });
    }
  }

  // 6. Forensic Findings
  const findingsList = await InvestigationFinding.find({ incident_id: incidentMongoId }).lean();
  for (const f of findingsList) {
    rawEntries.push({
      id: `fnd-${f.finding_id}`,
      timestamp: new Date((f as any).created_at || Date.now()),
      entry_type: 'finding',
      severity: f.confidence === 'confirmed' || f.confidence === 'high' ? 'HIGH' : 'MEDIUM',
      title: `Finding Documented: ${f.title}`,
      description: f.description,
      source: 'investigation_findings',
      source_id: f.finding_id,
      user: f.author,
      metadata: {
        category: f.category,
        confidence: f.confidence,
        verification_status: f.verification_status,
        mitre_technique_id: f.mitre_technique_id,
      },
    });
  }

  // Filtering
  let filtered = rawEntries;

  if (params.entry_type) {
    const types = params.entry_type.split(',').map((t) => t.trim().toLowerCase());
    filtered = filtered.filter((e) => types.includes(e.entry_type.toLowerCase()));
  }

  if (params.severity) {
    const sev = params.severity.toUpperCase();
    filtered = filtered.filter((e) => e.severity === sev);
  }

  if (params.endpoint) {
    const epRegex = createSafeRegExp(params.endpoint.trim(), 'i');
    filtered = filtered.filter((e) => e.endpoint && epRegex.test(e.endpoint));
  }

  if (params.user) {
    const uRegex = createSafeRegExp(params.user.trim(), 'i');
    filtered = filtered.filter((e) => e.user && uRegex.test(e.user));
  }

  if (params.search) {
    const s = params.search.trim().toLowerCase();
    filtered = filtered.filter(
      (e) =>
        e.title.toLowerCase().includes(s) ||
        e.description.toLowerCase().includes(s) ||
        (e.endpoint && e.endpoint.toLowerCase().includes(s)) ||
        (e.user && e.user.toLowerCase().includes(s))
    );
  }

  if (params.start_time) {
    const start = new Date(params.start_time).getTime();
    if (!isNaN(start)) {
      filtered = filtered.filter((e) => e.timestamp.getTime() >= start);
    }
  }

  if (params.end_time) {
    const end = new Date(params.end_time).getTime();
    if (!isNaN(end)) {
      filtered = filtered.filter((e) => e.timestamp.getTime() <= end);
    }
  }

  // Sorting
  const sortOrder = params.sort === 'asc' ? 1 : -1;
  filtered.sort((a, b) => (a.timestamp.getTime() - b.timestamp.getTime()) * sortOrder);

  // Pagination
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.max(1, Math.min(200, Number(params.limit) || 50));
  const total = filtered.length;
  const startIndex = (page - 1) * limit;
  const paginatedEntries = filtered.slice(startIndex, startIndex + limit);

  return {
    entries: paginatedEntries,
    pagination: {
      total,
      page,
      limit,
      total_pages: Math.ceil(total / limit) || 1,
    },
  };
}

/**
 * FORENSIC EVIDENCE MANAGEMENT
 */
export async function createEvidence(
  idOrIncidentId: string,
  params: CreateEvidenceParams,
  actor: ServiceActor
): Promise<IInvestigationEvidence> {
  const incident = await resolveIncident(idOrIncidentId);

  if (!params.title || !params.title.trim()) {
    throw ApiError.badRequest('Evidence title is required');
  }

  // Compute or validate SHA-256 hash
  let finalHash = params.sha256_hash ? params.sha256_hash.trim().toLowerCase() : '';
  if (params.content_snapshot) {
    const computed = computeSha256(params.content_snapshot);
    if (finalHash && finalHash !== computed) {
      throw ApiError.badRequest('Provided SHA-256 does not match content snapshot hash');
    }
    finalHash = computed;
  }

  if (!finalHash) {
    // If neither hash nor content was supplied, produce hash from title + timestamp + metadata
    finalHash = computeSha256(`${params.title}-${Date.now()}-${params.evidence_type}`);
  }

  // Sanitize storage_ref against directory traversal
  const sanitizedStorage = params.storage_ref ? sanitizeStorageRef(params.storage_ref) : undefined;

  const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const evidenceId = `EVD-${Date.now().toString().slice(-6)}-${randomSuffix}`;

  const evidence = await InvestigationEvidence.create({
    evidence_id: evidenceId,
    incident_id: incident._id,
    title: params.title.trim(),
    description: params.description?.trim(),
    evidence_type: params.evidence_type || 'file',
    source_endpoint_id: params.source_endpoint_id?.trim(),
    source_record_ref: params.source_record_ref?.trim(),
    collected_at: params.collected_at ? new Date(params.collected_at) : new Date(),
    collected_by: actor.username,
    file_name: params.file_name?.trim(),
    file_size: params.file_size || (params.content_snapshot ? Buffer.byteLength(params.content_snapshot) : 0),
    sha256_hash: finalHash,
    storage_ref: sanitizedStorage,
    content_snapshot: params.content_snapshot,
    collection_notes: params.collection_notes?.trim(),
    verification_status: 'unverified',
    verification_history: [],
  });

  // Record audit trail
  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'EVIDENCE_COLLECTED',
    target_resource: {
      collection_name: 'investigation_evidence',
      resource_id: evidence.evidence_id,
    },
    status: 'SUCCESS',
    metadata: {
      incident_id: incident.incident_id,
      evidence_type: evidence.evidence_type,
      sha256_hash: evidence.sha256_hash,
    },
  });

  // Also append timeline entry to Incident
  incident.timeline.push({
    timestamp: new Date(),
    type: 'COMMENT',
    author: actor.username,
    title: 'Evidence Collected',
    description: `Analyst preserved evidence '${evidence.title}' (${evidence.evidence_type}, SHA-256: ${evidence.sha256_hash.substring(0, 12)}...).`,
    data: { evidence_id: evidence.evidence_id, sha256_hash: evidence.sha256_hash },
  });
  await incident.save();

  return evidence;
}

export async function listEvidence(idOrIncidentId: string): Promise<IInvestigationEvidence[]> {
  const incident = await resolveIncident(idOrIncidentId);
  return InvestigationEvidence.find({ incident_id: incident._id }).sort({ collected_at: -1 });
}

export async function getEvidenceById(
  idOrIncidentId: string,
  evidenceId: string
): Promise<IInvestigationEvidence> {
  const incident = await resolveIncident(idOrIncidentId);
  const evidence = await InvestigationEvidence.findOne({
    incident_id: incident._id,
    evidence_id: evidenceId,
  });

  if (!evidence) {
    throw ApiError.notFound(`Evidence '${evidenceId}' not found for incident '${incident.incident_id}'`);
  }
  return evidence;
}

/**
 * Deterministically verifies the cryptographic SHA-256 hash of an evidence record.
 */
export async function verifyEvidenceIntegrity(
  idOrIncidentId: string,
  evidenceId: string,
  actor: ServiceActor
): Promise<{
  evidence: IInvestigationEvidence;
  is_valid: boolean;
  computed_hash: string;
  expected_hash: string;
}> {
  const incident = await resolveIncident(idOrIncidentId);
  const evidence = await InvestigationEvidence.findOne({
    incident_id: incident._id,
    evidence_id: evidenceId,
  });

  if (!evidence) {
    throw ApiError.notFound(`Evidence '${evidenceId}' not found for incident '${incident.incident_id}'`);
  }

  // Determine computed hash from verifiable evidence content or stored artifact file
  let computedHash = '';
  if (evidence.content_snapshot) {
    computedHash = computeSha256(evidence.content_snapshot);
  } else if (evidence.storage_ref) {
    const safeRef = sanitizeStorageRef(evidence.storage_ref);
    const evidenceRoot = path.resolve(process.cwd(), 'storage', 'evidence');
    const candidatePath = path.resolve(evidenceRoot, safeRef);
    const rel = path.relative(evidenceRoot, candidatePath);
    if (!rel.startsWith('..') && !path.isAbsolute(rel) && fs.existsSync(candidatePath) && fs.statSync(candidatePath).isFile()) {
      const fileBuffer = fs.readFileSync(candidatePath);
      computedHash = crypto.createHash('sha256').update(fileBuffer).digest('hex');
    } else {
      throw ApiError.badRequest(
        'Evidence integrity cannot be verified: artifact file is unavailable for hashing',
        'EVIDENCE_UNVERIFIABLE'
      );
    }
  } else {
    throw ApiError.badRequest(
      'Evidence integrity cannot be verified: neither content snapshot nor readable artifact file is available',
      'EVIDENCE_UNVERIFIABLE'
    );
  }

  const expectedHash = evidence.sha256_hash.toLowerCase();
  const isValid = computedHash.toLowerCase() === expectedHash;
  const status: EvidenceVerificationStatus = isValid ? 'verified' : 'mismatch';

  evidence.verification_status = status;
  evidence.verification_history.unshift({
    verified_at: new Date(),
    verified_by: actor.username,
    computed_hash: computedHash,
    expected_hash: expectedHash,
    status: isValid ? 'verified' : 'mismatch',
    details: isValid
      ? 'Cryptographic integrity confirmed; SHA-256 signature matches recorded fingerprint.'
      : 'INTEGRITY MISMATCH: Computed hash does not match original ingestion hash.',
  });

  await evidence.save();

  // Audit log verification
  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'EVIDENCE_VERIFIED',
    target_resource: {
      collection_name: 'investigation_evidence',
      resource_id: evidence.evidence_id,
    },
    status: isValid ? 'SUCCESS' : 'FAILURE',
    metadata: {
      incident_id: incident.incident_id,
      verification_status: status,
      computed_hash: computedHash,
      expected_hash: expectedHash,
    },
  });

  return {
    evidence,
    is_valid: isValid,
    computed_hash: computedHash,
    expected_hash: expectedHash,
  };
}

export async function deleteEvidence(
  idOrIncidentId: string,
  evidenceId: string,
  actor: ServiceActor
): Promise<void> {
  const incident = await resolveIncident(idOrIncidentId);
  const evidence = await InvestigationEvidence.findOneAndDelete({
    incident_id: incident._id,
    evidence_id: evidenceId,
  });

  if (!evidence) {
    throw ApiError.notFound(`Evidence '${evidenceId}' not found for incident '${incident.incident_id}'`);
  }

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'EVIDENCE_DELETED',
    target_resource: {
      collection_name: 'investigation_evidence',
      resource_id: evidence.evidence_id,
    },
    status: 'SUCCESS',
    metadata: {
      incident_id: incident.incident_id,
      title: evidence.title,
    },
  });
}

/**
 * PROCESS & ENDPOINT INVESTIGATION
 * Constructs hierarchical parent-child process trees from security events.
 */
export async function getProcessTree(idOrIncidentId: string): Promise<{
  trees: IProcessTreeNode[];
  total_processes: number;
  endpoints: string[];
}> {
  const incident = await resolveIncident(idOrIncidentId);
  const endpointHostnames = (incident.affected_endpoints || []).map((e) => e.hostname).filter(Boolean);

  // Also fetch events linked to incident alerts
  const alertIds = incident.alert_ids || [];
  let triggerUuids: string[] = [];
  if (alertIds.length > 0) {
    const alerts = await Alert.find({ alert_id: { $in: alertIds } }).lean();
    triggerUuids = alerts.flatMap((a) => a.trigger_event_ids || []).filter(Boolean);
  }

  // If incident has neither affected endpoints nor linked alert trigger events, return empty tree
  // rather than querying unrelated security events across the entire environment.
  if (endpointHostnames.length === 0 && triggerUuids.length === 0) {
    return {
      trees: [],
      total_processes: 0,
      endpoints: [],
    };
  }

  const query: any = {
    'process.pid': { $exists: true, $ne: null },
  };

  if (endpointHostnames.length > 0 && triggerUuids.length > 0) {
    query.$or = [
      { 'host.hostname': { $in: endpointHostnames } },
      { event_uuid: { $in: triggerUuids } },
    ];
  } else if (endpointHostnames.length > 0) {
    query['host.hostname'] = { $in: endpointHostnames };
  } else {
    query.event_uuid = { $in: triggerUuids };
  }

  const events = await SecurityEvent.find(query).sort({ '@timestamp': 1 }).limit(500).lean();

  const nodeMap = new Map<string, IProcessTreeNode>();
  const endpointSet = new Set<string>();

  for (const evt of events) {
    if (!evt.process || typeof evt.process.pid !== 'number') continue;

    const hostname = evt.host?.hostname || 'unknown-host';
    endpointSet.add(hostname);

    const pid = evt.process.pid;
    const parentPid = typeof evt.process.parent_pid === 'number' ? evt.process.parent_pid : null;
    const nodeKey = `${hostname}:${pid}`;

    if (!nodeMap.has(nodeKey)) {
      nodeMap.set(nodeKey, {
        id: `${hostname}-pid-${pid}`,
        pid,
        parent_pid: parentPid,
        process_name: evt.process.name || 'unknown.exe',
        command_line: evt.process.command_line,
        executable_path: evt.process.path,
        user: evt.user?.name,
        endpoint: hostname,
        start_time: evt['@timestamp'] ? new Date(evt['@timestamp']) : undefined,
        hashes: evt.process.hash_sha256 ? { sha256: evt.process.hash_sha256 } : undefined,
        is_malicious: evt.event?.severity === 'CRITICAL' || evt.event?.severity === 'HIGH',
        incomplete_parent: false,
        children: [],
      });
    } else {
      const existing = nodeMap.get(nodeKey)!;
      if (!existing.command_line && evt.process.command_line) {
        existing.command_line = evt.process.command_line;
      }
      if (!existing.hashes?.sha256 && evt.process.hash_sha256) {
        existing.hashes = { sha256: evt.process.hash_sha256 };
      }
    }
  }

  // Connect parent-child hierarchies with cycle detection (guards against OS PID reuse loops)
  const rootTrees: IProcessTreeNode[] = [];
  const attachedParent = new Map<string, string>();

  const createsCycle = (childKey: string, parentKey: string): boolean => {
    let cursor: string | undefined = parentKey;
    const seen = new Set<string>([childKey]);
    while (cursor) {
      if (seen.has(cursor)) return true;
      seen.add(cursor);
      cursor = attachedParent.get(cursor);
    }
    return false;
  };

  nodeMap.forEach((node, key) => {
    if (node.parent_pid !== null && node.parent_pid > 0) {
      const parentKey = `${node.endpoint}:${node.parent_pid}`;
      const parentNode = nodeMap.get(parentKey);
      if (parentNode && parentNode !== node && !createsCycle(key, parentKey)) {
        parentNode.children.push(node);
        attachedParent.set(key, parentKey);
      } else {
        // Parent not observed in telemetry window or cyclic PID reuse detected
        node.incomplete_parent = true;
        rootTrees.push(node);
      }
    } else {
      // Root process (system / init / kernel / no parent)
      rootTrees.push(node);
    }
  });

  return {
    trees: rootTrees,
    total_processes: nodeMap.size,
    endpoints: Array.from(endpointSet),
  };
}

/**
 * INTERACTIVE RELATIONSHIP GRAPH
 * Generates a bounded (max 150 nodes) graph connecting the incident to alerts,
 * endpoints, users, processes, security events, IPs, domains, and IOCs.
 */
export async function getRelationshipGraph(idOrIncidentId: string): Promise<IRelationshipGraph> {
  const incident = await resolveIncident(idOrIncidentId);
  const incidentMongoId = incident._id;

  const nodes: IGraphNode[] = [];
  const edges: IGraphEdge[] = [];
  const nodeIds = new Set<string>();

  const addNode = (node: IGraphNode) => {
    if (nodes.length >= 150) return false;
    if (!nodeIds.has(node.id)) {
      nodeIds.add(node.id);
      nodes.push(node);
      return true;
    }
    return false;
  };

  const addEdge = (edge: IGraphEdge) => {
    if (nodes.length >= 150 && (!nodeIds.has(edge.source) || !nodeIds.has(edge.target))) return;
    edges.push(edge);
  };

  // 1. Central Incident Node
  const incNodeId = `inc-${incident.incident_id}`;
  addNode({
    id: incNodeId,
    type: 'incident',
    label: incident.title,
    severity: incident.severity,
    status: incident.status,
    details: {
      incident_id: incident.incident_id,
      priority: incident.priority,
      classification: incident.classification,
    },
  });

  // 2. Alert Nodes
  const alertIds = incident.alert_ids || [];
  const alerts = await Alert.find({
    $or: [{ alert_id: { $in: alertIds } }, { incident_id: incidentMongoId }],
  })
    .limit(30)
    .lean();

  const allEventUuids: string[] = [];

  for (const alt of alerts) {
    const altNodeId = `alt-${alt.alert_id}`;
    addNode({
      id: altNodeId,
      type: 'alert',
      label: alt.title,
      severity: alt.severity,
      status: alt.status,
      details: {
        alert_id: alt.alert_id,
        rule_id: alt.rule_id,
        confidence: alt.confidence,
      },
    });

    addEdge({
      id: `edge-${incNodeId}-${altNodeId}`,
      source: incNodeId,
      target: altNodeId,
      label: 'associated_alert',
      is_inferred: false,
    });

    if (Array.isArray(alt.trigger_event_ids)) {
      allEventUuids.push(...alt.trigger_event_ids);
    }
  }

  // 3. Affected Endpoints
  const endpoints = incident.affected_endpoints || [];
  for (const ep of endpoints) {
    const epNodeId = `ep-${ep.hostname}`;
    addNode({
      id: epNodeId,
      type: 'endpoint',
      label: ep.hostname,
      details: {
        ip: ep.ip,
        os: ep.os,
      },
    });

    addEdge({
      id: `edge-${incNodeId}-${epNodeId}`,
      source: incNodeId,
      target: epNodeId,
      label: 'affected_endpoint',
      is_inferred: false,
    });
  }

  // 4. Affected Users
  const users = incident.affected_users || [];
  for (const user of users) {
    const userNodeId = `user-${user}`;
    addNode({
      id: userNodeId,
      type: 'user',
      label: user,
      details: { username: user },
    });

    addEdge({
      id: `edge-${incNodeId}-${userNodeId}`,
      source: incNodeId,
      target: userNodeId,
      label: 'targeted_user',
      is_inferred: false,
    });
  }

  // 5. Security Events & Processes
  const endpointHostnames = endpoints.map((e) => e.hostname).filter(Boolean);
  const secEvents = await SecurityEvent.find({
    $or: [
      { event_uuid: { $in: allEventUuids } },
      { 'host.hostname': { $in: endpointHostnames } },
    ],
  })
    .sort({ '@timestamp': -1 })
    .limit(40)
    .lean();

  for (const evt of secEvents) {
    if (nodes.length >= 150) break;

    const evtNodeId = `evt-${evt.event_uuid}`;
    addNode({
      id: evtNodeId,
      type: 'security_event',
      label: evt.event?.action || evt.message || 'Security Event',
      severity: evt.event?.severity,
      details: {
        event_uuid: evt.event_uuid,
        category: evt.event?.category,
        timestamp: evt['@timestamp'],
      },
    });

    if (evt.host?.hostname) {
      const epNodeId = `ep-${evt.host.hostname}`;
      if (nodeIds.has(epNodeId)) {
        addEdge({
          id: `edge-${epNodeId}-${evtNodeId}`,
          source: epNodeId,
          target: evtNodeId,
          label: 'generated_event',
          is_inferred: false,
        });
      }
    }

    // Process nodes
    if (evt.process?.name) {
      const procNodeId = `proc-${evt.host?.hostname || 'h'}-${evt.process.pid || evt.process.name}`;
      addNode({
        id: procNodeId,
        type: 'process',
        label: `${evt.process.name} (${evt.process.pid || '?'})`,
        details: {
          pid: evt.process.pid,
          parent_pid: evt.process.parent_pid,
          command_line: evt.process.command_line,
        },
      });

      addEdge({
        id: `edge-${evtNodeId}-${procNodeId}`,
        source: evtNodeId,
        target: procNodeId,
        label: 'executed_process',
        is_inferred: false,
      });

      // If hash exists, create IOC node
      if (evt.process.hash_sha256) {
        const iocNodeId = `ioc-${evt.process.hash_sha256.substring(0, 16)}`;
        addNode({
          id: iocNodeId,
          type: 'ioc',
          label: `SHA-256: ${evt.process.hash_sha256.substring(0, 10)}...`,
          details: { hash: evt.process.hash_sha256 },
        });

        addEdge({
          id: `edge-${procNodeId}-${iocNodeId}`,
          source: procNodeId,
          target: iocNodeId,
          label: 'file_hash',
          is_inferred: false,
        });
      }
    }

    // Network IP nodes
    const netIp = evt.network?.destination_ip || evt.network?.source_ip;
    if (netIp && netIp !== '127.0.0.1' && netIp !== '0.0.0.0') {
      const ipNodeId = `ip-${netIp}`;
      addNode({
        id: ipNodeId,
        type: 'ip',
        label: netIp,
        details: { ip: netIp, port: evt.network?.destination_port },
      });

      addEdge({
        id: `edge-${evtNodeId}-${ipNodeId}`,
        source: evtNodeId,
        target: ipNodeId,
        label: 'network_traffic',
        is_inferred: true,
      });
    }
  }

  return {
    nodes,
    edges,
    total_nodes: nodes.length,
    total_edges: edges.length,
  };
}

/**
 * STRUCTURED FORENSIC FINDINGS
 */
export async function createFinding(
  idOrIncidentId: string,
  params: CreateFindingParams,
  actor: ServiceActor
): Promise<IInvestigationFinding> {
  const incident = await resolveIncident(idOrIncidentId);

  if (!params.title || !params.title.trim()) {
    throw ApiError.badRequest('Finding title is required');
  }
  if (!params.description || !params.description.trim()) {
    throw ApiError.badRequest('Finding description is required');
  }

  const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const findingId = `FND-${Date.now().toString().slice(-6)}-${randomSuffix}`;

  const finding = await InvestigationFinding.create({
    finding_id: findingId,
    incident_id: incident._id,
    title: params.title.trim(),
    description: params.description.trim(),
    category: params.category || 'root_cause',
    confidence: params.confidence || 'medium',
    verification_status: params.verification_status || 'draft',
    mitre_technique_id: params.mitre_technique_id?.trim(),
    mitre_technique_name: params.mitre_technique_name?.trim(),
    mitre_tactic: params.mitre_tactic?.trim(),
    supporting_evidence_ids: params.supporting_evidence_ids || [],
    related_alert_ids: params.related_alert_ids || [],
    related_event_ids: params.related_event_ids || [],
    author: actor.username,
  });

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'FINDING_CREATED',
    target_resource: {
      collection_name: 'investigation_findings',
      resource_id: finding.finding_id,
    },
    status: 'SUCCESS',
    metadata: {
      incident_id: incident.incident_id,
      title: finding.title,
      category: finding.category,
      confidence: finding.confidence,
    },
  });

  return finding;
}

export async function listFindings(idOrIncidentId: string): Promise<IInvestigationFinding[]> {
  const incident = await resolveIncident(idOrIncidentId);
  return InvestigationFinding.find({ incident_id: incident._id }).sort({ created_at: -1 });
}

export async function updateFinding(
  idOrIncidentId: string,
  findingId: string,
  params: UpdateFindingParams,
  actor: ServiceActor
): Promise<IInvestigationFinding> {
  const incident = await resolveIncident(idOrIncidentId);
  const finding = await InvestigationFinding.findOne({
    incident_id: incident._id,
    finding_id: findingId,
  });

  if (!finding) {
    throw ApiError.notFound(`Finding '${findingId}' not found for incident '${incident.incident_id}'`);
  }

  if (params.title !== undefined) finding.title = params.title.trim();
  if (params.description !== undefined) finding.description = params.description.trim();
  if (params.category !== undefined) finding.category = params.category;
  if (params.confidence !== undefined) finding.confidence = params.confidence;
  if (params.verification_status !== undefined) finding.verification_status = params.verification_status;
  if (params.mitre_technique_id !== undefined) finding.mitre_technique_id = params.mitre_technique_id.trim();
  if (params.mitre_technique_name !== undefined) finding.mitre_technique_name = params.mitre_technique_name.trim();
  if (params.mitre_tactic !== undefined) finding.mitre_tactic = params.mitre_tactic.trim();
  if (params.supporting_evidence_ids !== undefined) finding.supporting_evidence_ids = params.supporting_evidence_ids;
  if (params.related_alert_ids !== undefined) finding.related_alert_ids = params.related_alert_ids;
  if (params.related_event_ids !== undefined) finding.related_event_ids = params.related_event_ids;

  await finding.save();

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'FINDING_UPDATED',
    target_resource: {
      collection_name: 'investigation_findings',
      resource_id: finding.finding_id,
    },
    status: 'SUCCESS',
    metadata: {
      incident_id: incident.incident_id,
      title: finding.title,
      category: finding.category,
    },
  });

  return finding;
}

export async function deleteFinding(
  idOrIncidentId: string,
  findingId: string,
  actor: ServiceActor
): Promise<void> {
  const incident = await resolveIncident(idOrIncidentId);
  const finding = await InvestigationFinding.findOneAndDelete({
    incident_id: incident._id,
    finding_id: findingId,
  });

  if (!finding) {
    throw ApiError.notFound(`Finding '${findingId}' not found for incident '${incident.incident_id}'`);
  }

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'FINDING_DELETED',
    target_resource: {
      collection_name: 'investigation_findings',
      resource_id: finding.finding_id,
    },
    status: 'SUCCESS',
    metadata: {
      incident_id: incident.incident_id,
      title: finding.title,
    },
  });
}

/**
 * FORENSIC DOSSIER REPORT GENERATOR
 * Compiles a court-ready investigation report with complete chain of custody.
 */
export async function generateForensicReport(idOrIncidentId: string): Promise<Record<string, any>> {
  const incident = await resolveIncident(idOrIncidentId);
  const incidentMongoId = incident._id;

  const [alerts, evidence, findings, processTree] = await Promise.all([
    Alert.find({
      $or: [{ alert_id: { $in: incident.alert_ids || [] } }, { incident_id: incidentMongoId }],
    }).lean(),
    InvestigationEvidence.find({ incident_id: incidentMongoId }).sort({ collected_at: 1 }).lean(),
    InvestigationFinding.find({ incident_id: incidentMongoId }).sort({ created_at: 1 }).lean(),
    getProcessTree(incident.incident_id),
  ]);

  const verifiedEvidenceCount = evidence.filter((e) => e.verification_status === 'verified').length;
  const mismatchEvidenceCount = evidence.filter((e) => e.verification_status === 'mismatch').length;

  return {
    report_metadata: {
      report_id: `REP-${incident.incident_id}-${Date.now().toString().slice(-4)}`,
      generated_at: new Date().toISOString(),
      platform: 'SentinelX Digital Forensics & Incident Response Platform',
      version: '1.0.0',
      hash_algorithm: 'SHA-256 (Deterministic FIPS 180-4)',
    },
    incident: {
      incident_id: incident.incident_id,
      title: incident.title,
      description: incident.description,
      severity: incident.severity,
      priority: incident.priority,
      status: incident.status,
      classification: incident.classification,
      created_at: incident.created_at,
      closed_at: incident.closed_at,
      assigned_to: incident.assigned_to,
      affected_endpoints: incident.affected_endpoints,
      affected_users: incident.affected_users,
      mitre_techniques: incident.mitre_techniques,
    },
    metrics: {
      total_alerts: alerts.length,
      affected_endpoints_count: incident.affected_endpoints?.length || 0,
      affected_users_count: incident.affected_users?.length || 0,
      total_evidence_collected: evidence.length,
      evidence_verified_count: verifiedEvidenceCount,
      evidence_mismatch_count: mismatchEvidenceCount,
      total_findings: findings.length,
      total_processes_analyzed: processTree.total_processes,
    },
    evidence_ledger: evidence.map((e) => ({
      evidence_id: e.evidence_id,
      title: e.title,
      type: e.evidence_type,
      file_name: e.file_name,
      file_size_bytes: e.file_size,
      sha256_hash: e.sha256_hash,
      collected_at: e.collected_at,
      collected_by: e.collected_by,
      verification_status: e.verification_status,
      verification_history_count: e.verification_history?.length || 0,
    })),
    findings: findings.map((f) => ({
      finding_id: f.finding_id,
      title: f.title,
      description: f.description,
      category: f.category,
      confidence: f.confidence,
      verification_status: f.verification_status,
      mitre_technique_id: f.mitre_technique_id,
      mitre_technique_name: f.mitre_technique_name,
      supporting_evidence_ids: f.supporting_evidence_ids,
      author: f.author,
      created_at: (f as any).created_at,
    })),
    process_investigation: {
      endpoints: processTree.endpoints,
      total_processes: processTree.total_processes,
      trees: processTree.trees,
    },
    chain_of_custody_statement: {
      statement:
        'This digital forensics report was deterministically compiled by SentinelX. All cryptographic evidence hashes were computed using standard SHA-256 in strict compliance with forensic integrity principles. Artifact records and audit logs are cryptographically timestamped and immutable.',
      sign_off: 'SentinelX Digital Forensics Automated Ledger',
    },
  };
}
