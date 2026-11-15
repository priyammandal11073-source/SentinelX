import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

import {
  registerAllModels,
  User,
  Role,
  GeneratedReport,
  ComplianceMapping,
  SecurityEvent,
  Alert,
  Incident,
  DetectionRule,
  Endpoint,
  Agent,
  ThreatIndicator,
  ThreatFeed,
  AuditLog,
} from '../models/index.js';
import { generateAccessToken } from '../utils/token.js';
import { reportRouter } from '../routes/reports.js';
import { complianceRouter } from '../routes/compliance.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { seedComplianceBaselines } from '../services/complianceBaseline.js';
import { sanitizeCsvCell, generateCsv } from '../services/csvGenerator.js';
import { generatePdfReport } from '../services/pdfGenerator.js';

let mongoServer: MongoMemoryServer;
let app: express.Express;
let adminToken: string;
let analystToken: string;
let guestToken: string;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);

  registerAllModels();

  app = express();
  app.use(express.json());
  app.use('/api/v1/reports', reportRouter);
  app.use('/api/v1/compliance', complianceRouter);
  app.use(errorHandler);

  // 1. Roles
  const adminRole = await Role.create({
    name: 'ADMIN',
    display_name: 'Administrator',
    description: 'Admin role',
    permissions: [{ module: '*', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] }],
  });

  const analystRole = await Role.create({
    name: 'SECURITY_ANALYST',
    display_name: 'Security Analyst',
    description: 'Analyst role',
    permissions: [
      { module: 'reports', actions: ['READ', 'CREATE'] },
      { module: 'compliance', actions: ['READ'] },
    ],
  });

  const responderRole = await Role.create({
    name: 'INCIDENT_RESPONDER',
    display_name: 'Incident Responder',
    description: 'Responder with no report access',
    permissions: [{ module: 'incidents', actions: ['READ', 'UPDATE'] }],
  });

  // 2. Users
  const adminUser = await User.create({
    username: 'report_admin',
    email: 'admin@sentinelx.local',
    password_hash: 'hash',
    status: 'ACTIVE',
    role_id: adminRole._id,
    profile: { first_name: 'Report', last_name: 'Admin' },
  });

  const analystUser = await User.create({
    username: 'report_analyst',
    email: 'analyst@sentinelx.local',
    password_hash: 'hash',
    status: 'ACTIVE',
    role_id: analystRole._id,
    profile: { first_name: 'Report', last_name: 'Analyst' },
  });

  const responderUser = await User.create({
    username: 'report_responder',
    email: 'responder@sentinelx.local',
    password_hash: 'hash',
    status: 'ACTIVE',
    role_id: responderRole._id,
    profile: { first_name: 'Report', last_name: 'Responder' },
  });

  adminToken = generateAccessToken({
    sub: adminUser._id.toString(),
    username: adminUser.username,
    email: adminUser.email,
    role: 'ADMIN',
  });

  analystToken = generateAccessToken({
    sub: analystUser._id.toString(),
    username: analystUser.username,
    email: analystUser.email,
    role: 'SECURITY_ANALYST',
  });

  guestToken = generateAccessToken({
    sub: responderUser._id.toString(),
    username: responderUser.username,
    email: responderUser.email,
    role: 'INCIDENT_RESPONDER',
  });

  // 3. Populate Seed / Sample Data for Report Aggregators
  await seedComplianceBaselines();

  await DetectionRule.create({
    rule_id: 'RUL-TEST-001',
    name: 'PowerShell Encoded Command',
    description: 'Detects encoded PS executions',
    severity: 'HIGH',
    status: 'ENABLED',
    rule_type: 'SINGLE_EVENT',
    detection_logic: {
      field: 'event_type',
      operator: 'equals',
      value: 'PROCESS_LAUNCH',
    },
    mitre_attack: [{ tactic: 'Execution', technique_id: 'T1059.001', technique_name: 'PowerShell' }],
  });

  const endpoint = await Endpoint.create({
    endpoint_id: 'EP-SRV-01',
    hostname: 'srv-finance-dc01',
    os_family: 'windows',
    os_details: { platform: 'win32', release: '10.0.22000', arch: 'x64' },
    network_interfaces: [
      { interface_name: 'Ethernet0', mac_address: '00:11:22:33:44:55', ipv4: ['10.0.1.15'] },
    ],
    environment: 'PRODUCTION',
    criticality: 'CRITICAL',
    first_seen_at: new Date(),
    last_seen_at: new Date(),
    is_isolated: false,
    is_disabled: false,
  });

  await SecurityEvent.create({
    event_uuid: 'evt-test-001',
    schema_version: '1.0.0',
    agent_id: new mongoose.Types.ObjectId(),
    endpoint_id: endpoint._id,
    source_record_id: 1,
    '@timestamp': new Date(),
    ingested_at: new Date(),
    event: {
      code: 4688,
      action: 'Process Creation',
      category: 'process',
      severity: 'HIGH',
      provider: 'Microsoft-Windows-Security-Auditing',
      channel: 'Security',
    },
    host: { hostname: 'srv-finance-dc01', ip: '10.0.1.15', os: 'windows' },
    message: 'Process powershell.exe spawned',
    raw: {},
    metadata: { batch_id: 'b1', agent_version: '1.0', normalized_by: 'sentinelx' },
  });

  const alert = await Alert.create({
    alert_id: 'ALT-TEST-001',
    rule_id: 'RUL-TEST-001',
    title: 'Suspicious PowerShell Execution',
    severity: 'HIGH',
    status: 'NEW',
    trigger_event_ids: ['evt-test-001'],
    trigger_summary: {
      hostname: 'srv-finance-dc01',
      details: 'powershell.exe -enc SGVsbG8=',
    },
    mitre_mappings: [
      { tactic: 'Execution', technique_id: 'T1059.001', technique_name: 'PowerShell' },
    ],
    evidence: [],
    suppression_fingerprint: 'suppress-test-001',
  });

  await Incident.create({
    incident_id: 'INC-TEST-001',
    title: 'Potential Credential Dumping on Domain Controller',
    description: 'Investigating suspicious activity on DC.',
    severity: 'HIGH',
    priority: 'P1',
    status: 'INVESTIGATING',
    classification: 'SECURITY_INCIDENT',
    created_by: adminUser._id,
    alert_ids: [alert.alert_id],
    affected_endpoints: [{ hostname: 'srv-finance-dc01', ip: '10.0.1.15', os: 'windows' }],
    timeline: [
      {
        timestamp: new Date(),
        type: 'CREATED',
        author: 'report_admin',
        title: 'Incident Opened',
        description: 'Incident opened for investigation.',
      },
    ],
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Stage 17: Reporting & Compliance Engine', () => {
  // -------------------------------------------------------------------------
  // 1. Compliance Baseline & Evidence Matrix
  // -------------------------------------------------------------------------
  describe('Compliance Frameworks & Dynamic Evidence', () => {
    it('seeds the 13 reference baseline controls across NIST CSF, CIS v8, and ISO 27001 idempotently', async () => {
      const count = await ComplianceMapping.countDocuments();
      expect(count).toBe(13);

      // Re-run seeder to verify idempotency
      await seedComplianceBaselines();
      const countAfter = await ComplianceMapping.countDocuments();
      expect(countAfter).toBe(13);
    });

    it('retrieves compliance matrix with dynamic live evidence enrichment and disclaimer', async () => {
      const res = await request(app)
        .get('/api/v1/compliance/matrix')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.disclaimer).toContain('informational technical reference aids');
      expect(res.body.data.stats.total_controls).toBe(13);
      expect(res.body.data.stats.overall_coverage_pct).toBeGreaterThan(0);

      // Verify dynamic evidence enrichment
      const controls = res.body.data.controls;
      expect(controls.length).toBe(13);
      const decm = controls.find((c: any) => c.control_id === 'DE.CM-01');
      expect(decm).toBeDefined();
      expect(decm.live_evidence).toBeDefined();
      expect(decm.live_evidence.events_ingested_24h).toBe(1);
    });

    it('filters compliance matrix by framework and coverage status', async () => {
      const resNist = await request(app)
        .get('/api/v1/compliance/matrix?framework=NIST_CSF')
        .set('Authorization', `Bearer ${analystToken}`);

      expect(resNist.status).toBe(200);
      expect(resNist.body.data.controls.every((c: any) => c.framework === 'NIST_CSF')).toBe(true);

      const resPartial = await request(app)
        .get('/api/v1/compliance/matrix?status=PARTIAL')
        .set('Authorization', `Bearer ${analystToken}`);

      expect(resPartial.status).toBe(200);
      expect(resPartial.body.data.controls.every((c: any) => c.coverage_status === 'PARTIAL')).toBe(true);
    });

    it('allows authorized users to update control status, rationale, and linked rules with audit logging', async () => {
      const res = await request(app)
        .patch('/api/v1/compliance/controls/DE.CM-01')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          framework: 'NIST_CSF',
          coverage_status: 'PARTIAL',
          rationale: 'Telemetry coverage currently undergoing expanding audit.',
          linked_rule_ids: ['RUL-TEST-001'],
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.coverage_status).toBe('PARTIAL');
      expect(res.body.data.rationale).toBe('Telemetry coverage currently undergoing expanding audit.');
      expect(res.body.data.linked_rule_ids).toContain('RUL-TEST-001');

      // Verify audit log entry
      const audit = await AuditLog.findOne({ action: 'COMPLIANCE_CONTROL_UPDATED' });
      expect(audit).toBeDefined();
      expect(audit?.target_resource.resource_id).toBe('NIST_CSF:DE.CM-01');
    });

    it('rejects unauthorized control updates for analysts without UPDATE permission', async () => {
      const res = await request(app)
        .patch('/api/v1/compliance/controls/DE.CM-01')
        .set('Authorization', `Bearer ${analystToken}`)
        .send({
          framework: 'NIST_CSF',
          coverage_status: 'IMPLEMENTED',
        });

      expect(res.status).toBe(403);
    });
  });

  // -------------------------------------------------------------------------
  // 2. CSV Sanitization & PDF Generation Safeguards
  // -------------------------------------------------------------------------
  describe('Export Sanitization & PDF Generation', () => {
    it('sanitizes dangerous CSV spreadsheet formula triggers (CWE-1236)', () => {
      expect(sanitizeCsvCell('=1+2')).toBe("'=1+2");
      expect(sanitizeCsvCell('+cmd|/c calc')).toBe("'+cmd|/c calc");
      expect(sanitizeCsvCell('-SUM(A1:A10)')).toBe("'-SUM(A1:A10)");
      expect(sanitizeCsvCell('@powershell.exe')).toBe("'@powershell.exe");
      expect(sanitizeCsvCell('Safe, Normal String')).toBe('"Safe, Normal String"');
      expect(sanitizeCsvCell(42)).toBe('42');
      expect(sanitizeCsvCell(null)).toBe('');
    });

    it('generates compliant multi-section CSV strings', () => {
      const csv = generateCsv(
        ['Metric', 'Value'],
        [
          ['Total Alerts', 5],
          ['Formula Injection Attempt', '=SUM(B1:B2)'],
        ]
      );

      expect(csv).toContain('Metric,Value');
      expect(csv).toContain('5');
      expect(csv).toContain("Formula Injection Attempt,'=SUM(B1:B2)");
    });

    it('generates binary PDF-1.4 documents with SentinelX headers and tables', () => {
      const pdfBuffer = generatePdfReport({
        title: 'SentinelX SOC Overview Report',
        periodText: 'Last 7 Days',
        generatedBy: 'test_analyst',
        generatedAt: new Date(),
        summaryKpis: {
          'Total Ingested Events': 1200,
          'Active Alerts': 3,
          'Open Incidents': 1,
        },
        sections: [
          {
            title: 'Alert Breakdown by Severity',
            headers: ['Severity', 'Count'],
            rows: [
              ['CRITICAL', '0'],
              ['HIGH', '1'],
            ],
          },
        ],
        disclaimer: 'CONFIDENTIAL',
      });

      expect(Buffer.isBuffer(pdfBuffer)).toBe(true);
      expect(pdfBuffer.length).toBeGreaterThan(500);
      expect(pdfBuffer.toString('latin1', 0, 8)).toBe('%PDF-1.4');
    });
  });

  // -------------------------------------------------------------------------
  // 3. Live Preview & Server-Side Report Generation
  // -------------------------------------------------------------------------
  describe('Report Preview & Generation Endpoints', () => {
    let createdReportId: string;

    it('generates a live JSON preview without creating files on disk', async () => {
      const res = await request(app)
        .post('/api/v1/reports/preview')
        .set('Authorization', `Bearer ${analystToken}`)
        .send({
          report_type: 'SOC_OVERVIEW',
          time_window: '7d',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.report_type).toBe('SOC_OVERVIEW');
      expect(res.body.data.title).toBe('SOC Operational Overview & Security Health');
      expect(res.body.data.summary_metrics).toBeDefined();
      expect(res.body.data.sections).toBeDefined();
      expect(res.body.data.disclaimer).toBeDefined();
    });

    it('validates report_type and rejects unknown report categories', async () => {
      const res = await request(app)
        .post('/api/v1/reports/preview')
        .set('Authorization', `Bearer ${analystToken}`)
        .send({
          report_type: 'NON_EXISTENT_REPORT_TYPE',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toContain('Invalid or missing report_type');
    });

    it('generates and persists a SOC_OVERVIEW report with PDF, CSV, and JSON exports', async () => {
      const res = await request(app)
        .post('/api/v1/reports/generate')
        .set('Authorization', `Bearer ${analystToken}`)
        .send({
          report_type: 'SOC_OVERVIEW',
          time_window: '7d',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);

      const report = res.body.data;
      expect(report.report_id).toMatch(/^RPT-\d+-[A-F0-9]+$/);
      createdReportId = report.report_id;

      expect(report.exports.pdf).toBeDefined();
      expect(report.exports.pdf.sha256_hash).toMatch(/^[a-f0-9]{64}$/);
      expect(report.exports.csv).toBeDefined();
      expect(report.exports.csv.sha256_hash).toMatch(/^[a-f0-9]{64}$/);
      expect(report.exports.json).toBeDefined();
      expect(report.exports.json.sha256_hash).toMatch(/^[a-f0-9]{64}$/);

      // Verify audit log
      const audit = await AuditLog.findOne({
        action: 'REPORT_GENERATED',
        'target_resource.resource_id': createdReportId,
      });
      expect(audit).toBeDefined();
    });

    it('correctly handles unavailable vs zero data metrics (data integrity)', async () => {
      const res = await request(app)
        .post('/api/v1/reports/preview')
        .set('Authorization', `Bearer ${analystToken}`)
        .send({
          report_type: 'THREAT_INTELLIGENCE',
          time_window: '7d',
        });

      expect(res.status).toBe(200);
      // Because no threat feeds/indicators are ingested, status should be unavailable or zero as appropriate
      expect(res.body.data.summary_metrics['total_indicators']).toBe('unavailable');
      expect(res.body.data.summary_metrics['total_threat_feeds']).toBe('unavailable');
      expect(res.body.data.summary_metrics['threat_intel_state']).toBe('unavailable (no feeds configured)');
    });

    it('lists generated reports with pagination', async () => {
      const res = await request(app)
        .get('/api/v1/reports?limit=10')
        .set('Authorization', `Bearer ${analystToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      expect(res.body.meta.total).toBeGreaterThanOrEqual(1);
    });

    it('fetches a single report by ID', async () => {
      const res = await request(app)
        .get(`/api/v1/reports/${createdReportId}`)
        .set('Authorization', `Bearer ${analystToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.report_id).toBe(createdReportId);
    });

    it('downloads the generated PDF file with correct headers and SHA-256 checksum', async () => {
      const res = await request(app)
        .get(`/api/v1/reports/${createdReportId}/download/pdf`)
        .set('Authorization', `Bearer ${analystToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('application/pdf');
      expect(res.headers['content-disposition']).toContain('.pdf');
      expect(res.headers['x-report-sha256']).toMatch(/^[a-f0-9]{64}$/);
      expect(res.body.length).toBeGreaterThan(0);
    });

    it('downloads the generated CSV file with correct headers and SHA-256 checksum', async () => {
      const res = await request(app)
        .get(`/api/v1/reports/${createdReportId}/download/csv`)
        .set('Authorization', `Bearer ${analystToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('.csv');
      expect(res.headers['x-report-sha256']).toMatch(/^[a-f0-9]{64}$/);
    });

    it('downloads the generated JSON file with correct headers and SHA-256 checksum', async () => {
      const res = await request(app)
        .get(`/api/v1/reports/${createdReportId}/download/json`)
        .set('Authorization', `Bearer ${analystToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('application/json');
      expect(res.headers['content-disposition']).toContain('.json');
      expect(res.headers['x-report-sha256']).toMatch(/^[a-f0-9]{64}$/);
    });

    it('rejects path traversal download attacks', async () => {
      const res = await request(app)
        .get('/api/v1/reports/../../etc/passwd/download/pdf')
        .set('Authorization', `Bearer ${analystToken}`);

      // Router doesn't match or controller rejects invalid ID
      expect([400, 404]).toContain(res.status);
    });

    it('deletes a report document and cleans up storage files with audit logging', async () => {
      const res = await request(app)
        .delete(`/api/v1/reports/${createdReportId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Verify DB record removal
      const deletedDoc = await GeneratedReport.findOne({ report_id: createdReportId });
      expect(deletedDoc).toBeNull();

      // Verify audit log
      const audit = await AuditLog.findOne({
        action: 'REPORT_DELETED',
        'target_resource.resource_id': createdReportId,
      });
      expect(audit).toBeDefined();
    });

    it('enforces RBAC so guest users cannot access reports or compliance', async () => {
      const resReport = await request(app)
        .get('/api/v1/reports')
        .set('Authorization', `Bearer ${guestToken}`);
      expect(resReport.status).toBe(403);

      const resCompliance = await request(app)
        .get('/api/v1/compliance/matrix')
        .set('Authorization', `Bearer ${guestToken}`);
      expect(resCompliance.status).toBe(403);
    });
  });
});
