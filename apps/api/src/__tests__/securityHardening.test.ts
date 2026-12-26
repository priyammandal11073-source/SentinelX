import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose, { Types } from 'mongoose';

import {
  registerAllModels,
  User,
  Role,
  Agent,
  Endpoint,
  EnrollmentToken,
  SystemSetting,
  AuditLog,
  ResponsePlaybook,
  PlaybookExecution,
} from '../models/index.js';

import { generateAccessToken, hashToken, generateEnrollmentToken, generateAgentApiKey, generateAgentId } from '../utils/token.js';
import { hashPassword } from '../utils/password.js';
import { encryptSettingValue, decryptSettingValue, isEncryptedValue } from '../utils/crypto.js';
import { sanitizeAuditPayload, recordAudit } from '../services/auditService.js';
import { registerAgent } from '../services/agentService.js';
import { approveExecution } from '../services/playbookService.js';
import { ensureDefaultSettings, updateSettings, getDecryptedSetting } from '../services/adminService.js';
import { sanitizeStorageRef } from '../services/forensicsService.js';

import { adminRouter } from '../routes/admin.js';
import { alertRouter } from '../routes/alerts.js';
import { eventRouter } from '../routes/events.js';
import { playbookRouter } from '../routes/playbooks.js';
import { agentRouter } from '../routes/agents.js';
import { dashboardRouter } from '../routes/dashboard.js';
import { huntingRouter } from '../routes/hunting.js';
import { ruleRouter } from '../routes/rules.js';

import { securityHeaders } from '../middleware/securityHeaders.js';
import { mongoSanitize } from '../middleware/mongoSanitize.js';
import { errorHandler } from '../middleware/errorHandler.js';

let mongoServer: MongoMemoryServer;
let app: express.Express;

let adminRole: any;
let analystRole: any;
let managerRole: any;

let adminUser: any;
let analystUser: any;
let managerUser: any;

let adminToken: string;
let analystToken: string;
let managerToken: string;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  registerAllModels();

  app = express();
  app.disable('x-powered-by');
  app.use(securityHeaders);
  app.use(express.json());
  app.use(mongoSanitize);

  // Mount API routers
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/alerts', alertRouter);
  app.use('/api/v1/events', eventRouter);
  app.use('/api/v1/playbooks', playbookRouter);
  app.use('/api/v1/agents', agentRouter);
  app.use('/api/v1/dashboard', dashboardRouter);
  app.use('/api/v1/hunting', huntingRouter);
  app.use('/api/v1/rules', ruleRouter);

  app.use(errorHandler);

  // 1. Roles
  adminRole = await Role.create({
    name: 'ADMIN',
    display_name: 'Administrator',
    description: 'Universal administrative access',
    is_system_role: true,
    permissions: [
      { module: 'admin', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'alerts', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'events', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'playbooks', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'agents', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'dashboard', actions: ['READ'] },
      { module: 'rules', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
    ],
  });

  managerRole = await Role.create({
    name: 'SOC_MANAGER',
    display_name: 'SOC Manager',
    description: 'Management access',
    is_system_role: true,
    permissions: [
      { module: 'alerts', actions: ['READ', 'UPDATE'] },
      { module: 'events', actions: ['READ'] },
      { module: 'playbooks', actions: ['READ', 'UPDATE', 'EXECUTE'] },
      { module: 'dashboard', actions: ['READ'] },
      { module: 'rules', actions: ['READ', 'CREATE', 'UPDATE'] },
    ],
  });

  analystRole = await Role.create({
    name: 'SECURITY_ANALYST',
    display_name: 'Security Analyst',
    description: 'Analyst triage',
    is_system_role: true,
    permissions: [
      { module: 'alerts', actions: ['READ'] },
      { module: 'events', actions: ['READ'] },
      { module: 'dashboard', actions: ['READ'] },
      { module: 'rules', actions: ['READ'] },
      { module: 'playbooks', actions: ['READ', 'EXECUTE'] },
    ],
  });

  const pwdHash = await hashPassword('SecureP@ssw0rd2026!');

  // 2. Users (set password_changed_at 1 hour in the past so tokens are recognized as valid)
  const oneHourAgo = new Date(Date.now() - 3600 * 1000);

  adminUser = await User.create({
    username: 'sec_admin',
    email: 'admin@secops.local',
    password_hash: pwdHash,
    role_id: adminRole._id,
    status: 'ACTIVE',
    profile: { first_name: 'Security', last_name: 'Admin' },
    security: { failed_login_attempts: 0, password_changed_at: oneHourAgo },
  });

  managerUser = await User.create({
    username: 'soc_manager',
    email: 'manager@secops.local',
    password_hash: pwdHash,
    role_id: managerRole._id,
    status: 'ACTIVE',
    profile: { first_name: 'SOC', last_name: 'Manager' },
    security: { failed_login_attempts: 0, password_changed_at: oneHourAgo },
  });

  analystUser = await User.create({
    username: 'sec_analyst',
    email: 'analyst@secops.local',
    password_hash: pwdHash,
    role_id: analystRole._id,
    status: 'ACTIVE',
    profile: { first_name: 'Security', last_name: 'Analyst' },
    security: { failed_login_attempts: 0, password_changed_at: oneHourAgo },
  });

  // 3. Tokens
  adminToken = generateAccessToken({
    sub: adminUser._id.toString(),
    username: adminUser.username,
    email: adminUser.email,
    role: 'ADMIN',
  });

  managerToken = generateAccessToken({
    sub: managerUser._id.toString(),
    username: managerUser.username,
    email: managerUser.email,
    role: 'SOC_MANAGER',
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

describe('Stage 19: Security Hardening Verification Suite', () => {
  // =========================================================================
  // 1. API Security & Security Headers
  // =========================================================================
  describe('1. HTTP Security Headers & Express Fingerprint Shield', () => {
    it('should set protective security headers and omit x-powered-by', async () => {
      const res = await request(app).get('/api/v1/alerts').set('Authorization', `Bearer ${analystToken}`);

      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBe('DENY');
      expect(res.headers['strict-transport-security']).toContain('max-age=31536000');
      expect(res.headers['content-security-policy']).toBeDefined();
      expect(res.headers['x-powered-by']).toBeUndefined();
    });
  });

  // =========================================================================
  // 2. Authentication, Token Expiration & Revocation
  // =========================================================================
  describe('2. Authentication & Session Invalidation', () => {
    it('should reject unauthenticated requests with 401 AUTH_REQUIRED', async () => {
      const res = await request(app).get('/api/v1/admin/users');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('AUTH_REQUIRED');
    });

    it('should reject malformed or forged JWT access tokens', async () => {
      const res = await request(app)
        .get('/api/v1/alerts')
        .set('Authorization', 'Bearer forged.invalid.token');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('AUTH_REQUIRED');
    });

    it('should immediately invalidate access tokens issued prior to password reset', async () => {
      // 1. Create a dedicated user for password reset testing so it doesn't affect other tests
      const pwdUser = await User.create({
        username: 'reset_tester',
        email: 'reset@secops.local',
        password_hash: await hashPassword('P@ssword123456!'),
        role_id: analystRole._id,
        status: 'ACTIVE',
        profile: { first_name: 'Reset', last_name: 'Tester' },
        security: { failed_login_attempts: 0, password_changed_at: new Date(Date.now() - 3600 * 1000) },
      });

      // 2. Issue access token
      const preResetToken = generateAccessToken({
        sub: pwdUser._id.toString(),
        username: pwdUser.username,
        email: pwdUser.email,
        role: 'SECURITY_ANALYST',
      });

      // 3. Verify token works initially
      const resBefore = await request(app)
        .get('/api/v1/alerts')
        .set('Authorization', `Bearer ${preResetToken}`);
      expect(resBefore.status).toBe(200);

      // 4. Update password_changed_at into the future of preResetToken (simulating password reset)
      pwdUser.security.password_changed_at = new Date(Date.now() + 5000);
      await pwdUser.save();

      // 5. Verify pre-reset token is now rejected with 401 TOKEN_REVOKED
      const resAfter = await request(app)
        .get('/api/v1/alerts')
        .set('Authorization', `Bearer ${preResetToken}`);
      expect(resAfter.status).toBe(401);
      expect(resAfter.body.error.code).toBe('TOKEN_REVOKED');
    });
  });

  // =========================================================================
  // 3. RBAC Enforcement & Privilege Escalation Defenses
  // =========================================================================
  describe('3. Granular RBAC & Privilege Escalation Defenses', () => {
    it('should block non-ADMIN users from accessing administrative endpoints (403 Forbidden)', async () => {
      const res = await request(app)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${analystToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN_INSUFFICIENT_ROLE');
    });

    it('should prevent analysts from updating alert status without alerts:UPDATE permission', async () => {
      const dummyId = new Types.ObjectId().toString();
      const res = await request(app)
        .patch(`/api/v1/alerts/${dummyId}/status`)
        .set('Authorization', `Bearer ${analystToken}`)
        .send({ status: 'CLOSED' });

      // Analyst only has READ on alerts, not UPDATE
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN_INSUFFICIENT_ROLE');
    });

    it('should allow SOC_MANAGER with alerts:UPDATE to proceed past RBAC check', async () => {
      const dummyId = new Types.ObjectId().toString();
      const res = await request(app)
        .patch(`/api/v1/alerts/${dummyId}/status`)
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ status: 'CLOSED' });

      // Pass RBAC, returns 404 because dummy alert doesn't exist
      expect(res.status).toBe(404);
    });

    it('should prevent an administrator from demoting or disabling their own account', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${adminUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'SUSPENDED' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('SELF_DISABLE_PROHIBITED');
    });
  });

  // =========================================================================
  // 4. NoSQL Injection & Query Sanitization
  // =========================================================================
  describe('4. NoSQL Operator Injection Neutralization', () => {
    it('should sanitize and strip NoSQL query operator injection payloads ($ne, $gt)', async () => {
      // Attacker attempts NoSQL query parameter operator injection
      const res = await request(app)
        .get('/api/v1/events?hostname[$ne]=dummyHost')
        .set('Authorization', `Bearer ${analystToken}`);

      expect(res.status).toBe(200);
      // Query should succeed safely without executing the raw $ne filter
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('should sanitize NoSQL body operator injection from request payload', async () => {
      const res = await request(app)
        .post('/api/v1/admin/roles')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'ROLE_TEST',
          display_name: 'Test Role',
          description: 'Testing',
          permissions: [{ module: 'alerts', actions: ['READ'] }],
          $where: 'sleep(1000)',
          nested: { $gt: '' },
        });

      // Role created safely, stripped $where and nested $gt
      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('ROLE_TEST');
    });
  });

  // =========================================================================
  // 5. Sensitive Settings AES-256-GCM Encryption at Rest
  // =========================================================================
  describe('5. Symmetric Encryption at Rest for Sensitive Settings', () => {
    it('should store sensitive settings encrypted in MongoDB and mask in API responses', async () => {
      await ensureDefaultSettings();

      // 1. Update sensitive key with a secret value
      const rawSecret = 'live_super_secret_webhook_key_2026';
      await updateSettings(
        [{ key: 'detection_api_key', value: rawSecret }],
        { user_id: adminUser._id, username: adminUser.username, role: 'ADMIN', ip_address: '127.0.0.1' }
      );

      // 2. Verify direct database storage is authenticated ciphertext with AES-GCM
      const settingDoc = await SystemSetting.findOne({ key: 'detection_api_key' });
      expect(settingDoc).not.toBeNull();
      expect(isEncryptedValue(settingDoc!.value)).toBe(true);
      expect(settingDoc!.value).not.toContain(rawSecret);
      expect((settingDoc!.value as string).startsWith('enc:v1:')).toBe(true);

      // 3. Verify internal decrypt helper successfully recovers plaintext
      const decrypted = await getDecryptedSetting('detection_api_key');
      expect(decrypted).toBe(rawSecret);

      // 4. Verify API response presents masked placeholder, never ciphertext or plaintext
      const res = await request(app)
        .get('/api/v1/admin/settings')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      const apiSetting = res.body.data.find((s: any) => s.key === 'detection_api_key');
      expect(apiSetting.value).toBe('••••••••••••');
    });

    it('should fail gracefully if ciphertext is tampered with', () => {
      const plaintext = 'top_secret_credentials';
      const encrypted = encryptSettingValue(plaintext);

      // Deterministically flip the first hex nibble of the ciphertext so tampering is always guaranteed
      const parts = encrypted.split(':');
      parts[3] = (parts[3][0] === '0' ? '1' : '0') + parts[3].slice(1);
      const tampered = parts.join(':');

      expect(() => decryptSettingValue(tampered)).toThrow();
    });
  });

  // =========================================================================
  // 6. Agent Security & Atomic Enrollment Token Single-Use
  // =========================================================================
  describe('6. Agent Enrollment Token Single-Use & Concurrency Defense', () => {
    it('should reject enrollment token reuse atomically', async () => {
      const rawToken = generateEnrollmentToken();
      const tokenHash = hashToken(rawToken);

      await EnrollmentToken.create({
        token_hash: tokenHash,
        token_prefix: 'set_',
        created_by: adminUser._id,
        description: 'Single-use test token',
        expires_at: new Date(Date.now() + 3600000),
        is_used: false,
      });

      const registerPayload = {
        enrollment_token: rawToken,
        hostname: 'SEC-SRV-WIN01',
        os_family: 'windows' as const,
        os_details: {
          platform: 'Windows Server 2022',
          release: '10.0.20348',
          arch: 'x64' as const,
        },
      };

      // First registration must succeed
      const firstReg = await registerAgent(registerPayload, { ipAddress: '10.0.0.15' });
      expect(firstReg.agent_id).toBeDefined();
      expect(firstReg.agent_api_key).toBeDefined();

      // Second registration with the same token must be rejected (single-use enforced)
      await expect(
        registerAgent(registerPayload, { ipAddress: '10.0.0.16' })
      ).rejects.toThrow('Invalid, expired, or already used enrollment token');
    });

    it('should reject agent authentication if agent has been revoked', async () => {
      const rawKey = generateAgentApiKey();
      const apiKeyHash = hashToken(rawKey);
      const agentId = generateAgentId();

      const endpoint = await Endpoint.create({
        endpoint_id: `ep_windows_${Date.now()}`,
        hostname: 'REVOKED-HOST',
        os_family: 'windows',
        os_details: { platform: 'Windows', release: '11', arch: 'x64' },
      });

      await Agent.create({
        agent_id: agentId,
        endpoint_id: endpoint._id,
        version: '1.0.0',
        status: 'REVOKED',
        auth: { api_key_hash: apiKeyHash, key_prefix: 'agk_live_' },
      });

      const res = await request(app)
        .post('/api/v1/events/ingest')
        .set('X-SentinelX-Agent-ID', agentId)
        .set('X-SentinelX-Agent-Key', rawKey)
        .send({ events: [] });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('AGENT_REVOKED');
    });
  });

  // =========================================================================
  // 7. Audit Log Redaction & Immutability
  // =========================================================================
  describe('7. Audit Redaction & Sensitive Credential Scrubbing', () => {
    it('should recursively sanitize sensitive keys before persisting audit log', async () => {
      const sensitiveDelta = {
        username: 'analyst1',
        password: 'PlainTextPassword123!',
        api_key: 'agk_live_supersecret',
        session_token: 'jwt.token.here',
        safe_field: 'safe_value',
      };

      const log = await recordAudit({
        actor: { username: 'sec_admin', ip_address: '127.0.0.1' },
        action: 'TEST_AUDIT_REDACTION',
        target_resource: { collection_name: 'test', resource_id: '123' },
        status: 'SUCCESS',
        change_delta: sensitiveDelta,
      });

      expect(log).not.toBeNull();
      const retrieved = await AuditLog.findById(log!._id).lean();

      expect(retrieved!.change_delta!.password).toBe('[REDACTED]');
      expect(retrieved!.change_delta!.api_key).toBe('[REDACTED]');
      expect(retrieved!.change_delta!.session_token).toBe('[REDACTED]');
      expect(retrieved!.change_delta!.safe_field).toBe('safe_value');
    });
  });

  // =========================================================================
  // 8. Playbook Approval Separation of Duties
  // =========================================================================
  describe('8. Playbook Dual Authorization & Separation of Duties', () => {
    it('should prevent non-admin requesters from approving their own playbook execution', async () => {
      const playbook = await ResponsePlaybook.create({
        playbook_id: `pb_test_${Date.now()}`,
        name: 'Isolate Host Response',
        description: 'Automated endpoint containment',
        severity: 'HIGH',
        trigger_type: 'MANUAL',
        is_enabled: true,
        actions: [{ name: 'Isolate', order: 1, action_id: 'act_1', action_type: 'ISOLATE_ENDPOINT', target_type: 'ENDPOINT' }],
        created_by: managerUser._id,
        updated_by: managerUser._id,
      });

      const execution = await PlaybookExecution.create({
        execution_id: `pex_test_${Date.now()}`,
        playbook_id: playbook.playbook_id,
        playbook_name: playbook.name,
        playbook_version: 1,
        playbook_snapshot: { actions: playbook.actions },
        trigger_source: 'MANUAL',
        status: 'PENDING_APPROVAL',
        execution_reason: 'Ransomware containment drill',
        requested_by: {
          user_id: managerUser._id.toString(),
          username: managerUser.username,
          role: 'SOC_MANAGER',
        },
        requested_at: new Date(),
        approval: {
          required: true,
          status: 'PENDING',
          expires_at: new Date(Date.now() + 3600000),
        },
      });

      // SOC Manager requested the execution, so SOC Manager cannot approve their own request
      await expect(
        approveExecution(
          execution.execution_id,
          'Self approving containment',
          { user_id: managerUser._id.toString(), username: managerUser.username, role: 'SOC_MANAGER', ip_address: '127.0.0.1' }
        )
      ).rejects.toThrow('Separation of duties violation: Requesters cannot approve their own playbook execution requests');
    });

    it('should allow independent administrator to approve the execution', async () => {
      const playbook = await ResponsePlaybook.create({
        playbook_id: `pb_test_2_${Date.now()}`,
        name: 'Isolate Host Response 2',
        description: 'Automated endpoint containment',
        severity: 'HIGH',
        trigger_type: 'MANUAL',
        is_enabled: true,
        actions: [{ name: 'Isolate', order: 1, action_id: 'act_1', action_type: 'ISOLATE_ENDPOINT', target_type: 'ENDPOINT' }],
        created_by: managerUser._id,
        updated_by: managerUser._id,
      });

      const execution = await PlaybookExecution.create({
        execution_id: `pex_test_2_${Date.now()}`,
        playbook_id: playbook.playbook_id,
        playbook_name: playbook.name,
        playbook_version: 1,
        playbook_snapshot: { actions: playbook.actions },
        trigger_source: 'MANUAL',
        status: 'PENDING_APPROVAL',
        execution_reason: 'Ransomware containment drill',
        requested_by: {
          user_id: managerUser._id.toString(),
          username: managerUser.username,
          role: 'SOC_MANAGER',
        },
        requested_at: new Date(),
        approval: {
          required: true,
          status: 'PENDING',
          expires_at: new Date(Date.now() + 3600000),
        },
      });

      // Admin approves
      const approved = await approveExecution(
        execution.execution_id,
        'Independent oversight approval confirmed',
        { user_id: adminUser._id.toString(), username: adminUser.username, role: 'ADMIN', ip_address: '127.0.0.1' }
      );

      expect(approved.approval.status).toBe('APPROVED');
      expect(approved.approval.approver?.username).toBe('sec_admin');
    });
  });

  // =========================================================================
  // 9. Path Traversal Defenses
  // =========================================================================
  describe('9. Path Traversal & Evidence Storage Defenses', () => {
    it('should reject path traversal sequences (../) in evidence storage references', () => {
      expect(() => sanitizeStorageRef('../../etc/passwd')).toThrow('Directory traversal characters');
      expect(() => sanitizeStorageRef('..\\..\\windows\\system32')).toThrow('Directory traversal characters');
      expect(() => sanitizeStorageRef('/absolute/path/file.dat')).toThrow('forbidden');
    });

    it('should accept valid normalized relative evidence filenames', () => {
      const clean = sanitizeStorageRef('evidence_dump_host1.raw');
      expect(clean).toBe('evidence_dump_host1.raw');
    });
  });

  // =========================================================================
  // 10. Mongoose CastError Handling (No Information Disclosure)
  // =========================================================================
  describe('10. Mongoose CastError Handling (No Information Disclosure)', () => {
    it('should return clean 400 Bad Request on invalid ObjectId format without driver stack leaks', async () => {
      const res = await request(app)
        .put('/api/v1/hunting/saved/not-a-valid-object-id')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated Query' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_RESOURCE_ID');
      expect(res.body.error.message).toBe('Invalid resource identifier format.');
      expect(res.body.error.details).toBeDefined();
    });
  });
});
