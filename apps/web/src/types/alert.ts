import type { IThreatIntelMatch } from './threatIntel';

export type AlertSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';

export type AlertStatus =
  | 'NEW'
  | 'ACKNOWLEDGED'
  | 'UNDER_INVESTIGATION'
  | 'CONFIRMED_TRUE_POSITIVE'
  | 'CLOSED_FALSE_POSITIVE'
  | 'RESOLVED'
  | 'ESCALATED';

export interface ITriggerSummary {
  user_name?: string;
  hostname: string;
  source_ip?: string;
  process_name?: string;
  details: string;
}

export interface IEvidenceItem {
  event_uuid: string;
  timestamp: string;
  event_code: number;
  action: string;
  description: string;
  data?: Record<string, any>;
}

export interface IMitreMapping {
  tactic: string;
  technique_id: string;
  technique_name?: string;
}

export interface ITriageEntry {
  author: string;
  action: string;
  notes?: string;
  timestamp: string;
}

export interface IAnalyst {
  _id: string;
  username: string;
  email: string;
  profile?: {
    first_name: string;
    last_name: string;
    title?: string;
  };
}

export interface IAlert {
  _id: string;
  alert_id: string;
  rule_id: string;
  title: string;
  severity: AlertSeverity;
  confidence: number;
  status: AlertStatus;
  agent_id?: string;
  endpoint_id?: string;
  endpoint_details?: Record<string, any>;
  trigger_event_ids: string[];
  trigger_summary: ITriggerSummary;
  evidence: IEvidenceItem[];
  mitre_mappings: IMitreMapping[];
  assigned_to?: IAnalyst | string;
  incident_id?: string;
  threat_intel_matches?: IThreatIntelMatch[];
  triage_history: ITriageEntry[];
  suppression_fingerprint: string;
  created_at: string;
  updated_at: string;
}

export interface AlertFilterParams {
  search?: string;
  status?: string;
  severity?: string;
  mitre_technique?: string;
  hostname?: string;
  user_name?: string;
  source_ip?: string;
  assigned_to?: string;
  from?: string;
  to?: string;
  sort_by?: 'created_at' | 'severity' | 'status';
  sort_order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

