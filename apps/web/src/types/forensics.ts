export type ForensicEntryType =
  | 'security_event'
  | 'alert'
  | 'analyst_action'
  | 'evidence_action'
  | 'finding'
  | 'endpoint_change';

export interface IForensicTimelineEntry {
  id: string;
  timestamp: string;
  entry_type: ForensicEntryType;
  severity?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFORMATIONAL';
  title: string;
  description: string;
  source: string;
  source_id?: string;
  endpoint?: string;
  user?: string;
  metadata?: Record<string, any>;
}

export interface TimelineFilterParams {
  page?: number;
  limit?: number;
  sort?: 'asc' | 'desc';
  entry_type?: string;
  severity?: string;
  search?: string;
  start_time?: string;
  end_time?: string;
  endpoint?: string;
  user?: string;
}

export type EvidenceType =
  | 'file'
  | 'memory_dump'
  | 'pcap'
  | 'log_snippet'
  | 'disk_image'
  | 'credential_artifact'
  | 'process_dump'
  | 'network_flow'
  | 'other';

export type EvidenceVerificationStatus = 'verified' | 'mismatch' | 'unverified';

export interface IVerificationHistoryItem {
  verified_at: string;
  verified_by: string;
  computed_hash: string;
  expected_hash: string;
  status: 'verified' | 'mismatch';
  details?: string;
}

export interface IInvestigationEvidence {
  _id?: string;
  evidence_id: string;
  incident_id: string;
  title: string;
  description?: string;
  evidence_type: EvidenceType;
  source_endpoint_id?: string;
  source_record_ref?: string;
  collected_at: string;
  collected_by: string;
  file_name?: string;
  file_size: number;
  sha256_hash: string;
  storage_ref?: string;
  content_snapshot?: string;
  collection_notes?: string;
  verification_status: EvidenceVerificationStatus;
  verification_history: IVerificationHistoryItem[];
  created_at: string;
  updated_at: string;
}

export interface CreateEvidencePayload {
  title: string;
  description?: string;
  evidence_type: EvidenceType;
  source_endpoint_id?: string;
  source_record_ref?: string;
  file_name?: string;
  file_size?: number;
  sha256_hash?: string;
  storage_ref?: string;
  content_snapshot?: string;
  collection_notes?: string;
}

export type FindingCategory =
  | 'initial_access'
  | 'execution'
  | 'persistence'
  | 'privilege_escalation'
  | 'defense_evasion'
  | 'credential_access'
  | 'discovery'
  | 'lateral_movement'
  | 'collection'
  | 'command_and_control'
  | 'exfiltration'
  | 'impact'
  | 'root_cause'
  | 'remediation'
  | 'other';

export type FindingConfidence = 'low' | 'medium' | 'high' | 'confirmed';

export type FindingVerificationStatus = 'draft' | 'under_review' | 'confirmed' | 'rejected';

export interface IInvestigationFinding {
  _id?: string;
  finding_id: string;
  incident_id: string;
  title: string;
  description: string;
  category: FindingCategory;
  confidence: FindingConfidence;
  verification_status: FindingVerificationStatus;
  mitre_technique_id?: string;
  mitre_technique_name?: string;
  mitre_tactic?: string;
  supporting_evidence_ids: string[];
  related_alert_ids: string[];
  related_event_ids: string[];
  author: string;
  created_at: string;
  updated_at: string;
}

export interface CreateFindingPayload {
  title: string;
  description: string;
  category: FindingCategory;
  confidence?: FindingConfidence;
  verification_status?: FindingVerificationStatus;
  mitre_technique_id?: string;
  mitre_technique_name?: string;
  mitre_tactic?: string;
  supporting_evidence_ids?: string[];
  related_alert_ids?: string[];
  related_event_ids?: string[];
}

export interface IProcessTreeNode {
  id: string;
  pid: number;
  parent_pid: number | null;
  process_name: string;
  command_line?: string;
  executable_path?: string;
  user?: string;
  endpoint: string;
  start_time?: string;
  hashes?: { sha256?: string; md5?: string };
  is_malicious?: boolean;
  incomplete_parent?: boolean;
  children: IProcessTreeNode[];
}

export interface IProcessTreeResponse {
  trees: IProcessTreeNode[];
  total_processes: number;
  endpoints: string[];
}

export interface IGraphNode {
  id: string;
  type:
    | 'incident'
    | 'alert'
    | 'endpoint'
    | 'user'
    | 'process'
    | 'security_event'
    | 'ip'
    | 'domain'
    | 'ioc';
  label: string;
  severity?: string;
  status?: string;
  details?: Record<string, any>;
}

export interface IGraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  is_inferred: boolean;
}

export interface IRelationshipGraph {
  nodes: IGraphNode[];
  edges: IGraphEdge[];
  total_nodes: number;
  total_edges: number;
}

export interface IForensicReport {
  report_metadata: {
    report_id: string;
    generated_at: string;
    platform: string;
    version: string;
    hash_algorithm: string;
  };
  incident: {
    incident_id: string;
    title: string;
    description: string;
    severity: string;
    priority: string;
    status: string;
    classification: string;
    created_at: string;
    closed_at?: string;
    assigned_to?: any;
    affected_endpoints?: any[];
    affected_users?: string[];
    mitre_techniques?: any[];
  };
  metrics: {
    total_alerts: number;
    affected_endpoints_count: number;
    affected_users_count: number;
    total_evidence_collected: number;
    evidence_verified_count: number;
    evidence_mismatch_count: number;
    total_findings: number;
    total_processes_analyzed: number;
  };
  evidence_ledger: Array<{
    evidence_id: string;
    title: string;
    type: string;
    file_name?: string;
    file_size_bytes: number;
    sha256_hash: string;
    collected_at: string;
    collected_by: string;
    verification_status: string;
    verification_history_count: number;
  }>;
  findings: Array<{
    finding_id: string;
    title: string;
    description: string;
    category: string;
    confidence: string;
    verification_status: string;
    mitre_technique_id?: string;
    mitre_technique_name?: string;
    supporting_evidence_ids: string[];
    author: string;
    created_at: string;
  }>;
  process_investigation: {
    endpoints: string[];
    total_processes: number;
    trees: IProcessTreeNode[];
  };
  chain_of_custody_statement: {
    statement: string;
    sign_off: string;
  };
}
