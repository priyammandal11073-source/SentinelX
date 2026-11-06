import { Types } from 'mongoose';
import { Agent, IAgent } from '../models/Agent.js';
import { Endpoint, IEndpoint, OSFamily } from '../models/Endpoint.js';
import { LogSource } from '../models/LogSource.js';
import { EnrollmentToken } from '../models/EnrollmentToken.js';
import {
  generateEnrollmentToken,
  generateAgentApiKey,
  generateAgentId,
  hashToken,
} from '../utils/token.js';
import { ApiError } from '../utils/errors.js';
import { recordAudit } from './auditService.js';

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
  const tokenDoc = await EnrollmentToken.findOne({ token_hash: tokenHash });

  if (!tokenDoc || tokenDoc.is_used || tokenDoc.expires_at < new Date()) {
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
        reason: !tokenDoc
          ? 'TOKEN_NOT_FOUND'
          : tokenDoc.is_used
          ? 'TOKEN_ALREADY_USED'
          : 'TOKEN_EXPIRED',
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
  tokenDoc.is_used = true;
  tokenDoc.used_at = new Date();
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

  return {
    agent_id: agent.agent_id,
    agent_api_key: plaintextApiKey,
    heartbeat_interval_sec: 30,
  };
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

  // Dynamic status evaluation
  if (agent.status !== 'REVOKED') {
    if (agent.health.spool_queue_depth > 1000 || agent.health.cpu_usage_pct > 80) {
      agent.status = 'DEGRADED';
    } else {
      agent.status = 'ONLINE';
    }
  }

  await agent.save();
  await endpoint.save();

  return {
    status: 'ACK',
    acknowledged_at: now.toISOString(),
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

