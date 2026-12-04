import { ComplianceMapping, IComplianceMapping } from '../models/ComplianceMapping.js';

export interface BaselineControlDefinition {
  framework: 'NIST_CSF' | 'CIS_CONTROLS' | 'ISO_27001';
  control_id: string;
  control_title: string;
  category: string;
  description: string;
  coverage_status: 'IMPLEMENTED' | 'PARTIAL' | 'UNSUPPORTED';
  rationale: string;
  mapped_modules: string[];
  evidence_sources: string[];
}

export const BASELINE_CONTROLS: BaselineControlDefinition[] = [
  // -------------------------------------------------------------------------
  // NIST Cybersecurity Framework 2.0 (CSF 2.0)
  // -------------------------------------------------------------------------
  {
    framework: 'NIST_CSF',
    control_id: 'DE.CM-01',
    control_title: 'Network & Environment Monitoring',
    category: 'Detect (DE.CM)',
    description: 'The network and environment are monitored to detect potential cybersecurity events.',
    coverage_status: 'IMPLEMENTED',
    rationale: 'Continuous endpoint telemetry ingestion (Winevent/Sysmon), live heartbeat verification, and multi-source event pipelines.',
    mapped_modules: ['events', 'endpoints', 'agents'],
    evidence_sources: ['Endpoint Telemetry Stream', 'Winevent Ingestion Spool', 'Agent Heartbeat Monitor'],
  },
  {
    framework: 'NIST_CSF',
    control_id: 'DE.AE-02',
    control_title: 'Adverse Event Analysis & MITRE Mapping',
    category: 'Detect (DE.AE)',
    description: 'Potentially adverse events are analyzed to understand attack targets and methods.',
    coverage_status: 'IMPLEMENTED',
    rationale: 'Declarative detection engine with MITRE ATT&CK tactic/technique tagging and multi-condition correlation rules.',
    mapped_modules: ['rules', 'alerts'],
    evidence_sources: ['Detection Rules Engine', 'MITRE ATT&CK Matrix', 'Alert Correlation Pipeline'],
  },
  {
    framework: 'NIST_CSF',
    control_id: 'RS.MA-01',
    control_title: 'Incident Management & Response Execution',
    category: 'Respond (RS.MA)',
    description: 'Incident response plan is executed in coordination with relevant internal and external stakeholders.',
    coverage_status: 'IMPLEMENTED',
    rationale: 'Structured incident workflow lifecycle (P1-P4 priority, triage, assignment, containment, and closure notes) with automated response playbooks.',
    mapped_modules: ['incidents', 'playbooks'],
    evidence_sources: ['Incident Management Queue', 'Automated Response Playbooks', 'Incident Timeline'],
  },
  {
    framework: 'NIST_CSF',
    control_id: 'RS.AN-03',
    control_title: 'Forensic Analysis & Attack Reconstruction',
    category: 'Respond (RS.AN)',
    description: 'Analysis is performed to determine what has occurred, supporting forensic investigation.',
    coverage_status: 'IMPLEMENTED',
    rationale: 'Digital forensics workspace with unified chronological timeline, SHA-256 evidence integrity hashing, and structured finding documentation.',
    mapped_modules: ['incidents', 'forensics'],
    evidence_sources: ['Forensic Timeline', 'SHA-256 Evidence Ledger', 'Investigation Findings Dossier'],
  },
  {
    framework: 'NIST_CSF',
    control_id: 'PR.AA-01',
    control_title: 'Identity, Credential, and Access Management',
    category: 'Protect (PR.AA)',
    description: 'Identities and credentials for authorized users, services, and hardware are managed.',
    coverage_status: 'IMPLEMENTED',
    rationale: 'Granular role-based access control (RBAC), Argon2 password hashing, secure JWT cookies, and endpoint agent key revocation.',
    mapped_modules: ['users', 'agents', 'audit'],
    evidence_sources: ['RBAC Role Matrix', 'Agent Key Revocation Ledger', 'Immutable Security Audit Trail'],
  },

  // -------------------------------------------------------------------------
  // CIS Critical Security Controls v8
  // -------------------------------------------------------------------------
  {
    framework: 'CIS_CONTROLS',
    control_id: 'CIS-8.2',
    control_title: 'Collect Audit Logs',
    category: 'Audit Log Management (CIS 8)',
    description: 'Collect audit logs across enterprise assets, capturing security-relevant events.',
    coverage_status: 'IMPLEMENTED',
    rationale: 'Centralized immutable AuditLog recording all authentication events, role changes, agent lifecycle, and playbook executions.',
    mapped_modules: ['audit', 'events'],
    evidence_sources: ['AuditLog Collection', 'SecurityEvent Pipeline'],
  },
  {
    framework: 'CIS_CONTROLS',
    control_id: 'CIS-8.5',
    control_title: 'Detailed Audit Log Management',
    category: 'Audit Log Management (CIS 8)',
    description: 'Ensure audit logs record source addresses, target objects, user identity, timestamp, and event outcomes.',
    coverage_status: 'IMPLEMENTED',
    rationale: 'Audit logs store actor metadata (IP, user agent, user_id), before/after change deltas, target resource references, and execution status.',
    mapped_modules: ['audit'],
    evidence_sources: ['Detailed Audit Log Records', 'Change Delta Snapshots'],
  },
  {
    framework: 'CIS_CONTROLS',
    control_id: 'CIS-13.1',
    control_title: 'Centralized Security Event Alerting',
    category: 'Network Monitoring & Defense (CIS 13)',
    description: 'Centralize security event alerting from across the enterprise into a SIEM or analysis platform.',
    coverage_status: 'IMPLEMENTED',
    rationale: 'Real-time event streaming and ingestion pipeline triggering centralized alerts with multi-severity classification.',
    mapped_modules: ['alerts', 'rules'],
    evidence_sources: ['Alert Queue', 'Socket.IO Alert Broadcaster'],
  },
  {
    framework: 'CIS_CONTROLS',
    control_id: 'CIS-17.4',
    control_title: 'Establish and Maintain an Incident Response Process',
    category: 'Incident Response Management (CIS 17)',
    description: 'Establish and maintain an incident response process that defines roles, phases, and containment procedures.',
    coverage_status: 'IMPLEMENTED',
    rationale: 'Incident lifecycle state machine (New, Assigned, Investigating, Contained, Resolved, Closed) and response playbook automation.',
    mapped_modules: ['incidents', 'playbooks'],
    evidence_sources: ['Incident Workflow States', 'Containment Playbook Actions'],
  },

  // -------------------------------------------------------------------------
  // ISO/IEC 27001:2022
  // -------------------------------------------------------------------------
  {
    framework: 'ISO_27001',
    control_id: 'A.8.15',
    control_title: 'Logging',
    category: 'Technological Controls (Clause 8)',
    description: 'Logs that record activities, exceptions, faults and other relevant events shall be produced, stored, protected and analysed.',
    coverage_status: 'IMPLEMENTED',
    rationale: 'Persistent event spooling with TTL retention, agent offline detection, and protected audit logs.',
    mapped_modules: ['events', 'audit'],
    evidence_sources: ['SecurityEvent Datastore', 'System Audit Trail'],
  },
  {
    framework: 'ISO_27001',
    control_id: 'A.8.16',
    control_title: 'Monitoring Activities',
    category: 'Technological Controls (Clause 8)',
    description: 'Networks, systems and other components shall be monitored for anomalous behaviour and appropriate actions taken to evaluate potential information security incidents.',
    coverage_status: 'IMPLEMENTED',
    rationale: 'Declarative detection rules and anomaly correlation engine with MITRE ATT&CK coverage monitoring.',
    mapped_modules: ['endpoints', 'rules', 'alerts'],
    evidence_sources: ['Endpoint Status Monitor', 'Correlation Rule Evaluator'],
  },
  {
    framework: 'ISO_27001',
    control_id: 'A.5.24',
    control_title: 'Information Security Incident Management Planning',
    category: 'Organizational Controls (Clause 5)',
    description: 'The organisation shall plan and prepare for managing information security incidents by defining, establishing and communicating information security incident management processes.',
    coverage_status: 'IMPLEMENTED',
    rationale: 'Formal incident triage, SLA priority tracking, assignment matrix, and forensic investigative workspaces.',
    mapped_modules: ['incidents'],
    evidence_sources: ['Incident Management Matrix', 'Analyst Assignment Records'],
  },
  {
    framework: 'ISO_27001',
    control_id: 'A.5.28',
    control_title: 'Collection of Evidence',
    category: 'Organizational Controls (Clause 5)',
    description: 'The organisation shall establish and apply procedures for the identification, collection, acquisition and preservation of evidence related to information security incidents.',
    coverage_status: 'IMPLEMENTED',
    rationale: 'Cryptographic SHA-256 evidence integrity hashing, evidence source validation, path traversal protections, and immutable findings.',
    mapped_modules: ['forensics', 'incidents'],
    evidence_sources: ['Investigation Evidence Ledger', 'SHA-256 Checksum Verification'],
  },
];

/**
 * Ensures baseline compliance controls exist in MongoDB.
 * Non-destructive and idempotent: existing controls are preserved unless missing.
 */
export async function seedComplianceBaselines(): Promise<number> {
  let seededCount = 0;
  for (const ctrl of BASELINE_CONTROLS) {
    const existing = await ComplianceMapping.findOne({
      framework: ctrl.framework,
      control_id: ctrl.control_id,
    });

    if (!existing) {
      await ComplianceMapping.create({
        ...ctrl,
        is_baseline: true,
      });
      seededCount++;
    }
  }
  return seededCount;
}
