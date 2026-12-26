import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import mongoose, { Types } from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

import { app } from '../index.js';
import { runSeed } from '../scripts/seed.js';
import { updateAdminCredentials } from '../scripts/updateAdmin.js';
import {
  User,
  Role,
  SystemSetting,
  RefreshToken,
  AuditLog,
  Endpoint,
  Agent,
  Incident,
  SecurityEvent,
  InvestigationEvidence,
} from '../models/index.js';
import { generateAccessToken, hashToken } from '../utils/token.js';
import { hashPassword } from '../utils/password.js';
import { encryptSettingValue, decryptSettingValue } from '../utils/crypto.js';
import { compileSafeRuleRegex } from '../utils/regex.js';
import { createCorsOriginCallback } from '../utils/cors.js';
import { verifyOidcIdToken } from '../utils/oidcJwks.js';
import { sanitizeCsvCell } from '../services/csvGenerator.js';
import { parseBooleanValue, invalidateRuntimeSettingsCache } from '../services/settingsRuntimeService.js';
import { requireInternalServiceKey } from '../middleware/internalAuth.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { parseJsonFeed } from '../services/threatIntelService.js';
import { testRuleDryRun } from '../services/ruleService.js';
import { AuthService } from '../services/authService.js';
import { MfaService } from '../services/mfaService.js';
import { OAuthService } from '../services/oauthService.js';
import { verifyEvidenceIntegrity, getProcessTree } from '../services/forensicsService.js';
import { updateSettings } from '../services/adminService.js';

let mongoServer: MongoMemoryServer;
let adminUser: any;
let analystUser: any;
let adminToken: string;
let analystToken: string;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await runSeed('StrongAdminPass#2026');

  const adminRole = await Role.findOne({ name: 'ADMIN' });
  const analystRole = await Role.findOne({ name: 'SECURITY_ANALYST' });

  adminUser = await User.findOne({ username: 'admin' });
  analystUser = await User.create({
    username: 'sec_remediation_analyst',
    email: 'sec_remediation_analyst@sentinelx.local',
    password_hash: await hashPassword('AnalystPass#2026!'),
    role_id: analystRole!._id,
    status: 'ACTIVE',
    profile: { first_name: 'Sec', last_name: 'Analyst', title: 'Tier 1 Analyst' },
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
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(() => {
  vi.restoreAllMocks();
  invalidateRuntimeSettingsCache();
});

describe('Security Audit Remediations Regression Suite', () => {
  describe('[C-1] Hardcoded detection_api_key & placeholder rejection', () => {
    it('rejects known placeholder keys in internalAuth even if persisted in MongoDB', async () => {
      await SystemSetting.findOneAndUpdate(
        { key: 'detection_api_key' },
        {
          $set: {
            value: encryptSettingValue('sk_live_sentinelx_detection_internal_key'),
            value_type: 'STRING',
            category: 'DETECTION',
            description: 'Test placeholder key',
            is_sensitive: true,
          },
        },
        { upsert: true }
      );
      invalidateRuntimeSettingsCache();

      const miniApp = express();
      miniApp.post('/internal/test', requireInternalServiceKey, (_req, res) => {
        res.status(200).json({ ok: true });
      });
      miniApp.use(errorHandler);

      const res1 = await request(miniApp)
        .post('/internal/test')
        .set('X-Internal-Service-Key', 'sk_live_sentinelx_detection_internal_key');
      expect(res1.status).toBe(401);

      const res2 = await request(miniApp)
        .post('/internal/test')
        .set('X-Internal-Service-Key', 'dev_internal_secret_key_change_in_production');
      expect(res2.status).toBe(401);
    });

    it('rejects short (<32 char) or placeholder detection_api_key updates in adminService', async () => {
      const actor = {
        user_id: adminUser._id.toString(),
        username: adminUser.username,
        role: 'ADMIN',
        ip_address: '127.0.0.1',
      };

      await expect(
        updateSettings([{ key: 'detection_api_key', value: 'short_key_123' }], actor)
      ).rejects.toThrow(/at least 32 characters/i);

      await expect(
        updateSettings(
          [{ key: 'detection_api_key', value: 'sk_live_sentinelx_detection_internal_key' }],
          actor
        )
      ).rejects.toThrow(/placeholder/i);
    });
  });

  describe('[H-S1] Non-Admin AuditLog Exposure Controls', () => {
    it('blocks non-admin users without audit:READ from previewing or generating AUDIT_REPORT', async () => {
      const previewRes = await request(app)
        .post('/api/v1/reports/preview')
        .set('Authorization', `Bearer ${analystToken}`)
        .send({ report_type: 'AUDIT_REPORT' });
      expect(previewRes.status).toBe(403);

      const genRes = await request(app)
        .post('/api/v1/reports/generate')
        .set('Authorization', `Bearer ${analystToken}`)
        .send({ report_type: 'AUDIT_REPORT', format: 'JSON' });
      expect(genRes.status).toBe(403);

      const adminPreviewRes = await request(app)
        .post('/api/v1/reports/preview')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ report_type: 'AUDIT_REPORT' });
      expect(adminPreviewRes.status).toBe(200);
    });

    it('omits AUDIT entries from dashboard recent-activity for non-audit users and clamps limit', async () => {
      await AuditLog.create({
        timestamp: new Date(),
        actor: { username: 'admin', role: 'ADMIN', ip_address: '127.0.0.1' },
        action: 'SECRET_ADMIN_SETTING_CHANGE',
        target_resource: { collection_name: 'system_settings', resource_id: 'detection_api_key' },
        status: 'SUCCESS',
      });

      const analystRes = await request(app)
        .get('/api/v1/dashboard/recent-activity?limit=9999')
        .set('Authorization', `Bearer ${analystToken}`);
      expect(analystRes.status).toBe(200);
      expect(analystRes.body.data.length).toBeLessThanOrEqual(100);
      expect(analystRes.body.data.some((item: any) => item.type === 'AUDIT')).toBe(false);

      const adminRes = await request(app)
        .get('/api/v1/dashboard/recent-activity?limit=50')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.data.some((item: any) => item.type === 'AUDIT')).toBe(true);
    });
  });

  describe('[H-S4] ReDoS Protection in Rule Dry-Run', () => {
    it('rejects catastrophic backtracking regex patterns and allows safe patterns', async () => {
      expect(compileSafeRuleRegex('(a+)+$')).toBeNull();
      expect(compileSafeRuleRegex('a'.repeat(257))).toBeNull();
      expect(compileSafeRuleRegex('^powershell.*-enc')).toBeInstanceOf(RegExp);

      await expect(
        testRuleDryRun(
          { query_conditions: { field: 'message', operator: 'regex', value: '(a+)+$' } },
          { message: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaa!' }
        )
      ).rejects.toThrow(/unsafe/i);

      const safeMatch = await testRuleDryRun(
        { query_conditions: { field: 'message', operator: 'regex', value: '^powershell.*-enc' } },
        { message: 'powershell.exe -enc SQBFAFgA' }
      );
      expect(safeMatch.matched).toBe(true);

      const safeNonMatch = await testRuleDryRun(
        { query_conditions: { field: 'message', operator: 'regex', value: '^powershell.*-enc' } },
        { message: 'notepad.exe' }
      );
      expect(safeNonMatch.matched).toBe(false);
    });
  });

  describe('[H-S5 & H-S6] Threat Feed NoSQL Injection & CSV Formula Neutralization', () => {
    it('rejects NoSQL operator objects in parseJsonFeed items', () => {
      const maliciousFeed = JSON.stringify([
        { type: { $ne: null }, value: '1.2.3.4' },
        { type: 'ipv4', value: { $gt: '' } },
        { type: 'invalid_type', value: '8.8.8.8' },
        { type: 'ipv4', value: '192.0.2.55', severity: 'high', classification: 'c2' },
      ]);
      const parsed = parseJsonFeed(maliciousFeed);
      expect(parsed).toHaveLength(1);
      expect(parsed[0].value).toBe('192.0.2.55');
    });

    it('neutralizes leading whitespace and embedded newline CSV formula triggers', () => {
      expect(sanitizeCsvCell('=CMD()')).toBe("'=CMD()");
      expect(sanitizeCsvCell('   =1+1')).toBe("'   =1+1");
      expect(sanitizeCsvCell('|calc')).toBe("'|calc");
      expect(sanitizeCsvCell('benign\n=HYPERLINK("http://evil")')).toContain("\n'=HYPERLINK");
    });
  });

  describe('[H-S7] Server-Side MFA Enforcement & Idle Session Timeout', () => {
    it('blocks disabling TOTP when mfa_enforced system setting is true', async () => {
      await SystemSetting.findOneAndUpdate(
        { key: 'mfa_enforced' },
        { $set: { value: true, value_type: 'BOOLEAN', category: 'SECURITY', description: 'Enforce MFA' } },
        { upsert: true }
      );
      invalidateRuntimeSettingsCache();

      await User.updateOne(
        { _id: analystUser._id },
        { $set: { 'mfa.enabled': true, 'mfa.totp_secret_encrypted': encryptSettingValue('JBSWY3DPEHPK3PXP') } }
      );

      await expect(
        MfaService.disableTotp(analystUser._id.toString(), { password: 'AnalystPass#2026!' }, '127.0.0.1')
      ).rejects.toThrow(/MFA enforcement is enabled/i);

      // Restore mfa_enforced to false
      await SystemSetting.updateOne({ key: 'mfa_enforced' }, { $set: { value: false } });
      await User.updateOne({ _id: analystUser._id }, { $set: { 'mfa.enabled': false } });
      invalidateRuntimeSettingsCache();
    });

    it('revokes and rejects refresh tokens whose idle duration exceeds session_timeout_minutes', async () => {
      await SystemSetting.findOneAndUpdate(
        { key: 'session_timeout_minutes' },
        { $set: { value: 15, value_type: 'NUMBER', category: 'SECURITY', description: 'Idle timeout' } },
        { upsert: true }
      );
      invalidateRuntimeSettingsCache();

      const rawRefresh = `rt_idle_test_${crypto.randomBytes(24).toString('hex')}`;
      const familyId = crypto.randomUUID();
      await RefreshToken.create({
        token_hash: hashToken(rawRefresh),
        user_id: analystUser._id,
        family_id: familyId,
        is_revoked: false,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        last_used_at: new Date(Date.now() - 30 * 60 * 1000), // 30 mins idle (> 15 mins)
      });

      await expect(AuthService.refresh(rawRefresh, '127.0.0.1')).rejects.toThrow(/inactivity/i);

      const revoked = await RefreshToken.findOne({ family_id: familyId });
      expect(revoked?.is_revoked).toBe(true);
    });
  });

  describe('[H-S8 & H-S10] OAuth Hardening, OIDC UTF-8 Nonce & Admin Credential Revocation', () => {
    it('blocks silent email auto-linking for ADMIN accounts', async () => {
      await expect(
        OAuthService.processOAuthCallback(
          {
            provider: 'google',
            provider_user_id: 'google-admin-hijack-sub',
            email: adminUser.email,
            email_verified: true,
            first_name: 'Attacker',
            last_name: 'Test',
          },
          '127.0.0.1'
        )
      ).rejects.toThrow(/automatic oauth email linking is disabled for administrator accounts/i);
    });

    it('handles multibyte UTF-8 nonce mismatch cleanly in verifyOidcIdToken without RangeError', async () => {
      const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
      const publicJwk = {
        ...publicKey.export({ format: 'jwk' }),
        kid: 'utf8-test-key',
        use: 'sig',
        alg: 'RS256',
      };
      const originalFetch = global.fetch;
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ keys: [publicJwk] }),
      } as any);

      try {
        const token = jwt.sign(
          { sub: 'u1', email: 'u1@example.com', nonce: 'aaaa' }, // 4 chars, 4 bytes
          privateKey,
          { algorithm: 'RS256', keyid: 'utf8-test-key', issuer: 'https://accounts.google.com', audience: 'cid', expiresIn: '5m' }
        );
        // Same character length (4) but multibyte UTF-8 (>4 bytes) would previously throw RangeError
        await expect(
          verifyOidcIdToken({
            provider: 'Google',
            idToken: token,
            jwksUri: 'https://www.googleapis.com/oauth2/v3/certs',
            expectedIssuer: ['https://accounts.google.com'],
            expectedAudience: 'cid',
            expectedNonce: 'éééé',
          })
        ).rejects.toThrow(/nonce mismatch/i);
      } finally {
        global.fetch = originalFetch;
      }
    });

    it('revokes active refresh tokens when updateAdminCredentials updates admin password', async () => {
      const tokenDoc = await RefreshToken.create({
        token_hash: hashToken(`admin_rt_${crypto.randomBytes(16).toString('hex')}`),
        user_id: adminUser._id,
        family_id: crypto.randomUUID(),
        is_revoked: false,
        expires_at: new Date(Date.now() + 3600_000),
      });

      await updateAdminCredentials({
        username: adminUser.username,
        email: adminUser.email,
        password: 'UpdatedAdminPass#2026!',
        skipConfirm: true,
      });

      const refreshed = await RefreshToken.findById(tokenDoc._id);
      expect(refreshed?.is_revoked).toBe(true);
    });
  });

  describe('Medium Security & Bug Fixes', () => {
    it('encrypts and decrypts empty strings cleanly in crypto.ts', () => {
      const encrypted = encryptSettingValue('');
      expect(decryptSettingValue(encrypted)).toBe('');
    });

    it('parses string "false" safely via parseBooleanValue', () => {
      expect(parseBooleanValue('false', true)).toBe(false);
      expect(parseBooleanValue('true', false)).toBe(true);
      expect(parseBooleanValue(false, true)).toBe(false);
      expect(parseBooleanValue('invalid', true)).toBe(true);
    });

    it('returns 403 ApiError on disallowed CORS origin', async () => {
      const cb = createCorsOriginCallback();
      const err = await new Promise<any>((resolve) => {
        cb('https://evil.example.com', (e) => resolve(e));
      });
      expect(err).toBeTruthy();
      expect(err.statusCode).toBe(403);
      expect(err.code).toBe('CORS_ORIGIN_FORBIDDEN');
    });

    it('omits node_version and environment from unauthenticated /api/v1/health', async () => {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(200);
      expect(res.body.node_version).toBeUndefined();
      expect(res.body.environment).toBeUndefined();
    });

    it('verifies API key before revealing AGENT_REVOKED in agentAuth', async () => {
      const ep = await Endpoint.create({
        endpoint_id: `ep_revoked_order_${Date.now()}`,
        hostname: 'REVOKED-ORDER-HOST',
        os_family: 'linux',
        os_details: { platform: 'Ubuntu', release: '22.04', arch: 'x64' },
        network_interfaces: [],
        environment: 'PRODUCTION',
        criticality: 'LOW',
      });
      const validKey = `agk_live_${crypto.randomBytes(24).toString('hex')}`;
      const agent = await Agent.create({
        agent_id: `agt_revoked_order_${Date.now()}`,
        endpoint_id: ep._id,
        version: '1.0.0',
        status: 'REVOKED',
        auth: {
          api_key_hash: hashToken(validKey),
          key_prefix: validKey.slice(0, 12),
          enrolled_at: new Date(),
        },
        health: { cpu_usage_pct: 0, ram_usage_mb: 0, spool_queue_depth: 0, total_events_sent: 0, total_batches_sent: 0 },
        last_heartbeat_at: new Date(),
      });

      // Wrong key on revoked agent must return AGENT_UNAUTHENTICATED (not leak AGENT_REVOKED)
      const wrongKeyRes = await request(app)
        .post('/api/v1/agents/heartbeat')
        .set('X-SentinelX-Agent-ID', agent.agent_id)
        .set('X-SentinelX-Agent-Key', 'agk_live_wrong_key_1234567890')
        .send({ version: '1.0.0', health: { cpu_usage_pct: 1, ram_usage_mb: 10 } });
      expect(wrongKeyRes.status).toBe(401);
      expect(wrongKeyRes.body.error.code).toBe('AGENT_UNAUTHENTICATED');

      // Valid key on revoked agent returns 401 AGENT_REVOKED
      const rightKeyRes = await request(app)
        .post('/api/v1/agents/heartbeat')
        .set('X-SentinelX-Agent-ID', agent.agent_id)
        .set('X-SentinelX-Agent-Key', validKey)
        .send({ version: '1.0.0', health: { cpu_usage_pct: 1, ram_usage_mb: 10 } });
      expect(rightKeyRes.status).toBe(401);
      expect(rightKeyRes.body.error.code).toBe('AGENT_REVOKED');
    });

    it('rejects unverifiable evidence without content_snapshot or readable file instead of falsely marking verified', async () => {
      const incident = await Incident.create({
        incident_id: `INC-UNVERIF-${Date.now()}`,
        title: 'Evidence Integrity Test',
        description: 'Testing unverifiable evidence rejection',
        severity: 'MEDIUM',
        priority: 'P3',
        status: 'NEW',
        classification: 'UNCLASSIFIED',
        created_by: adminUser._id,
        alert_ids: [],
        affected_endpoints: [],
        affected_users: [],
        mitre_techniques: [],
        timeline: [],
        comments: [],
      });

      const ev = await InvestigationEvidence.create({
        evidence_id: `EVD-UNVERIF-${Date.now()}`,
        incident_id: incident._id,
        title: 'External Artifact Without Snapshot',
        evidence_type: 'file',
        collected_by: adminUser.username,
        sha256_hash: 'a'.repeat(64),
        verification_status: 'unverified',
        verification_history: [],
      });

      await expect(
        verifyEvidenceIntegrity(incident.incident_id, ev.evidence_id, {
          user_id: adminUser._id.toString(),
          username: adminUser.username,
          role: 'ADMIN',
        })
      ).rejects.toThrow(/cannot be verified/i);
    });

    it('returns empty process tree when incident has no endpoints/alerts and breaks cyclic PID reuse', async () => {
      const emptyIncident = await Incident.create({
        incident_id: `INC-EMPTY-PROC-${Date.now()}`,
        title: 'Empty Incident',
        description: 'No endpoints or alerts',
        severity: 'LOW',
        priority: 'P4',
        status: 'NEW',
        classification: 'UNCLASSIFIED',
        created_by: adminUser._id,
        alert_ids: [],
        affected_endpoints: [],
        affected_users: [],
        mitre_techniques: [],
        timeline: [],
        comments: [],
      });

      const emptyTree = await getProcessTree(emptyIncident.incident_id);
      expect(emptyTree.trees).toEqual([]);
      expect(emptyTree.total_processes).toBe(0);

      // Cyclic PID reuse test (PID 100 <-> PID 200)
      const cycleHost = `CYCLE-HOST-${Date.now()}`;
      const cycleIncident = await Incident.create({
        incident_id: `INC-CYCLE-PROC-${Date.now()}`,
        title: 'Cyclic PID Incident',
        description: 'Tests PID reuse cycle breaking',
        severity: 'MEDIUM',
        priority: 'P3',
        status: 'NEW',
        classification: 'UNCLASSIFIED',
        created_by: adminUser._id,
        alert_ids: [],
        affected_endpoints: [{ hostname: cycleHost, ip: '10.9.9.9', os: 'linux' }],
        affected_users: [],
        mitre_techniques: [],
        timeline: [],
        comments: [],
      });

      await SecurityEvent.insertMany([
        {
          event_uuid: `evt-cycle-1-${Date.now()}`,
          schema_version: '1.0.0',
          agent_id: new Types.ObjectId(),
          endpoint_id: new Types.ObjectId(),
          source_record_id: 1,
          '@timestamp': new Date(),
          event: { code: 1, action: 'exec', category: 'process', severity: 'LOW', provider: 'sysmon', channel: 'sys' },
          host: { hostname: cycleHost, ip: '10.9.9.9', os: 'linux' },
          process: { name: 'procA', pid: 100, parent_pid: 200 },
          message: 'procA',
          source_data: {},
          raw: {},
          metadata: { batch_id: 'b1', agent_version: '1.0', normalized_by: 'test' },
        },
        {
          event_uuid: `evt-cycle-2-${Date.now()}`,
          schema_version: '1.0.0',
          agent_id: new Types.ObjectId(),
          endpoint_id: new Types.ObjectId(),
          source_record_id: 2,
          '@timestamp': new Date(),
          event: { code: 1, action: 'exec', category: 'process', severity: 'LOW', provider: 'sysmon', channel: 'sys' },
          host: { hostname: cycleHost, ip: '10.9.9.9', os: 'linux' },
          process: { name: 'procB', pid: 200, parent_pid: 100 },
          message: 'procB',
          source_data: {},
          raw: {},
          metadata: { batch_id: 'b1', agent_version: '1.0', normalized_by: 'test' },
        },
      ]);

      const cyclicResult = await getProcessTree(cycleIncident.incident_id);
      expect(cyclicResult.total_processes).toBe(2);
      expect(cyclicResult.trees.length).toBeGreaterThanOrEqual(1);
    });

    it('preserves existing SystemSetting values when runSeed is re-executed ($setOnInsert)', async () => {
      await SystemSetting.updateOne(
        { key: 'system_organization_name' },
        { $set: { value: 'Custom Production Org' } }
      );

      await runSeed();

      const setting = await SystemSetting.findOne({ key: 'system_organization_name' });
      expect(setting?.value).toBe('Custom Production Org');
    });
  });
});
