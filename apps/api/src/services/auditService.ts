import { AuditLog, IAuditLog } from '../models/AuditLog.js';
import { Types } from 'mongoose';

export interface RecordAuditParams {
  actor: {
    user_id?: Types.ObjectId | string | null;
    username: string;
    role?: string;
    ip_address: string;
    user_agent?: string;
  };
  action: string;
  target_resource: {
    collection_name: string;
    resource_id: string;
  };
  status: 'SUCCESS' | 'FAILURE';
  change_delta?: {
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
  };
  metadata?: Record<string, unknown>;
}

const SENSITIVE_KEY_PATTERN = /(password|hash|token|secret|api[_-]?key|credential|auth|cookie|jwt)/i;

/**
 * Recursively redacts sensitive credentials, tokens, and cryptographic secrets from audit payloads.
 * Protects against circular references, Mongoose document metadata, and excessive depth.
 */
export function sanitizeAuditPayload<T>(input: T, seen = new WeakSet<object>(), depth = 0): T {
  if (input === null || input === undefined) return input;
  if (typeof input !== 'object') return input;
  if (depth > 8) return '[TRUNCATED]' as unknown as T;

  if (input instanceof Date || input instanceof RegExp) return input;
  if (Types.ObjectId.isValid(input as any) && (input as any)._bsontype === 'ObjectId') {
    return (input as any).toString() as unknown as T;
  }

  // Convert Mongoose documents to plain JS objects if necessary
  const target = typeof (input as any).toObject === 'function' ? (input as any).toObject() : input;

  if (typeof target !== 'object' || target === null) return target;

  if (seen.has(target)) {
    return '[CIRCULAR]' as unknown as T;
  }
  seen.add(target);

  if (Array.isArray(target)) {
    return target.map((item) => sanitizeAuditPayload(item, seen, depth + 1)) as unknown as T;
  }

  const cleaned: Record<string, any> = {};
  for (const [key, value] of Object.entries(target)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      cleaned[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      cleaned[key] = sanitizeAuditPayload(value, seen, depth + 1);
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned as T;
}

/**
 * Persists an immutable security audit record.
 * Secrets, credentials, and raw tokens are strictly prohibited and automatically redacted.
 */
export async function recordAudit(params: RecordAuditParams): Promise<IAuditLog | null> {
  try {
    const formattedUserId =
      params.actor.user_id && Types.ObjectId.isValid(params.actor.user_id)
        ? new Types.ObjectId(params.actor.user_id)
        : null;

    const logEntry = new AuditLog({
      timestamp: new Date(),
      actor: {
        user_id: formattedUserId,
        username: params.actor.username || 'ANONYMOUS',
        role: params.actor.role || 'UNKNOWN',
        ip_address: params.actor.ip_address || '127.0.0.1',
        user_agent: params.actor.user_agent || 'Unknown',
      },
      action: params.action,
      target_resource: params.target_resource,
      status: params.status,
      change_delta: params.change_delta ? sanitizeAuditPayload(params.change_delta) : null,
      metadata: params.metadata ? sanitizeAuditPayload(params.metadata) : null,
    });

    return await logEntry.save();
  } catch (err) {
    console.error('[AuditService] Failed to record audit log:', err);
    return null;
  }
}

