import { IAnalyst } from './alert';

export type IncidentSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
export type IncidentPriority = 'P1' | 'P2' | 'P3' | 'P4';
export type IncidentStatus =
  | 'NEW'
  | 'OPEN'
  | 'INVESTIGATING'
  | 'CONTAINED'
  | 'RESOLVED'
  | 'CLOSED';

export type IncidentClassification =
  | 'TRUE_POSITIVE'
  | 'FALSE_POSITIVE'
  | 'BENIGN_SUSPICIOUS'
  | 'UNCLASSIFIED'
  | 'SECURITY_INCIDENT';

export interface IAffectedEndpoint {
  endpoint_id?: string;
  hostname: string;
  ip?: string;
  os?: string;
}

export interface IMitreTechnique {
  tactic: string;
  technique_id: string;
  technique_name?: string;
}

export interface IIncidentTimelineEntry {
  id?: string;
  _id?: string;
  timestamp: string;
  type:
    | 'CREATED'
    | 'ALERT_ADDED'
    | 'ALERT_REMOVED'
    | 'STATUS_CHANGE'
    | 'ASSIGNMENT'
    | 'COMMENT'
    | 'CONTAINMENT'
    | 'REOPENED'
    | 'CLASSIFICATION_CHANGE';
  author: string;
  title: string;
  description: string;
  data?: Record<string, any>;
}

export interface IIncidentComment {
  id?: string;
  _id?: string;
  author: string;
  user_id?: string | IAnalyst | null;
  content: string;
  created_at: string;
}

export interface IIncident {
  _id: string;
  incident_id: string;
  title: string;
  description: string;
  severity: IncidentSeverity;
  priority: IncidentPriority;
  status: IncidentStatus;
  classification: IncidentClassification;
  assigned_to?: IAnalyst | string | null;
  assigned_by?: IAnalyst | string | null;
  assigned_at?: string | null;
  created_by: IAnalyst | string;
  alert_ids: string[];
  affected_endpoints: IAffectedEndpoint[];
  affected_users: string[];
  mitre_techniques: IMitreTechnique[];
  timeline: IIncidentTimelineEntry[];
  comments: IIncidentComment[];
  containment_notes?: string;
  closure_reason?: string;
  closure_notes?: string;
  closed_at?: string | null;
  closed_by?: IAnalyst | string | null;
  resolved_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface IncidentFilterParams {
  search?: string;
  severity?: string;
  priority?: string;
  status?: string;
  classification?: string;
  assigned_to?: string;
  from?: string;
  to?: string;
  sort_by?: 'created_at' | 'severity' | 'priority' | 'status';
  sort_order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

