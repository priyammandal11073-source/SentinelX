import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { app } from '../index.js';
import { runSeed } from '../scripts/seed.js';
import { Agent } from '../models/Agent.js';
import { Endpoint } from '../models/Endpoint.js';

let mongoServer: MongoMemoryServer;
let adminAccessToken: string;
let agentId: string;
let apiKey: string;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  await runSeed('AdminSecurePass123!');

  const adminLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ username: 'admin', password: 'AdminSecurePass123!' });
  adminAccessToken = adminLogin.body.data.access_token;

  // Create token and agent
  const tokenRes = await request(app)
    .post('/api/v1/agents/tokens')
    .set('Authorization', `Bearer ${adminAccessToken}`)
    .send({ description: 'Heartbeat test token' });

  const regRes = await request(app)
    .post('/api/v1/agents/register')
    .send({
      enrollment_token: tokenRes.body.data.token,
      hostname: 'HEARTBEAT-TEST-NODE',
      os_family: 'windows',
      os_details: { platform: 'Win 11', release: '23H2', arch: 'x64' },
    });

  agentId = regRes.body.data.agent_id;
  apiKey = regRes.body.data.agent_api_key;
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Agent Heartbeat & Telemetry Health Tests', () => {
  it('should process heartbeat and update agent telemetry and timestamps', async () => {
    const beforeHeartbeat = new Date();

    const res = await request(app)
      .post('/api/v1/agents/heartbeat')
      .set('X-SentinelX-Agent-ID', agentId)
      .set('X-SentinelX-Agent-Key', apiKey)
      .send({
        cpu_usage_pct: 12.5,
        ram_usage_mb: 85.4,
        spool_queue_depth: 10,
        total_events_sent: 250,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ACK');
    expect(res.body.acknowledged_at).toBeDefined();

    // Verify Agent record updated in database
    const agent = await Agent.findOne({ agent_id: agentId });
    expect(agent).toBeDefined();
    expect(agent?.health.cpu_usage_pct).toBe(12.5);
    expect(agent?.health.ram_usage_mb).toBe(85.4);
    expect(agent?.health.spool_queue_depth).toBe(10);
    expect(agent?.health.total_events_sent).toBe(250);
    expect(new Date(agent!.last_heartbeat_at).getTime()).toBeGreaterThanOrEqual(
      beforeHeartbeat.getTime()
    );

    // Verify associated Endpoint last_seen_at updated
    const endpoint = await Endpoint.findOne({ hostname: 'HEARTBEAT-TEST-NODE' });
    expect(endpoint).toBeDefined();
    expect(new Date(endpoint!.last_seen_at).getTime()).toBeGreaterThanOrEqual(
      beforeHeartbeat.getTime()
    );
  });

  it('should mark agent as DEGRADED when spool queue depth is excessive (>1000)', async () => {
    const res = await request(app)
      .post('/api/v1/agents/heartbeat')
      .set('X-SentinelX-Agent-ID', agentId)
      .set('X-SentinelX-Agent-Key', apiKey)
      .send({
        cpu_usage_pct: 10,
        ram_usage_mb: 100,
        spool_queue_depth: 2500, // triggers DEGRADED
      });

    expect(res.status).toBe(200);

    const agent = await Agent.findOne({ agent_id: agentId });
    expect(agent?.status).toBe('DEGRADED');
  });

  it('should restore agent status to ONLINE when metrics return to normal', async () => {
    const res = await request(app)
      .post('/api/v1/agents/heartbeat')
      .set('X-SentinelX-Agent-ID', agentId)
      .set('X-SentinelX-Agent-Key', apiKey)
      .send({
        cpu_usage_pct: 15,
        ram_usage_mb: 90,
        spool_queue_depth: 5, // normal spool
      });

    expect(res.status).toBe(200);

    const agent = await Agent.findOne({ agent_id: agentId });
    expect(agent?.status).toBe('ONLINE');
  });
});

