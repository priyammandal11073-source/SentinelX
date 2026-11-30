/**
 * SentinelX UI Self-Audit Engine — Type Definitions (Phase 3)
 *
 * Provides shared types for automated and administrative UI inspection,
 * WCAG 2.2 AA accessibility validation, component-aware deduplication,
 * issue intelligence, and structured reporting.
 */

export type AuditSeverity =
  | 'CRITICAL'
  | 'HIGH'
  | 'MEDIUM'
  | 'LOW'
  | 'INFORMATIONAL';

export type AuditCategory =
  | 'ACCESSIBILITY'
  | 'CONTRAST'
  | 'RESPONSIVENESS'
  | 'LAYOUT_AND_OVERFLOW'
  | 'INTERACTION'
  | 'NAVIGATION'
  | 'RUNTIME_ERRORS'
  | 'PERFORMANCE';

export type ThemeMode = 'light' | 'dark';

export type IssueClassification =
  | 'CONFIRMED_ISSUE'
  | 'LIKELY_ISSUE'
  | 'USABILITY_RECOMMENDATION'
  | 'FALSE_POSITIVE';

export type ComponentConfidence = 'CONFIRMED' | 'INFERRED' | 'UNCERTAIN';

export type WCAGLevel = 'A' | 'AA' | 'AAA' | 'N/A';

export interface AuditViewport {
  name: string;
  width: number;
  height: number;
  is_mobile?: boolean;
}

export interface AuditEvidence {
  screenshot_path?: string;
  selector?: string;
  html_snippet?: string;
  console_errors?: string[];
  network_failures?: string[];
  computed_styles?: Record<string, string>;
  failure_summary?: string;
  route?: string;
  viewport?: string;
  theme?: string;
}

export interface AuditIssue {
  id: string;
  title: string;
  category: AuditCategory;
  severity: AuditSeverity;
  raw_severity?: AuditSeverity;
  normalized_severity?: AuditSeverity;
  description: string;
  route: string;
  affected_routes?: string[];
  page_title?: string;
  affected_viewports: string[];
  affected_themes: ThemeMode[];
  selector?: string;
  component?: string;
  component_confidence?: ComponentConfidence;
  wcag_level?: WCAGLevel;
  wcag_criterion?: string;
  classification?: IssueClassification;
  occurrence_count?: number;
  evidence?: AuditEvidence;
  evidence_occurrences?: AuditEvidence[];
  remediation?: string;
  certainty?: 'CONFIRMED' | 'SUSPECTED' | 'REVIEW_REQUIRED';
  first_detected_at?: string;
  last_detected_at?: string;
  verification_status?: string;
}

export interface AuditRouteConfig {
  path: string;
  title: string;
  requires_auth: boolean;
  expected_elements?: string[];
  description?: string;
}

export interface AuditCheckResult {
  route: string;
  viewport: string;
  theme: ThemeMode;
  category: AuditCategory;
  check_name: string;
  passed: boolean;
  issue?: AuditIssue;
  error_message?: string;
}

export interface AuditSummary {
  timestamp: string;
  duration_ms: number;
  total_routes: number;
  total_viewports: number;
  total_themes: number;
  total_checks: number;
  total_passed: number;
  total_failed: number;
  total_issues: number;
  deduplicated_issues: number;
  unique_component_issues?: number;
  total_occurrences?: number;
  severity_breakdown: Record<AuditSeverity, number>;
  category_breakdown: Record<AuditCategory, number>;
  classification_breakdown?: Record<string, number>;
}

export interface AuditRouteStatus {
  path: string;
  title: string;
  requires_auth: boolean;
  status: 'PASS' | 'WARN' | 'FAIL' | 'SKIPPED';
  issues_count: number;
  checks_performed: number;
}

export interface AuditReport {
  id: string;
  metadata: {
    engine_version: string;
    sentinelx_version: string;
    base_url: string;
    executed_at: string;
    runner: string;
  };
  summary: AuditSummary;
  routes_tested: AuditRouteStatus[];
  issues: AuditIssue[];
  skipped_or_failed_checks: {
    route: string;
    viewport?: string;
    theme?: string;
    reason: string;
  }[];
}

export type RepairApprovalState =
  | 'DETECTED'
  | 'CLASSIFIED'
  | 'PROPOSED'
  | 'AWAITING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'APPLIED'
  | 'VERIFIED'
  | 'FAILED'
  | 'NEEDS_MANUAL_REVIEW';

export interface FilePatch {
  target_file: string;
  search_block: string;
  replace_block: string;
  file_sha256_before?: string;
  applied?: boolean;
}

export interface RepairProposal {
  proposal_id: string;
  issue_id: string;
  state: RepairApprovalState;
  title: string;
  problem_statement: string;
  root_cause: string;
  proposed_solution: string;
  target_files: string[];
  patches: FilePatch[];
  content_hash: string;
  diff_preview: string;
  expected_behavior: string;
  risks_and_side_effects: string;
  validation_commands: string[];
  affected_routes: string[];
  affected_viewports: string[];
  approved_by?: string | null;
  approved_at?: string | null;
  applied_at?: string | null;
  verified_at?: string | null;
  backup_manifest?: Record<string, string>;
  verification_log?: string[];
  rejection_reason?: string | null;
}

export interface AuditOverviewData {
  available: boolean;
  metadata: AuditReport['metadata'] | null;
  summary: AuditSummary | null;
  routes_tested: AuditRouteStatus[];
  proposals_summary: {
    total: number;
    state_counts: Record<string, number>;
  };
  last_audit_timestamp: string | null;
}

export interface AuditHistoryItem {
  file_name: string;
  timestamp: string;
  duration_ms: number;
  total_checks: number;
  total_passed: number;
  total_failed: number;
  total_issues: number;
  deduplicated_issues: number;
  severity_breakdown: Record<string, number>;
}
