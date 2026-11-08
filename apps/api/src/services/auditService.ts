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

/**
 * Persists an immutable security audit record.
 * Secrets, credentials, and raw tokens are strictly prohibited.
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
      change_delta: params.change_delta || null,
      metadata: params.metadata || null,
    });

    return await logEntry.save();
  } catch (err) {
    console.error('[AuditService] Failed to record audit log:', err);
    return null;
  }
}

