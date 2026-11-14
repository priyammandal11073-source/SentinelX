export type PlaybookCategory =
  | 'CONTAINMENT'
  | 'INVESTIGATION'
  | 'REMEDIATION'
  | 'NOTIFICATION'
  | 'INCIDENT_TRIAGE'
  | 'CUSTOM';

export type PlaybookSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';

export type PlaybookTriggerType = 'MANUAL' | 'ALERT_TRIGGERED' | 'INCIDENT_DECLARED';

export const ALLOWLISTED_ACTION_TYPES = [
  'REVOKE_AGENT_CREDENTIAL',
  'MARK_ENDPOINT_INVESTIGATING',
  'REQUEST_ENDPOINT_TELEMETRY',
  'CREATE_INCIDENT_FROM_ALERT',
  'UPDATE_INCIDENT',
  'NOTIFY_ANALYSTS',
  'ISOLATE_ENDPOINT',
] as const;

export type PlaybookActionType = (typeof ALLOWLISTED_ACTION_TYPES)[number];

export const SENSITIVE_ACTION_TYPES: PlaybookActionType[] = [
  'REVOKE_AGENT_CREDENTIAL',
  'ISOLATE_ENDPOINT',
];

export interface IPlaybookAction {
  action_id: string;
  order: number;
  action_type: PlaybookActionType;
  name: string;
  description?: string;
  params?: Record<string, any>;
  requires_approval: boolean;
}

export interface IPlaybookVersionSnapshot {
  version: number;
  snapshot: Record<string, any>;
  changed_by: string;
  changed_at: string;
  change_summary?: string;
}

export interface IResponsePlaybook {
  _id?: string;
  playbook_id: string;
  name: string;
  description: string;
  category: PlaybookCategory;
  severity: PlaybookSeverity;
  enabled: boolean;
  version: number;
  trigger_type: PlaybookTriggerType;
  trigger_conditions?: {
    min_severity?: string;
    rule_ids?: string[];
    alert_title_match?: string;
    match_all_endpoints?: boolean;
  };
  actions: IPlaybookAction[];
  is_sensitive: boolean;
  version_history?: IPlaybookVersionSnapshot[];
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

export interface CreatePlaybookPayload {
  name: string;
  description: string;
  category: PlaybookCategory;
  severity: PlaybookSeverity;
  enabled?: boolean;
  trigger_type?: PlaybookTriggerType;
  trigger_conditions?: Record<string, any>;
  actions: Array<{
    action_type: PlaybookActionType;
    name: string;
    description?: string;
    params?: Record<string, any>;
    requires_approval?: boolean;
  }>;
}

export interface UpdatePlaybookPayload {
  name?: string;
  description?: string;
  category?: PlaybookCategory;
  severity?: PlaybookSeverity;
  enabled?: boolean;
  trigger_type?: PlaybookTriggerType;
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

export type ExecutionStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'REJECTED'
  | 'EXPIRED';

export type ActionExecutionStatus =
  | 'PENDING'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'UNSUPPORTED'
  | 'SKIPPED';

export interface IActionResult {
  action_id: string;
  order: number;
  action_type: string;
  name?: string;
  duration_ms?: number;
  status: ActionExecutionStatus;
  started_at?: string;
  completed_at?: string;
  output?: Record<string, any>;
  error?: string;
}

export interface IExecutionTarget {
  type?: 'ENDPOINT' | 'ALERT' | 'INCIDENT';
  id?: string;
  endpoint_id?: string;
  hostname?: string;
  ip?: string;
  title?: string;
  alert_id?: string;
  incident_id?: string;
}

export interface IPlaybookExecution {
  _id?: string;
  execution_id: string;
  playbook_id: string;
  playbook_name: string;
  playbook_version: number;
  playbook_snapshot: Record<string, any>;
  idempotency_key?: string;
  trigger_source: 'MANUAL' | 'ALERT' | 'INCIDENT' | 'DETECTION_RULE';
  status: ExecutionStatus;
  target: IExecutionTarget;
  execution_reason: string;
  requested_by: {
    user_id: string;
    username: string;
    role: string;
  };
  requested_at: string;
  approval: {
    required: boolean;
    status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'NOT_REQUIRED';
    approver?: {
      user_id: string;
      username: string;
      role: string;
    };
    decided_at?: string;
    rationale?: string;
    expires_at?: string;
  };
  cancellation?: {
    cancelled_by?: string;
    cancelled_at?: string;
    reason?: string;
  };
  started_at?: string;
  completed_at?: string;
  actions_results: IActionResult[];
  error_summary?: string;
  created_at: string;
  updated_at: string;
}

export interface RequestExecutionPayload {
  target?: IExecutionTarget;
  execution_reason: string;
  idempotency_key?: string;
  trigger_source?: 'MANUAL' | 'ALERT' | 'INCIDENT' | 'DETECTION_RULE';
}

export interface PlaybookFilterParams {
  search?: string;
  category?: PlaybookCategory;
  severity?: PlaybookSeverity;
  enabled?: boolean;
  page?: number;
  limit?: number;
}

export interface ExecutionFilterParams {
  status?: ExecutionStatus;
  playbook_id?: string;
  target_id?: string;
  target_type?: 'ENDPOINT' | 'ALERT' | 'INCIDENT';
  page?: number;
  limit?: number;
}

