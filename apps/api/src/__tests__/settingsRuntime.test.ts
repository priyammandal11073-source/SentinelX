import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { app } from '../index.js';
import { runSeed } from '../scripts/seed.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import { User } from '../models/User.js';
import { invalidateRuntimeSettingsCache } from '../services/settingsRuntimeService.js';

let mongoServer: MongoMemoryServer;
let adminToken: string;
let agentId: string;
let agentApiKey: string;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await SecurityEvent.createIndexes();
  await runSeed('AdminSecurePass123!');

  const adminLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ username: 'admin', password: 'AdminSecurePass123!' });
  adminToken = adminLogin.body.data.access_token;

  const tokenRes = await request(app)
    .post('/api/v1/agents/tokens')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ description: 'Settings runtime verification agent' });

  const regRes = await request(app)
    .post('/api/v1/agents/register')
    .send({
      enrollment_token: tokenRes.body.data.token,
      hostname: 'SETTINGS-TEST-WS01',
      os_family: 'linux',
      os_details: { platform: 'Ubuntu 24.04', release: '6.8', arch: 'x64' },
    });

  agentId = regRes.body.data.agent_id;
  agentApiKey = regRes.body.data.agent_api_key;
});

afterAll(async () => {
  invalidateRuntimeSettingsCache();
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Settings Runtime Enforcement Suite', () => {
  it('exposes GET /api/v1/auth/config and reflects PATCH /api/v1/admin/settings updates immediately', async () => {
    const patchRes = await request(app)
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        settings: [
          { key: 'system_organization_name', value: 'Acme Cyber Defense' },
          { key: 'system_platform_title', value: 'Acme SentinelX Grid' },
          { key: 'system_default_timezone', value: 'Asia/Kolkata' },
          { key: 'system_datetime_format', value: 'DD/MM/YYYY HH:mm:ss' },
          { key: 'system_default_landing_page', value: 'alerts' },
          { key: 'system_banner_message', value: 'STRICT COMPLIANCE BANNER TEST' },
          { key: 'mfa_enforced', value: true },
          { key: 'session_timeout_minutes', value: 30 },
        ],
      });

    expect(patchRes.status).toBe(200);

    const cfgRes = await request(app).get('/api/v1/auth/config');
    expect(cfgRes.status).toBe(200);
    expect(cfgRes.body.data.system_organization_name).toBe('Acme Cyber Defense');
    expect(cfgRes.body.data.system_platform_title).toBe('Acme SentinelX Grid');
    expect(cfgRes.body.data.system_default_timezone).toBe('Asia/Kolkata');
    expect(cfgRes.body.data.system_datetime_format).toBe('DD/MM/YYYY HH:mm:ss');
    expect(cfgRes.body.data.system_default_landing_page).toBe('alerts');
    expect(cfgRes.body.data.system_banner_message).toBe('STRICT COMPLIANCE BANNER TEST');
    expect(cfgRes.body.data.mfa_enforced).toBe(true);
    expect(cfgRes.body.data.session_timeout_minutes).toBe(30);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.security_policy).toEqual({
      mfa_enforced: true,
      session_timeout_minutes: 30,
    });
  });

  it('enforces configurable password_min_length during user creation', async () => {
    await request(app)
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ settings: [{ key: 'password_min_length', value: 14 }] });

    const rolesRes = await request(app)
      .get('/api/v1/admin/roles')
      .set('Authorization', `Bearer ${adminToken}`);
    const analystRole = rolesRes.body.data.find((r: any) => r.name === 'SECURITY_ANALYST');

    const failRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'minlen_fail_user',
        email: 'minlen_fail@sentinelx.local',
        password: 'Valid10Chars!', // 13 chars < 14
        first_name: 'Min',
        last_name: 'Len',
        role_id: analystRole._id.toString(),
      });
    expect(failRes.status).toBe(400);
    expect(JSON.stringify(failRes.body)).toMatch(/14 characters/);

    const okRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'minlen_ok_user',
        email: 'minlen_ok@sentinelx.local',
        password: 'Valid15CharPass!',
        first_name: 'Min',
        last_name: 'Pass',
        role_id: analystRole._id.toString(),
      });
    expect(okRes.status).toBe(201);
  });

  it('enforces configurable max_failed_logins & lockout_duration_minutes on login', async () => {
    await request(app)
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        settings: [
          { key: 'max_failed_logins', value: 3 },
          { key: 'lockout_duration_minutes', value: 10 },
        ],
      });

    for (let i = 0; i < 2; i++) {
      const r = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: 'minlen_ok_user', password: 'WrongPassword1!' });
      expect(r.status).toBe(401);
    }

    const thirdAttemptLock = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'minlen_ok_user', password: 'WrongPassword1!' });
    expect(thirdAttemptLock.status).toBe(423);
    expect(thirdAttemptLock.body.error.message).toMatch(/10 minutes/);

    const lockedAttempt = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'minlen_ok_user', password: 'Valid15CharPass!' });
    expect(lockedAttempt.status).toBe(423);

    const dbUser = await User.findOne({ username: 'minlen_ok_user' });
    expect(dbUser?.security?.failed_login_attempts).toBeGreaterThanOrEqual(3);
    expect(dbUser?.security?.lockout_until).toBeTruthy();
  });

  it('enforces configurable ingestion_max_batch_size and agent_heartbeat_interval_sec', async () => {
    await request(app)
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        settings: [
          { key: 'ingestion_max_batch_size', value: 50 },
          { key: 'agent_heartbeat_interval_sec', value: 45 },
          { key: 'agent_heartbeat_timeout_sec', value: 180 },
        ],
      });

    const hbRes = await request(app)
      .post('/api/v1/agents/heartbeat')
      .set('X-SentinelX-Agent-ID', agentId)
      .set('X-SentinelX-Agent-Key', agentApiKey)
      .send({ status: 'ONLINE', uptime_sec: 120 });

    expect(hbRes.status).toBe(200);
    expect(hbRes.body.data.heartbeat_interval_sec).toBe(45);

    const events51 = Array.from({ length: 51 }, (_, idx) => ({
      event_uuid: `uuid-settings-batch-${idx}`,
      source_record_id: 5000 + idx,
      '@timestamp': new Date().toISOString(),
      event: { code: 4624, action: 'logon', category: 'authentication', severity: 'LOW' },
      host: { hostname: 'SETTINGS-TEST-WS01', ip: '10.0.0.5', os: 'linux' },
      message: `batch item ${idx}`,
    }));

    const batchFail = await request(app)
      .post('/api/v1/events/ingest')
      .set('X-SentinelX-Agent-ID', agentId)
      .set('X-SentinelX-Agent-Key', agentApiKey)
      .send({ events: events51 });

    expect(batchFail.status).toBe(400);
    expect(batchFail.body.error.code).toBe('BATCH_SIZE_EXCEEDED');
  });

  it('authenticates internal config endpoint using dynamic detection_api_key', async () => {
    const customDetectionKey = 'sk_live_custom_runtime_detection_key_99';
    await request(app)
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ settings: [{ key: 'detection_api_key', value: customDetectionKey }] });

    const okRes = await request(app)
      .get('/internal/config')
      .set('X-Internal-Service-Key', customDetectionKey);
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.alert_auto_suppress_duplicates).toBeDefined();

    const denyRes = await request(app)
      .get('/internal/config')
      .set('X-Internal-Service-Key', 'wrong_key');
    expect(denyRes.status).toBe(401);
  });
});
