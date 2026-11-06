import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { app } from '../index.js';
import { DetectionRule } from '../models/DetectionRule.js';
import { Alert } from '../models/Alert.js';
import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { generateAccessToken } from '../utils/token.js';
import { runSeed } from '../scripts/seed.js';
import { env } from '../config/env.js';

let mongoServer: MongoMemoryServer;
let adminToken: string;
let analystToken: string;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);

  await runSeed('AdminP@ssw0rd2026!');

  const adminUser = await User.findOne({ username: 'admin' });
  if (!adminUser) throw new Error('Admin user missing after seed');
  adminToken = generateAccessToken({
    sub: adminUser._id.toString(),
    username: adminUser.username,
    email: adminUser.email,
    role: 'ADMIN',
  });

  const analystRole = await Role.findOne({ name: 'SECURITY_ANALYST' });
  const analystUser = await User.create({
    username: 'analyst_test_user',
    email: 'analyst@sentinelx.local',
    password_hash: '$argon2id$v=19$m=65536,t=3,p=4$fake_hash_value',
    role_id: analystRole?._id,
    status: 'ACTIVE',
    profile: {
      first_name: 'Security',
      last_name: 'Analyst',
    },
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

describe('Detection Rules API', () => {
  it('should allow ADMIN to create a valid detection rule', async () => {
    const res = await request(app)
      .post('/api/v1/rules')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        rule_id: 'TEST-RULE-001',
        name: 'Test Encoded Execution',
        description: 'Detects test malicious process',
        severity: 'HIGH',
        rule_type: 'SINGLE_EVENT',
        detection_logic: {
          query_conditions: {
            'event.code': 4688,
            'process.name': 'test.exe',
          },
        },
        mitre_techniques: [
          {
            tactic: 'Execution',
            technique_id: 'T1059',
            technique_name: 'Command Execution',
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.rule_id).toBe('TEST-RULE-001');
    expect(res.body.data.severity).toBe('HIGH');
  });

  it('should reject creation of detection rule with dangerous keywords (no eval/exec)', async () => {
    const res = await request(app)
      .post('/api/v1/rules')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        rule_id: 'TEST-RULE-INJECT',
        name: 'Dangerous Rule',
        description: 'Attempts code injection',
        severity: 'CRITICAL',
        rule_type: 'SINGLE_EVENT',
        detection_logic: {
          query_conditions: {
            malicious: 'eval(alert(1))',
          },
        },
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toContain('Forbidden dangerous pattern');
  });

  it('should reject unauthorized creation by SECURITY_ANALYST', async () => {
    const res = await request(app)
      .post('/api/v1/rules')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        rule_id: 'TEST-RULE-ANALYST',
        name: 'Analyst Rule',
        description: 'Should fail',
        severity: 'LOW',
        rule_type: 'SINGLE_EVENT',
        detection_logic: { query_conditions: {} },
      });

    expect(res.status).toBe(403);
  });

  it('should list rules with pagination and filters', async () => {
    const res = await request(app)
      .get('/api/v1/rules')
      .set('Authorization', `Bearer ${analystToken}`)
      .query({ severity: 'HIGH' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.pagination).toBeDefined();
  });

  it('should toggle rule status between ENABLED and DISABLED', async () => {
    const res = await request(app)
      .patch('/api/v1/rules/TEST-RULE-001/toggle')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'DISABLED' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('DISABLED');
  });
});

describe('Alerts API', () => {
  it('should accept an internal alert webhook from detection service', async () => {
    const res = await request(app)
      .post('/api/v1/alerts/internal')
      .set('X-Internal-Service-Key', env.INTERNAL_SERVICE_KEY)
      .send({
        alert_id: 'alt_test_001',
        rule_id: 'TEST-RULE-001',
        title: 'Multiple Failed Logons Detected',
        severity: 'HIGH',
        trigger_summary: {
          user_name: 'admin',
          hostname: 'DC01.corp.local',
          source_ip: '192.168.1.100',
          details: '5 failed logins within 60s',
        },
        mitre_mappings: [
          { tactic: 'Credential Access', technique_id: 'T1110' },
        ],
        suppression_fingerprint: 'test_fingerprint_001',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.alert_id).toBe('alt_test_001');
  });

  it('should deduplicate alert when same suppression fingerprint is submitted within window', async () => {
    const res = await request(app)
      .post('/api/v1/alerts/internal')
      .set('X-Internal-Service-Key', env.INTERNAL_SERVICE_KEY)
      .send({
        alert_id: 'alt_test_duplicate',
        rule_id: 'TEST-RULE-001',
        title: 'Duplicate Alert',
        severity: 'HIGH',
        trigger_summary: {
          hostname: 'DC01.corp.local',
          details: 'Duplicate alert',
        },
        suppression_fingerprint: 'test_fingerprint_001',
      });

    expect(res.status).toBe(201);
    expect(res.body.deduplicated).toBe(true);
    expect(res.body.data.alert_id).toBe('alt_test_001');
  });

  it('should allow analyst to query alerts', async () => {
    const res = await request(app)
      .get('/api/v1/alerts')
      .set('Authorization', `Bearer ${analystToken}`)
      .query({ status: 'NEW' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.some((a: any) => a.alert_id === 'alt_test_001')).toBe(true);
  });

  it('should require an explanatory rationale when closing as CLOSED_FALSE_POSITIVE', async () => {
    const failRes = await request(app)
      .patch('/api/v1/alerts/alt_test_001/status')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        status: 'CLOSED_FALSE_POSITIVE',
      });

    expect(failRes.status).toBe(400);
    expect(failRes.body.error.message).toContain('explanatory note');

    const passRes = await request(app)
      .patch('/api/v1/alerts/alt_test_001/status')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        status: 'CLOSED_FALSE_POSITIVE',
        rationale: 'Scheduled administrative backup script caused benign failed logon.',
      });

    expect(passRes.status).toBe(200);
    expect(passRes.body.data.status).toBe('CLOSED_FALSE_POSITIVE');
    expect(passRes.body.data.triage_history.length).toBeGreaterThan(0);
  });
});
