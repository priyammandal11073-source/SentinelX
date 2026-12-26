import crypto from 'crypto';
import { Types } from 'mongoose';
import {
  ResponsePlaybook,
  IResponsePlaybook,
  ALLOWLISTED_ACTION_TYPES,
  SENSITIVE_ACTION_TYPES,
  PlaybookActionType,
  IPlaybookAction,
} from '../models/ResponsePlaybook.js';
import {
  PlaybookExecution,
  IPlaybookExecution,
  ExecutionStatus,
  IActionResult,
  IExecutionTarget,
} from '../models/PlaybookExecution.js';
import { Endpoint, IEndpoint } from '../models/Endpoint.js';
import { Alert, IAlert } from '../models/Alert.js';
import { Incident, IIncident } from '../models/Incident.js';
import { createSafeRegExp } from '../utils/regex.js';
import { Agent, IAgent } from '../models/Agent.js';
import { revokeEndpointAgent } from './agentService.js';
import { createIncident, addIncidentComment } from './incidentService.js';
import { recordAudit } from './auditService.js';
import { broadcastAnalystNotification } from './socketService.js';
import { ApiError } from '../utils/errors.js';

export interface ServiceActor {
  user_id: string;
  username: string;
  role: string;
  permissions?: Array<{ module: string; actions: string[] }>;
  ip_address?: string;
  user_agent?: string;
}

function actorHasPermission(actor: ServiceActor, moduleName: string, action: string): boolean {
  if (actor.role === 'ADMIN') return true;
  if (!Array.isArray(actor.permissions)) return false;
  const target = moduleName.toLowerCase();
  return actor.permissions.some(
    (p) => (p.module === '*' || p.module.toLowerCase() === target) && p.actions.includes(action)
  );
}

/**
 * Enforces target-module RBAC permissions for every action in a playbook before execution or approval.
 */
export function assertPlaybookActionPermissions(
  actions: Array<{ action_type: PlaybookActionType }>,
  actor: ServiceActor
): void {
  for (const act of actions) {
    switch (act.action_type) {
      case 'REVOKE_AGENT_CREDENTIAL':
        if (actor.role !== 'ADMIN') {
          throw ApiError.forbidden(
            'Action REVOKE_AGENT_CREDENTIAL requires ADMIN privileges',
            'FORBIDDEN_INSUFFICIENT_ROLE'
          );
        }
        break;
      case 'CREATE_INCIDENT_FROM_ALERT':
        if (
          actor.role !== 'ADMIN' &&
          actor.role !== 'SOC_MANAGER' &&
          actor.role !== 'INCIDENT_RESPONDER' &&
          !actorHasPermission(actor, 'incidents', 'CREATE')
        ) {
          throw ApiError.forbidden(
            'Action CREATE_INCIDENT_FROM_ALERT requires incidents:CREATE permission',
            'FORBIDDEN_INSUFFICIENT_ROLE'
          );
        }
        break;
      case 'UPDATE_INCIDENT':
        if (
          actor.role !== 'ADMIN' &&
          actor.role !== 'SOC_MANAGER' &&
          actor.role !== 'INCIDENT_RESPONDER' &&
          !actorHasPermission(actor, 'incidents', 'UPDATE')
        ) {
          throw ApiError.forbidden(
            'Action UPDATE_INCIDENT requires incidents:UPDATE permission',
            'FORBIDDEN_INSUFFICIENT_ROLE'
          );
        }
        break;
      case 'MARK_ENDPOINT_INVESTIGATING':
      case 'REQUEST_ENDPOINT_TELEMETRY':
        if (
          actor.role !== 'ADMIN' &&
          actor.role !== 'SOC_MANAGER' &&
          !actorHasPermission(actor, 'endpoints', 'UPDATE')
        ) {
          throw ApiError.forbidden(
            `Action ${act.action_type} requires endpoints:UPDATE permission`,
            'FORBIDDEN_INSUFFICIENT_ROLE'
          );
        }
        break;
      default:
        break;
    }
  }
}

export interface CreatePlaybookParams {
  name: string;
  description: string;
  category?: string;
  severity?: string;
  enabled?: boolean;
  trigger_type?: string;
  trigger_conditions?: Record<string, any>;
  actions: Array<{
    action_type: PlaybookActionType;
    name: string;
    description?: string;
    params?: Record<string, any>;
    requires_approval?: boolean;
  }>;
}

export interface UpdatePlaybookParams {
  name?: string;
  description?: string;
  category?: string;
  severity?: string;
  enabled?: boolean;
  trigger_type?: string;
  trigger_conditions?: Record<string, any>;
  actions?: Array<{
    action_type: PlaybookActionType;
    name: string;
    description?: string;
    params?: Record<string, any>;
    requires_approval?: boolean;
  }>;
  change_summary?: string;
}

export interface RequestExecutionParams {
  target?: IExecutionTarget;
  execution_reason: string;
  idempotency_key?: string;
  trigger_source?: 'MANUAL' | 'ALERT' | 'INCIDENT' | 'DETECTION_RULE';
}

/**
 * Validates that all actions belong strictly to the allowlisted action set.
 */
export function validateActions(
  actions: Array<{ action_type: any; name: string; requires_approval?: boolean }>
): IPlaybookAction[] {
  if (!Array.isArray(actions) || actions.length === 0) {
    throw ApiError.badRequest('At least one action is required in a playbook');
  }

  return actions.map((act, index) => {
    if (!act.action_type || !ALLOWLISTED_ACTION_TYPES.includes(act.action_type)) {
      throw ApiError.badRequest(
        `Action type '${act.action_type}' is not recognized or not allowlisted. Allowlisted actions: ${ALLOWLISTED_ACTION_TYPES.join(
          ', '
        )}`
      );
    }
    if (!act.name || !act.name.trim()) {
      throw ApiError.badRequest(`Action name is required for action at index ${index}`);
    }

    const isSensitive = SENSITIVE_ACTION_TYPES.includes(act.action_type);
    const requiresApproval = isSensitive || Boolean(act.requires_approval);

    return {
      action_id: `act-${index + 1}`,
      order: index + 1,
      action_type: act.action_type,
      name: act.name.trim(),
      description: (act as any).description?.trim(),
      params: (act as any).params || {},
      requires_approval: requiresApproval,
    };
  });
}

/**
 * Resolves a playbook by MongoDB _id or custom playbook_id string.
 */
export async function resolvePlaybook(idOrPlaybookId: string): Promise<IResponsePlaybook> {
  const query = Types.ObjectId.isValid(idOrPlaybookId)
    ? { $or: [{ _id: idOrPlaybookId }, { playbook_id: idOrPlaybookId }] }
    : { playbook_id: idOrPlaybookId };

  const playbook = await ResponsePlaybook.findOne(query);
  if (!playbook) {
    throw ApiError.notFound(`Playbook '${idOrPlaybookId}' not found`);
  }
  return playbook;
}

/**
 * PLAYBOOK MANAGEMENT CRUD
 */
export async function createPlaybook(
  params: CreatePlaybookParams,
  actor: ServiceActor
): Promise<IResponsePlaybook> {
  if (!params.name || !params.name.trim()) {
    throw ApiError.badRequest('Playbook name is required');
  }
  if (!params.description || !params.description.trim()) {
    throw ApiError.badRequest('Playbook description is required');
  }

  const validatedActions = validateActions(params.actions);
  const isSensitive = validatedActions.some((a) => a.requires_approval);

  const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const playbookId = `PB-${Date.now().toString().slice(-6)}-${randomSuffix}`;

  const initialSnapshot = {
    version: 1,
    snapshot: {
      name: params.name.trim(),
      description: params.description.trim(),
      category: params.category || 'INVESTIGATION',
      severity: params.severity || 'MEDIUM',
      actions: validatedActions,
    },
    changed_by: actor.username,
    changed_at: new Date(),
    change_summary: 'Initial playbook definition created',
  };

  const playbook = await ResponsePlaybook.create({
    playbook_id: playbookId,
    name: params.name.trim(),
    description: params.description.trim(),
    category: (params.category || 'INVESTIGATION') as any,
    severity: (params.severity || 'MEDIUM') as any,
    enabled: params.enabled !== undefined ? params.enabled : true,
    version: 1,
    trigger_type: (params.trigger_type || 'MANUAL') as any,
    trigger_conditions: params.trigger_conditions,
    actions: validatedActions,
    is_sensitive: isSensitive,
    version_history: [initialSnapshot],
    created_by: actor.username,
    updated_by: actor.username,
  });

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'PLAYBOOK_CREATED',
    target_resource: {
      collection_name: 'response_playbooks',
      resource_id: playbook.playbook_id,
    },
    status: 'SUCCESS',
    metadata: {
      playbook_id: playbook.playbook_id,
      name: playbook.name,
      is_sensitive: playbook.is_sensitive,
      action_count: validatedActions.length,
    },
  });

  return playbook;
}

export async function listPlaybooks(params: {
  search?: string;
  category?: string;
  severity?: string;
  enabled?: boolean;
}): Promise<IResponsePlaybook[]> {
  const query: any = {};

  if (params.search && params.search.trim()) {
    const s = params.search.trim();
    const regex = createSafeRegExp(s, 'i');
    query.$or = [{ playbook_id: regex }, { name: regex }, { description: regex }];
  }

  if (params.category && params.category !== 'all') {
    query.category = params.category;
  }

  if (params.severity && params.severity !== 'all') {
    query.severity = params.severity;
  }

  if (params.enabled !== undefined) {
    query.enabled = params.enabled;
  }

  return ResponsePlaybook.find(query).sort({ created_at: -1 });
}

export async function getPlaybook(idOrPlaybookId: string): Promise<IResponsePlaybook> {
  return resolvePlaybook(idOrPlaybookId);
}

export async function updatePlaybook(
  idOrPlaybookId: string,
  params: UpdatePlaybookParams,
  actor: ServiceActor
): Promise<IResponsePlaybook> {
  const playbook = await resolvePlaybook(idOrPlaybookId);

  // Preserve previous state in immutable version history
  const previousSnapshot = {
    version: playbook.version,
    snapshot: {
      name: playbook.name,
      description: playbook.description,
      category: playbook.category,
      severity: playbook.severity,
      actions: playbook.actions,
      trigger_type: playbook.trigger_type,
    },
    changed_by: actor.username,
    changed_at: new Date(),
    change_summary: params.change_summary || `Updated to version ${playbook.version + 1}`,
  };

  if (params.name !== undefined) playbook.name = params.name.trim();
  if (params.description !== undefined) playbook.description = params.description.trim();
  if (params.category !== undefined) playbook.category = params.category as any;
  if (params.severity !== undefined) playbook.severity = params.severity as any;
  if (params.enabled !== undefined) playbook.enabled = params.enabled;
  if (params.trigger_type !== undefined) playbook.trigger_type = params.trigger_type as any;
  if (params.trigger_conditions !== undefined) playbook.trigger_conditions = params.trigger_conditions;

  if (params.actions !== undefined) {
    const validated = validateActions(params.actions);
    playbook.actions = validated;
    playbook.is_sensitive = validated.some(
      (a) => a.requires_approval || SENSITIVE_ACTION_TYPES.includes(a.action_type)
    );
  }

  playbook.version += 1;
  playbook.updated_by = actor.username;
  playbook.version_history.unshift(previousSnapshot);

  await playbook.save();

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'PLAYBOOK_UPDATED',
    target_resource: {
      collection_name: 'response_playbooks',
      resource_id: playbook.playbook_id,
    },
    status: 'SUCCESS',
    metadata: {
      playbook_id: playbook.playbook_id,
      new_version: playbook.version,
    },
  });

  return playbook;
}

export async function togglePlaybookEnabled(
  idOrPlaybookId: string,
  enabled: boolean,
  actor: ServiceActor
): Promise<IResponsePlaybook> {
  const playbook = await resolvePlaybook(idOrPlaybookId);
  playbook.enabled = enabled;
  playbook.updated_by = actor.username;
  await playbook.save();

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: enabled ? 'PLAYBOOK_ENABLED' : 'PLAYBOOK_DISABLED',
    target_resource: {
      collection_name: 'response_playbooks',
      resource_id: playbook.playbook_id,
    },
    status: 'SUCCESS',
    metadata: {
      playbook_id: playbook.playbook_id,
      enabled,
    },
  });

  return playbook;
}

export async function deletePlaybook(idOrPlaybookId: string, actor: ServiceActor): Promise<void> {
  const playbook = await resolvePlaybook(idOrPlaybookId);
  await ResponsePlaybook.findByIdAndDelete(playbook._id);

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'PLAYBOOK_DELETED',
    target_resource: {
      collection_name: 'response_playbooks',
      resource_id: playbook.playbook_id,
    },
    status: 'SUCCESS',
    metadata: {
      playbook_id: playbook.playbook_id,
      name: playbook.name,
    },
  });
}

/**
 * PLAYBOOK EXECUTION & LIFECYCLE
 */
export async function requestPlaybookExecution(
  idOrPlaybookId: string,
  params: RequestExecutionParams,
  actor: ServiceActor
): Promise<IPlaybookExecution> {
  const playbook = await resolvePlaybook(idOrPlaybookId);

  if (!playbook.enabled) {
    throw ApiError.badRequest(
      `Playbook '${playbook.name}' (${playbook.playbook_id}) is currently disabled. Enable it before triggering executions.`
    );
  }

  if (!params.execution_reason || !params.execution_reason.trim()) {
    throw ApiError.badRequest('Mandatory execution reason is required');
  }

  // Idempotency check: prevent duplicate submissions with the same key
  if (params.idempotency_key && params.idempotency_key.trim()) {
    const existing = await PlaybookExecution.findOne({
      idempotency_key: params.idempotency_key.trim(),
    });
    if (existing) {
      return existing;
    }
  }

  // Active target conflict detection: prevent overlapping concurrent executions on the same target
  const target = params.target || {};
  if (target.endpoint_id || target.alert_id || target.incident_id) {
    const activeConflict = await PlaybookExecution.findOne({
      playbook_id: playbook.playbook_id,
      status: { $in: ['PENDING_APPROVAL', 'APPROVED', 'RUNNING'] },
      $or: [
        ...(target.endpoint_id ? [{ 'target.endpoint_id': target.endpoint_id }] : []),
        ...(target.alert_id ? [{ 'target.alert_id': target.alert_id }] : []),
        ...(target.incident_id ? [{ 'target.incident_id': target.incident_id }] : []),
      ],
    });

    if (activeConflict) {
      throw ApiError.conflict(
        `A playbook execution is already in progress or awaiting approval for this target (Execution: ${activeConflict.execution_id})`
      );
    }
  }

  // Determine if approval is required
  const requiresApproval = playbook.is_sensitive || playbook.actions.some((a) => a.requires_approval);

  // Enforce per-action target-module RBAC when executing immediately without approval
  if (!requiresApproval) {
    assertPlaybookActionPermissions(playbook.actions, actor);
  }

  const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const executionId = `EXEC-${Date.now().toString().slice(-6)}-${randomSuffix}`;

  const initialActionResults: IActionResult[] = playbook.actions.map((act) => ({
    action_id: act.action_id,
    order: act.order,
    action_type: act.action_type,
    status: 'PENDING',
  }));

  const execution = await PlaybookExecution.create({
    execution_id: executionId,
    playbook_id: playbook.playbook_id,
    playbook_name: playbook.name,
    playbook_version: playbook.version,
    playbook_snapshot: {
      name: playbook.name,
      description: playbook.description,
      category: playbook.category,
      severity: playbook.severity,
      actions: playbook.actions,
    },
    idempotency_key: params.idempotency_key?.trim(),
    trigger_source: params.trigger_source || 'MANUAL',
    status: requiresApproval ? 'PENDING_APPROVAL' : 'APPROVED',
    target,
    execution_reason: params.execution_reason.trim(),
    requested_by: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
    },
    requested_at: new Date(),
    approval: {
      required: requiresApproval,
      status: requiresApproval ? 'PENDING' : 'NOT_REQUIRED',
      expires_at: requiresApproval ? new Date(Date.now() + 24 * 3600 * 1000) : undefined, // 24-hr TTL
    },
    actions_results: initialActionResults,
  });

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: requiresApproval
      ? 'PLAYBOOK_EXECUTION_REQUESTED_PENDING_APPROVAL'
      : 'PLAYBOOK_EXECUTION_REQUESTED',
    target_resource: {
      collection_name: 'playbook_executions',
      resource_id: execution.execution_id,
    },
    status: 'SUCCESS',
    metadata: {
      execution_id: execution.execution_id,
      playbook_id: playbook.playbook_id,
      requires_approval: requiresApproval,
      target,
    },
  });

  // If no approval is required, proceed immediately to execution
  if (!requiresApproval) {
    return runExecution(execution.execution_id, actor);
  }

  return execution;
}

/**
 * APPROVE EXECUTION
 */
export async function approveExecution(
  executionId: string,
  rationale: string,
  actor: ServiceActor
): Promise<IPlaybookExecution> {
  if (!rationale || !rationale.trim()) {
    throw ApiError.badRequest('Mandatory approval rationale is required');
  }

  const existing = await PlaybookExecution.findOne({ execution_id: executionId });
  if (!existing) {
    throw ApiError.notFound(`Execution '${executionId}' not found`);
  }

  if (existing.status !== 'PENDING_APPROVAL') {
    throw ApiError.badRequest(
      `Cannot approve execution '${executionId}' with current status '${existing.status}'`
    );
  }

  const now = new Date();
  // Check expiration
  if (existing.approval.expires_at && now > existing.approval.expires_at) {
    await PlaybookExecution.updateOne(
      { execution_id: executionId, status: 'PENDING_APPROVAL' },
      { $set: { status: 'EXPIRED', 'approval.status': 'EXPIRED' } }
    );
    throw ApiError.badRequest('This approval request has expired');
  }

  // Four-Eyes Principle / Separation of Duties:
  // Requesters cannot approve their own execution requests unless they hold explicit ADMIN privileges
  if (
    existing.requested_by?.user_id &&
    actor.user_id &&
    existing.requested_by.user_id.toString() === actor.user_id.toString() &&
    actor.role !== 'ADMIN'
  ) {
    throw ApiError.forbidden(
      'Separation of duties violation: Requesters cannot approve their own playbook execution requests',
      'SELF_APPROVAL_PROHIBITED'
    );
  }

  // Enforce per-action target-module permissions for the approving operator
  assertPlaybookActionPermissions(existing.playbook_snapshot?.actions || [], actor);

  // Atomic transition from PENDING_APPROVAL -> APPROVED to prevent double execution race
  const execution = await PlaybookExecution.findOneAndUpdate(
    {
      execution_id: executionId,
      status: 'PENDING_APPROVAL',
      $or: [
        { 'approval.expires_at': { $exists: false } },
        { 'approval.expires_at': null },
        { 'approval.expires_at': { $gt: now } },
      ],
    },
    {
      $set: {
        status: 'APPROVED',
        'approval.status': 'APPROVED',
        'approval.approver': {
          user_id: actor.user_id,
          username: actor.username,
          role: actor.role,
        },
        'approval.decided_at': now,
        'approval.rationale': rationale.trim(),
      },
    },
    { new: true }
  );

  if (!execution) {
    const latest = await PlaybookExecution.findOne({ execution_id: executionId });
    throw ApiError.badRequest(
      `Cannot approve execution '${executionId}' with current status '${latest?.status || 'UNKNOWN'}'`
    );
  }

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'PLAYBOOK_EXECUTION_APPROVED',
    target_resource: {
      collection_name: 'playbook_executions',
      resource_id: execution.execution_id,
    },
    status: 'SUCCESS',
    metadata: {
      execution_id: execution.execution_id,
      playbook_id: execution.playbook_id,
      rationale: rationale.trim(),
    },
  });

  // Execute approved actions immediately
  return runExecution(execution.execution_id, actor);
}

/**
 * REJECT EXECUTION
 */
export async function rejectExecution(
  executionId: string,
  rationale: string,
  actor: ServiceActor
): Promise<IPlaybookExecution> {
  if (!rationale || !rationale.trim()) {
    throw ApiError.badRequest('Mandatory rejection rationale is required');
  }

  const execution = await PlaybookExecution.findOneAndUpdate(
    { execution_id: executionId, status: 'PENDING_APPROVAL' },
    {
      $set: {
        status: 'REJECTED',
        'approval.status': 'REJECTED',
        'approval.approver': {
          user_id: actor.user_id,
          username: actor.username,
          role: actor.role,
        },
        'approval.decided_at': new Date(),
        'approval.rationale': rationale.trim(),
      },
    },
    { new: true }
  );

  if (!execution) {
    const existing = await PlaybookExecution.findOne({ execution_id: executionId });
    if (!existing) {
      throw ApiError.notFound(`Execution '${executionId}' not found`);
    }
    throw ApiError.badRequest(
      `Cannot reject execution '${executionId}' with current status '${existing.status}'`
    );
  }

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'PLAYBOOK_EXECUTION_REJECTED',
    target_resource: {
      collection_name: 'playbook_executions',
      resource_id: execution.execution_id,
    },
    status: 'SUCCESS',
    metadata: {
      execution_id: execution.execution_id,
      playbook_id: execution.playbook_id,
      rationale: rationale.trim(),
    },
  });

  return execution;
}

/**
 * CANCEL EXECUTION
 */
export async function cancelExecution(
  executionId: string,
  reason: string,
  actor: ServiceActor
): Promise<IPlaybookExecution> {
  const execution = await PlaybookExecution.findOneAndUpdate(
    { execution_id: executionId, status: { $in: ['PENDING_APPROVAL', 'APPROVED'] } },
    {
      $set: {
        status: 'CANCELLED',
        cancellation: {
          cancelled_by: actor.username,
          cancelled_at: new Date(),
          reason: reason?.trim() || 'Cancelled by analyst',
        },
      },
    },
    { new: true }
  );

  if (!execution) {
    const existing = await PlaybookExecution.findOne({ execution_id: executionId });
    if (!existing) {
      throw ApiError.notFound(`Execution '${executionId}' not found`);
    }
    throw ApiError.badRequest(
      `Cannot cancel execution '${executionId}' with current status '${existing.status}'`
    );
  }

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: 'PLAYBOOK_EXECUTION_CANCELLED',
    target_resource: {
      collection_name: 'playbook_executions',
      resource_id: execution.execution_id,
    },
    status: 'SUCCESS',
    metadata: {
      execution_id: execution.execution_id,
      reason: execution.cancellation?.reason,
    },
  });

  return execution;
}

/**
 * EXECUTE ACTIONS SEQUENTIALLY
 */
export async function runExecution(
  executionId: string,
  actor: ServiceActor
): Promise<IPlaybookExecution> {
  // Atomically claim APPROVED -> RUNNING to prevent duplicate concurrent execution
  const execution = await PlaybookExecution.findOneAndUpdate(
    { execution_id: executionId, status: 'APPROVED' },
    { $set: { status: 'RUNNING', started_at: new Date() } },
    { new: true }
  );
  if (!execution) {
    const existing = await PlaybookExecution.findOne({ execution_id: executionId });
    if (!existing) {
      throw ApiError.notFound(`Execution '${executionId}' not found`);
    }
    throw ApiError.conflict(
      `Execution '${executionId}' cannot start from current status '${existing.status}'`
    );
  }

  const actions = execution.playbook_snapshot.actions || [];
  let executionHasFailure = false;

  for (let i = 0; i < actions.length; i++) {
    const action = actions[i];
    let resultItem: IActionResult | undefined = execution.actions_results.find(
      (r) => r.action_id === action.action_id
    );
    if (!resultItem) {
      resultItem = {
        action_id: action.action_id,
        order: action.order,
        action_type: action.action_type,
        status: 'PENDING',
      };
      execution.actions_results.push(resultItem);
    }

    resultItem.started_at = new Date();
    resultItem.status = 'RUNNING';

    try {
      const output = await executeSingleAction(action, execution.target, actor);
      resultItem.completed_at = new Date();
      resultItem.status = output.unsupported ? 'UNSUPPORTED' : 'COMPLETED';
      resultItem.output = output;

      if (output.unsupported) {
        // Honest reporting for unsupported capabilities like ISOLATE_ENDPOINT
        executionHasFailure = true;
      }
    } catch (err: any) {
      resultItem.completed_at = new Date();
      resultItem.status = 'FAILED';
      resultItem.error = err.message || 'Action execution error';
      executionHasFailure = true;
    }
  }

  execution.status = executionHasFailure ? 'FAILED' : 'COMPLETED';
  execution.completed_at = new Date();
  if (executionHasFailure) {
    execution.error_summary = 'One or more playbook actions failed or are unsupported by endpoint capabilities';
  }
  await execution.save();

  await recordAudit({
    actor: {
      user_id: actor.user_id,
      username: actor.username,
      role: actor.role,
      ip_address: actor.ip_address || '127.0.0.1',
      user_agent: actor.user_agent,
    },
    action: execution.status === 'COMPLETED' ? 'PLAYBOOK_EXECUTION_COMPLETED' : 'PLAYBOOK_EXECUTION_FAILED',
    target_resource: {
      collection_name: 'playbook_executions',
      resource_id: execution.execution_id,
    },
    status: execution.status === 'COMPLETED' ? 'SUCCESS' : 'FAILURE',
    metadata: {
      execution_id: execution.execution_id,
      playbook_id: execution.playbook_id,
      status: execution.status,
    },
  });

  return execution;
}

/**
 * Dispatches an individual allowlisted action against SentinelX subsystems.
 */
async function executeSingleAction(
  action: IPlaybookAction,
  target: IExecutionTarget,
  actor: ServiceActor
): Promise<Record<string, any>> {
  assertPlaybookActionPermissions([action], actor);
  switch (action.action_type) {
    case 'REVOKE_AGENT_CREDENTIAL': {
      const targetEndpoint = target.endpoint_id;
      if (!targetEndpoint) {
        throw new Error('Target endpoint_id is required to revoke agent credentials');
      }
      const res = await revokeEndpointAgent(targetEndpoint, {
        user_id: actor.user_id,
        username: actor.username,
        ipAddress: actor.ip_address || '127.0.0.1',
      });
      return {
        message: 'Endpoint agent credentials revoked successfully',
        endpoint_id: targetEndpoint,
        revocation: res,
      };
    }

    case 'MARK_ENDPOINT_INVESTIGATING': {
      const targetEndpoint = target.endpoint_id;
      if (!targetEndpoint) {
        throw new Error('Target endpoint_id is required to mark endpoint for investigation');
      }

      const query = Types.ObjectId.isValid(targetEndpoint)
        ? { $or: [{ _id: targetEndpoint }, { endpoint_id: targetEndpoint }] }
        : { endpoint_id: targetEndpoint };

      const ep = await Endpoint.findOne(query);
      if (!ep) {
        throw new Error(`Endpoint '${targetEndpoint}' not found`);
      }

      ep.is_investigating = true;
      ep.tags = Array.from(new Set([...(ep.tags || []), 'INVESTIGATING', 'PLAYBOOK_FLAGGED']));
      await ep.save();

      return {
        message: 'Endpoint flagged for active investigation',
        endpoint_id: ep.endpoint_id,
        is_investigating: ep.is_investigating,
        tags: ep.tags,
      };
    }

    case 'REQUEST_ENDPOINT_TELEMETRY': {
      const targetEndpoint = target.endpoint_id;
      if (!targetEndpoint) {
        throw new Error('Target endpoint_id is required to request endpoint telemetry');
      }

      const query = Types.ObjectId.isValid(targetEndpoint)
        ? { $or: [{ _id: targetEndpoint }, { endpoint_id: targetEndpoint }] }
        : { endpoint_id: targetEndpoint };

      const ep = await Endpoint.findOne(query);
      if (!ep) {
        throw new Error(`Endpoint '${targetEndpoint}' not found`);
      }

      // Mark telemetry request flag
      ep.tags = Array.from(new Set([...(ep.tags || []), 'TELEMETRY_REQUESTED']));
      await ep.save();

      return {
        message: 'Telemetry collection priority request queued for endpoint agent',
        endpoint_id: ep.endpoint_id,
        requested_at: new Date().toISOString(),
      };
    }

    case 'CREATE_INCIDENT_FROM_ALERT': {
      const targetAlertId = target.alert_id;
      if (!targetAlertId) {
        throw new Error('Target alert_id is required to create an incident');
      }

      const alert = await Alert.findOne({ alert_id: targetAlertId });
      if (!alert) {
        throw new Error(`Alert '${targetAlertId}' not found`);
      }

      const incident = await createIncident(
        {
          title: `Automated Playbook Incident: ${alert.title}`,
          description: `Auto-generated incident from Alert ${alert.alert_id} via response playbook.`,
          severity: alert.severity as any,
          priority: 'P2',
          classification: 'SECURITY_INCIDENT',
          alert_ids: [alert.alert_id],
        },
        actor
      );

      return {
        message: 'Incident created from source alert successfully',
        incident_id: incident.incident_id,
        title: incident.title,
      };
    }

    case 'UPDATE_INCIDENT': {
      const targetIncidentId = target.incident_id;
      if (!targetIncidentId) {
        throw new Error('Target incident_id is required to update an incident');
      }

      const noteText = action.params?.note || 'Automated response playbook action executed.';
      const commentRes = await addIncidentComment(
        targetIncidentId,
        `[Playbook Action: ${action.name}] ${noteText}`,
        actor
      );

      return {
        message: 'Incident timeline and response comments updated',
        incident_id: targetIncidentId,
        comment_id: (commentRes as any).id,
      };
    }

    case 'NOTIFY_ANALYSTS': {
      const notifyMessage = action.params?.message || `Playbook notification triggered for investigation.`;
      const dispatchedAt = new Date().toISOString();
      broadcastAnalystNotification({
        action_name: action.name,
        message: notifyMessage,
        triggered_by: actor.username,
        target,
        dispatched_at: dispatchedAt,
      });
      return {
        message: 'Notification dispatched to SOC analysts',
        channel: 'in_app_socket',
        details: notifyMessage,
        dispatched_at: dispatchedAt,
      };
    }

    case 'ISOLATE_ENDPOINT': {
      // HONEST CAPABILITY REPORTING:
      // Current Windows and Linux telemetry agents collect logs via Winevent/journald.
      // They do not incorporate a WFP/NDIS network driver or iptables isolation mechanism.
      return {
        unsupported: true,
        message:
          'Endpoint network isolation is not supported by current agent version. The installed telemetry agent lacks filtering driver capabilities for network isolation. Manual containment required.',
        endpoint_id: target.endpoint_id,
        guidance: 'Perform manual network containment at switch/firewall level.',
      };
    }

    default:
      throw new Error(`Unsupported action type: ${(action as any).action_type}`);
  }
}

/**
 * LIST EXECUTIONS WITH FILTERS & PAGINATION
 */
export async function listExecutions(params: {
  playbook_id?: string;
  status?: string;
  endpoint_id?: string;
  alert_id?: string;
  incident_id?: string;
  page?: number;
  limit?: number;
}): Promise<{
  executions: IPlaybookExecution[];
  pagination: { total: number; page: number; limit: number; total_pages: number };
}> {
  const query: any = {};

  if (params.playbook_id) {
    query.playbook_id = params.playbook_id;
  }
  if (params.status && params.status !== 'all') {
    query.status = params.status;
  }
  if (params.endpoint_id) {
    query['target.endpoint_id'] = params.endpoint_id;
  }
  if (params.alert_id) {
    query['target.alert_id'] = params.alert_id;
  }
  if (params.incident_id) {
    query['target.incident_id'] = params.incident_id;
  }

  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.max(1, Math.min(100, Number(params.limit) || 25));
  const skip = (page - 1) * limit;

  const [executions, total] = await Promise.all([
    PlaybookExecution.find(query).sort({ requested_at: -1 }).skip(skip).limit(limit),
    PlaybookExecution.countDocuments(query),
  ]);

  return {
    executions,
    pagination: {
      total,
      page,
      limit,
      total_pages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getExecutionById(executionId: string): Promise<IPlaybookExecution> {
  const execution = await PlaybookExecution.findOne({ execution_id: executionId });
  if (!execution) {
    throw ApiError.notFound(`Execution '${executionId}' not found`);
  }
  return execution;
}

export async function getPendingApprovals(): Promise<IPlaybookExecution[]> {
  const now = new Date();
  return PlaybookExecution.find({
    status: 'PENDING_APPROVAL',
    $or: [{ 'approval.expires_at': { $exists: false } }, { 'approval.expires_at': { $gt: now } }],
  }).sort({ requested_at: -1 });
}
