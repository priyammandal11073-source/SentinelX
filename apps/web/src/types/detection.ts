export type RuleSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
export type RuleStatus = 'ENABLED' | 'DISABLED' | 'TESTING';
export type RuleType = 'SINGLE_EVENT' | 'THRESHOLD_WINDOW' | 'SEQUENCE' | 'CROSS_ENDPOINT' | 'MULTI_EVENT';

export interface IMitreTechnique {
  tactic: string;
  technique_id: string;
  technique_name: string;
}

export interface IDetectionLogic {
  query_conditions: Record<string, any>;
  exceptions?: Array<Record<string, any>>;
  window_seconds?: number;
  threshold_count?: number;
  group_by_fields?: string[];
  sequence_steps?: Array<Record<string, any>>;
}

export interface IRuleVersionSnapshot {
  version: number;
  detection_logic: IDetectionLogic;
  severity: RuleSeverity;
  confidence: number;
  status: RuleStatus;
  updated_at: string;
  updated_by: string;
  change_summary?: string;
}

export interface IRuleExecutionStats {
  last_triggered_at?: string;
  trigger_count: number;
  last_evaluated_at?: string;
}

export interface IDetectionRule {
  _id: string;
  rule_id: string;
  name: string;
  description: string;
  severity: RuleSeverity;
  status: RuleStatus;
  rule_type: RuleType;
  confidence: number;
  detection_logic: IDetectionLogic;
  mitre_techniques: IMitreTechnique[];
  suppression_window_sec: number;
  author: string;
  version: number;
  version_history?: IRuleVersionSnapshot[];
  execution_stats?: IRuleExecutionStats;
  created_at: string;
  updated_at: string;
}

export interface RuleFilterParams {
  search?: string;
  severity?: string;
  status?: string;
  rule_type?: string;
  tactic?: string;
  page?: number;
  limit?: number;
}

export type HuntOperator =
  | 'eq'
  | 'neq'
  | 'contains'
  | 'startswith'
  | 'endswith'
  | 'in'
  | 'not_in'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'exists';

export interface IHuntCondition {
  field: string;
  operator: HuntOperator;
  value: any;
}

export interface IStructuredHuntQuery {
  group_operator: 'AND' | 'OR';
  conditions: IHuntCondition[];
  time_range?: string;
  custom_start?: string;
  custom_end?: string;
}

export interface IThreatHuntQuery {
  _id: string;
  name: string;
  description?: string;
  query: IStructuredHuntQuery;
  owner: string;
  is_shared: boolean;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface ISecurityEvent {
  _id: string;
  event_id: string;
  '@timestamp': string;
  event: {
    code?: string | number;
    action?: string;
    category?: string;
    severity?: number | string;
    dataset?: string;
  };
  host: {
    hostname?: string;
    ip?: string;
    os?: string;
    id?: string;
  };
  user?: {
    name?: string;
    domain?: string;
    id?: string;
  };
  process?: {
    name?: string;
    path?: string;
    command_line?: string;
    pid?: number;
    parent_name?: string;
    parent_pid?: number;
    hash_sha256?: string;
  };
  network?: {
    source_ip?: string;
    destination_ip?: string;
    protocol?: string;
    destination_port?: number;
    direction?: string;
  };
  message?: string;
  metadata?: Record<string, any>;
}

export interface MitreTechniqueOverview {
  id: string;
  name: string;
  tactic: string;
  tactic_name: string;
  description: string;
  coverage_status: 'COVERED' | 'ALERTS_ACTIVE' | 'UNCOVERED';
  detection_rules: Array<{
    rule_id: string;
    name: string;
    severity: string;
    status: string;
  }>;
  alerts_count: number;
}

export interface MitreTacticOverview {
  id: string;
  name: string;
  description: string;
}

export interface MitreCoverageOverview {
  coverage_percent: number;
  total_techniques: number;
  covered_techniques: number;
  active_alert_techniques: number;
  tactics: MitreTacticOverview[];
  techniques: MitreTechniqueOverview[];
}

export interface IRuleTestRequest {
  rule: Partial<IDetectionRule>;
  sample_event: Record<string, any>;
}

export interface IRuleTestResult {
  matched: boolean;
  reason?: string;
  rule_id?: string;
  rule_name?: string;
  matched_conditions?: string[];
  unmatched_conditions?: string[];
  execution_time_ms?: number;
}
