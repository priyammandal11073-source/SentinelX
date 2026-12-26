import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose, { Types } from 'mongoose';
import fs from 'fs';
import path from 'path';

import {
  registerAllModels,
  User,
  Role,
  SecurityEvent,
  Alert,
  Incident,
  InvestigationEvidence,
  AuditLog,
  SystemSetting,
  GeneratedReport,
} from '../models/index.js';
import { generateAccessToken } from '../utils/token.js';
import { hashPassword } from '../utils/password.js';
import { decryptSettingValue, isEncryptedValue } from '../utils/crypto.js';
import { env } from '../config/env.js';
import { REPORT_STORAGE_DIR } from '../services/reportingService.js';
import { adminRouter } from '../routes/admin.js';
import { errorHandler } from '../middleware/errorHandler.js';

let mongoServer: MongoMemoryServer;
let app: express.Express;

let adminUser: any;
let secondAdminUser: any;
let analystUser: any;

let adminToken: string;
let analystToken: string;

let adminRole: any;
let analystRole: any;
let customRole: any;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);

  registerAllModels();

  app = express();
  app.use(express.json());
  app.use('/api/v1/admin', adminRouter);
  app.use(errorHandler);

  // 1. Seed Roles
  adminRole = await Role.create({
    name: 'ADMIN',
    display_name: 'Administrator',
    description: 'Universal administrative access',
    is_system_role: true,
    permissions: [{ module: 'admin', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] }],
  });

  analystRole = await Role.create({
    name: 'SECURITY_ANALYST',
    display_name: 'Security Analyst',
    description: 'Alert triage and investigation',
    is_system_role: true,
    permissions: [{ module: 'alerts', actions: ['READ', 'UPDATE'] }],
  });

  // 2. Seed Users
  const passwordHash = await hashPassword('P@ssword123456!');

  adminUser = await User.create({
    username: 'primary_admin',
    email: 'admin@sentinelx.local',
    password_hash: passwordHash,
    role_id: adminRole._id,
    status: 'ACTIVE',
    profile: { first_name: 'Primary', last_name: 'Admin', title: 'SecOps Director' },
    security: { failed_login_attempts: 0, password_changed_at: new Date() },
  });

  secondAdminUser = await User.create({
    username: 'backup_admin',
    email: 'backup@sentinelx.local',
    password_hash: passwordHash,
    role_id: adminRole._id,
    status: 'ACTIVE',
    profile: { first_name: 'Backup', last_name: 'Admin', title: 'Senior Admin' },
    security: { failed_login_attempts: 0, password_changed_at: new Date() },
  });

  analystUser = await User.create({
    username: 'tier1_analyst',
    email: 'analyst@sentinelx.local',
    password_hash: passwordHash,
    role_id: analystRole._id,
    status: 'ACTIVE',
    profile: { first_name: 'Tier1', last_name: 'Analyst', title: 'SOC Analyst' },
    security: { failed_login_attempts: 0, password_changed_at: new Date() },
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
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Stage 18: System Administration Backend Integration', () => {
  describe('RBAC & Route Protection', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const res = await request(app).get('/api/v1/admin/users');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects non-admin roles with 403 Forbidden', async () => {
      const res = await request(app)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${analystToken}`);
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  describe('User Management', () => {
    let createdUserId: string;

    it('lists users with pagination and excludes sensitive credential fields', async () => {
      const res = await request(app)
        .get('/api/v1/admin/users?limit=10')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(3);

      const first = res.body.data[0];
      expect(first).not.toHaveProperty('password_hash');
      expect(first).toHaveProperty('profile');
      expect(first).toHaveProperty('role_id');
      expect(res.body.pagination.total).toBeGreaterThanOrEqual(3);
    });

    it('provisions a new user and logs an audit record', async () => {
      const payload = {
        username: 'investigator_new',
        email: 'investigator@sentinelx.local',
        password: 'ValidPassword123!',
        first_name: 'Sarah',
        last_name: 'Connor',
        role_id: analystRole._id.toString(),
        title: 'Forensics Specialist',
      };

      const res = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.username).toBe('investigator_new');
      expect(res.body.data).not.toHaveProperty('password_hash');

      createdUserId = res.body.data._id;

      // Verify audit log entry
      const audit = await AuditLog.findOne({
        action: 'USER_CREATED',
        'target_resource.resource_id': createdUserId,
      });
      expect(audit).toBeDefined();
      expect(audit?.actor.username).toBe('primary_admin');
    });

    it('rejects user creation with duplicate username or email', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          username: 'investigator_new',
          email: 'different@sentinelx.local',
          password: 'ValidPassword123!',
          first_name: 'Dupe',
          last_name: 'User',
          role_id: analystRole._id.toString(),
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('rejects user creation with weak password', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          username: 'weak_user',
          email: 'weak@sentinelx.local',
          password: 'simple',
          first_name: 'Weak',
          last_name: 'User',
          role_id: analystRole._id.toString(),
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('updates user details successfully', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${createdUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          first_name: 'Sarah-Jane',
          title: 'Senior Forensics Specialist',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.profile.first_name).toBe('Sarah-Jane');
      expect(res.body.data.profile.title).toBe('Senior Forensics Specialist');
    });

    it('prevents self-demotion or self-disable by the acting administrator', async () => {
      // Trying to suspend self
      const suspendRes = await request(app)
        .patch(`/api/v1/admin/users/${adminUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'SUSPENDED' });

      expect(suspendRes.status).toBe(400);
      expect(suspendRes.body.error.code).toBe('SELF_DISABLE_PROHIBITED');

      // Trying to reassign self to analyst role
      const demoteRes = await request(app)
        .patch(`/api/v1/admin/users/${adminUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role_id: analystRole._id.toString() });

      expect(demoteRes.status).toBe(400);
      expect(demoteRes.body.error.code).toBe('SELF_DEMOTION_PROHIBITED');
    });

    it('enforces last active administrator protection', async () => {
      // Demote secondAdminUser first
      await request(app)
        .patch(`/api/v1/admin/users/${secondAdminUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role_id: analystRole._id.toString() });

      // Now adminUser is the ONLY active admin remaining.
      // Another admin token (or adminUser) attempting to suspend or demote the last admin must fail.
      const lastAdminRes = await request(app)
        .patch(`/api/v1/admin/users/${adminUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'SUSPENDED' });

      expect(lastAdminRes.status).toBe(400);

      // Restore secondAdminUser back to ADMIN for remaining tests
      await User.findByIdAndUpdate(secondAdminUser._id, { role_id: adminRole._id });
    });

    it('resets user password, unlocks account, and logs audit', async () => {
      // Lock target user first
      await User.findByIdAndUpdate(createdUserId, { status: 'LOCKED', 'security.failed_login_attempts': 5 });

      const res = await request(app)
        .post(`/api/v1/admin/users/${createdUserId}/reset-password`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ password: 'BrandNewSecurePass123!' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const target = await User.findById(createdUserId);
      expect(target?.status).toBe('ACTIVE');
      expect(target?.security.failed_login_attempts).toBe(0);

      const audit = await AuditLog.findOne({
        action: 'USER_PASSWORD_RESET',
        'target_resource.resource_id': createdUserId,
      });
      expect(audit).toBeDefined();
    });
  });

  describe('Role & Permission Administration', () => {
    it('lists roles with assigned user counts and permission catalog', async () => {
      const [rolesRes, permsRes] = await Promise.all([
        request(app).get('/api/v1/admin/roles').set('Authorization', `Bearer ${adminToken}`),
        request(app).get('/api/v1/admin/permissions').set('Authorization', `Bearer ${adminToken}`),
      ]);

      expect(rolesRes.status).toBe(200);
      expect(Array.isArray(rolesRes.body.data)).toBe(true);
      const adminRoleFromList = rolesRes.body.data.find((r: any) => r.name === 'ADMIN');
      expect(adminRoleFromList.user_count).toBeGreaterThanOrEqual(1);

      expect(permsRes.status).toBe(200);
      expect(Array.isArray(permsRes.body.data)).toBe(true);
      expect(permsRes.body.data.some((p: any) => p.module === 'admin')).toBe(true);
    });

    it('creates a custom role and prevents modifying built-in system role permissions', async () => {
      const res = await request(app)
        .post('/api/v1/admin/roles')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'AUDITOR',
          display_name: 'Compliance Auditor',
          description: 'Read-only access for external audit compliance reviews',
          permissions: [
            { module: 'reports', actions: ['READ'] },
            { module: 'audit', actions: ['READ'] },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('AUDITOR');
      expect(res.body.data.is_system_role).toBe(false);
      customRole = res.body.data;

      // Built-in system role modification prevention
      const tamperRes = await request(app)
        .patch(`/api/v1/admin/roles/${adminRole._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          permissions: [{ module: 'alerts', actions: ['READ'] }],
        });

      expect(tamperRes.status).toBe(400);
      expect(tamperRes.body.error.code).toBe('BUILT_IN_ROLE_IMMUTABLE');
    });

    it('prevents deleting a role that is assigned to active users', async () => {
      // Assign customRole to a user
      const tempUser = await User.create({
        username: 'auditor_temp',
        email: 'auditor@sentinelx.local',
        password_hash: 'hash',
        role_id: customRole._id,
        status: 'ACTIVE',
        profile: { first_name: 'Audit', last_name: 'User' },
      });

      const delRes = await request(app)
        .delete(`/api/v1/admin/roles/${customRole._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(delRes.status).toBe(409);
      expect(delRes.body.error.code).toBe('ROLE_IN_USE');

      // Cleanup user and successfully delete custom role
      await User.findByIdAndDelete(tempUser._id);

      const delSuccessRes = await request(app)
        .delete(`/api/v1/admin/roles/${customRole._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(delSuccessRes.status).toBe(200);
      expect(delSuccessRes.body.success).toBe(true);
    });
  });

  describe('System Settings & Retention Execution', () => {
    it('retrieves settings with sensitive secrets masked', async () => {
      const res = await request(app)
        .get('/api/v1/admin/settings')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);

      const apiKeySetting = res.body.data.find((s: any) => s.key === 'detection_api_key');
      expect(apiKeySetting).toBeDefined();
      expect(apiKeySetting.value).toBe('••••••••••••');
    });

    it('updates system settings without overwriting sensitive values when masked', async () => {
      const res = await request(app)
        .patch('/api/v1/admin/settings')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          settings: [
            { key: 'session_timeout_minutes', value: 45 },
            { key: 'detection_api_key', value: '••••••••••••' }, // Sent mask back
          ],
        });

      expect(res.status).toBe(200);

      // Verify the sensitive key in DB was NOT overwritten with mask and remains encrypted at rest
      const inDb = await SystemSetting.findOne({ key: 'detection_api_key' });
      expect(inDb?.value).not.toBe('••••••••••••');
      expect(isEncryptedValue(inDb?.value)).toBe(true);
      expect(decryptSettingValue(inDb?.value as string)).toBe(env.INTERNAL_SERVICE_KEY || '');

      const timeoutInDb = await SystemSetting.findOne({ key: 'session_timeout_minutes' });
      expect(timeoutInDb?.value).toBe(45);
    });

    it('runs retention in dry-run mode and preserves active incident events & forensic evidence', async () => {
      const oldDate = new Date(Date.now() - 30 * 86400000); // 30 days old

      // 1. Create an old unlinked event (eligible for purge)
      const purgeableEvent = await SecurityEvent.create({
        event_uuid: 'uuid-purgeable-1',
        schema_version: '1.0.0',
        agent_id: new Types.ObjectId(),
        endpoint_id: new Types.ObjectId(),
        source_record_id: 1001,
        '@timestamp': oldDate,
        ingested_at: oldDate,
        event: {
          code: 4624,
          action: 'logon',
          category: 'authentication',
          severity: 'INFORMATIONAL',
          provider: 'Microsoft-Windows-Security-Auditing',
          channel: 'Security',
        },
        host: {
          hostname: 'srv-purgeable',
          ip: '10.0.0.99',
          os: 'windows',
        },
        message: 'Old unlinked authentication event',
        raw: { raw_log: 'old test log' },
        metadata: {
          batch_id: 'batch-001',
          agent_version: '1.0.0',
          normalized_by: 'sentinelx-ingestion-v1.0.0',
        },
      });

      // 2. Create an old event linked to an ACTIVE Incident
      const preservedIncidentEvent = await SecurityEvent.create({
        event_uuid: 'uuid-preserved-inc-1',
        schema_version: '1.0.0',
        agent_id: new Types.ObjectId(),
        endpoint_id: new Types.ObjectId(),
        source_record_id: 1002,
        '@timestamp': oldDate,
        ingested_at: oldDate,
        event: {
          code: 4688,
          action: 'process_create',
          category: 'process',
          severity: 'HIGH',
          provider: 'Microsoft-Windows-Security-Auditing',
          channel: 'Security',
        },
        host: {
          hostname: 'srv-preserved',
          ip: '10.0.0.100',
          os: 'windows',
        },
        message: 'Preserved active incident event',
        raw: { raw_log: 'preserved active incident log' },
        metadata: {
          batch_id: 'batch-002',
          agent_version: '1.0.0',
          normalized_by: 'sentinelx-ingestion-v1.0.0',
        },
      });

      const testAlert = await Alert.create({
        alert_id: 'ALT-RETENTION-TEST',
        rule_id: 'R-001',
        title: 'Active Alert',
        severity: 'HIGH',
        confidence: 90,
        status: 'UNDER_INVESTIGATION',
        trigger_event_ids: [preservedIncidentEvent._id.toString()],
        trigger_summary: { hostname: 'srv-01', details: 'test' },
        suppression_fingerprint: 'fp-ret-1',
      });

      await Incident.create({
        incident_id: 'INC-RETENTION-TEST',
        title: 'Active Critical Incident',
        description: 'Test incident under investigation',
        severity: 'HIGH',
        priority: 'P2',
        status: 'INVESTIGATING',
        classification: 'SECURITY_INCIDENT',
        created_by: adminUser._id,
        alert_ids: [testAlert.alert_id],
      });

      // 3. Create forensic evidence referencing an event
      await InvestigationEvidence.create({
        evidence_id: 'EVD-RET-01',
        incident_id: new Types.ObjectId(),
        title: 'Captured Process Snapshot',
        evidence_type: 'process_dump',
        collected_at: oldDate,
        collected_by: 'admin',
        file_size: 1024,
        sha256_hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        source_record_ref: preservedIncidentEvent._id.toString(),
        verification_status: 'verified',
      });

      // Execute Dry-Run Retention
      const dryRunRes = await request(app)
        .post('/api/v1/admin/retention/execute')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ dryRun: true, targets: ['security_events'] });

      expect(dryRunRes.status).toBe(200);
      expect(dryRunRes.body.data.dryRun).toBe(true);
      expect(dryRunRes.body.data.targets.security_events.eligible).toBeGreaterThanOrEqual(1);

      // Verify no records deleted yet
      const countBeforeLive = await SecurityEvent.countDocuments({ _id: purgeableEvent._id });
      expect(countBeforeLive).toBe(1);

      // Execute Live Retention
      const liveRes = await request(app)
        .post('/api/v1/admin/retention/execute')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ dryRun: false, targets: ['security_events'] });

      expect(liveRes.status).toBe(200);
      expect(liveRes.body.data.dryRun).toBe(false);

      // Unlinked old event was purged
      const purgeableAfter = await SecurityEvent.findById(purgeableEvent._id);
      expect(purgeableAfter).toBeNull();

      // Incident-linked and forensic evidence events PRESERVED
      const preservedAfter = await SecurityEvent.findById(preservedIncidentEvent._id);
      expect(preservedAfter).not.toBeNull();
    });

    it('handles generated report retention: dry-run, successful cleanup, missing files, invalid paths and protected records', async () => {
      const oldDate = new Date(Date.now() - 45 * 86400000); // 45 days old (retention default is 30 days)

      const reportStorageDir = REPORT_STORAGE_DIR;
      if (!fs.existsSync(reportStorageDir)) {
        fs.mkdirSync(reportStorageDir, { recursive: true });
      }

      // 1. Expired purgeable report with physical files on disk
      const purgeablePdfFile = path.join(reportStorageDir, 'purgeable-rep-1.pdf');
      const purgeableCsvFile = path.join(reportStorageDir, 'purgeable-rep-1.csv');
      fs.writeFileSync(purgeablePdfFile, 'dummy pdf content');
      fs.writeFileSync(purgeableCsvFile, 'dummy csv content');

      await GeneratedReport.create({
        report_id: 'REP-PURGEABLE-001',
        report_type: 'SOC_OVERVIEW',
        title: 'Old Purgeable Executive Summary',
        parameters: { time_window: '30d', start_date: oldDate, end_date: oldDate },
        summary_metrics: { total_alerts: 10 },
        data_preview: {},
        generated_by: { username: 'admin', role: 'ADMIN' },
        generated_at: oldDate,
        created_at: oldDate,
        status: 'COMPLETED',
        is_archived: false,
        exports: {
          pdf: { file_name: 'summary.pdf', file_size: 100, storage_token: 'purgeable-rep-1.pdf', sha256_hash: 'hash1' },
          csv: { file_name: 'summary.csv', file_size: 50, storage_token: 'purgeable-rep-1.csv', sha256_hash: 'hash2' },
        },
      });

      // 2. Expired report with missing physical file on disk (must not throw or halt DB purge)
      await GeneratedReport.create({
        report_id: 'REP-MISSING-FILE-002',
        report_type: 'DETECTION_COVERAGE',
        title: 'Old Report With Missing File',
        parameters: { time_window: '30d', start_date: oldDate, end_date: oldDate },
        summary_metrics: {},
        data_preview: {},
        generated_by: { username: 'admin', role: 'ADMIN' },
        generated_at: oldDate,
        created_at: oldDate,
        status: 'COMPLETED',
        is_archived: false,
        exports: {
          pdf: { file_name: 'missing.pdf', file_size: 100, storage_token: 'non-existent-token.pdf', sha256_hash: 'hash3' },
        },
      });

      // 3. Expired report with directory traversal attempt in storage_token (must be sanitized safely)
      await GeneratedReport.create({
        report_id: 'REP-TRAVERSAL-003',
        report_type: 'INCIDENT_REPORT',
        title: 'Old Report Path Traversal Attack Test',
        parameters: { time_window: '30d', start_date: oldDate, end_date: oldDate },
        summary_metrics: {},
        data_preview: {},
        generated_by: { username: 'admin', role: 'ADMIN' },
        generated_at: oldDate,
        created_at: oldDate,
        status: 'FAILED',
        is_archived: false,
        exports: {
          json: { file_name: 'traversal.json', file_size: 100, storage_token: '../../../../secret.txt', sha256_hash: 'hash4' },
        },
      });

      // 4. Protected: Explicitly archived report (is_archived = true)
      await GeneratedReport.create({
        report_id: 'REP-ARCHIVED-004',
        report_type: 'AUDIT_REPORT',
        title: 'Archived Compliance Record',
        parameters: { time_window: '30d', start_date: oldDate, end_date: oldDate },
        summary_metrics: {},
        data_preview: {},
        generated_by: { username: 'admin', role: 'ADMIN' },
        generated_at: oldDate,
        created_at: oldDate,
        status: 'COMPLETED',
        is_archived: true,
        exports: {
          pdf: { file_name: 'archived.pdf', file_size: 100, storage_token: 'archived-token.pdf', sha256_hash: 'hash5' },
        },
      });

      // 5. Protected: Report associated with an ACTIVE incident
      const activeInc = await Incident.create({
        incident_id: 'INC-ACTIVE-FOR-REPORT',
        title: 'Active High Priority Breach',
        description: 'Test active incident for report protection',
        severity: 'CRITICAL',
        priority: 'P1',
        status: 'INVESTIGATING',
        classification: 'SECURITY_INCIDENT',
        created_by: adminUser._id,
      });

      await GeneratedReport.create({
        report_id: 'REP-ACTIVE-INCIDENT-005',
        report_type: 'INCIDENT_REPORT',
        title: 'Active Incident Report',
        parameters: { time_window: '30d', start_date: oldDate, end_date: oldDate, filters: { incident_id: activeInc.incident_id } },
        summary_metrics: {},
        data_preview: {},
        generated_by: { username: 'admin', role: 'ADMIN' },
        generated_at: oldDate,
        created_at: oldDate,
        status: 'COMPLETED',
        is_archived: false,
        exports: {
          pdf: { file_name: 'incident.pdf', file_size: 100, storage_token: 'active-inc-token.pdf', sha256_hash: 'hash6' },
        },
      });

      // 6. Protected: Report referenced by forensic investigation evidence
      const evidenceLinkedReport = await GeneratedReport.create({
        report_id: 'REP-EVIDENCE-LINKED-006',
        report_type: 'SOC_OVERVIEW',
        title: 'Forensic Evidence Linked Report',
        parameters: { time_window: '30d', start_date: oldDate, end_date: oldDate },
        summary_metrics: {},
        data_preview: {},
        generated_by: { username: 'admin', role: 'ADMIN' },
        generated_at: oldDate,
        created_at: oldDate,
        status: 'COMPLETED',
        is_archived: false,
        exports: {
          pdf: { file_name: 'evidence.pdf', file_size: 100, storage_token: 'evidence-doc-token.pdf', sha256_hash: 'hash7' },
        },
      });

      await InvestigationEvidence.create({
        evidence_id: 'EVD-REP-REF-01',
        incident_id: new Types.ObjectId(),
        title: 'Executive Report Court Exhibit',
        evidence_type: 'file',
        collected_at: oldDate,
        collected_by: 'admin',
        file_size: 2048,
        sha256_hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        source_record_ref: evidenceLinkedReport.report_id,
        verification_status: 'verified',
      });

      // --- PHASE A: DRY RUN ---
      const dryRunRes = await request(app)
        .post('/api/v1/admin/retention/execute')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ dryRun: true, targets: ['generated_reports'] });

      expect(dryRunRes.status).toBe(200);
      expect(dryRunRes.body.data.dryRun).toBe(true);
      expect(dryRunRes.body.data.targets.generated_reports.eligible).toBe(3);
      expect(dryRunRes.body.data.targets.generated_reports.purged).toBe(0);

      // Verify files and records still exist after dry-run
      expect(fs.existsSync(purgeablePdfFile)).toBe(true);
      expect(fs.existsSync(purgeableCsvFile)).toBe(true);
      const rep1Before = await GeneratedReport.findOne({ report_id: 'REP-PURGEABLE-001' });
      expect(rep1Before).not.toBeNull();

      // --- PHASE B: LIVE PURGE EXECUTION ---
      const liveRes = await request(app)
        .post('/api/v1/admin/retention/execute')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ dryRun: false, targets: ['generated_reports'] });

      expect(liveRes.status).toBe(200);
      expect(liveRes.body.data.dryRun).toBe(false);
      expect(liveRes.body.data.targets.generated_reports.eligible).toBe(3);
      expect(liveRes.body.data.targets.generated_reports.purged).toBe(3);

      // Verify physical files deleted for eligible report
      expect(fs.existsSync(purgeablePdfFile)).toBe(false);
      expect(fs.existsSync(purgeableCsvFile)).toBe(false);

      // Verify eligible DB records deleted
      expect(await GeneratedReport.findOne({ report_id: 'REP-PURGEABLE-001' })).toBeNull();
      expect(await GeneratedReport.findOne({ report_id: 'REP-MISSING-FILE-002' })).toBeNull();
      expect(await GeneratedReport.findOne({ report_id: 'REP-TRAVERSAL-003' })).toBeNull();

      // Verify PROTECTED records are completely preserved
      const archivedAfter = await GeneratedReport.findOne({ report_id: 'REP-ARCHIVED-004' });
      expect(archivedAfter).not.toBeNull();

      const incidentLinkedAfter = await GeneratedReport.findOne({ report_id: 'REP-ACTIVE-INCIDENT-005' });
      expect(incidentLinkedAfter).not.toBeNull();

      const evidenceLinkedAfter = await GeneratedReport.findOne({ report_id: 'REP-EVIDENCE-LINKED-006' });
      expect(evidenceLinkedAfter).not.toBeNull();
    });
  });

  describe('System Health & Audit Log Explorer', () => {
    it('returns system health with database metrics and uptime', async () => {
      const res = await request(app)
        .get('/api/v1/admin/system-health')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.api.status).toBe('HEALTHY');
      expect(res.body.data.database.status).toBe('CONNECTED');
      expect(res.body.data.database.collections.users).toBeGreaterThanOrEqual(3);
      expect(res.body.data.detection_engine).toBeDefined();
    });

    it('searches and filters audit logs with server-side pagination', async () => {
      const res = await request(app)
        .get('/api/v1/admin/audit-logs?action=USER_CREATED&status=SUCCESS')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data[0].action).toBe('USER_CREATED');
      expect(res.body.pagination).toBeDefined();
    });
  });
});
