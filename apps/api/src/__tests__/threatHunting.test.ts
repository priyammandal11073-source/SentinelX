import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';

import { registerAllModels, User, Role, DetectionRule, SecurityEvent, ThreatHuntQuery } from '../models/index.js';
import { generateAccessToken } from '../utils/token.js';
import { ruleRouter } from '../routes/rules.js';
import { huntingRouter } from '../routes/hunting.js';
import { eventRouter } from '../routes/events.js';
import { mitreRouter } from '../routes/mitre.js';
import { errorHandler } from '../middleware/errorHandler.js';

let mongoServer: MongoMemoryServer;
let app: express.Express;
let adminToken: string;
let analystToken: string;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);

  registerAllModels();

  // Create Express Test App
  app = express();
  app.use(express.json());
  app.use('/api/v1/rules', ruleRouter);
  app.use('/api/v1/hunting', huntingRouter);
  app.use('/api/v1/events', eventRouter);
  app.use('/api/v1/mitre', mitreRouter);
  app.use(errorHandler);

  // Seed Admin & Analyst Roles
  const adminRole = await Role.create({
    name: 'ADMIN',
    display_name: 'Administrator',
    description: 'Administrator',
    permissions: [{ module: '*', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] }],
  });

  const analystRole = await Role.create({
    name: 'SECURITY_ANALYST',
    display_name: 'Security Analyst',
    description: 'Security Analyst',
    permissions: [
      { module: 'alerts', actions: ['READ', 'UPDATE'] },
      { module: 'events', actions: ['READ'] },
      { module: 'rules', actions: ['READ'] },
    ],
  });

  const adminUser = await User.create({
    username: 'hunt_admin',
    email: 'hunt_admin@sentinelx.local',
    password_hash: 'mock_hash',
    status: 'ACTIVE',
    role_id: adminRole._id,
    profile: { first_name: 'Hunt', last_name: 'Admin' },
  });

  const analystUser = await User.create({
    username: 'hunt_analyst',
    email: 'hunt_analyst@sentinelx.local',
    password_hash: 'mock_hash',
    status: 'ACTIVE',
    role_id: analystRole._id,
    profile: { first_name: 'Hunt', last_name: 'Analyst' },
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

  // Seed sample SecurityEvents
  await SecurityEvent.create([
    {
      event_uuid: 'evt-test-001',
      schema_version: '1.0.0',
      agent_id: new mongoose.Types.ObjectId(),
      endpoint_id: new mongoose.Types.ObjectId(),
      source_record_id: 101,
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
      host: { hostname: 'WIN-SRV-01', ip: '10.0.0.15', os: 'windows' },
      user: { name: 'admin_alice', domain: 'CORP' },
      process: { name: 'powershell.exe', command_line: 'powershell.exe -enc test', pid: 1234 },
      message: 'Suspicious process execution',
      source_data: {},
      raw: {},
      metadata: { batch_id: 'b1', agent_version: '1.0.0', normalized_by: 'sentinelx' },
    },
    {
      event_uuid: 'evt-test-002',
      schema_version: '1.0.0',
      agent_id: new mongoose.Types.ObjectId(),
      endpoint_id: new mongoose.Types.ObjectId(),
      source_record_id: 102,
      '@timestamp': new Date(Date.now() - 30 * 60 * 1000), // 30m ago
      event: {
        code: 4625,
        action: 'Logon Failure',
        category: 'authentication',
        severity: 'MEDIUM',
        provider: 'Microsoft-Windows-Security-Auditing',
        channel: 'Security',
      },
      host: { hostname: 'WIN-SRV-02', ip: '10.0.0.16', os: 'windows' },
      user: { name: 'bad_user', domain: 'CORP' },
      network: { source_ip: '192.168.1.50', destination_port: 3389 },
      message: 'Failed user logon attempt',
      source_data: {},
      raw: {},
      metadata: { batch_id: 'b2', agent_version: '1.0.0', normalized_by: 'sentinelx' },
    },
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Stage 14: Threat Hunting & Query Builder API', () => {
  it('should execute a structured threat hunt query via /api/v1/hunting/search and /api/v1/hunting/execute', async () => {
    // Test primary contract /api/v1/hunting/search
    const resSearch = await request(app)
      .post('/api/v1/hunting/search')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        query: {
          group_operator: 'AND',
          conditions: [
            { field: 'event.code', operator: 'eq', value: 4688 },
            { field: 'host.hostname', operator: 'contains', value: 'WIN-SRV' },
          ],
          time_range: '24h',
        },
        sort_by: '@timestamp',
        sort_order: 'desc',
      });

    expect(resSearch.status).toBe(200);
    expect(resSearch.body.success).toBe(true);
    expect(resSearch.body.data.length).toBe(1);
    expect(resSearch.body.data[0].process.name).toBe('powershell.exe');
    expect(resSearch.body.pagination.total).toBe(1);
    expect(resSearch.body.pagination.totalPages).toBe(1);
    expect(resSearch.body.pagination.total_pages).toBe(1);

    // Test alias contract /api/v1/hunting/execute
    const resExecute = await request(app)
      .post('/api/v1/hunting/execute')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        query: {
          group_operator: 'AND',
          conditions: [
            { field: 'event.code', operator: 'eq', value: 4688 },
            { field: 'host.hostname', operator: 'contains', value: 'WIN-SRV' },
          ],
          time_range: '24h',
        },
        sortBy: '@timestamp',
        sortOrder: 'desc',
      });

    expect(resExecute.status).toBe(200);
    expect(resExecute.body.success).toBe(true);
    expect(resExecute.body.data.length).toBe(1);
    expect(resExecute.body.pagination.total).toBe(1);
  });

  it('should execute a structured threat hunt query safely', async () => {
    const res = await request(app)
      .post('/api/v1/events/hunt')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        query: {
          group_operator: 'AND',
          conditions: [
            { field: 'event.code', operator: 'eq', value: 4688 },
            { field: 'host.hostname', operator: 'contains', value: 'WIN-SRV' },
          ],
          time_range: '24h',
        },
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].process.name).toBe('powershell.exe');
  });

  it('should reject invalid or unsupported search fields to prevent injection', async () => {
    const res = await request(app)
      .post('/api/v1/events/hunt')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        query: {
          group_operator: 'AND',
          conditions: [
            { field: 'malicious.$where', operator: 'eq', value: '1==1' },
          ],
        },
      });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('Unsupported or invalid search field');
  });

  it('should support saved hunt queries CRUD with RBAC enforcement', async () => {
    // 1. Analyst creates a saved hunt query
    const createRes = await request(app)
      .post('/api/v1/hunting/saved')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        name: 'Failed RDP Logons Hunt',
        description: 'Searches for Event 4625 targeting port 3389',
        query: {
          group_operator: 'AND',
          conditions: [{ field: 'event.code', operator: 'eq', value: 4625 }],
          time_range: '7d',
        },
        tags: ['bruteforce', 'rdp'],
      });

    expect(createRes.status).toBe(201);
    const savedId = createRes.body.data._id;
    expect(savedId).toBeDefined();

    // 2. List saved queries
    const listRes = await request(app)
      .get('/api/v1/hunting/saved')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.some((q: any) => q.name === 'Failed RDP Logons Hunt')).toBe(true);

    // 3. Update query by owner
    const updateRes = await request(app)
      .put(`/api/v1/hunting/saved/${savedId}`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        description: 'Updated description for analyst team',
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.description).toBe('Updated description for analyst team');

    // 4. Delete query
    const deleteRes = await request(app)
      .delete(`/api/v1/hunting/saved/${savedId}`)
      .set('Authorization', `Bearer ${analystToken}`);
    expect(deleteRes.status).toBe(200);
  });
});

describe('Stage 14: Advanced Detection Rule Management & Versioning', () => {
  let createdRuleId: string;

  it('should create a detection rule with exceptions and MITRE mapping', async () => {
    const res = await request(app)
      .post('/api/v1/rules')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        rule_id: 'STAGE14-LSASS-DUMP',
        name: 'LSASS Memory Dumping Detection',
        description: 'Detects access to lsass.exe excluding authorized AV scanner',
        severity: 'CRITICAL',
        rule_type: 'SINGLE_EVENT',
        confidence: 95,
        detection_logic: {
          query_conditions: {
            field: 'process.name',
            operator: 'eq',
            value: 'mimikatz.exe',
          },
          exceptions: [
            { field: 'user.name', operator: 'eq', value: 'authorized_scanner' },
          ],
        },
        mitre_techniques: [
          { tactic: 'credential-access', technique_id: 'T1003.001', technique_name: 'LSASS Memory' },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.rule_id).toBe('STAGE14-LSASS-DUMP');
    expect(res.body.data.version).toBe(1);
    createdRuleId = res.body.data.rule_id;
  });

  it('should update a detection rule, archiving a version snapshot and incrementing version', async () => {
    const res = await request(app)
      .put(`/api/v1/rules/${createdRuleId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        severity: 'HIGH',
        confidence: 90,
        change_summary: 'Calibrated severity from CRITICAL to HIGH',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.version).toBe(2);
    expect(res.body.data.version_history.length).toBe(1);
    expect(res.body.data.version_history[0].version).toBe(1);
    expect(res.body.data.version_history[0].severity).toBe('CRITICAL');
  });

  it('should restore a detection rule from a prior version snapshot', async () => {
    const res = await request(app)
      .post(`/api/v1/rules/${createdRuleId}/restore-version`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ version: 1 });

    expect(res.status).toBe(200);
    expect(res.body.data.severity).toBe('CRITICAL');
    expect(res.body.data.version).toBe(3); // Version increments on restore
    expect(res.body.data.version_history.length).toBe(2);
  });

  it('should safely test a rule against a sample event (dry-run without alerts)', async () => {
    const res = await request(app)
      .post('/api/v1/rules/test')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        rule: {
          rule_id: 'STAGE14-TEST-POWERSHELL',
          detection_logic: {
            query_conditions: {
              field: 'process.name',
              operator: 'eq',
              value: 'powershell.exe',
            },
            exceptions: [{ field: 'user.name', operator: 'eq', value: 'SYSTEM' }],
          },
        },
        sample_event: {
          process: { name: 'powershell.exe' },
          user: { name: 'attacker' },
        },
      });

    expect(res.status).toBe(200);
    expect(res.body.data.matched).toBe(true);
    expect(res.body.data.matched_conditions.length).toBeGreaterThan(0);
  });
});

describe('Stage 14: MITRE ATT&CK Offline Coverage API', () => {
  it('should return offline MITRE matrix overview with calculated coverage', async () => {
    const res = await request(app)
      .get('/api/v1/mitre/overview')
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.tactics.length).toBe(12);
    expect(res.body.data.techniques.length).toBeGreaterThan(15);
    expect(typeof res.body.data.coverage_percent).toBe('number');
  });
});
