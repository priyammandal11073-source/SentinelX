export type ReportType =
  | 'SOC_OVERVIEW'
  | 'ALERT_SUMMARY'
  | 'INCIDENT_REPORT'
  | 'ENDPOINT_HEALTH'
  | 'THREAT_INTELLIGENCE'
  | 'DETECTION_COVERAGE'
  | 'ANALYST_ACTIVITY'
  | 'AUDIT_REPORT';

export type TimeWindow = '24h' | '7d' | '30d' | '90d' | 'custom';

export type ComplianceFramework = 'NIST_CSF' | 'CIS_CONTROLS' | 'ISO_27001';

export type CoverageStatus = 'IMPLEMENTED' | 'PARTIAL' | 'UNSUPPORTED';

export interface IReportExportItem {
  file_name: string;
  file_size: number;
  storage_token: string;
  sha256_hash: string;
  exported_at: string;
}

export interface IGeneratedReport {
  _id?: string;
  report_id: string;
  report_type: ReportType;
  title: string;
  description?: string;
  parameters: {
    time_window: TimeWindow;
    start_date: string;
    end_date: string;
    filters?: Record<string, any>;
  };
  summary_metrics: Record<string, any>;
  data_preview?: Record<string, any>;
  generated_by: {
    user_id?: string;
    username: string;
    role: string;
  };
  generated_at: string;
  exports: {
    pdf: IReportExportItem;
    csv: IReportExportItem;
    json: IReportExportItem;
  };
  status: 'COMPLETED' | 'FAILED' | 'PENDING';
  is_archived: boolean;
}

export interface IPdfTableSection {
  title: string;
  headers: string[];
  rows: (string | number)[][];
}

export interface IReportPreview {
  report_type: ReportType;
  title: string;
  period_text: string;
  start_date: string;
  end_date: string;
  summary_metrics: Record<string, any>;
  data_preview: Record<string, any>;
  sections: IPdfTableSection[];
  disclaimer: string;
}

export interface IComplianceControl {
  _id?: string;
  framework: ComplianceFramework;
  control_id: string;
  title: string;
  description: string;
  mapped_modules: string[];
  coverage_status: CoverageStatus;
  rationale?: string;
  linked_rule_ids?: string[];
  last_reviewed_by?: string;
  last_reviewed_at?: string;
  live_evidence?: Record<string, any>;
}

export interface IComplianceMatrixStats {
  total_controls: number;
  implemented_count: number;
  partial_count: number;
  unsupported_count: number;
  overall_coverage_pct: number;
}

export interface IComplianceMatrixResponse {
  disclaimer: string;
  stats: IComplianceMatrixStats;
  controls: IComplianceControl[];
}

export interface ReportTypeCatalogItem {
  type: ReportType;
  title: string;
  description: string;
  category: 'OPERATIONAL' | 'INCIDENTS' | 'INFRASTRUCTURE' | 'GOVERNANCE';
  tag: string;
  recommendedAudience: string;
}

export const REPORT_CATALOG: ReportTypeCatalogItem[] = [
  {
    type: 'SOC_OVERVIEW',
    title: 'SOC Operational Overview',
    description: 'Executive snapshot of ingest volume, alert distribution, open incidents, and active fleet health.',
    category: 'OPERATIONAL',
    tag: 'Executive',
    recommendedAudience: 'CISO, SOC Director, Management',
  },
  {
    type: 'ALERT_SUMMARY',
    title: 'Alert Triage & Summary',
    description: 'Detailed triage statistics, severity breakdown, top triggering detection rules, and false positive rates.',
    category: 'OPERATIONAL',
    tag: 'Detection',
    recommendedAudience: 'Tier 1/2 Analysts, Detection Engineers',
  },
  {
    type: 'INCIDENT_REPORT',
    title: 'Incident Lifecycle & MTTR',
    description: 'Mean-Time-To-Resolve (MTTR), active containment rates, priority distribution, and incident lead assignments.',
    category: 'INCIDENTS',
    tag: 'Incident Ops',
    recommendedAudience: 'Incident Commanders, SOC Leads',
  },
  {
    type: 'ENDPOINT_HEALTH',
    title: 'Endpoint Telemetry & Agent Health',
    description: 'Agent connectivity status, fleet OS version distribution, top telemetry producers, and investigating nodes.',
    category: 'INFRASTRUCTURE',
    tag: 'Fleet',
    recommendedAudience: 'Endpoint Ops, IT Security Teams',
  },
  {
    type: 'THREAT_INTELLIGENCE',
    title: 'Threat Intel & IOC Inventory',
    description: 'Ingested IOC indicators, active threat feed health, match counts, and indicator type breakdowns.',
    category: 'OPERATIONAL',
    tag: 'Threat Intel',
    recommendedAudience: 'Threat Hunters, Intel Analysts',
  },
  {
    type: 'DETECTION_COVERAGE',
    title: 'MITRE ATT&CK & Rule Coverage',
    description: 'Detection rule catalog, active MITRE tactic/technique mapping percentages, and unmonitored attack areas.',
    category: 'GOVERNANCE',
    tag: 'MITRE',
    recommendedAudience: 'Detection Engineers, Red/Blue Teams',
  },
  {
    type: 'ANALYST_ACTIVITY',
    title: 'Analyst Workload & Triage Metrics',
    description: 'Investigation velocity, comments logged, evidence artifacts uploaded, and playbook executions by user.',
    category: 'OPERATIONAL',
    tag: 'Workforce',
    recommendedAudience: 'SOC Managers, Operations Leads',
  },
  {
    type: 'AUDIT_REPORT',
    title: 'Compliance Audit & System Log',
    description: 'Immutable record of user actions, policy modifications, containment invocations, and playbook executions.',
    category: 'GOVERNANCE',
    tag: 'Audit',
    recommendedAudience: 'Internal Auditors, Compliance Officers',
  },
];
