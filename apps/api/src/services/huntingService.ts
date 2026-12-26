import { SecurityEvent } from '../models/SecurityEvent.js';
import { ThreatHuntQuery, IThreatHuntQuery, IStructuredHuntQuery, IHuntCondition } from '../models/ThreatHuntQuery.js';
import { ApiError } from '../utils/errors.js';
import { recordAudit } from './auditService.js';
import { parseBooleanValue } from './settingsRuntimeService.js';

// Strict CES field allowlist for hunting queries
const ALLOWED_FIELDS = new Set([
  '@timestamp',
  'timestamp',
  'host.hostname',
  'host.ip',
  'host.os',
  'host.os_version',
  'user.name',
  'user.domain',
  'user.id',
  'user.logon_type',
  'event.code',
  'event.action',
  'event.category',
  'event.severity',
  'event.provider',
  'event.channel',
  'process.name',
  'process.path',
  'process.command_line',
  'process.pid',
  'process.parent_name',
  'process.parent_pid',
  'process.hash_sha256',
  'network.source_ip',
  'network.source_port',
  'network.destination_ip',
  'network.destination_port',
  'network.protocol',
  'message',
  'metadata.batch_id',
  'metadata.agent_version',
]);

const ALLOWED_OPERATORS = new Set([
  'eq',
  'neq',
  'contains',
  'startswith',
  'endswith',
  'in',
  'not_in',
  'gt',
  'gte',
  'lt',
  'lte',
  'exists',
]);

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Validates structured query and builds a sanitized MongoDB filter.
 * Prevents code injection, prototype pollution, and arbitrary operator injection.
 */
export function buildMongoFilterFromHuntQuery(
  structuredQuery: IStructuredHuntQuery
): Record<string, any> {
  const { group_operator = 'AND', conditions = [], time_range = '24h', custom_start, custom_end } = structuredQuery;

  const mongoConditions: Record<string, any>[] = [];

  // 1. Time range constraint
  const now = new Date();
  if (time_range !== 'ALL') {
    let cutoff: Date | null = null;
    if (time_range === '1h') cutoff = new Date(now.getTime() - 60 * 60 * 1000);
    else if (time_range === '24h') cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    else if (time_range === '7d') cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    else if (time_range === '30d') cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    else if (time_range === 'custom' && custom_start) {
      const start = new Date(custom_start);
      const end = custom_end ? new Date(custom_end) : now;
      if (!isNaN(start.getTime())) {
        mongoConditions.push({ '@timestamp': { $gte: start, $lte: end } });
      }
    }

    if (cutoff) {
      mongoConditions.push({ '@timestamp': { $gte: cutoff } });
    }
  }

  // 2. Validate and convert conditions
  for (const cond of conditions) {
    if (!cond.field || !ALLOWED_FIELDS.has(cond.field)) {
      throw ApiError.badRequest(`Unsupported or invalid search field: '${cond.field}'`);
    }

    const op = String(cond.operator).toLowerCase();
    if (!ALLOWED_OPERATORS.has(op)) {
      throw ApiError.badRequest(`Unsupported search operator: '${op}'`);
    }

    const field = cond.field === 'timestamp' ? '@timestamp' : cond.field;
    const val = cond.value;

    switch (op) {
      case 'eq':
        if (typeof val === 'string') {
          // Case-insensitive exact match
          mongoConditions.push({ [field]: { $regex: `^${escapeRegex(val)}$`, $options: 'i' } });
        } else {
          mongoConditions.push({ [field]: val });
        }
        break;

      case 'neq':
        if (typeof val === 'string') {
          mongoConditions.push({ [field]: { $not: { $regex: `^${escapeRegex(val)}$`, $options: 'i' } } });
        } else {
          mongoConditions.push({ [field]: { $ne: val } });
        }
        break;

      case 'contains':
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          mongoConditions.push({ [field]: { $regex: escapeRegex(String(val)), $options: 'i' } });
        }
        break;

      case 'startswith':
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          mongoConditions.push({ [field]: { $regex: `^${escapeRegex(String(val))}`, $options: 'i' } });
        }
        break;

      case 'endswith':
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          mongoConditions.push({ [field]: { $regex: `${escapeRegex(String(val))}$`, $options: 'i' } });
        }
        break;

      case 'in':
        if (Array.isArray(val) && val.length > 0) {
          mongoConditions.push({ [field]: { $in: val } });
        } else if (typeof val === 'string') {
          const splitVals = val.split(',').map((s) => s.trim()).filter(Boolean);
          mongoConditions.push({ [field]: { $in: splitVals } });
        }
        break;

      case 'not_in':
        if (Array.isArray(val) && val.length > 0) {
          mongoConditions.push({ [field]: { $nin: val } });
        } else if (typeof val === 'string') {
          const splitVals = val.split(',').map((s) => s.trim()).filter(Boolean);
          mongoConditions.push({ [field]: { $nin: splitVals } });
        }
        break;

      case 'gt':
        mongoConditions.push({ [field]: { $gt: Number(val) } });
        break;

      case 'gte':
        mongoConditions.push({ [field]: { $gte: Number(val) } });
        break;

      case 'lt':
        mongoConditions.push({ [field]: { $lt: Number(val) } });
        break;

      case 'lte':
        mongoConditions.push({ [field]: { $lte: Number(val) } });
        break;

      case 'exists':
        mongoConditions.push({ [field]: { $exists: parseBooleanValue(val, true) } });
        break;
    }
  }

  if (mongoConditions.length === 0) {
    return {};
  }

  if (group_operator === 'OR' && mongoConditions.length > 1) {
    // Keep timestamp separate if present
    const timeCond = mongoConditions.find((c) => c['@timestamp']);
    const otherConds = mongoConditions.filter((c) => !c['@timestamp']);

    if (otherConds.length > 0) {
      if (timeCond) {
        return { $and: [timeCond, { $or: otherConds }] };
      }
      return { $or: otherConds };
    }
    return timeCond || {};
  }

  return { $and: mongoConditions };
}

export interface ExecuteHuntParams {
  query: IStructuredHuntQuery;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/**
 * Executes a threat hunting query against SecurityEvent collection with bounded pagination.
 */
export async function executeThreatHunt(params: ExecuteHuntParams) {
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(100, Math.max(1, params.limit || 50));
  const skip = (page - 1) * limit;

  const mongoFilter = buildMongoFilterFromHuntQuery(params.query);

  const sortField = params.sortBy && ALLOWED_FIELDS.has(params.sortBy) ? params.sortBy : '@timestamp';
  const sortDirection = params.sortOrder === 'asc' ? 1 : -1;

  const [events, total] = await Promise.all([
    SecurityEvent.find(mongoFilter)
      .sort({ [sortField]: sortDirection })
      .skip(skip)
      .limit(limit)
      .lean(),
    SecurityEvent.countDocuments(mongoFilter),
  ]);

  return {
    events,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

/**
 * Saved Hunt Queries CRUD
 */
export async function listSavedQueries(username: string, isAdmin = false) {
  const filter = isAdmin
    ? {}
    : { $or: [{ owner: username }, { is_shared: true }] };
  return ThreatHuntQuery.find(filter).sort({ updated_at: -1 }).lean();
}

export async function createSavedQuery(
  data: {
    name: string;
    description?: string;
    query: IStructuredHuntQuery;
    is_shared?: boolean;
    tags?: string[];
  },
  username: string
) {
  if (!data.name || !data.name.trim()) {
    throw ApiError.badRequest('Query name is required');
  }

  // Validate the query conditions
  buildMongoFilterFromHuntQuery(data.query);

  const newQuery = new ThreatHuntQuery({
    name: data.name.trim(),
    description: data.description?.trim() || '',
    query: data.query,
    owner: username,
    is_shared: data.is_shared ?? true,
    tags: Array.isArray(data.tags) ? data.tags.map((t) => t.trim()).filter(Boolean) : [],
  });

  await newQuery.save();

  await recordAudit({
    actor: { username, ip_address: '127.0.0.1' },
    action: 'CREATE_SAVED_HUNT_QUERY',
    target_resource: {
      collection_name: 'threat_hunt_queries',
      resource_id: newQuery._id.toString(),
    },
    status: 'SUCCESS',
    metadata: { name: newQuery.name },
  });

  return newQuery;
}

export async function updateSavedQuery(
  id: string,
  data: Partial<{
    name: string;
    description?: string;
    query: IStructuredHuntQuery;
    is_shared?: boolean;
    tags?: string[];
  }>,
  username: string,
  isAdmin = false
) {
  const existing = await ThreatHuntQuery.findById(id);
  if (!existing) {
    throw ApiError.notFound(`Saved query '${id}' not found`);
  }

  if (existing.owner !== username && !isAdmin) {
    throw ApiError.forbidden('Only query owner or administrators can update this saved query');
  }

  if (data.name !== undefined) existing.name = data.name.trim();
  if (data.description !== undefined) existing.description = data.description.trim();
  if (data.is_shared !== undefined) existing.is_shared = data.is_shared;
  if (data.tags !== undefined) existing.tags = data.tags;
  if (data.query !== undefined) {
    buildMongoFilterFromHuntQuery(data.query);
    existing.query = data.query;
  }

  existing.updated_at = new Date();
  await existing.save();

  await recordAudit({
    actor: { username, ip_address: '127.0.0.1' },
    action: 'UPDATE_SAVED_HUNT_QUERY',
    target_resource: {
      collection_name: 'threat_hunt_queries',
      resource_id: existing._id.toString(),
    },
    status: 'SUCCESS',
    metadata: { name: existing.name },
  });

  return existing;
}

export async function deleteSavedQuery(id: string, username: string, isAdmin = false) {
  const existing = await ThreatHuntQuery.findById(id);
  if (!existing) {
    throw ApiError.notFound(`Saved query '${id}' not found`);
  }

  if (existing.owner !== username && !isAdmin) {
    throw ApiError.forbidden('Only query owner or administrators can delete this saved query');
  }

  await ThreatHuntQuery.findByIdAndDelete(id);

  await recordAudit({
    actor: { username, ip_address: '127.0.0.1' },
    action: 'DELETE_SAVED_HUNT_QUERY',
    target_resource: {
      collection_name: 'threat_hunt_queries',
      resource_id: id,
    },
    status: 'SUCCESS',
    metadata: { name: existing.name },
  });

  return { success: true };
}
