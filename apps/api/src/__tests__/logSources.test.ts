import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import express from 'express';
import cookieParser from 'cookie-parser';
import { logSourceRouter } from '../routes/logSources.js';
import { LogSource } from '../models/LogSource.js';
import { Agent } from '../models/Agent.js';
import { Endpoint } from '../models/Endpoint.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { AuditLog } from '../models/AuditLog.js';
import { generateAccessToken } from '../utils/token.js';
import { errorHandler } from '../middleware/errorHandler.js';

import fs from 'fs';
import path from 'path';

let mongoServer: MongoMemoryServer;
let app: express.Express;
const testTmpDir = path.resolve(process.cwd(), '.mongo_test_sources');

let adminToken: string;
let analystToken: string;
let adminUserId: mongoose.Types.ObjectId;
let analystUserId: mongoose.Types.ObjectId;

let testEndpoint: any;
let testAgent: any;
let testLogSource: any;

beforeAll(async () => {
  if (fs.existsSync(testTmpDir)) {
    fs.rmSync(testTmpDir, { recursive: true, force: true });
  }
  fs.mkdirSync(testTmpDir, { recursive: true });

  mongoServer = await MongoMemoryServer.create({
    instance: {
      dbPath: testTmpDir,
    },
  });
  await mongoose.connect(mongoServer.getUri());

  app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.use('/api/v1/log-sources', logSourceRouter);
  app.use(errorHandler);

  // 1. Seed Roles
  const adminRole = await Role.create({
    name: 'ADMIN',
    display_name: 'Administrator',
    description: 'Full administrative access',
    is_system_role: true,
    permissions: [
      { module: 'endpoints', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
    ],
  });

  const analystRole = await Role.create({
    name: 'SECURITY_ANALYST',
    display_name: 'Security Analyst',
    description: 'SOC operations and log source monitoring',
    is_system_role: true,
    permissions: [
      { module: 'endpoints', actions: ['READ', 'UPDATE'] },
    ],
  });

  // 2. Seed Users
  adminUserId = new mongoose.Types.ObjectId();
  const adminUser = await User.create({
    _id: adminUserId,
    username: 'soc_admin',
    email: 'admin@sentinelx.local',
    password_hash: '$argon2id$v=19$m=65536,t=3,p=4$dummyhash',
    role_id: adminRole._id,
    status: 'ACTIVE',
    profile: { first_name: 'Admin', last_name: 'User' },
  });

  analystUserId = new mongoose.Types.ObjectId();
  const analystUser = await User.create({
    _id: analystUserId,
    username: 'soc_analyst',
    email: 'analyst@sentinelx.local',
    password_hash: '$argon2id$v=19$m=65536,t=3,p=4$dummyhash',
    role_id: analystRole._id,
    status: 'ACTIVE',
    profile: { first_name: 'Analyst', last_name: 'User' },
  });

  adminToken = generateAccessToken({
    sub: adminUser._id.toString(),
    username: adminUser.username,
    role: 'ADMIN',
  });

  analystToken = generateAccessToken({
    sub: analystUser._id.toString(),
    username: analystUser.username,
    role: 'SECURITY_ANALYST',
  });

  // 3. Seed Endpoint & Agent
  testEndpoint = await Endpoint.create({
    endpoint_id: 'ep_windows_dc01',
    hostname: 'DC01.sentinelx.local',
    os_family: 'windows',
    os_details: { platform: 'Windows Server 2022', release: '10.0', arch: 'x64' },
    network_interfaces: [{ interface_name: 'Ethernet0', mac_address: '00:15:5D:01:02:03', ipv4: ['10.0.0.10'] }],
    environment: 'PRODUCTION',
    criticality: 'CRITICAL',
    first_seen_at: new Date(),
    last_seen_at: new Date(),
    is_isolated: false,
    is_disabled: false,
  });

  testAgent = await Agent.create({
    agent_id: 'agt_live_dc01_win',
    endpoint_id: testEndpoint._id,
    version: '1.2.0',
    status: 'ONLINE',
    auth: {
      api_key_hash: 'a'.repeat(64),
      key_prefix: 'agk_live_',
      enrolled_at: new Date(),
    },
    health: {
      cpu_usage_pct: 4.2,
      ram_usage_mb: 48,
      spool_queue_depth: 0,
      total_events_sent: 250,
      total_batches_sent: 5,
    },
    last_heartbeat_at: new Date(),
  });

  testEndpoint.active_agent_id = testAgent._id;
  await testEndpoint.save();

  // 4. Seed Log Source
  testLogSource = await LogSource.create({
    source_id: 'src_windows_security_dc01',
    name: 'Domain Controller Security Auditing',
    description: 'Windows Security Event Log channel collecting authentication and process creation telemetry',
    agent_id: testAgent._id,
    provider: 'Microsoft-Windows-Security-Auditing',
    channel: 'Security',
    os_type: 'windows',
    is_enabled: true,
    filter_rules: {
      included_event_ids: [4624, 4625, 4688, 4672, 7045],
      excluded_event_ids: [],
      max_batch_size: 50,
      flush_interval_sec: 5,
    },
  });

  // 5. Seed Security Events for this source
  await SecurityEvent.create({
    event_uuid: 'ev-test-uuid-001',
    schema_version: '1.0.0',
    agent_id: testAgent._id,
    endpoint_id: testEndpoint._id,
    source_record_id: 10001,
    '@timestamp': new Date(),
    ingested_at: new Date(),
    event: {
      code: 4624,
      action: 'Logon',
      category: 'authentication',
      severity: 'LOW',
      provider: 'Microsoft-Windows-Security-Auditing',
      channel: 'Security',
    },
    host: {
      hostname: 'DC01.sentinelx.local',
      ip: '10.0.0.10',
      os: 'windows',
    },
    user: {
      name: 'Administrator',
      domain: 'SENTINELX',
    },
    message: 'An account was successfully logged on',
    source_data: {},
    raw: {},
    metadata: {
      batch_id: 'b-01',
      agent_version: '1.2.0',
      normalized_by: 'sentinelx-engine',
    },
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
  if (fs.existsSync(testTmpDir)) {
    try {
      fs.rmSync(testTmpDir, { recursive: true, force: true });
    } catch (e) {}
  }
});

describe('Log Sources API (/api/v1/log-sources)', () => {
  it('GET /api/v1/log-sources should list log sources with metrics and pagination', async () => {
    const res = await request(app)
      .get('/api/v1/log-sources')
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);

    const source = res.body.data[0];
    expect(source.source_id).toBe('src_windows_security_dc01');
    expect(source.hostname).toBe('DC01.sentinelx.local');
    expect(source.channel).toBe('Security');
    expect(source.status).toBe('ACTIVE');
    expect(source.event_count_total).toBe(1);
    expect(res.body.metrics.total_sources).toBeGreaterThan(0);
    expect(res.body.metrics.active_sources).toBe(1);
  });

  it('GET /api/v1/log-sources/metrics should return operational stats', async () => {
    const res = await request(app)
      .get('/api/v1/log-sources/metrics')
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.total_sources).toBeDefined();
    expect(res.body.data.active_sources).toBeDefined();
    expect(res.body.data.events_ingested_24h).toBe(1);
  });

  it('GET /api/v1/log-sources/:id should return single log source details with events and telemetry', async () => {
    const res = await request(app)
      .get(`/api/v1/log-sources/${testLogSource.source_id}`)
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.source_id).toBe(testLogSource.source_id);
    expect(res.body.data.endpoint.hostname).toBe('DC01.sentinelx.local');
    expect(res.body.data.agent.agent_id).toBe('agt_live_dc01_win');
    expect(res.body.data.recent_events.length).toBe(1);
    expect(res.body.data.recent_events[0].event.code).toBe(4624);
  });

  it('POST /api/v1/log-sources should register a new log source on an existing host', async () => {
    const res = await request(app)
      .get('/api/v1/log-sources')
      .set('Authorization', `Bearer ${adminToken}`);

    const resCreate = await request(app)
      .post('/api/v1/log-sources')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        agent_id: testAgent.agent_id,
        name: 'DC01 Sysmon Operational Feed',
        description: 'Advanced host activity and process tracking',
        provider: 'Microsoft-Windows-Sysmon',
        channel: 'Microsoft-Windows-Sysmon/Operational',
        os_type: 'windows',
        filter_rules: {
          included_event_ids: [1, 3, 7, 11, 13],
          max_batch_size: 75,
          flush_interval_sec: 3,
        },
      });

    expect(resCreate.status).toBe(201);
    expect(resCreate.body.success).toBe(true);
    expect(resCreate.body.data.channel).toBe('Microsoft-Windows-Sysmon/Operational');
    expect(resCreate.body.data.name).toBe('DC01 Sysmon Operational Feed');
  });

  it('POST /api/v1/log-sources should reject duplicate channel on the same agent', async () => {
    const res = await request(app)
      .post('/api/v1/log-sources')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        agent_id: testAgent.agent_id,
        name: 'Duplicate Security',
        provider: 'Microsoft-Windows-Security-Auditing',
        channel: 'Security', // Already exists!
        os_type: 'windows',
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('PATCH /api/v1/log-sources/:id should update metadata and filter rules', async () => {
    const res = await request(app)
      .patch(`/api/v1/log-sources/${testLogSource.source_id}`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        name: 'Updated Security Feed Name',
        filter_rules: {
          max_batch_size: 40,
        },
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.name).toBe('Updated Security Feed Name');
    expect(res.body.data.filter_rules.max_batch_size).toBe(40);
  });

  it('PATCH /api/v1/log-sources/:id/status should toggle source enabled/disabled state', async () => {
    const resDisable = await request(app)
      .patch(`/api/v1/log-sources/${testLogSource.source_id}/status`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ is_enabled: false });

    expect(resDisable.status).toBe(200);
    expect(resDisable.body.data.is_enabled).toBe(false);
    expect(resDisable.body.data.status).toBe('INACTIVE');

    const resEnable = await request(app)
      .patch(`/api/v1/log-sources/${testLogSource.source_id}/status`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ is_enabled: true });

    expect(resEnable.status).toBe(200);
    expect(resEnable.body.data.is_enabled).toBe(true);
    expect(resEnable.body.data.status).toBe('ACTIVE');
  });

  it('GET /api/v1/log-sources/:id/events should return paginated events for the source', async () => {
    const res = await request(app)
      .get(`/api/v1/log-sources/${testLogSource.source_id}/events`)
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].event.code).toBe(4624);
  });

  it('DELETE /api/v1/log-sources/:id should remove log source and record audit', async () => {
    const toDelete = await LogSource.create({
      source_id: 'src_to_delete_test',
      agent_id: testAgent._id,
      provider: 'System',
      channel: 'System',
      os_type: 'windows',
      is_enabled: true,
      filter_rules: {
        included_event_ids: [7045],
        excluded_event_ids: [],
        max_batch_size: 50,
        flush_interval_sec: 5,
      },
    });

    const res = await request(app)
      .delete(`/api/v1/log-sources/${toDelete.source_id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const check = await LogSource.findOne({ source_id: 'src_to_delete_test' });
    expect(check).toBeNull();

    // Verify audit log
    const audit = await AuditLog.findOne({
      'target_resource.resource_id': 'src_to_delete_test',
      action: 'LOG_SOURCE_DELETED',
    });
    expect(audit).not.toBeNull();
  });
});
