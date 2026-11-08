import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import express from 'express';
import cookieParser from 'cookie-parser';
import { endpointRouter } from '../routes/endpoints.js';
import { eventRouter } from '../routes/events.js';
import { Endpoint } from '../models/Endpoint.js';
import { Agent } from '../models/Agent.js';
import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import { Alert } from '../models/Alert.js';
import { AuditLog } from '../models/AuditLog.js';
import { generateAccessToken, hashToken } from '../utils/token.js';
import { errorHandler } from '../middleware/errorHandler.js';
import {
  sweepStaleAgents,
  HEARTBEAT_TIMEOUT_MS,
  computeAgentEffectiveStatus,
} from '../services/agentService.js';

let mongoServer: MongoMemoryServer;
let app: express.Express;

let adminToken: string;
let analystToken: string;
let adminUserId: mongoose.Types.ObjectId;
let analystUserId: mongoose.Types.ObjectId;

let testEndpointId: string;
let testAgentId: string;
let testApiKey: string = 'agk_live_testkey1234567890abcdef1234567890';

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.use('/api/v1/endpoints', endpointRouter);
  app.use('/api/v1/events', eventRouter);
  app.use(errorHandler);

  // Seed Roles
  const adminRole = await Role.create({
    name: 'ADMIN',
    display_name: 'Administrator',
    description: 'Full access',
    is_system_role: true,
    permissions: [
      { module: 'endpoints', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'agents', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
    ],
  });

  const analystRole = await Role.create({
    name: 'SECURITY_ANALYST',
    display_name: 'Security Analyst',
    description: 'Read-only analyst',
    is_system_role: true,
    permissions: [
      { module: 'endpoints', actions: ['READ'] },
      { module: 'agents', actions: ['READ'] },
    ],
  });

  // Seed Users
  adminUserId = new mongoose.Types.ObjectId();
  const adminUser = await User.create({
    _id: adminUserId,
    username: 'test_admin',
    email: 'admin@sentinelx.local',
    password_hash: 'dummyhash',
    role_id: adminRole._id,
    profile: { first_name: 'Admin', last_name: 'User' },
    status: 'ACTIVE',
  });

  analystUserId = new mongoose.Types.ObjectId();
  const analystUser = await User.create({
    _id: analystUserId,
    username: 'test_analyst',
    email: 'analyst@sentinelx.local',
    password_hash: 'dummyhash',
    role_id: analystRole._id,
    profile: { first_name: 'Analyst', last_name: 'User' },
    status: 'ACTIVE',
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

  // Seed Endpoint
  const ep = await Endpoint.create({
    endpoint_id: 'ep_windows_dc01',
    hostname: 'WIN-DC01',
    os_family: 'windows',
    os_details: {
      platform: 'Windows Server 2022',
      release: '10.0.20348',
      arch: 'x64',
    },
    network_interfaces: [
      {
        interface_name: 'Ethernet0',
        mac_address: '00:15:5D:01:02:03',
        ipv4: ['192.168.1.10'],
      },
    ],
    environment: 'PRODUCTION',
    criticality: 'CRITICAL',
    is_isolated: false,
    is_disabled: false,
    first_seen_at: new Date(Date.now() - 3600_000),
    last_seen_at: new Date(),
  });
  testEndpointId = ep.endpoint_id;

  // Seed Agent
  const agt = await Agent.create({
    agent_id: 'agt_windc01_001',
    endpoint_id: ep._id,
    version: '1.2.0',
    status: 'ONLINE',
    auth: {
      api_key_hash: hashToken(testApiKey),
      key_prefix: 'agk_live_',
      enrolled_at: new Date(),
      enrolled_by: adminUserId,
    },
    health: {
      cpu_usage_pct: 12.5,
      ram_usage_mb: 256,
      spool_queue_depth: 0,
      total_events_sent: 150,
      total_batches_sent: 5,
      last_batch_time: new Date(),
    },
    last_heartbeat_at: new Date(),
  });
  testAgentId = agt.agent_id;

  ep.active_agent_id = agt._id;
  await ep.save();

  // Seed Security Events
  await SecurityEvent.create({
    event_uuid: 'evt_test_001',
    schema_version: '1.0.0',
    agent_id: agt._id,
    endpoint_id: ep._id,
    source_record_id: 101,
    '@timestamp': new Date(),
    ingested_at: new Date(),
    event: {
      code: 4624,
      action: 'Logon',
      category: 'authentication',
      severity: 'INFORMATIONAL',
      provider: 'Microsoft-Windows-Security-Auditing',
      channel: 'Security',
    },
    host: {
      hostname: ep.hostname,
      ip: '192.168.1.10',
      os: 'windows',
    },
    user: {
      name: 'Administrator',
    },
    message: 'An account was successfully logged on.',
    source_data: {},
    raw: {},
    metadata: {
      batch_id: 'batch_001',
      agent_version: '1.2.0',
      normalized_by: 'sentinelx-ces-v1',
    },
  });

  await SecurityEvent.create({
    event_uuid: 'evt_test_002',
    schema_version: '1.0.0',
    agent_id: agt._id,
    endpoint_id: ep._id,
    source_record_id: 102,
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
    host: {
      hostname: ep.hostname,
      ip: '192.168.1.10',
      os: 'windows',
    },
    process: {
      name: 'mimikatz.exe',
      command_line: 'mimikatz.exe privilege::debug sekurlsa::logonpasswords exit',
    },
    message: 'A new suspicious process has been created.',
    source_data: {},
    raw: {},
    metadata: {
      batch_id: 'batch_001',
      agent_version: '1.2.0',
      normalized_by: 'sentinelx-ces-v1',
    },
  });

  // Seed Alert
  await Alert.create({
    alert_id: 'alt_test_dc01_001',
    rule_id: 'RULE-MIMIKATZ-01',
    title: 'LSASS Memory Dumping Detected',
    severity: 'CRITICAL',
    confidence: 0.95,
    status: 'NEW',
    endpoint_id: ep.endpoint_id,
    agent_id: agt.agent_id,
    trigger_event_ids: ['evt_test_002'],
    trigger_summary: {
      hostname: ep.hostname,
      details: 'Mimikatz memory dump on DC01',
    },
    evidence: [],
    mitre_mappings: [
      { tactic: 'Credential Access', technique_id: 'T1003.001' },
    ],
    suppression_fingerprint: 'fp_dc01_lsass',
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Endpoint Management & Monitoring APIs (Stage 8)', () => {
  describe('GET /api/v1/endpoints', () => {
    it('should list endpoints with pagination, metrics summary, and alert/event counts', async () => {
      const res = await request(app)
        .get('/api/v1/endpoints')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);

      const ep = res.body.data.find((e: any) => e.endpoint_id === testEndpointId);
      expect(ep).toBeDefined();
      expect(ep.hostname).toBe('WIN-DC01');
      expect(ep.os_family).toBe('windows');
      expect(ep.computed_status).toBe('ONLINE');
      expect(ep.active_agent).toBeDefined();
      expect(ep.active_agent.agent_id).toBe(testAgentId);
      expect(ep.active_agent.version).toBe('1.2.0');
      expect(ep.alert_count).toBe(1);
      expect(ep.event_count).toBe(2);

      // Verify metrics summary
      expect(res.body.metrics).toBeDefined();
      expect(res.body.metrics.total).toBeGreaterThanOrEqual(1);
      expect(res.body.metrics.online).toBeGreaterThanOrEqual(1);

      // Verify pagination object
      expect(res.body.pagination).toBeDefined();
      expect(res.body.pagination.page).toBe(1);
      expect(res.body.pagination.total).toBeGreaterThanOrEqual(1);
    });

    it('should filter endpoints by search query matching hostname', async () => {
      const res = await request(app)
        .get('/api/v1/endpoints?search=WIN-DC01')
        .set('Authorization', `Bearer ${analystToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].hostname).toBe('WIN-DC01');
    });

    it('should filter endpoints by os_family', async () => {
      const resWin = await request(app)
        .get('/api/v1/endpoints?os_family=windows')
        .set('Authorization', `Bearer ${analystToken}`);
      expect(resWin.status).toBe(200);
      expect(resWin.body.data.length).toBe(1);

      const resLinux = await request(app)
        .get('/api/v1/endpoints?os_family=linux')
        .set('Authorization', `Bearer ${analystToken}`);
      expect(resLinux.status).toBe(200);
      expect(resLinux.body.data.length).toBe(0);
    });

    it('should filter endpoints by computed status', async () => {
      const res = await request(app)
        .get('/api/v1/endpoints?status=ONLINE')
        .set('Authorization', `Bearer ${analystToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].computed_status).toBe('ONLINE');
    });
  });

  describe('GET /api/v1/endpoints/:id', () => {
    it('should retrieve comprehensive endpoint details', async () => {
      const res = await request(app)
        .get(`/api/v1/endpoints/${testEndpointId}`)
        .set('Authorization', `Bearer ${analystToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.endpoint_id).toBe(testEndpointId);
      expect(res.body.data.active_agent.agent_id).toBe(testAgentId);
      expect(res.body.data.network_interfaces[0].ipv4[0]).toBe('192.168.1.10');
      expect(res.body.data.alert_count).toBe(1);
      expect(res.body.data.event_count).toBe(2);
    });

    it('should return 404 for unknown endpoint identifier', async () => {
      const res = await request(app)
        .get('/api/v1/endpoints/non_existent_ep_999')
        .set('Authorization', `Bearer ${analystToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('RESOURCE_NOT_FOUND');
    });
  });

  describe('GET /api/v1/endpoints/:id/events', () => {
    it('should retrieve paginated events for the endpoint', async () => {
      const res = await request(app)
        .get(`/api/v1/endpoints/${testEndpointId}/events`)
        .set('Authorization', `Bearer ${analystToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBe(2);
      expect(res.body.pagination.total).toBe(2);
    });

    it('should filter events by severity', async () => {
      const res = await request(app)
        .get(`/api/v1/endpoints/${testEndpointId}/events?severity=HIGH`)
        .set('Authorization', `Bearer ${analystToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].event.severity).toBe('HIGH');
      expect(res.body.data[0].process.name).toBe('mimikatz.exe');
    });
  });

  describe('GET /api/v1/endpoints/:id/alerts', () => {
    it('should retrieve alerts associated with the endpoint', async () => {
      const res = await request(app)
        .get(`/api/v1/endpoints/${testEndpointId}/alerts`)
        .set('Authorization', `Bearer ${analystToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].title).toBe('LSASS Memory Dumping Detected');
      expect(res.body.data[0].severity).toBe('CRITICAL');
    });
  });

  describe('Administrative Controls & State Machine', () => {
    it('should deny endpoint status modification for SECURITY_ANALYST (RBAC)', async () => {
      const res = await request(app)
        .patch(`/api/v1/endpoints/${testEndpointId}/status`)
        .set('Authorization', `Bearer ${analystToken}`)
        .send({ is_disabled: true });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN_INSUFFICIENT_ROLE');
    });

    it('should allow ADMIN to disable endpoint without revoking credentials', async () => {
      const res = await request(app)
        .patch(`/api/v1/endpoints/${testEndpointId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ is_disabled: true });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.is_disabled).toBe(true);
      expect(res.body.data.computed_status).toBe('DISABLED');

      // Verify DB state
      const epInDb = await Endpoint.findOne({ endpoint_id: testEndpointId });
      expect(epInDb?.is_disabled).toBe(true);

      const agtInDb = await Agent.findOne({ agent_id: testAgentId });
      expect(agtInDb?.status).toBe('DISABLED');
      // Auth hash must NOT be wiped or marked revoked
      expect(agtInDb?.auth.revoked_at).toBeNull();

      // Verify AuditLog
      const audit = await AuditLog.findOne({
        action: 'ENDPOINT_DISABLED',
        'target_resource.resource_id': epInDb?._id.toString(),
      });
      expect(audit).toBeDefined();
    });

    it('should reject event ingestion when endpoint is disabled', async () => {
      const res = await request(app)
        .post('/api/v1/events/ingest')
        .set('X-SentinelX-Agent-ID', testAgentId)
        .set('X-SentinelX-Agent-Key', testApiKey)
        .send({
          events: [
            {
              source_record_id: 201,
              timestamp: new Date().toISOString(),
              event_code: 4624,
              action: 'Logon',
              provider: 'Microsoft-Windows-Security-Auditing',
              channel: 'Security',
              user_name: 'testuser',
              message: 'Test event while disabled',
              raw_payload: {},
            },
          ],
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ENDPOINT_DISABLED');
    });

    it('should allow ADMIN to re-enable endpoint and restore active status', async () => {
      const res = await request(app)
        .patch(`/api/v1/endpoints/${testEndpointId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ is_disabled: false });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.is_disabled).toBe(false);
      expect(res.body.data.computed_status).toBe('ONLINE');

      // Verify AuditLog
      const audit = await AuditLog.findOne({
        action: 'ENDPOINT_ENABLED',
      });
      expect(audit).toBeDefined();
    });

    it('should allow ADMIN to rotate agent API key and return new key once', async () => {
      const res = await request(app)
        .post(`/api/v1/endpoints/${testEndpointId}/rotate-key`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.agent_id).toBe(testAgentId);
      expect(res.body.data.agent_api_key).toMatch(/^agk_live_[a-f0-9]{32}$/);

      // Old API key must now be invalid
      const agtInDb = await Agent.findOne({ agent_id: testAgentId });
      expect(agtInDb?.auth.api_key_hash).not.toBe(hashToken(testApiKey));
      expect(agtInDb?.auth.api_key_hash).toBe(hashToken(res.body.data.agent_api_key));

      // Update test key for subsequent calls
      testApiKey = res.body.data.agent_api_key;
    });

    it('should deny key rotation for non-admin/manager roles', async () => {
      const res = await request(app)
        .post(`/api/v1/endpoints/${testEndpointId}/rotate-key`)
        .set('Authorization', `Bearer ${analystToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN_INSUFFICIENT_ROLE');
    });

    it('should allow ADMIN to revoke agent credentials and permanently block access', async () => {
      const res = await request(app)
        .post(`/api/v1/endpoints/${testEndpointId}/revoke`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('REVOKED');

      // Check agent in DB
      const agtInDb = await Agent.findOne({ agent_id: testAgentId });
      expect(agtInDb?.status).toBe('REVOKED');
      expect(agtInDb?.auth.revoked_at).toBeDefined();

      // Attempting to ingest with revoked credentials must fail with AGENT_REVOKED
      const ingestRes = await request(app)
        .post('/api/v1/events/ingest')
        .set('X-SentinelX-Agent-ID', testAgentId)
        .set('X-SentinelX-Agent-Key', testApiKey)
        .send({
          events: [],
        });

      expect(ingestRes.status).toBe(401);
      expect(ingestRes.body.error.code).toBe('AGENT_REVOKED');
    });

    it('should reject rotating key for an already revoked agent', async () => {
      const res = await request(app)
        .post(`/api/v1/endpoints/${testEndpointId}/rotate-key`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('AGENT_REVOKED');
    });
  });

  describe('Heartbeat Timeout & Stale Health Sweeper', () => {
    it('should mark stale agents as OFFLINE when heartbeat timeout is exceeded', async () => {
      // Create a new active agent with stale heartbeat (>90s ago)
      const staleEp = await Endpoint.create({
        endpoint_id: 'ep_linux_web01',
        hostname: 'LINUX-WEB01',
        os_family: 'linux',
        os_details: { platform: 'Ubuntu 24.04', release: '6.8.0', arch: 'x64' },
        environment: 'STAGING',
        criticality: 'MEDIUM',
        is_isolated: false,
        is_disabled: false,
        first_seen_at: new Date(Date.now() - 3600_000),
        last_seen_at: new Date(Date.now() - (HEARTBEAT_TIMEOUT_MS + 10_000)),
      });

      const staleAgent = await Agent.create({
        agent_id: 'agt_linweb_stale',
        endpoint_id: staleEp._id,
        version: '1.0.0',
        status: 'ONLINE',
        auth: {
          api_key_hash: hashToken('stale_key_123'),
          key_prefix: 'agk_live_',
          enrolled_at: new Date(),
        },
        health: {
          cpu_usage_pct: 5,
          ram_usage_mb: 120,
          spool_queue_depth: 0,
          total_events_sent: 10,
          total_batches_sent: 1,
        },
        last_heartbeat_at: new Date(Date.now() - (HEARTBEAT_TIMEOUT_MS + 10_000)),
      });

      staleEp.active_agent_id = staleAgent._id;
      await staleEp.save();

      // Compute dynamic status before sweeper
      expect(computeAgentEffectiveStatus(staleAgent, false)).toBe('OFFLINE');

      // Run sweeper
      const sweepCount = await sweepStaleAgents();
      expect(sweepCount).toBeGreaterThanOrEqual(1);

      // Verify DB update
      const updatedAgent = await Agent.findOne({ agent_id: 'agt_linweb_stale' });
      expect(updatedAgent?.status).toBe('OFFLINE');
    });
  });
});
