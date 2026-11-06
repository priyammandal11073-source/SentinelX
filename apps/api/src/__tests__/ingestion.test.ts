import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { app } from '../index.js';
import { runSeed } from '../scripts/seed.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import { Agent } from '../models/Agent.js';
import { resetRateLimits } from '../middleware/rateLimiter.js';

let mongoServer: MongoMemoryServer;
let adminAccessToken: string;
let agentId: string;
let apiKey: string;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  // Ensure indexes including compound unique index are built
  await SecurityEvent.createIndexes();

  await runSeed('AdminSecurePass123!');

  const adminLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ username: 'admin', password: 'AdminSecurePass123!' });
  adminAccessToken = adminLogin.body.data.access_token;

  // Register an agent for ingestion tests
  const tokenRes = await request(app)
    .post('/api/v1/agents/tokens')
    .set('Authorization', `Bearer ${adminAccessToken}`)
    .send({ description: 'Ingestion test agent token' });

  const regRes = await request(app)
    .post('/api/v1/agents/register')
    .send({
      enrollment_token: tokenRes.body.data.token,
      hostname: 'SECENG-WS01',
      os_family: 'windows',
      os_details: { platform: 'Windows 11 Enterprise', release: '23H2', arch: 'x64' },
      network_interfaces: [
        { interface_name: 'Wi-Fi', mac_address: '00:1A:2B:3C:4D:5E', ipv4: ['192.168.1.150'] },
      ],
    });

  agentId = regRes.body.data.agent_id;
  apiKey = regRes.body.data.agent_api_key;
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Event Ingestion Gateway & Deduplication Tests', () => {
  it('should reject unauthenticated event ingestion requests', async () => {
    const res = await request(app)
      .post('/api/v1/events/ingest')
      .send({ batch_id: 'bch_test01', events: [] });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AGENT_UNAUTHENTICATED');
  });

  it('should reject batch payload exceeding the 100-event ceiling', async () => {
    // Generate 101 events
    const oversizedEvents = Array.from({ length: 101 }, (_, i) => ({
      event_uuid: `f47ac10b-58cc-4372-a567-0e02b2c3d${i.toString().padStart(3, '0')}`,
      source_record_id: 1000 + i,
      event_id: 4624,
      timestamp: new Date().toISOString(),
      raw_data: { TargetUserName: 'User' + i },
    }));

    const res = await request(app)
      .post('/api/v1/events/ingest')
      .set('X-SentinelX-Agent-ID', agentId)
      .set('X-SentinelX-Agent-Key', apiKey)
      .send({
        batch_id: 'bch_oversized',
        events: oversizedEvents,
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BATCH_SIZE_EXCEEDED');
  });

  it('should successfully ingest a single Windows 4625 event and normalize into CES v1.0.0', async () => {
    const eventTime = '2026-11-06T12:00:00.000Z';
    const payload = {
      batch_id: 'bch_single_001',
      events: [
        {
          event_uuid: 'a1b2c3d4-e5f6-4a5b-8c9d-0e1f2a3b4c5d',
          source_record_id: 849201,
          source_provider: 'Microsoft-Windows-Security-Auditing',
          channel: 'Security',
          event_id: 4625,
          timestamp: eventTime,
          raw_data: {
            TargetUserName: 'Administrator',
            TargetDomainName: 'CORP',
            Status: '0xC000006D',
            SubStatus: '0xC000006A',
            LogonType: 2,
            IpAddress: '192.168.1.150',
            ProcessName: 'C:\\Windows\\System32\\runas.exe',
          },
        },
      ],
    };

    const res = await request(app)
      .post('/api/v1/events/ingest')
      .set('X-SentinelX-Agent-ID', agentId)
      .set('X-SentinelX-Agent-Key', apiKey)
      .send(payload);

    // Common Event Schema Ingestion Gateway returns HTTP 202 Accepted
    expect(res.status).toBe(202);
    expect(res.body.success).toBe(true);
    expect(res.body.data.batch_id).toBe('bch_single_001');
    expect(res.body.data.status).toBe('ACCEPTED');
    expect(res.body.data.accepted_count).toBe(1);
    expect(res.body.data.duplicate_count).toBe(0);
    expect(res.body.data.rejected_count).toBe(0);

    // Verify document persisted in MongoDB
    const stored = await SecurityEvent.findOne({
      event_uuid: 'a1b2c3d4-e5f6-4a5b-8c9d-0e1f2a3b4c5d',
    });
    expect(stored).toBeDefined();
    expect(stored?.schema_version).toBe('1.0.0');
    expect(stored?.event.code).toBe(4625);
    expect(stored?.event.action).toBe('logon-failed');
    expect(stored?.event.category).toBe('authentication');
    expect(stored?.event.severity).toBe('MEDIUM');
    expect(stored?.user?.name).toBe('Administrator');
    expect(stored?.user?.domain).toBe('CORP');
    expect(stored?.user?.logon_type).toBe(2);
    expect(stored?.process?.name).toBe('C:\\Windows\\System32\\runas.exe');
    expect(stored?.network?.source_ip).toBe('192.168.1.150');
    expect(stored?.host.hostname).toBe('SECENG-WS01');
    expect(stored?.host.os).toBe('windows');
  });

  it('should reject ingestion if payload agent_id mismatches authenticated agent', async () => {
    const res = await request(app)
      .post('/api/v1/events/ingest')
      .set('X-SentinelX-Agent-ID', agentId)
      .set('X-SentinelX-Agent-Key', apiKey)
      .send({
        batch_id: 'bch_mismatch',
        agent_id: 'agt_spoofedagent99', // Mismatch!
        events: [
          {
            event_uuid: 'b2c3d4e5-f6a7-4b5c-8d9e-1f2a3b4c5d6e',
            source_record_id: 849202,
            event_id: 4624,
            timestamp: new Date().toISOString(),
          },
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_BATCH_PAYLOAD');
  });

  it('should handle duplicate batches idempotently and report duplicate_count via compound unique index', async () => {
    const fixedTimestamp = '2026-11-06T14:30:00.000Z';
    const batchPayload = {
      batch_id: 'bch_dedup_001',
      events: [
        {
          event_uuid: 'c3d4e5f6-a7b8-4c9d-8e9f-2a3b4c5d6e7f',
          source_record_id: 900001,
          event_id: 4624,
          timestamp: fixedTimestamp,
          raw_data: { TargetUserName: 'Alice' },
        },
        {
          event_uuid: 'd4e5f6a7-b8c9-4d0e-9f0a-3b4c5d6e7f8a',
          source_record_id: 900002,
          event_id: 4688,
          timestamp: fixedTimestamp,
          raw_data: { ProcessName: 'cmd.exe' },
        },
      ],
    };

    // 1. Initial ingestion: both events accepted
    const firstIngest = await request(app)
      .post('/api/v1/events/ingest')
      .set('X-SentinelX-Agent-ID', agentId)
      .set('X-SentinelX-Agent-Key', apiKey)
      .send(batchPayload);

    expect(firstIngest.status).toBe(202);
    expect(firstIngest.body.data.accepted_count).toBe(2);
    expect(firstIngest.body.data.duplicate_count).toBe(0);

    // 2. Replay transmission of EXACT same batch: both detected as duplicates
    const replayedIngest = await request(app)
      .post('/api/v1/events/ingest')
      .set('X-SentinelX-Agent-ID', agentId)
      .set('X-SentinelX-Agent-Key', apiKey)
      .send(batchPayload);

    expect(replayedIngest.status).toBe(202);
    expect(replayedIngest.body.data.accepted_count).toBe(0);
    expect(replayedIngest.body.data.duplicate_count).toBe(2);
    expect(replayedIngest.body.data.rejected_count).toBe(0);

    // Verify database still only contains 2 records for these source_record_ids
    const count = await SecurityEvent.countDocuments({
      source_record_id: { $in: [900001, 900002] },
    });
    expect(count).toBe(2);
  });

  it('should support partial batch acceptance with mixed duplicate and new events', async () => {
    const fixedTimestamp = '2026-11-06T14:30:00.000Z';
    const mixedBatch = {
      batch_id: 'bch_partial_001',
      events: [
        // Duplicate event from previous test
        {
          event_uuid: 'c3d4e5f6-a7b8-4c9d-8e9f-2a3b4c5d6e7f',
          source_record_id: 900001,
          event_id: 4624,
          timestamp: fixedTimestamp,
          raw_data: { TargetUserName: 'Alice' },
        },
        // NEW event
        {
          event_uuid: 'e5f6a7b8-c9d0-4e1f-a0b1-4c5d6e7f8a9b',
          source_record_id: 900003,
          event_id: 7045,
          timestamp: fixedTimestamp,
          raw_data: { ServiceName: 'VulnerableService' },
        },
      ],
    };

    const res = await request(app)
      .post('/api/v1/events/ingest')
      .set('X-SentinelX-Agent-ID', agentId)
      .set('X-SentinelX-Agent-Key', apiKey)
      .send(mixedBatch);

    expect(res.status).toBe(202);
    expect(res.body.data.accepted_count).toBe(1);
    expect(res.body.data.duplicate_count).toBe(1);
    expect(res.body.data.rejected_count).toBe(0);

    // Verify the new event was persisted
    const newDoc = await SecurityEvent.findOne({ source_record_id: 900003 });
    expect(newDoc).toBeDefined();
    expect(newDoc?.event.code).toBe(7045);
    expect(newDoc?.event.action).toBe('service-installed');
    expect(newDoc?.event.severity).toBe('HIGH');
  });

  it('should allow authenticated analysts to query ingested events', async () => {
    const res = await request(app)
      .get('/api/v1/events')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .query({ hostname: 'SECENG-WS01' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
  });
});

