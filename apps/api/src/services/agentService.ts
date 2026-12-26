import { Types } from 'mongoose';
import { Agent, IAgent, AgentStatus } from '../models/Agent.js';
import { Endpoint, IEndpoint, OSFamily } from '../models/Endpoint.js';
import { LogSource } from '../models/LogSource.js';
import { EnrollmentToken } from '../models/EnrollmentToken.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import { Alert } from '../models/Alert.js';
import {
  generateEnrollmentToken,
  generateAgentApiKey,
  generateAgentId,
  hashToken,
} from '../utils/token.js';
import { ApiError } from '../utils/errors.js';
import { escapeRegex } from '../utils/regex.js';
import { recordAudit } from './auditService.js';
import { broadcastEndpointStatus, broadcastEndpointTelemetry } from './socketService.js';
import { getSettingNumber } from './settingsRuntimeService.js';

export interface CreateEnrollmentTokenParams {
  userId: string | Types.ObjectId;
  username: string;
  description?: string;
  expiresInHours?: number;
  ipAddress?: string;
}

export interface RegisterAgentInput {
  enrollment_token: string;
  hostname: string;
  os_family: OSFamily;
  os_details: {
    platform: string;
    release: string;
    build?: string;
    arch: 'x64' | 'arm64' | 'x86';
  };
  network_interfaces?: Array<{
    interface_name: string;
    mac_address: string;
    ipv4: string[];
    ipv6?: string[];
  }>;
  agent_version?: string;
}

export interface AgentHeartbeatInput {
  cpu_usage_pct?: number;
  ram_usage_mb?: number;
  spool_queue_depth?: number;
  total_events_sent?: number;
  timestamp?: string;
}

/**
 * Creates an administrator-issued, single-use agent enrollment token.
 * Stores only the SHA-256 hash. Returns plaintext token once.
 */
export async function createEnrollmentToken(params: CreateEnrollmentTokenParams) {
  const rawToken = generateEnrollmentToken();
  const tokenHash = hashToken(rawToken);
  const expiresInHours = params.expiresInHours ?? 24;
  const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);

  const tokenDoc = new EnrollmentToken({
    token_hash: tokenHash,
    token_prefix: 'set_',
    created_by: new Types.ObjectId(params.userId),
    description: params.description || '',
    expires_at: expiresAt,
    is_used: false,
  });

  await tokenDoc.save();

  await recordAudit({
    actor: {
      user_id: params.userId,
      username: params.username,
      ip_address: params.ipAddress || '127.0.0.1',
    },
    action: 'ENROLLMENT_TOKEN_CREATED',
    target_resource: {
      collection_name: 'enrollment_tokens',
      resource_id: tokenDoc._id.toString(),
    },
    status: 'SUCCESS',
    metadata: {
      token_prefix: 'set_',
      expires_at: expiresAt.toISOString(),
      description: params.description,
    },
  });

  return {
    token: rawToken,
    token_prefix: 'set_',
    expires_at: expiresAt.toISOString(),
    created_at: tokenDoc.created_at.toISOString(),
  };
}

/**
 * Validates enrollment token, provisions endpoint & agent, generates API key,
 * and configures default log sources.
 */
export async function registerAgent(
  input: RegisterAgentInput,
  context: { ipAddress: string; userAgent?: string }
) {
  const tokenHash = hashToken(input.enrollment_token);
  const now = new Date();

  // Atomically claim the enrollment token to guarantee single-use and prevent TOCTOU race conditions
  const tokenDoc = await EnrollmentToken.findOneAndUpdate(
    {
      token_hash: tokenHash,
      is_used: false,
      expires_at: { $gt: now },
    },
    {
      $set: {
        is_used: true,
        used_at: now,
      },
    },
    { new: true }
  );

  if (!tokenDoc) {
    await recordAudit({
      actor: {
        username: input.hostname || 'UNREGISTERED_AGENT',
        ip_address: context.ipAddress,
        user_agent: context.userAgent,
      },
      action: 'AGENT_REGISTRATION_FAILED',
      target_resource: {
        collection_name: 'agents',
        resource_id: 'pending',
      },
      status: 'FAILURE',
      metadata: {
        reason: 'TOKEN_INVALID_EXPIRED_OR_ALREADY_USED',
      },
    });

    throw ApiError.unauthorized(
      'Invalid, expired, or already used enrollment token',
      'ENROLLMENT_TOKEN_INVALID'
    );
  }

  // Provision or link Endpoint
  const sanitizedHost = input.hostname.trim();
  const endpointSlug = `ep_${input.os_family}_${sanitizedHost
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')}`;

  let endpoint = await Endpoint.findOne({ hostname: sanitizedHost });
  if (!endpoint) {
    endpoint = new Endpoint({
      endpoint_id: endpointSlug,
      hostname: sanitizedHost,
      os_family: input.os_family,
      os_details: input.os_details,
      network_interfaces: input.network_interfaces || [],
      environment: 'DEVELOPMENT',
      criticality: 'MEDIUM',
      first_seen_at: new Date(),
      last_seen_at: new Date(),
      is_isolated: false,
    });
  } else {
    endpoint.os_details = input.os_details;
    if (input.network_interfaces && input.network_interfaces.length > 0) {
      endpoint.network_interfaces = input.network_interfaces;
    }
    endpoint.last_seen_at = new Date();
  }

  // Provision Agent Credentials
  const agentId = generateAgentId();
  const plaintextApiKey = generateAgentApiKey();
  const apiKeyHash = hashToken(plaintextApiKey);

  const agent = new Agent({
    agent_id: agentId,
    endpoint_id: endpoint._id,
    version: input.agent_version || '1.0.0',
    status: 'ONLINE',
    auth: {
      api_key_hash: apiKeyHash,
      key_prefix: 'agk_live_',
      enrolled_at: new Date(),
      enrolled_by: tokenDoc.created_by,
    },
    health: {
      cpu_usage_pct: 0,
      ram_usage_mb: 0,
      spool_queue_depth: 0,
      total_events_sent: 0,
      total_batches_sent: 0,
      last_batch_time: null,
    },
    last_heartbeat_at: new Date(),
  });

  await agent.save();

  // Link agent to endpoint and save endpoint
  endpoint.active_agent_id = agent._id;
  await endpoint.save();

  // Provision Default LogSource
  const sourceId = `src_${input.os_family}_${agent.agent_id}`;
  const defaultProvider =
    input.os_family === 'windows' ? 'Microsoft-Windows-Security-Auditing' : 'auditd';
  const defaultChannel =
    input.os_family === 'windows' ? 'Security' : '/var/log/audit/audit.log';

  const logSource = new LogSource({
    source_id: sourceId,
    agent_id: agent._id,
    provider: defaultProvider,
    channel: defaultChannel,
    os_type: input.os_family === 'windows' ? 'windows' : 'linux',
    is_enabled: true,
    filter_rules: {
      included_event_ids: [4624, 4625, 4688, 4672, 7045],
      excluded_event_ids: [],
      max_batch_size: 50,
      flush_interval_sec: 5,
    },
  });
  await logSource.save();

  // Consume enrollment token (single-use)
  tokenDoc.used_by_agent_id = agent._id;
  tokenDoc.used_by_endpoint_id = endpoint._id;
  await tokenDoc.save();

  // Audit Log
  await recordAudit({
    actor: {
      user_id: tokenDoc.created_by,
      username: `agent:${agentId}`,
      ip_address: context.ipAddress,
      user_agent: context.userAgent,
    },
    action: 'AGENT_REGISTERED',
    target_resource: {
      collection_name: 'agents',
      resource_id: agent._id.toString(),
    },
    status: 'SUCCESS',
    metadata: {
      agent_id: agentId,
      endpoint_id: endpoint.endpoint_id,
      hostname: sanitizedHost,
      os_family: input.os_family,
    },
  });

  const heartbeatIntervalSec = await getSettingNumber('agent_heartbeat_interval_sec', 30, 10, 300);

  return {
    agent_id: agent.agent_id,
    agent_api_key: plaintextApiKey,
    heartbeat_interval_sec: heartbeatIntervalSec,
  };
}

export const HEARTBEAT_TIMEOUT_MS = 90_000; // 90 seconds default timeout

async function getHeartbeatTimeoutMs(): Promise<number> {
  const sec = await getSettingNumber('agent_heartbeat_timeout_sec', 90, 30, 600);
  return sec * 1000;
}

/**
 * Computes the real-time effective status of an agent based on administrative state,
 * heartbeat recency, and performance health metrics.
 */
export function computeAgentEffectiveStatus(
  agent: IAgent,
  isEndpointDisabled?: boolean,
  timeoutMs = HEARTBEAT_TIMEOUT_MS
): AgentStatus {
  if (agent.status === 'REVOKED') return 'REVOKED';
  if (isEndpointDisabled) return 'DISABLED';

  const elapsed = Date.now() - new Date(agent.last_heartbeat_at).getTime();
  if (elapsed > timeoutMs) return 'OFFLINE';

  if (agent.health.spool_queue_depth > 1000 || agent.health.cpu_usage_pct > 80) {
    return 'DEGRADED';
  }

  return 'ONLINE';
}

let staleSweeperInterval: NodeJS.Timeout | null = null;

/**
 * Evaluates active agents and updates any agents with expired heartbeats to OFFLINE.
 * Broadcasts status updates over Socket.IO.
 */
export async function sweepStaleAgents(): Promise<number> {
  const timeoutMs = await getHeartbeatTimeoutMs();
  const threshold = new Date(Date.now() - timeoutMs);
  const staleAgents = await Agent.find({
    status: { $in: ['ONLINE', 'DEGRADED'] },
    last_heartbeat_at: { $lt: threshold },
  }).populate<{ endpoint_id: IEndpoint }>('endpoint_id');

  let updatedCount = 0;
  for (const agent of staleAgents) {
    const prevStatus = agent.status;
    // Atomic conditional update prevents overwriting a concurrent heartbeat that arrived after find()
    const updated = await Agent.findOneAndUpdate(
      {
        _id: agent._id,
        status: { $in: ['ONLINE', 'DEGRADED'] },
        last_heartbeat_at: { $lt: threshold },
      },
      { $set: { status: 'OFFLINE' } },
      { new: true }
    );
    if (!updated) continue;
    updatedCount++;

    const ep = agent.endpoint_id;
    broadcastEndpointStatus({
      endpoint_id: ep ? ep.endpoint_id : undefined,
      agent_id: agent.agent_id,
      status: 'OFFLINE',
      previous_status: prevStatus,
      timestamp: new Date().toISOString(),
    });
  }
  return updatedCount;
}

export function startStaleAgentSweeper(intervalMs = 30_000): void {
  if (staleSweeperInterval) return;
  staleSweeperInterval = setInterval(() => {
    sweepStaleAgents().catch(() => {});
  }, intervalMs);
  if (staleSweeperInterval.unref) {
    staleSweeperInterval.unref();
  }
}

export function stopStaleAgentSweeper(): void {
  if (staleSweeperInterval) {
    clearInterval(staleSweeperInterval);
    staleSweeperInterval = null;
  }
}

/**
 * Records heartbeat telemetry from an authenticated agent.
 */
export async function recordHeartbeat(
  agent: IAgent,
  endpoint: IEndpoint,
  metrics: AgentHeartbeatInput
) {
  const now = new Date();

  agent.last_heartbeat_at = now;
  endpoint.last_seen_at = now;

  if (metrics.cpu_usage_pct !== undefined) {
    agent.health.cpu_usage_pct = metrics.cpu_usage_pct;
  }
  if (metrics.ram_usage_mb !== undefined) {
    agent.health.ram_usage_mb = metrics.ram_usage_mb;
  }
  if (metrics.spool_queue_depth !== undefined) {
    agent.health.spool_queue_depth = metrics.spool_queue_depth;
  }
  if (metrics.total_events_sent !== undefined) {
    agent.health.total_events_sent = metrics.total_events_sent;
  }

  const prevStatus = agent.status;

  // Dynamic status evaluation
  if (agent.status !== 'REVOKED') {
    if (endpoint.is_disabled) {
      agent.status = 'DISABLED';
    } else if (agent.health.spool_queue_depth > 1000 || agent.health.cpu_usage_pct > 80) {
      agent.status = 'DEGRADED';
    } else {
      agent.status = 'ONLINE';
    }
  }

  await agent.save();
  await endpoint.save();

  // Broadcast real-time telemetry metrics
  broadcastEndpointTelemetry({
    endpoint_id: endpoint.endpoint_id,
    agent_id: agent.agent_id,
    cpu_usage_pct: agent.health.cpu_usage_pct,
    ram_usage_mb: agent.health.ram_usage_mb,
    spool_queue_depth: agent.health.spool_queue_depth,
    total_events_sent: agent.health.total_events_sent,
    status: agent.status,
    timestamp: now.toISOString(),
  });

  if (prevStatus !== agent.status) {
    broadcastEndpointStatus({
      endpoint_id: endpoint.endpoint_id,
      agent_id: agent.agent_id,
      status: agent.status,
      previous_status: prevStatus,
      timestamp: now.toISOString(),
    });
  }

  const heartbeatIntervalSec = await getSettingNumber('agent_heartbeat_interval_sec', 30, 10, 300);

  return {
    status: 'ACK',
    acknowledged_at: now.toISOString(),
    heartbeat_interval_sec: heartbeatIntervalSec,
  };
}

/**
 * Rotates an active agent's API key. Returns new plaintext key once.
 */
export async function rotateAgentKey(
  agent: IAgent,
  context: { ipAddress: string; userAgent?: string; actorUsername: string }
) {
  if (agent.status === 'REVOKED') {
    throw ApiError.unauthorized(
      'Cannot rotate keys for a revoked agent',
      'AGENT_REVOKED'
    );
  }

  const newPlaintextApiKey = generateAgentApiKey();
  const newHash = hashToken(newPlaintextApiKey);

  agent.auth.api_key_hash = newHash;
  agent.auth.key_prefix = 'agk_live_';
  await agent.save();

  await recordAudit({
    actor: {
      username: context.actorUsername,
      ip_address: context.ipAddress,
      user_agent: context.userAgent,
    },
    action: 'AGENT_KEY_ROTATED',
    target_resource: {
      collection_name: 'agents',
      resource_id: agent._id.toString(),
    },
    status: 'SUCCESS',
    metadata: {
      agent_id: agent.agent_id,
      key_prefix: 'agk_live_',
    },
  });

  return {
    agent_id: agent.agent_id,
    agent_api_key: newPlaintextApiKey,
  };
}

/**
 * Revokes an agent permanently.
 */
export async function revokeAgent(
  agentIdentifier: string,
  revoker: { user_id: string | Types.ObjectId; username: string; ipAddress: string }
) {
  const query = Types.ObjectId.isValid(agentIdentifier)
    ? { $or: [{ _id: agentIdentifier }, { agent_id: agentIdentifier }] }
    : { agent_id: agentIdentifier };

  const agent = await Agent.findOne(query);
  if (!agent) {
    throw ApiError.notFound('Agent not found', 'RESOURCE_NOT_FOUND');
  }

  agent.status = 'REVOKED';
  agent.auth.revoked_at = new Date();
  agent.auth.revoked_by = new Types.ObjectId(revoker.user_id);
  await agent.save();

  await recordAudit({
    actor: {
      user_id: revoker.user_id,
      username: revoker.username,
      ip_address: revoker.ipAddress,
    },
    action: 'AGENT_REVOKED',
    target_resource: {
      collection_name: 'agents',
      resource_id: agent._id.toString(),
    },
    status: 'SUCCESS',
    metadata: {
      agent_id: agent.agent_id,
    },
  });

  return {
    agent_id: agent.agent_id,
    status: 'REVOKED',
  };
}

/**
 * Retrieves agent list for analyst/admin inspection.
 */
export async function listAgents() {
  return Agent.find()
    .select('-auth.api_key_hash')
    .populate('endpoint_id', 'endpoint_id hostname os_family os_details criticality environment')
    .sort({ last_heartbeat_at: -1 });
}

/**
 * Retrieves single agent details.
 */
export async function getAgentById(agentIdentifier: string) {
  const query = Types.ObjectId.isValid(agentIdentifier)
    ? { $or: [{ _id: agentIdentifier }, { agent_id: agentIdentifier }] }
    : { agent_id: agentIdentifier };

  const agent = await Agent.findOne(query)
    .select('-auth.api_key_hash')
    .populate('endpoint_id');

  if (!agent) {
    throw ApiError.notFound('Agent not found', 'RESOURCE_NOT_FOUND');
  }

  return agent;
}

/**
 * Retrieves endpoint list.
 */
export async function listEndpoints() {
  return Endpoint.find().sort({ last_seen_at: -1 });
}

export interface EnrichedEndpoint {
  _id: any;
  endpoint_id: string;
  hostname: string;
  os_family: OSFamily;
  os_details: any;
  network_interfaces: any[];
  environment: string;
  criticality: string;
  is_isolated: boolean;
  is_disabled: boolean;
  first_seen_at: Date;
  last_seen_at: Date;
  computed_status: AgentStatus;
  active_agent: {
    agent_id: string;
    version: string;
    status: AgentStatus;
    health: any;
    last_heartbeat_at: Date;
    auth: {
      key_prefix: string;
      enrolled_at: Date;
      revoked_at?: Date | null;
    };
  } | null;
  alert_count: number;
  event_count: number;
  created_at?: Date;
  updated_at?: Date;
}

export interface ListEndpointsResult {
  endpoints: EnrichedEndpoint[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  };
  metrics: {
    total: number;
    online: number;
    offline: number;
    degraded: number;
    disabled: number;
    revoked: number;
  };
}

export interface ListEndpointsParams {
  page?: number;
  limit?: number;
  search?: string;
  os_family?: string;
  status?: string;
  health?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

/**
 * Retrieves paginated endpoint inventory with multi-field search, OS/status filters,
 * health status evaluation, metric totals, and correlated alert/event counts.
 */
export async function listEndpointsPaginated(params: ListEndpointsParams = {}): Promise<ListEndpointsResult> {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 25));
  const skip = (page - 1) * limit;

  const query: any = {};
  if (params.search && params.search.trim()) {
    const s = escapeRegex(params.search.trim());
    query.$or = [
      { hostname: { $regex: s, $options: 'i' } },
      { endpoint_id: { $regex: s, $options: 'i' } },
    ];
  }
  if (params.os_family && params.os_family !== 'ALL') {
    query.os_family = params.os_family.toLowerCase();
  }

  const [endpoints, timeoutMs] = await Promise.all([
    Endpoint.find(query)
      .populate<{ active_agent_id: IAgent }>('active_agent_id')
      .sort({ last_seen_at: -1 }),
    getHeartbeatTimeoutMs(),
  ]);

  const mapped = endpoints.map((ep) => {
    const agent = ep.active_agent_id as IAgent | undefined;
    const computedStatus = agent
      ? computeAgentEffectiveStatus(agent, ep.is_disabled, timeoutMs)
      : ep.is_disabled
      ? 'DISABLED'
      : 'OFFLINE';

    return {
      endpoint: ep,
      agent,
      computedStatus,
    };
  });

  const metrics = {
    total: mapped.length,
    online: mapped.filter((m) => m.computedStatus === 'ONLINE').length,
    offline: mapped.filter((m) => m.computedStatus === 'OFFLINE').length,
    degraded: mapped.filter((m) => m.computedStatus === 'DEGRADED').length,
    disabled: mapped.filter((m) => m.computedStatus === 'DISABLED').length,
    revoked: mapped.filter((m) => m.computedStatus === 'REVOKED').length,
  };

  let filtered = mapped;
  if (params.status && params.status !== 'ALL') {
    const targetStatus = params.status.toUpperCase();
    filtered = filtered.filter((m) => m.computedStatus === targetStatus);
  }
  if (params.health && params.health !== 'ALL') {
    const targetHealth = params.health.toUpperCase();
    filtered = filtered.filter((m) => m.computedStatus === targetHealth);
  }

  const sortBy = params.sort_by || 'last_seen_at';
  const sortOrder = params.sort_order === 'asc' ? 1 : -1;

  filtered.sort((a, b) => {
    let valA: any = 0;
    let valB: any = 0;

    switch (sortBy) {
      case 'hostname':
        valA = a.endpoint.hostname.toLowerCase();
        valB = b.endpoint.hostname.toLowerCase();
        break;
      case 'status':
        valA = a.computedStatus;
        valB = b.computedStatus;
        break;
      case 'first_seen_at':
        valA = new Date(a.endpoint.first_seen_at).getTime();
        valB = new Date(b.endpoint.first_seen_at).getTime();
        break;
      case 'last_seen_at':
      default:
        valA = new Date(a.endpoint.last_seen_at).getTime();
        valB = new Date(b.endpoint.last_seen_at).getTime();
        break;
    }

    if (valA < valB) return -1 * sortOrder;
    if (valA > valB) return 1 * sortOrder;
    return 0;
  });

  const total = filtered.length;
  const total_pages = Math.ceil(total / limit) || 1;
  const paginatedSlice = filtered.slice(skip, skip + limit);

  const enriched = await Promise.all(
    paginatedSlice.map(async ({ endpoint, agent, computedStatus }) => {
      const [alertCount, eventCount] = await Promise.all([
        Alert.countDocuments({
          $or: [
            { endpoint_id: endpoint.endpoint_id },
            { endpoint_id: endpoint._id.toString() },
            { 'trigger_summary.hostname': endpoint.hostname },
            ...(agent ? [{ agent_id: agent.agent_id }] : []),
          ],
        }),
        SecurityEvent.countDocuments({ endpoint_id: endpoint._id }),
      ]);

      const epObj = endpoint.toObject();
      return {
        ...epObj,
        computed_status: computedStatus,
        active_agent: agent
          ? {
              agent_id: agent.agent_id,
              version: agent.version,
              status: computedStatus,
              health: agent.health,
              last_heartbeat_at: agent.last_heartbeat_at,
              auth: {
                key_prefix: agent.auth.key_prefix,
                enrolled_at: agent.auth.enrolled_at,
                revoked_at: agent.auth.revoked_at,
              },
            }
          : null,
        alert_count: alertCount,
        event_count: eventCount,
      };
    })
  );

  return {
    endpoints: enriched,
    pagination: {
      total,
      page,
      limit,
      total_pages,
    },
    metrics,
  };
}

/**
 * Retrieves single endpoint details with populated agent and activity counts.
 */
export async function getEndpointDetails(endpointIdentifier: string): Promise<EnrichedEndpoint> {
  const query = Types.ObjectId.isValid(endpointIdentifier)
    ? { $or: [{ _id: endpointIdentifier }, { endpoint_id: endpointIdentifier }] }
    : { endpoint_id: endpointIdentifier };

  const endpoint = await Endpoint.findOne(query).populate<{ active_agent_id: IAgent }>('active_agent_id');
  if (!endpoint) {
    throw ApiError.notFound('Endpoint not found', 'RESOURCE_NOT_FOUND');
  }

  const timeoutMs = await getHeartbeatTimeoutMs();
  const agent = endpoint.active_agent_id as IAgent | undefined;
  const computedStatus = agent
    ? computeAgentEffectiveStatus(agent, endpoint.is_disabled, timeoutMs)
    : endpoint.is_disabled
    ? 'DISABLED'
    : 'OFFLINE';

  const [alertCount, eventCount] = await Promise.all([
    Alert.countDocuments({
      $or: [
        { endpoint_id: endpoint.endpoint_id },
        { endpoint_id: endpoint._id.toString() },
        { 'trigger_summary.hostname': endpoint.hostname },
        ...(agent ? [{ agent_id: agent.agent_id }] : []),
      ],
    }),
    SecurityEvent.countDocuments({ endpoint_id: endpoint._id }),
  ]);

  const epObj = endpoint.toObject();
  return {
    ...epObj,
    computed_status: computedStatus,
    active_agent: agent
      ? {
          agent_id: agent.agent_id,
          version: agent.version,
          status: computedStatus,
          health: agent.health,
          last_heartbeat_at: agent.last_heartbeat_at,
          auth: {
            key_prefix: agent.auth.key_prefix,
            enrolled_at: agent.auth.enrolled_at,
            revoked_at: agent.auth.revoked_at,
          },
        }
      : null,
    alert_count: alertCount,
    event_count: eventCount,
  };
}

/**
 * Retrieves paginated security events collected from a specific endpoint.
 */
export async function getEndpointEvents(
  endpointIdentifier: string,
  options: {
    page?: number;
    limit?: number;
    severity?: string;
    search?: string;
    start_date?: string;
    end_date?: string;
    event_code?: number;
  } = {}
) {
  const endpointQuery = Types.ObjectId.isValid(endpointIdentifier)
    ? { $or: [{ _id: endpointIdentifier }, { endpoint_id: endpointIdentifier }] }
    : { endpoint_id: endpointIdentifier };

  const endpoint = await Endpoint.findOne(endpointQuery);
  if (!endpoint) {
    throw ApiError.notFound('Endpoint not found', 'RESOURCE_NOT_FOUND');
  }

  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(options.limit) || 25));
  const skip = (page - 1) * limit;

  const eventFilter: any = { endpoint_id: endpoint._id };

  if (options.severity && options.severity !== 'ALL') {
    eventFilter['event.severity'] = options.severity.toUpperCase();
  }
  if (options.event_code) {
    eventFilter['event.code'] = Number(options.event_code);
  }
  if (options.search && options.search.trim()) {
    const s = escapeRegex(options.search.trim());
    eventFilter.$or = [
      { message: { $regex: s, $options: 'i' } },
      { 'event.action': { $regex: s, $options: 'i' } },
      { 'user.name': { $regex: s, $options: 'i' } },
    ];
  }
  if (options.start_date || options.end_date) {
    eventFilter['@timestamp'] = {};
    if (options.start_date) eventFilter['@timestamp'].$gte = new Date(options.start_date);
    if (options.end_date) eventFilter['@timestamp'].$lte = new Date(options.end_date);
  }

  const [total, events] = await Promise.all([
    SecurityEvent.countDocuments(eventFilter),
    SecurityEvent.find(eventFilter)
      .sort({ '@timestamp': -1 })
      .skip(skip)
      .limit(limit),
  ]);

  return {
    events,
    pagination: {
      total,
      page,
      limit,
      total_pages: Math.ceil(total / limit) || 1,
    },
  };
}

/**
 * Retrieves paginated alerts associated with a specific endpoint.
 */
export async function getEndpointAlerts(
  endpointIdentifier: string,
  options: {
    page?: number;
    limit?: number;
    status?: string;
    severity?: string;
  } = {}
) {
  const endpointQuery = Types.ObjectId.isValid(endpointIdentifier)
    ? { $or: [{ _id: endpointIdentifier }, { endpoint_id: endpointIdentifier }] }
    : { endpoint_id: endpointIdentifier };

  const endpoint = await Endpoint.findOne(endpointQuery).populate<{ active_agent_id: IAgent }>('active_agent_id');
  if (!endpoint) {
    throw ApiError.notFound('Endpoint not found', 'RESOURCE_NOT_FOUND');
  }

  const agent = endpoint.active_agent_id as IAgent | undefined;
  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(options.limit) || 25));
  const skip = (page - 1) * limit;

  const alertFilter: any = {
    $or: [
      { endpoint_id: endpoint.endpoint_id },
      { endpoint_id: endpoint._id.toString() },
      { 'trigger_summary.hostname': endpoint.hostname },
      ...(agent ? [{ agent_id: agent.agent_id }] : []),
    ],
  };

  if (options.status && options.status !== 'ALL') {
    alertFilter.status = options.status.toUpperCase();
  }
  if (options.severity && options.severity !== 'ALL') {
    alertFilter.severity = options.severity.toUpperCase();
  }

  const [total, alerts] = await Promise.all([
    Alert.countDocuments(alertFilter),
    Alert.find(alertFilter)
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(limit),
  ]);

  return {
    alerts,
    pagination: {
      total,
      page,
      limit,
      total_pages: Math.ceil(total / limit) || 1,
    },
  };
}

/**
 * Toggles an endpoint's disabled/enabled state.
 * Disabling stops event ingestion without revoking agent credentials.
 */
export async function toggleEndpointStatus(
  endpointIdentifier: string,
  isDisabled: boolean,
  actor: { user_id: string | Types.ObjectId; username: string; ipAddress: string }
): Promise<EnrichedEndpoint> {
  const query = Types.ObjectId.isValid(endpointIdentifier)
    ? { $or: [{ _id: endpointIdentifier }, { endpoint_id: endpointIdentifier }] }
    : { endpoint_id: endpointIdentifier };

  const endpoint = await Endpoint.findOne(query).populate<{ active_agent_id: IAgent }>('active_agent_id');
  if (!endpoint) {
    throw ApiError.notFound('Endpoint not found', 'RESOURCE_NOT_FOUND');
  }

  endpoint.is_disabled = isDisabled;
  await endpoint.save();

  const agent = endpoint.active_agent_id as IAgent | undefined;
  if (agent && agent.status !== 'REVOKED') {
    const timeoutMs = await getHeartbeatTimeoutMs();
    agent.status = isDisabled ? 'DISABLED' : computeAgentEffectiveStatus(agent, false, timeoutMs);
    await agent.save();

    broadcastEndpointStatus({
      endpoint_id: endpoint.endpoint_id,
      agent_id: agent.agent_id,
      status: agent.status,
      timestamp: new Date().toISOString(),
    });
  }

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      ip_address: actor.ipAddress,
    },
    action: isDisabled ? 'ENDPOINT_DISABLED' : 'ENDPOINT_ENABLED',
    target_resource: {
      collection_name: 'endpoints',
      resource_id: endpoint._id.toString(),
    },
    status: 'SUCCESS',
    metadata: {
      endpoint_id: endpoint.endpoint_id,
      hostname: endpoint.hostname,
      is_disabled: isDisabled,
    },
  });

  return getEndpointDetails(endpoint.endpoint_id);
}

/**
 * Rotates the API key of the active agent for a given endpoint.
 */
export async function rotateEndpointAgentKey(
  endpointIdentifier: string,
  actor: { user_id: string | Types.ObjectId; username: string; ipAddress: string }
) {
  const query = Types.ObjectId.isValid(endpointIdentifier)
    ? { $or: [{ _id: endpointIdentifier }, { endpoint_id: endpointIdentifier }] }
    : { endpoint_id: endpointIdentifier };

  const endpoint = await Endpoint.findOne(query).populate<{ active_agent_id: IAgent }>('active_agent_id');
  if (!endpoint) {
    throw ApiError.notFound('Endpoint not found', 'RESOURCE_NOT_FOUND');
  }

  const agent = endpoint.active_agent_id as IAgent | undefined;
  if (!agent) {
    throw ApiError.badRequest('No active agent associated with this endpoint', 'NO_ACTIVE_AGENT');
  }

  if (agent.status === 'REVOKED') {
    throw ApiError.badRequest('Cannot rotate credentials for a revoked agent', 'AGENT_REVOKED');
  }

  const rotationResult = await rotateAgentKey(agent, {
    actorUsername: actor.username,
    ipAddress: actor.ipAddress,
  });

  return {
    ...rotationResult,
    rotated_at: new Date().toISOString(),
  };
}

/**
 * Revokes the active agent credentials for an endpoint.
 */
export async function revokeEndpointAgent(
  endpointIdentifier: string,
  actor: { user_id: string | Types.ObjectId; username: string; ipAddress: string }
) {
  const query = Types.ObjectId.isValid(endpointIdentifier)
    ? { $or: [{ _id: endpointIdentifier }, { endpoint_id: endpointIdentifier }] }
    : { endpoint_id: endpointIdentifier };

  const endpoint = await Endpoint.findOne(query).populate<{ active_agent_id: IAgent }>('active_agent_id');
  if (!endpoint) {
    throw ApiError.notFound('Endpoint not found', 'RESOURCE_NOT_FOUND');
  }

  const agent = endpoint.active_agent_id as IAgent | undefined;
  if (!agent) {
    throw ApiError.badRequest('No active agent associated with this endpoint', 'NO_ACTIVE_AGENT');
  }

  const revocationResult = await revokeAgent(agent._id.toString(), {
    user_id: actor.user_id,
    username: actor.username,
    ipAddress: actor.ipAddress,
  });

  broadcastEndpointStatus({
    endpoint_id: endpoint.endpoint_id,
    agent_id: agent.agent_id,
    status: 'REVOKED',
    timestamp: new Date().toISOString(),
  });

  return revocationResult;
}

/**
 * Retrieves single endpoint by ID.
 */
export async function getEndpointById(endpointIdentifier: string) {
  const query = Types.ObjectId.isValid(endpointIdentifier)
    ? { $or: [{ _id: endpointIdentifier }, { endpoint_id: endpointIdentifier }] }
    : { endpoint_id: endpointIdentifier };

  const endpoint = await Endpoint.findOne(query).populate('active_agent_id', 'agent_id version status last_heartbeat_at');
  if (!endpoint) {
    throw ApiError.notFound('Endpoint not found', 'RESOURCE_NOT_FOUND');
  }

  return endpoint;
}

