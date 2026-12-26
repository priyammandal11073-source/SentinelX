import { z } from 'zod';
import { Types } from 'mongoose';
import { SecurityEvent, ISecurityEvent, EventCategory, EventSeverity, HostOS } from '../models/SecurityEvent.js';
import { Agent, IAgent } from '../models/Agent.js';
import { IEndpoint } from '../models/Endpoint.js';
import { ApiError } from '../utils/errors.js';
import { recordAudit } from './auditService.js';
import { env } from '../config/env.js';
import { enrichEventsBatchWithThreatIntel } from './threatIntelService.js';
import { getDecryptedSetting } from './adminService.js';

// Raw agent ingestion event schema
const RawEventItemSchema = z.object({
  event_uuid: z.string().uuid().or(z.string().min(10)),
  source_record_id: z.number().int().nonnegative(),
  source_provider: z.string().optional(),
  channel: z.string().optional(),
  event_id: z.number().int().optional(),
  timestamp: z.string().or(z.date()).optional(),
  '@timestamp': z.string().or(z.date()).optional(),
  raw_data: z.record(z.string(), z.any()).optional(),

  // Optional full Common Event Schema 1.0.0 fields
  schema_version: z.literal('1.0.0').optional(),
  agent_id: z.string().optional(),
  endpoint_id: z.string().optional(),
  event: z
    .object({
      code: z.number(),
      action: z.string(),
      category: z.enum(['authentication', 'process', 'network', 'privilege', 'system', 'file']),
      severity: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL']),
      provider: z.string(),
      channel: z.string(),
    })
    .optional(),
  host: z
    .object({
      hostname: z.string(),
      ip: z.string(),
      os: z.enum(['windows', 'linux']),
      os_version: z.string().optional(),
    })
    .optional(),
  user: z
    .object({
      name: z.string().optional(),
      domain: z.string().optional(),
      id: z.string().optional(),
      logon_type: z.number().optional(),
    })
    .optional(),
  process: z
    .object({
      name: z.string().optional(),
      path: z.string().optional(),
      command_line: z.string().optional(),
      pid: z.number().optional(),
      parent_name: z.string().optional(),
      parent_pid: z.number().optional(),
      hash_sha256: z.string().optional(),
    })
    .optional(),
  network: z
    .object({
      source_ip: z.string().optional(),
      source_port: z.number().optional(),
      destination_ip: z.string().optional(),
      destination_port: z.number().optional(),
      protocol: z.string().optional(),
    })
    .optional(),
  message: z.string().optional(),
  source_data: z.record(z.string(), z.any()).optional(),
  raw: z.record(z.string(), z.any()).optional(),
});

export const BatchIngestPayloadSchema = z.object({
  batch_id: z.string().min(1, 'batch_id is required'),
  agent_id: z.string().optional(),
  sent_at: z.string().optional(),
  events: z
    .array(RawEventItemSchema)
    .min(1, 'Batch must contain at least 1 event')
    .max(2000, 'Batch size exceeded. Maximum allowed events per batch is 2000'),
});

export type BatchIngestPayload = z.infer<typeof BatchIngestPayloadSchema>;

/**
 * Maps Windows/Linux Event IDs and raw properties into normalized CES v1.0.0 taxonomy.
 */
function normalizeToCES(
  rawItem: z.infer<typeof RawEventItemSchema>,
  agent: IAgent,
  endpoint: IEndpoint,
  batchId: string,
  ingestedAt: Date
): Record<string, unknown> {
  const os: HostOS = endpoint.os_family === 'windows' ? 'windows' : 'linux';

  // 1. Resolve Timestamp
  let eventTime = new Date();
  if (rawItem['@timestamp']) {
    eventTime = new Date(rawItem['@timestamp']);
  } else if (rawItem.timestamp) {
    eventTime = new Date(rawItem.timestamp);
  }
  if (isNaN(eventTime.getTime())) {
    eventTime = new Date();
  }

  // 2. Resolve Event taxonomy
  const eventCode = rawItem.event?.code ?? rawItem.event_id ?? 0;
  const provider =
    rawItem.event?.provider ??
    rawItem.source_provider ??
    (os === 'windows' ? 'Microsoft-Windows-Security-Auditing' : 'auditd');
  const channel = rawItem.event?.channel ?? rawItem.channel ?? (os === 'windows' ? 'Security' : 'syslog');

  let action = rawItem.event?.action || 'unknown-activity';
  let category: EventCategory = rawItem.event?.category || 'system';
  let severity: EventSeverity = rawItem.event?.severity || 'INFORMATIONAL';

  // Windows Event ID Taxonomy Normalization
  if (!rawItem.event) {
    switch (eventCode) {
      case 4624:
        action = 'logon-success';
        category = 'authentication';
        severity = 'INFORMATIONAL';
        break;
      case 4625:
        action = 'logon-failed';
        category = 'authentication';
        severity = 'MEDIUM';
        break;
      case 4688:
        action = 'process-created';
        category = 'process';
        severity = 'LOW';
        break;
      case 4689:
        action = 'process-terminated';
        category = 'process';
        severity = 'INFORMATIONAL';
        break;
      case 4672:
        action = 'special-privileges-assigned';
        category = 'privilege';
        severity = 'MEDIUM';
        break;
      case 7045:
        action = 'service-installed';
        category = 'system';
        severity = 'HIGH';
        break;
      default:
        action = `event-code-${eventCode}`;
        category = 'system';
        severity = 'INFORMATIONAL';
        break;
    }
  }

  // 3. User normalization
  const rawData = rawItem.raw_data || rawItem.raw || {};
  const user = rawItem.user || {
    name: (rawData.TargetUserName as string) || (rawData.User as string) || undefined,
    domain: (rawData.TargetDomainName as string) || undefined,
    logon_type: rawData.LogonType ? Number(rawData.LogonType) : undefined,
  };

  // 4. Process normalization
  const process = rawItem.process || {
    name: (rawData.ProcessName as string) || (rawData.NewProcessName as string) || undefined,
    path: (rawData.NewProcessName as string) || (rawData.ProcessPath as string) || undefined,
    command_line: (rawData.CommandLine as string) || undefined,
    pid: rawData.ProcessId ? Number(rawData.ProcessId) : undefined,
    parent_name: (rawData.ParentProcessName as string) || undefined,
    parent_pid: rawData.ParentProcessId ? Number(rawData.ParentProcessId) : undefined,
  };

  // 5. Network normalization
  const network = rawItem.network || {
    source_ip: (rawData.IpAddress as string) || undefined,
    source_port: rawData.IpPort ? Number(rawData.IpPort) : undefined,
    destination_ip: (rawData.DestinationIp as string) || undefined,
    destination_port: rawData.DestinationPort ? Number(rawData.DestinationPort) : undefined,
    protocol: (rawData.Protocol as string) || undefined,
  };

  // 6. Descriptive Message
  const message =
    rawItem.message ||
    `${action.toUpperCase()}: Event ID ${eventCode} recorded on ${endpoint.hostname} by user ${user.name || 'SYSTEM'}`;

  // 7. Sanitized Source Data & Raw Payload
  const rawPayload = rawItem.raw || rawItem.raw_data || {};

  return {
    event_uuid: rawItem.event_uuid,
    schema_version: '1.0.0',
    agent_id: agent._id,
    endpoint_id: endpoint._id,
    source_record_id: rawItem.source_record_id,
    '@timestamp': eventTime,
    ingested_at: ingestedAt,
    event: {
      code: eventCode,
      action,
      category,
      severity,
      provider,
      channel,
    },
    host: {
      hostname: endpoint.hostname,
      ip: endpoint.network_interfaces?.[0]?.ipv4?.[0] || '127.0.0.1',
      os,
      os_version: endpoint.os_details?.platform,
    },
    user,
    process,
    network,
    message,
    source_data: rawItem.source_data || rawPayload,
    raw: rawPayload,
    metadata: {
      batch_id: batchId,
      agent_version: agent.version,
      normalized_by: 'sentinelx-ingestion-v1.0.0',
      schema_error: false,
    },
  };
}

export interface IngestionResult {
  batch_id: string;
  status: 'ACCEPTED';
  accepted_count: number;
  duplicate_count: number;
  rejected_count: number;
  processing_time_ms: number;
}

/**
 * Ingests a batch of telemetry events:
 * 1. Validates batch size ceiling (100 events).
 * 2. Validates identity adherence to authenticated agent & endpoint.
 * 3. Normalizes telemetry to Common Event Schema v1.0.0.
 * 4. Executes unordered bulk insert (`ordered: false`).
 * 5. Handles Mongo duplicate key code 11000 gracefully, extracting duplicate counts.
 * 6. Updates agent health telemetry.
 */
export async function ingestEventBatch(
  payload: BatchIngestPayload,
  agent: IAgent,
  endpoint: IEndpoint
): Promise<IngestionResult> {
  const startTime = Date.now();
  const ingestedAt = new Date();

  // Validate agent identity if explicitly specified in payload
  if (payload.agent_id && payload.agent_id !== agent.agent_id) {
    throw ApiError.badRequest(
      `Payload agent_id (${payload.agent_id}) does not match authenticated agent (${agent.agent_id})`,
      'INVALID_BATCH_PAYLOAD'
    );
  }

  const validDocs: Record<string, unknown>[] = [];
  let rejectedCount = 0;

  for (const rawItem of payload.events) {
    try {
      // Validate identity if specified in event
      if (rawItem.agent_id && rawItem.agent_id !== agent.agent_id) {
        rejectedCount += 1;
        continue;
      }

      const normalized = normalizeToCES(rawItem, agent, endpoint, payload.batch_id, ingestedAt);
      validDocs.push(normalized);
    } catch (err) {
      rejectedCount += 1;
    }
  }

  // Bulk, deduplicated threat-intelligence enrichment across the entire batch (non-blocking)
  if (validDocs.length > 0) {
    try {
      await enrichEventsBatchWithThreatIntel(validDocs);
    } catch {
      // Non-blocking enrichment: never drop ingested events on TI lookup failure
    }
  }

  let duplicateCount = 0;
  let acceptedCount = 0;
  const failedIndices = new Set<number>();

  if (validDocs.length > 0) {
    try {
      // Unordered bulk insertion: writes all non-duplicate records
      const insertResult = await SecurityEvent.collection.insertMany(validDocs as any[], {
        ordered: false,
      });
      acceptedCount = insertResult.insertedCount;
    } catch (err: any) {
      // Check for MongoDB bulk write duplicate key errors (code 11000)
      if (err.name === 'MongoBulkWriteError' || err.code === 11000 || err.writeErrors) {
        const writeErrors = err.writeErrors || [];
        for (const we of writeErrors) {
          if (typeof we?.index === 'number') {
            failedIndices.add(we.index);
          }
        }
        const duplicateErrors = writeErrors.filter((e: any) => e.code === 11000);
        duplicateCount = duplicateErrors.length;
        // Non-duplicate errors count as rejected
        const nonDuplicateErrors = writeErrors.length - duplicateCount;
        rejectedCount += nonDuplicateErrors;

        // In Mongo bulk insert with ordered:false, insertedCount reports successfully written docs
        acceptedCount = err.result?.nInserted ?? validDocs.length - writeErrors.length;
      } else {
        // Unexpected database error
        console.error('[IngestionService] Unexpected database error during event bulk insert:', err);
        throw ApiError.internal('Database failure occurred while persisting events', 'DATABASE_UNAVAILABLE');
      }
    }
  }

  // Only newly inserted (non-duplicate, non-errored) events should be forwarded to Detection
  const insertedDocs = failedIndices.size > 0
    ? validDocs.filter((_, idx) => !failedIndices.has(idx))
    : validDocs;

  // Atomically update agent health telemetry to avoid lost updates under concurrent batches
  await Agent.updateOne(
    { _id: agent._id },
    {
      $inc: {
        'health.total_events_sent': acceptedCount,
        'health.total_batches_sent': 1,
      },
      $set: {
        'health.last_batch_time': ingestedAt,
      },
    }
  );
  agent.health.total_events_sent = (agent.health.total_events_sent || 0) + acceptedCount;
  agent.health.total_batches_sent = (agent.health.total_batches_sent || 0) + 1;
  agent.health.last_batch_time = ingestedAt;

  const processingTimeMs = Date.now() - startTime;

  // Asynchronous non-blocking dispatch to Python Detection Engine with timeout & error logging
  if (acceptedCount > 0 && insertedDocs.length > 0 && env.DETECTION_SERVICE_URL) {
    try {
      const configuredKey = await getDecryptedSetting('detection_api_key').catch(() => null);
      const isSeedPlaceholder = configuredKey === 'sk_live_sentinelx_detection_internal_key';
      const serviceKey =
        typeof configuredKey === 'string' && configuredKey.trim().length > 0 && !isSeedPlaceholder
          ? configuredKey.trim()
          : env.INTERNAL_SERVICE_KEY;
      const detectEndpoint = `${env.DETECTION_SERVICE_URL.replace(/\/$/, '')}/internal/detect/batch`;
      fetch(detectEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Service-Key': serviceKey,
        },
        body: JSON.stringify({
          batch_id: payload.batch_id,
          event_count: insertedDocs.length,
          events: insertedDocs,
        }),
        signal: AbortSignal.timeout(10_000),
      })
        .then((res) => {
          if (!res.ok) {
            console.warn(
              `[IngestionService] Detection engine rejected batch ${payload.batch_id} with HTTP ${res.status}`
            );
          }
        })
        .catch((dispatchErr: any) => {
          console.warn(
            `[IngestionService] Detection dispatch failed for batch ${payload.batch_id}: ${dispatchErr?.message || dispatchErr}`
          );
        });
    } catch (dispatchSetupErr: any) {
      console.warn(
        `[IngestionService] Detection dispatch setup failed for batch ${payload.batch_id}: ${dispatchSetupErr?.message || dispatchSetupErr}`
      );
    }
  }

  // Record audit log
  await recordAudit({
    actor: {
      username: `agent:${agent.agent_id}`,
      ip_address: endpoint.network_interfaces?.[0]?.ipv4?.[0] || '127.0.0.1',
    },
    action: 'EVENTS_INGESTED',
    target_resource: {
      collection_name: 'security_events',
      resource_id: payload.batch_id,
    },
    status: 'SUCCESS',
    metadata: {
      batch_id: payload.batch_id,
      agent_id: agent.agent_id,
      endpoint_id: endpoint.endpoint_id,
      accepted_count: acceptedCount,
      duplicate_count: duplicateCount,
      rejected_count: rejectedCount,
      processing_time_ms: processingTimeMs,
    },
  });

  return {
    batch_id: payload.batch_id,
    status: 'ACCEPTED',
    accepted_count: acceptedCount,
    duplicate_count: duplicateCount,
    rejected_count: rejectedCount,
    processing_time_ms: processingTimeMs,
  };
}

/**
 * Queries security events for analyst exploration.
 */
export async function querySecurityEvents(filter: {
  hostname?: string;
  event_code?: number;
  user_name?: string;
  severity?: EventSeverity;
  limit?: number;
}) {
  const query: Record<string, any> = {};

  if (filter.hostname && typeof filter.hostname === 'string') {
    query['host.hostname'] = filter.hostname.trim();
  }
  if (filter.event_code && typeof filter.event_code === 'number' && !isNaN(filter.event_code)) {
    query['event.code'] = filter.event_code;
  }
  if (filter.user_name && typeof filter.user_name === 'string') {
    query['user.name'] = filter.user_name.trim();
  }
  if (filter.severity && typeof filter.severity === 'string') {
    query['event.severity'] = filter.severity;
  }

  const safeLimit = Math.min(200, Math.max(1, Number(filter.limit) || 50));

  return SecurityEvent.find(query)
    .sort({ '@timestamp': -1 })
    .limit(safeLimit);
}

