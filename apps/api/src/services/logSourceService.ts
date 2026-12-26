import { Types } from 'mongoose';
import { LogSource, ILogSource, ILogSourceFilterRules } from '../models/LogSource.js';
import { Agent, IAgent } from '../models/Agent.js';
import { Endpoint, IEndpoint } from '../models/Endpoint.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import { AuditLog } from '../models/AuditLog.js';
import { ApiError } from '../utils/errors.js';
import { escapeRegex } from '../utils/regex.js';
import { recordAudit } from './auditService.js';

export type LogSourceStatus = 'ACTIVE' | 'INACTIVE' | 'WARNING' | 'ERROR';

export interface LogSourceItem {
  id: string;
  source_id: string;
  name: string;
  description: string;
  provider: string;
  channel: string;
  os_type: 'windows' | 'linux';
  is_enabled: boolean;
  status: LogSourceStatus;
  status_reason?: string;
  endpoint_id: string;
  hostname: string;
  agent_id: string;
  agent_status: string;
  last_heartbeat_at: Date | null;
  last_event_at: Date | null;
  event_count_24h: number;
  event_count_total: number;
  filter_rules: ILogSourceFilterRules;
  created_at: Date;
  updated_at: Date;
}

export interface ListLogSourcesParams {
  page?: number;
  limit?: number;
  search?: string;
  os_type?: string;
  status?: string;
  provider?: string;
  channel?: string;
  activity?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface ListLogSourcesResult {
  sources: LogSourceItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
  metrics: {
    total_sources: number;
    active_sources: number;
    warning_sources: number;
    inactive_sources: number;
    error_sources: number;
    events_ingested_24h: number;
    avg_eps: number;
  };
}

export interface CreateLogSourceInput {
  agent_id?: string;
  endpoint_id?: string;
  name?: string;
  description?: string;
  provider: string;
  channel: string;
  os_type: 'windows' | 'linux';
  filter_rules?: Partial<ILogSourceFilterRules>;
}

export interface UpdateLogSourceInput {
  name?: string;
  description?: string;
  provider?: string;
  channel?: string;
  filter_rules?: Partial<ILogSourceFilterRules>;
}

export interface AuditActorContext {
  userId?: string | null;
  username: string;
  role?: string;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Computes live operational health status for a given log source
 */
export function computeLogSourceStatus(
  source: { is_enabled: boolean },
  agent?: IAgent | null
): { status: LogSourceStatus; reason?: string } {
  if (!source.is_enabled) {
    return { status: 'INACTIVE', reason: 'Source manually disabled by administrator' };
  }

  if (!agent) {
    return { status: 'ERROR', reason: 'No registered agent found for this source' };
  }

  if (agent.status === 'REVOKED') {
    return { status: 'ERROR', reason: 'Agent authentication has been revoked' };
  }

  if (agent.status === 'DISABLED') {
    return { status: 'INACTIVE', reason: 'Agent is disabled' };
  }

  if (agent.status === 'OFFLINE') {
    return { status: 'INACTIVE', reason: 'Agent is offline' };
  }

  if (agent.status === 'DEGRADED') {
    return { status: 'WARNING', reason: 'Agent reporting degraded health' };
  }

  if (agent.health && agent.health.spool_queue_depth > 100) {
    return { status: 'WARNING', reason: `High spool queue depth (${agent.health.spool_queue_depth} events buffered)` };
  }

  // Heartbeat freshness check (>5 min without heartbeat = WARNING)
  const lastHeartbeatMs = agent.last_heartbeat_at ? new Date(agent.last_heartbeat_at).getTime() : 0;
  const timeSinceHeartbeat = Date.now() - lastHeartbeatMs;
  if (timeSinceHeartbeat > 5 * 60 * 1000) {
    return { status: 'WARNING', reason: 'Agent heartbeat delayed (> 5 minutes)' };
  }

  return { status: 'ACTIVE', reason: 'Healthy and actively streaming logs' };
}

/**
 * Lists log sources with filters, search, pagination, and real backend metrics
 */
export async function listLogSources(params: ListLogSourcesParams = {}): Promise<ListLogSourcesResult> {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 25));

  // Find all log sources populated with agent and endpoint
  const rawSources = await LogSource.find({})
    .populate<{ agent_id: IAgent }>({
      path: 'agent_id',
      populate: {
        path: 'endpoint_id',
        model: 'Endpoint',
      },
    })
    .sort({ created_at: -1 });

  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

  // Fetch event counts and latest event timestamps per (agent_id, channel)
  const statsAggregation = await SecurityEvent.aggregate([
    {
      $group: {
        _id: {
          agent_id: '$agent_id',
          channel: '$event.channel',
        },
        total_events: { $sum: 1 },
        events_24h: {
          $sum: {
            $cond: [{ $gte: ['$@timestamp', twentyFourHoursAgo] }, 1, 0],
          },
        },
        latest_event: { $max: '$@timestamp' },
      },
    },
  ]);

  // Index event stats for O(1) retrieval
  const statsMap = new Map<string, { total: number; count24h: number; latest: Date | null }>();
  for (const stat of statsAggregation) {
    if (stat._id && stat._id.agent_id) {
      const key = `${stat._id.agent_id.toString()}::${stat._id.channel || ''}`;
      statsMap.set(key, {
        total: stat.total_events || 0,
        count24h: stat.events_24h || 0,
        latest: stat.latest_event ? new Date(stat.latest_event) : null,
      });
    }
  }

  // Map into strongly-typed LogSourceItems
  const allItems: LogSourceItem[] = rawSources.map((src) => {
    const agent = src.agent_id as unknown as (IAgent & { endpoint_id?: IEndpoint }) | undefined;
    const endpoint = agent?.endpoint_id;
    const { status, reason } = computeLogSourceStatus(src, agent);

    const statsKey = agent?._id ? `${agent._id.toString()}::${src.channel}` : '';
    const stats = statsMap.get(statsKey) || { total: 0, count24h: 0, latest: null };

    const friendlyName = src.name && src.name.trim()
      ? src.name
      : `${endpoint?.hostname || 'Host'} - ${src.channel}`;

    return {
      id: src._id.toString(),
      source_id: src.source_id,
      name: friendlyName,
      description: src.description || '',
      provider: src.provider,
      channel: src.channel,
      os_type: src.os_type,
      is_enabled: src.is_enabled,
      status,
      status_reason: reason,
      endpoint_id: endpoint ? endpoint.endpoint_id : '',
      hostname: endpoint ? endpoint.hostname : (agent ? `agent-${agent.agent_id.substring(0, 8)}` : 'Unknown Host'),
      agent_id: agent ? agent.agent_id : '',
      agent_status: agent ? agent.status : 'OFFLINE',
      last_heartbeat_at: agent?.last_heartbeat_at ? new Date(agent.last_heartbeat_at) : null,
      last_event_at: stats.latest,
      event_count_24h: stats.count24h,
      event_count_total: stats.total,
      filter_rules: src.filter_rules,
      created_at: src.created_at,
      updated_at: src.updated_at,
    };
  });

  // Calculate global summary metrics
  const totalSources = allItems.length;
  const activeSources = allItems.filter((i) => i.status === 'ACTIVE').length;
  const warningSources = allItems.filter((i) => i.status === 'WARNING').length;
  const inactiveSources = allItems.filter((i) => i.status === 'INACTIVE').length;
  const errorSources = allItems.filter((i) => i.status === 'ERROR').length;
  const events24h = allItems.reduce((acc, curr) => acc + curr.event_count_24h, 0);
  const avgEps = Number((events24h / (24 * 3600)).toFixed(2));

  // Apply filters
  let filtered = allItems;

  // Search filter (name, source_id, hostname, channel, provider)
  if (params.search && params.search.trim()) {
    const s = params.search.trim().toLowerCase();
    filtered = filtered.filter(
      (item) =>
        item.name.toLowerCase().includes(s) ||
        item.source_id.toLowerCase().includes(s) ||
        item.hostname.toLowerCase().includes(s) ||
        item.channel.toLowerCase().includes(s) ||
        item.provider.toLowerCase().includes(s)
    );
  }

  // OS Type filter
  if (params.os_type && params.os_type !== 'ALL') {
    filtered = filtered.filter((item) => item.os_type === params.os_type?.toLowerCase());
  }

  // Status filter
  if (params.status && params.status !== 'ALL') {
    filtered = filtered.filter((item) => item.status === params.status?.toUpperCase());
  }

  // Provider / Channel filter
  if (params.provider && params.provider !== 'ALL') {
    filtered = filtered.filter((item) => item.provider.toLowerCase() === params.provider?.toLowerCase());
  }
  if (params.channel && params.channel !== 'ALL') {
    filtered = filtered.filter((item) => item.channel.toLowerCase() === params.channel?.toLowerCase());
  }

  // Activity filter (ACTIVE: event in last 1h, STALE: event > 24h, NO_EVENTS: 0 events)
  if (params.activity && params.activity !== 'ALL') {
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    if (params.activity === 'ACTIVE') {
      filtered = filtered.filter((item) => item.last_event_at && item.last_event_at.getTime() >= oneHourAgo);
    } else if (params.activity === 'STALE') {
      filtered = filtered.filter((item) => !item.last_event_at || item.last_event_at.getTime() < twentyFourHoursAgo.getTime());
    } else if (params.activity === 'NO_EVENTS') {
      filtered = filtered.filter((item) => item.event_count_total === 0);
    }
  }

  // Sorting
  const sortBy = params.sort_by || 'created_at';
  const sortOrder = params.sort_order === 'asc' ? 1 : -1;

  filtered.sort((a, b) => {
    let valA: any = a.created_at ? a.created_at.getTime() : 0;
    let valB: any = b.created_at ? b.created_at.getTime() : 0;

    switch (sortBy) {
      case 'name':
        valA = a.name.toLowerCase();
        valB = b.name.toLowerCase();
        break;
      case 'hostname':
        valA = a.hostname.toLowerCase();
        valB = b.hostname.toLowerCase();
        break;
      case 'status':
        valA = a.status;
        valB = b.status;
        break;
      case 'event_count':
      case 'volume':
        valA = a.event_count_total;
        valB = b.event_count_total;
        break;
      case 'last_event':
        valA = a.last_event_at ? a.last_event_at.getTime() : 0;
        valB = b.last_event_at ? b.last_event_at.getTime() : 0;
        break;
      case 'created_at':
      default:
        valA = a.created_at ? a.created_at.getTime() : 0;
        valB = b.created_at ? b.created_at.getTime() : 0;
        break;
    }

    if (valA < valB) return -1 * sortOrder;
    if (valA > valB) return 1 * sortOrder;
    return 0;
  });

  const totalFiltered = filtered.length;
  const totalPages = Math.ceil(totalFiltered / limit) || 1;
  const skip = (page - 1) * limit;
  const paginatedSources = filtered.slice(skip, skip + limit);

  return {
    sources: paginatedSources,
    pagination: {
      page,
      limit,
      total: totalFiltered,
      total_pages: totalPages,
    },
    metrics: {
      total_sources: totalSources,
      active_sources: activeSources,
      warning_sources: warningSources,
      inactive_sources: inactiveSources,
      error_sources: errorSources,
      events_ingested_24h: events24h,
      avg_eps: avgEps,
    },
  };
}

/**
 * Retrieves full details for a single log source, including recent events,
 * ingestion history, agent telemetry, and audit logs.
 */
export async function getLogSourceDetails(sourceId: string) {
  const query = Types.ObjectId.isValid(sourceId)
    ? { $or: [{ _id: new Types.ObjectId(sourceId) }, { source_id: sourceId }] }
    : { source_id: sourceId };

  const source = await LogSource.findOne(query).populate<{ agent_id: IAgent }>({
    path: 'agent_id',
    populate: {
      path: 'endpoint_id',
      model: 'Endpoint',
    },
  });

  if (!source) {
    throw ApiError.notFound(`Log source '${sourceId}' was not found`, 'LOG_SOURCE_NOT_FOUND');
  }

  const agent = source.agent_id as unknown as (IAgent & { endpoint_id?: IEndpoint }) | undefined;
  const endpoint = agent?.endpoint_id;
  const { status, reason } = computeLogSourceStatus(source, agent);

  // Recent 10 events for this source
  const recentEvents = agent?._id
    ? await SecurityEvent.find({
        agent_id: agent._id,
        'event.channel': source.channel,
      })
        .sort({ '@timestamp': -1 })
        .limit(10)
        .select('event_uuid @timestamp ingested_at event.code event.action event.category event.severity host.hostname message')
    : [];

  // Ingestion history: hourly buckets for last 24h
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const hourlyBuckets = agent?._id
    ? await SecurityEvent.aggregate([
        {
          $match: {
            agent_id: agent._id,
            'event.channel': source.channel,
            '@timestamp': { $gte: twentyFourHoursAgo },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%dT%H:00:00Z', date: '$@timestamp' },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ])
    : [];

  // Total event counts
  const totalEvents = agent?._id
    ? await SecurityEvent.countDocuments({
        agent_id: agent._id,
        'event.channel': source.channel,
      })
    : 0;

  const count24h = agent?._id
    ? await SecurityEvent.countDocuments({
        agent_id: agent._id,
        'event.channel': source.channel,
        '@timestamp': { $gte: twentyFourHoursAgo },
      })
    : 0;

  const latestEventDoc = recentEvents.length > 0 ? recentEvents[0] : null;

  // Audit history
  const auditLogs = await AuditLog.find({
    $or: [
      { 'target_resource.resource_id': source.source_id },
      { 'target_resource.resource_id': source._id.toString() },
    ],
  })
    .sort({ timestamp: -1 })
    .limit(15);

  const friendlyName = source.name && source.name.trim()
    ? source.name
    : `${endpoint?.hostname || 'Host'} - ${source.channel}`;

  return {
    id: source._id.toString(),
    source_id: source.source_id,
    name: friendlyName,
    description: source.description || '',
    provider: source.provider,
    channel: source.channel,
    os_type: source.os_type,
    is_enabled: source.is_enabled,
    status,
    status_reason: reason,
    filter_rules: source.filter_rules,
    created_at: source.created_at,
    updated_at: source.updated_at,
    endpoint: endpoint
      ? {
          id: endpoint._id.toString(),
          endpoint_id: endpoint.endpoint_id,
          hostname: endpoint.hostname,
          os_family: endpoint.os_family,
          os_details: endpoint.os_details,
          environment: endpoint.environment,
          criticality: endpoint.criticality,
          is_isolated: endpoint.is_isolated,
          last_seen_at: endpoint.last_seen_at,
        }
      : null,
    agent: agent
      ? {
          id: agent._id.toString(),
          agent_id: agent.agent_id,
          version: agent.version,
          status: agent.status,
          health: agent.health,
          last_heartbeat_at: agent.last_heartbeat_at,
        }
      : null,
    telemetry: {
      event_count_total: totalEvents,
      event_count_24h: count24h,
      last_event_at: latestEventDoc ? latestEventDoc['@timestamp'] : null,
      avg_eps: Number((count24h / (24 * 3600)).toFixed(2)),
      hourly_volume: hourlyBuckets.map((b) => ({
        timestamp: b._id,
        count: b.count,
      })),
    },
    recent_events: recentEvents,
    audit_history: auditLogs,
  };
}

/**
 * Creates and registers a new Log Source configuration for an existing Agent/Endpoint.
 */
export async function createLogSource(input: CreateLogSourceInput, actor: AuditActorContext) {
  let agent: IAgent | null = null;

  if (input.agent_id) {
    agent = Types.ObjectId.isValid(input.agent_id)
      ? await Agent.findById(input.agent_id)
      : await Agent.findOne({ agent_id: input.agent_id });
  } else if (input.endpoint_id) {
    const endpoint = Types.ObjectId.isValid(input.endpoint_id)
      ? await Endpoint.findById(input.endpoint_id)
      : await Endpoint.findOne({ endpoint_id: input.endpoint_id });
    if (endpoint && endpoint.active_agent_id) {
      agent = await Agent.findById(endpoint.active_agent_id);
    }
  }

  if (!agent) {
    throw ApiError.badRequest(
      'A valid, registered agent or endpoint is required to configure a log source',
      'AGENT_REQUIRED'
    );
  }

  // Verify no duplicate channel configuration on this agent
  const existing = await LogSource.findOne({
    agent_id: agent._id,
    channel: input.channel.trim(),
  });

  if (existing) {
    throw ApiError.conflict(
      `Log source channel '${input.channel}' is already configured for this agent`,
      'LOG_SOURCE_EXISTS'
    );
  }

  const channelSlug = input.channel.toLowerCase().replace(/[^a-z0-9]/g, '_');
  const sourceId = `src_${input.os_type}_${channelSlug}_${Date.now().toString(36)}`;

  const logSource = new LogSource({
    source_id: sourceId,
    name: input.name ? input.name.trim() : `${input.channel} Feed`,
    description: input.description || '',
    agent_id: agent._id,
    provider: input.provider.trim(),
    channel: input.channel.trim(),
    os_type: input.os_type,
    is_enabled: true,
    filter_rules: {
      included_event_ids: input.filter_rules?.included_event_ids || [4624, 4625, 4688, 4672, 7045],
      excluded_event_ids: input.filter_rules?.excluded_event_ids || [],
      max_batch_size: input.filter_rules?.max_batch_size || 50,
      flush_interval_sec: input.filter_rules?.flush_interval_sec || 5,
    },
  });

  await logSource.save();

  await recordAudit({
    actor: {
      user_id: actor.userId,
      username: actor.username,
      role: actor.role || 'SECURITY_ANALYST',
      ip_address: actor.ipAddress || '127.0.0.1',
      user_agent: actor.userAgent,
    },
    action: 'LOG_SOURCE_CREATED',
    target_resource: {
      collection_name: 'log_sources',
      resource_id: logSource.source_id,
    },
    status: 'SUCCESS',
    metadata: {
      source_id: logSource.source_id,
      name: logSource.name,
      channel: logSource.channel,
      provider: logSource.provider,
      agent_id: agent.agent_id,
      os_type: logSource.os_type,
    },
  });

  return getLogSourceDetails(logSource.source_id);
}

/**
 * Updates metadata or filter rules for an existing Log Source.
 */
export async function updateLogSource(
  sourceId: string,
  updates: UpdateLogSourceInput,
  actor: AuditActorContext
) {
  const query = Types.ObjectId.isValid(sourceId)
    ? { $or: [{ _id: new Types.ObjectId(sourceId) }, { source_id: sourceId }] }
    : { source_id: sourceId };

  const source = await LogSource.findOne(query);
  if (!source) {
    throw ApiError.notFound(`Log source '${sourceId}' was not found`, 'LOG_SOURCE_NOT_FOUND');
  }

  const beforeState = source.toObject();

  if (updates.name !== undefined) {
    source.name = updates.name.trim();
  }
  if (updates.description !== undefined) {
    source.description = updates.description.trim();
  }
  if (updates.provider !== undefined && updates.provider.trim()) {
    source.provider = updates.provider.trim();
  }
  if (updates.channel !== undefined && updates.channel.trim() && updates.channel.trim() !== source.channel) {
    // Check if new channel already exists for this agent
    const duplicate = await LogSource.findOne({
      agent_id: source.agent_id,
      channel: updates.channel.trim(),
      _id: { $ne: source._id },
    });
    if (duplicate) {
      throw ApiError.conflict(
        `Channel '${updates.channel}' is already configured for this agent`,
        'LOG_SOURCE_CHANNEL_CONFLICT'
      );
    }
    source.channel = updates.channel.trim();
  }

  if (updates.filter_rules) {
    source.filter_rules = {
      included_event_ids: updates.filter_rules.included_event_ids ?? source.filter_rules.included_event_ids,
      excluded_event_ids: updates.filter_rules.excluded_event_ids ?? source.filter_rules.excluded_event_ids,
      max_batch_size: updates.filter_rules.max_batch_size ?? source.filter_rules.max_batch_size,
      flush_interval_sec: updates.filter_rules.flush_interval_sec ?? source.filter_rules.flush_interval_sec,
    };
  }

  await source.save();

  await recordAudit({
    actor: {
      user_id: actor.userId,
      username: actor.username,
      role: actor.role || 'SECURITY_ANALYST',
      ip_address: actor.ipAddress || '127.0.0.1',
      user_agent: actor.userAgent,
    },
    action: 'LOG_SOURCE_UPDATED',
    target_resource: {
      collection_name: 'log_sources',
      resource_id: source.source_id,
    },
    status: 'SUCCESS',
    change_delta: {
      before: {
        name: beforeState.name,
        channel: beforeState.channel,
        filter_rules: beforeState.filter_rules,
      },
      after: {
        name: source.name,
        channel: source.channel,
        filter_rules: source.filter_rules,
      },
    },
  });

  return getLogSourceDetails(source.source_id);
}

/**
 * Toggles the enabled state of a Log Source.
 */
export async function toggleLogSourceStatus(
  sourceId: string,
  isEnabled: boolean,
  actor: AuditActorContext
) {
  const query = Types.ObjectId.isValid(sourceId)
    ? { $or: [{ _id: new Types.ObjectId(sourceId) }, { source_id: sourceId }] }
    : { source_id: sourceId };

  const source = await LogSource.findOne(query);
  if (!source) {
    throw ApiError.notFound(`Log source '${sourceId}' was not found`, 'LOG_SOURCE_NOT_FOUND');
  }

  source.is_enabled = isEnabled;
  await source.save();

  const action = isEnabled ? 'LOG_SOURCE_ENABLED' : 'LOG_SOURCE_DISABLED';

  await recordAudit({
    actor: {
      user_id: actor.userId,
      username: actor.username,
      role: actor.role || 'SECURITY_ANALYST',
      ip_address: actor.ipAddress || '127.0.0.1',
      user_agent: actor.userAgent,
    },
    action,
    target_resource: {
      collection_name: 'log_sources',
      resource_id: source.source_id,
    },
    status: 'SUCCESS',
    metadata: {
      is_enabled: isEnabled,
      source_id: source.source_id,
      channel: source.channel,
    },
  });

  return getLogSourceDetails(source.source_id);
}

/**
 * Deletes a Log Source.
 */
export async function deleteLogSource(sourceId: string, actor: AuditActorContext) {
  const query = Types.ObjectId.isValid(sourceId)
    ? { $or: [{ _id: new Types.ObjectId(sourceId) }, { source_id: sourceId }] }
    : { source_id: sourceId };

  const source = await LogSource.findOne(query);
  if (!source) {
    throw ApiError.notFound(`Log source '${sourceId}' was not found`, 'LOG_SOURCE_NOT_FOUND');
  }

  const deletedData = source.toObject();
  await LogSource.deleteOne({ _id: source._id });

  await recordAudit({
    actor: {
      user_id: actor.userId,
      username: actor.username,
      role: actor.role || 'ADMIN',
      ip_address: actor.ipAddress || '127.0.0.1',
      user_agent: actor.userAgent,
    },
    action: 'LOG_SOURCE_DELETED',
    target_resource: {
      collection_name: 'log_sources',
      resource_id: source.source_id,
    },
    status: 'SUCCESS',
    metadata: {
      source_id: deletedData.source_id,
      name: deletedData.name,
      channel: deletedData.channel,
      provider: deletedData.provider,
    },
  });

  return { success: true, message: `Log source '${source.source_id}' removed successfully` };
}

/**
 * Retrieves paginated events received specifically from this log source.
 */
export async function getLogSourceEvents(
  sourceId: string,
  options: { page?: number; limit?: number; severity?: string; search?: string } = {}
) {
  const query = Types.ObjectId.isValid(sourceId)
    ? { $or: [{ _id: new Types.ObjectId(sourceId) }, { source_id: sourceId }] }
    : { source_id: sourceId };

  const source = await LogSource.findOne(query);
  if (!source) {
    throw ApiError.notFound(`Log source '${sourceId}' was not found`, 'LOG_SOURCE_NOT_FOUND');
  }

  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(options.limit) || 20));
  const skip = (page - 1) * limit;

  const eventFilter: any = {
    agent_id: source.agent_id,
    'event.channel': source.channel,
  };

  if (options.severity && options.severity !== 'ALL') {
    eventFilter['event.severity'] = options.severity.toUpperCase();
  }

  if (options.search && options.search.trim()) {
    const s = escapeRegex(options.search.trim());
    eventFilter.$or = [
      { message: { $regex: s, $options: 'i' } },
      { 'event.action': { $regex: s, $options: 'i' } },
      { 'user.name': { $regex: s, $options: 'i' } },
      { 'process.name': { $regex: s, $options: 'i' } },
    ];
  }

  const [events, total] = await Promise.all([
    SecurityEvent.find(eventFilter)
      .sort({ '@timestamp': -1 })
      .skip(skip)
      .limit(limit)
      .select('event_uuid @timestamp ingested_at event host user process network message threat_intel_matches'),
    SecurityEvent.countDocuments(eventFilter),
  ]);

  return {
    events,
    pagination: {
      page,
      limit,
      total,
      total_pages: Math.ceil(total / limit) || 1,
    },
  };
}
