import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { app } from '../index.js';
import { runSeed } from '../scripts/seed.js';

let mongoServer: MongoMemoryServer;
let adminAccessToken: string;
let validAgentId: string;
let validApiKey: string;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  await runSeed('AdminSecurePass123!');

  const adminLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ username: 'admin', password: 'AdminSecurePass123!' });
  adminAccessToken = adminLogin.body.data.access_token;

  // Generate token and register an agent
  const tokenRes = await request(app)
    .post('/api/v1/agents/tokens')
    .set('Authorization', `Bearer ${adminAccessToken}`)
    .send({ description: 'Auth test agent token' });

  const regRes = await request(app)
    .post('/api/v1/agents/register')
    .send({
      enrollment_token: tokenRes.body.data.token,
      hostname: 'AUTH-TEST-HOST',
      os_family: 'windows',
      os_details: { platform: 'Windows 10', release: '22H2', arch: 'x64' },
    });

  validAgentId = regRes.body.data.agent_id;
  validApiKey = regRes.body.data.agent_api_key;
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Agent Authentication & Key Management Tests', () => {
  it('should reject requests without agent headers', async () => {
    const res = await request(app)
      .post('/api/v1/agents/heartbeat')
      .send({ cpu_usage_pct: 5 });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AGENT_UNAUTHENTICATED');
  });

  it('should reject requests with invalid agent ID', async () => {
    const res = await request(app)
      .post('/api/v1/agents/heartbeat')
      .set('X-SentinelX-Agent-ID', 'agt_invalid999999')
      .set('X-SentinelX-Agent-Key', validApiKey)
      .send({ cpu_usage_pct: 5 });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AGENT_UNAUTHENTICATED');
  });

  it('should reject requests with invalid agent API key', async () => {
    const res = await request(app)
      .post('/api/v1/agents/heartbeat')
      .set('X-SentinelX-Agent-ID', validAgentId)
      .set('X-SentinelX-Agent-Key', 'agk_live_invalidkeywithwrongcredentials1234')
      .send({ cpu_usage_pct: 5 });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AGENT_UNAUTHENTICATED');
  });

  it('should authenticate requests with valid agent ID and API key', async () => {
    const res = await request(app)
      .post('/api/v1/agents/heartbeat')
      .set('X-SentinelX-Agent-ID', validAgentId)
      .set('X-SentinelX-Agent-Key', validApiKey)
      .send({ cpu_usage_pct: 5, ram_usage_mb: 50 });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ACK');
  });

  it('should allow an authenticated agent to rotate its API key', async () => {
    const rotateRes = await request(app)
      .post('/api/v1/agents/rotate-key')
      .set('X-SentinelX-Agent-ID', validAgentId)
      .set('X-SentinelX-Agent-Key', validApiKey);

    expect(rotateRes.status).toBe(200);
    expect(rotateRes.body.success).toBe(true);
    expect(rotateRes.body.data.agent_api_key).toBeDefined();
    expect(rotateRes.body.data.agent_api_key).not.toBe(validApiKey);

    const newApiKey = rotateRes.body.data.agent_api_key;

    // 1. Old API key must now fail
    const oldKeyRes = await request(app)
      .post('/api/v1/agents/heartbeat')
      .set('X-SentinelX-Agent-ID', validAgentId)
      .set('X-SentinelX-Agent-Key', validApiKey)
      .send({ cpu_usage_pct: 5 });
    expect(oldKeyRes.status).toBe(401);
    expect(oldKeyRes.body.error.code).toBe('AGENT_UNAUTHENTICATED');

    // 2. New API key must succeed
    const newKeyRes = await request(app)
      .post('/api/v1/agents/heartbeat')
      .set('X-SentinelX-Agent-ID', validAgentId)
      .set('X-SentinelX-Agent-Key', newApiKey)
      .send({ cpu_usage_pct: 5 });
    expect(newKeyRes.status).toBe(200);

    validApiKey = newApiKey;
  });

  it('should revoke an agent and immediately terminate its ingestion capabilities', async () => {
    // 1. Admin revokes agent
    const revokeRes = await request(app)
      .post(`/api/v1/agents/${validAgentId}/revoke`)
      .set('Authorization', `Bearer ${adminAccessToken}`);

    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.data.status).toBe('REVOKED');

    // 2. Heartbeat call by revoked agent must be rejected with AGENT_REVOKED
    const heartbeatRes = await request(app)
      .post('/api/v1/agents/heartbeat')
      .set('X-SentinelX-Agent-ID', validAgentId)
      .set('X-SentinelX-Agent-Key', validApiKey)
      .send({ cpu_usage_pct: 5 });

    expect(heartbeatRes.status).toBe(401);
    expect(heartbeatRes.body.error.code).toBe('AGENT_REVOKED');
  });
});

