import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { app } from '../index.js';
import { Incident } from '../models/Incident.js';
import { Alert } from '../models/Alert.js';
import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { AuditLog } from '../models/AuditLog.js';
import { generateAccessToken } from '../utils/token.js';
import { runSeed } from '../scripts/seed.js';

let mongoServer: MongoMemoryServer;
let adminToken: string;
let responderToken: string;
let analystToken: string;
let responderUserId: string;

let alert1Id: string;
let alert2Id: string;
let alert3Id: string;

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

  // Create Incident Responder
  const responderRole = await Role.findOne({ name: 'INCIDENT_RESPONDER' });
  const responderUser = await User.create({
    username: 'ir_lead_bob',
    email: 'bob@sentinelx.local',
    password_hash: '$argon2id$v=19$m=65536,t=3,p=4$fake_hash_value',
    role_id: responderRole?._id,
    status: 'ACTIVE',
    profile: {
      first_name: 'Bob',
      last_name: 'Lead',
      title: 'Senior Incident Responder',
    },
  });
  responderUserId = responderUser._id.toString();
  responderToken = generateAccessToken({
    sub: responderUserId,
    username: responderUser.username,
    email: responderUser.email,
    role: 'INCIDENT_RESPONDER',
  });

  // Create Tier 1 Analyst (Read-only for incidents)
  const analystRole = await Role.findOne({ name: 'SECURITY_ANALYST' });
  const analystUser = await User.create({
    username: 'analyst_tier1',
    email: 'tier1@sentinelx.local',
    password_hash: '$argon2id$v=19$m=65536,t=3,p=4$fake_hash_value',
    role_id: analystRole?._id,
    status: 'ACTIVE',
    profile: {
      first_name: 'Tier',
      last_name: 'One',
    },
  });
  analystToken = generateAccessToken({
    sub: analystUser._id.toString(),
    username: analystUser.username,
    email: analystUser.email,
    role: 'SECURITY_ANALYST',
  });

  // Seed sample alerts for grouping
  const a1 = await Alert.create({
    alert_id: 'alt_ir_001',
    rule_id: 'RULE-POWERSHELL-ENCODED',
    title: 'Suspicious Encoded PowerShell Execution',
    severity: 'HIGH',
    status: 'UNDER_INVESTIGATION',
    trigger_summary: {
      hostname: 'WKSTN-FIN-01',
      user_name: 'cfo_user',
      source_ip: '10.1.1.20',
      process_name: 'powershell.exe',
      details: 'powershell -EncodedCommand JAB...',
    },
    mitre_mappings: [
      { tactic: 'Execution', technique_id: 'T1059.001', technique_name: 'PowerShell' },
    ],
    suppression_fingerprint: 'fp_ir_001',
  });
  alert1Id = a1.alert_id;

  const a2 = await Alert.create({
    alert_id: 'alt_ir_002',
    rule_id: 'RULE-LSASS-DUMP',
    title: 'LSASS Memory Injection / MiniDump',
    severity: 'CRITICAL',
    status: 'UNDER_INVESTIGATION',
    trigger_summary: {
      hostname: 'WKSTN-FIN-01',
      user_name: 'SYSTEM',
      source_ip: '10.1.1.20',
      process_name: 'rundll32.exe',
      details: 'rundll32.exe comsvcs.dll, MiniDump',
    },
    mitre_mappings: [
      { tactic: 'Credential Access', technique_id: 'T1003.001', technique_name: 'LSASS Memory' },
    ],
    suppression_fingerprint: 'fp_ir_002',
  });
  alert2Id = a2.alert_id;

  const a3 = await Alert.create({
    alert_id: 'alt_ir_003',
    rule_id: 'RULE-PERSISTENCE-SERVICE',
    title: 'New Suspicious Windows Service Created',
    severity: 'MEDIUM',
    status: 'NEW',
    trigger_summary: {
      hostname: 'SRV-DC-01',
      user_name: 'admin_lateral',
      source_ip: '10.1.1.5',
      process_name: 'services.exe',
      details: 'Service backdoor created',
    },
    mitre_mappings: [
      { tactic: 'Persistence', technique_id: 'T1543.003', technique_name: 'Windows Service' },
    ],
    suppression_fingerprint: 'fp_ir_003',
  });
  alert3Id = a3.alert_id;
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Incident Management & Investigation APIs', () => {
  let createdIncidentId: string;

  it('should enforce RBAC: deny incident creation for SECURITY_ANALYST (tier 1 read-only)', async () => {
    const res = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        title: 'Unauthorized Incident Creation Attempt',
        description: 'Should be rejected by RBAC',
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN_INSUFFICIENT_ROLE');
  });

  it('should allow INCIDENT_RESPONDER to declare an incident with grouped alerts', async () => {
    const res = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${responderToken}`)
      .send({
        title: 'Targeted Ransomware Pre-Cursor on Finance Workstation',
        description: 'Initial execution via encoded powershell followed by LSASS memory dumping.',
        priority: 'P1',
        classification: 'SECURITY_INCIDENT',
        assigned_to: responderUserId,
        alert_ids: [alert1Id, alert2Id],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);

    const inc = res.body.data;
    expect(inc.incident_id).toMatch(/^INC-\d{8}-[A-Z0-9]{4}$/);
    expect(inc.title).toBe('Targeted Ransomware Pre-Cursor on Finance Workstation');
    expect(inc.severity).toBe('CRITICAL'); // Auto-promoted from max alert severity
    expect(inc.priority).toBe('P1');
    expect(inc.status).toBe('NEW');
    expect(inc.alert_ids).toContain(alert1Id);
    expect(inc.alert_ids).toContain(alert2Id);
    expect(inc.affected_endpoints.some((e: any) => e.hostname === 'WKSTN-FIN-01')).toBe(true);
    expect(inc.affected_users).toContain('cfo_user');
    expect(inc.mitre_techniques.some((m: any) => m.technique_id === 'T1003.001')).toBe(true);
    expect(inc.timeline.length).toBeGreaterThanOrEqual(1);

    createdIncidentId = inc.incident_id;

    // Verify alerts in Alert collection are linked with incident_id
    const updatedAlert1 = await Alert.findOne({ alert_id: alert1Id });
    expect(updatedAlert1?.incident_id?.toString()).toBe(inc._id.toString());

    // Verify audit log
    const audit = await AuditLog.findOne({
      action: 'INCIDENT_CREATED',
      'target_resource.resource_id': createdIncidentId,
    });
    expect(audit).toBeDefined();
    expect(audit?.actor.username).toBe('ir_lead_bob');
  });

  it('should prevent associating an alert that already belongs to another incident', async () => {
    const res = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Duplicate Alert Incident',
        description: 'Attempting to associate alert1 which is already linked.',
        alert_ids: [alert1Id],
      });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('already associated');
  });

  it('should list incidents with pagination, multi-field search, and filters', async () => {
    // List all
    const resAll = await request(app)
      .get('/api/v1/incidents')
      .set('Authorization', `Bearer ${analystToken}`)
      .query({ page: 1, limit: 10 });

    expect(resAll.status).toBe(200);
    expect(resAll.body.success).toBe(true);
    expect(resAll.body.data.length).toBeGreaterThanOrEqual(1);
    expect(resAll.body.pagination.total).toBeGreaterThanOrEqual(1);

    // Search by title keyword
    const resSearch = await request(app)
      .get('/api/v1/incidents')
      .set('Authorization', `Bearer ${analystToken}`)
      .query({ search: 'Ransomware' });

    expect(resSearch.status).toBe(200);
    expect(resSearch.body.data.some((i: any) => i.incident_id === createdIncidentId)).toBe(true);

    // Filter by priority
    const resP1 = await request(app)
      .get('/api/v1/incidents')
      .set('Authorization', `Bearer ${analystToken}`)
      .query({ priority: 'P1' });

    expect(resP1.status).toBe(200);
    expect(resP1.body.data.some((i: any) => i.incident_id === createdIncidentId)).toBe(true);
  });

  it('should get full incident details including resolved alerts and timeline', async () => {
    const res = await request(app)
      .get(`/api/v1/incidents/${createdIncidentId}`)
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.incident_id).toBe(createdIncidentId);
    expect(Array.isArray(res.body.alerts)).toBe(true);
    expect(res.body.alerts.length).toBe(2);
    expect(res.body.alerts.some((a: any) => a.alert_id === alert1Id)).toBe(true);
  });

  it('should enforce state machine: reject invalid transition: NEW -> RESOLVED', async () => {
    const res = await request(app)
      .patch(`/api/v1/incidents/${createdIncidentId}/status`)
      .set('Authorization', `Bearer ${responderToken}`)
      .send({
        status: 'RESOLVED',
        note: 'Skipping open and investigating',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('Invalid incident status transition');
  });

  it('should accept valid transition: NEW -> INVESTIGATING', async () => {
    const res = await request(app)
      .patch(`/api/v1/incidents/${createdIncidentId}/status`)
      .set('Authorization', `Bearer ${responderToken}`)
      .send({
        status: 'INVESTIGATING',
        note: 'Began volatile memory analysis and registry inspection.',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('INVESTIGATING');

    const lastTimeline = res.body.data.timeline[res.body.data.timeline.length - 1];
    expect(lastTimeline.type).toBe('STATUS_CHANGE');
    expect(lastTimeline.description).toContain('volatile memory analysis');
  });

  it('should transition: INVESTIGATING -> CONTAINED', async () => {
    const res = await request(app)
      .patch(`/api/v1/incidents/${createdIncidentId}/status`)
      .set('Authorization', `Bearer ${responderToken}`)
      .send({
        status: 'CONTAINED',
        note: 'Finance workstation WKSTN-FIN-01 isolated from network VLAN.',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('CONTAINED');
  });

  it('should reject transition to RESOLVED without mandatory closure note', async () => {
    const res = await request(app)
      .patch(`/api/v1/incidents/${createdIncidentId}/status`)
      .set('Authorization', `Bearer ${responderToken}`)
      .send({
        status: 'RESOLVED',
        note: '   ', // whitespace only
      });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('mandates a closure/resolution note');
  });

  it('should transition: CONTAINED -> RESOLVED with valid closure rationale', async () => {
    const res = await request(app)
      .patch(`/api/v1/incidents/${createdIncidentId}/status`)
      .set('Authorization', `Bearer ${responderToken}`)
      .send({
        status: 'RESOLVED',
        note: 'Malware purged, endpoint reimaged from golden baseline, credentials rotated.',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('RESOLVED');
    expect(res.body.data.resolved_at).toBeDefined();
    expect(res.body.data.closure_notes).toContain('reimaged');
  });

  it('should allow reopening a RESOLVED incident: RESOLVED -> INVESTIGATING', async () => {
    const res = await request(app)
      .patch(`/api/v1/incidents/${createdIncidentId}/status`)
      .set('Authorization', `Bearer ${responderToken}`)
      .send({
        status: 'INVESTIGATING',
        note: 'Secondary beaconing discovered; reopening case for further scoping.',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('INVESTIGATING');

    const lastTimeline = res.body.data.timeline[res.body.data.timeline.length - 1];
    expect(lastTimeline.type).toBe('REOPENED');
  });

  it('should associate additional alerts to an existing incident and re-aggregate telemetry', async () => {
    const res = await request(app)
      .post(`/api/v1/incidents/${createdIncidentId}/alerts`)
      .set('Authorization', `Bearer ${responderToken}`)
      .send({
        alert_ids: [alert3Id],
      });

    expect(res.status).toBe(200);
    expect(res.body.data.alert_ids).toContain(alert3Id);
    expect(res.body.data.affected_endpoints.some((e: any) => e.hostname === 'SRV-DC-01')).toBe(true);
    expect(res.body.data.affected_users).toContain('admin_lateral');
  });

  it('should remove an alert from an incident and unlink it in the database', async () => {
    const res = await request(app)
      .delete(`/api/v1/incidents/${createdIncidentId}/alerts/${alert3Id}`)
      .set('Authorization', `Bearer ${responderToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.alert_ids).not.toContain(alert3Id);

    // Verify alert in Alert collection has unlinked incident_id
    const unlinkedAlert = await Alert.findOne({ alert_id: alert3Id });
    expect(unlinkedAlert?.incident_id).toBeUndefined();
  });

  it('should add analyst forensic comments and record timeline entries', async () => {
    const res = await request(app)
      .post(`/api/v1/incidents/${createdIncidentId}/comments`)
      .set('Authorization', `Bearer ${responderToken}`)
      .send({
        content: 'YARA memory scan confirmed Cobalt Strike beacon payload signature in process PID 4412.',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.comments.length).toBe(1);
    expect(res.body.data.comments[0].content).toContain('Cobalt Strike');
    expect(res.body.data.comments[0].author).toBe('ir_lead_bob');
  });

  it('should update containment notes and classification', async () => {
    const res = await request(app)
      .patch(`/api/v1/incidents/${createdIncidentId}/details`)
      .set('Authorization', `Bearer ${responderToken}`)
      .send({
        classification: 'TRUE_POSITIVE',
        containment_notes: 'Active TCP connection to 198.51.100.23 severed at core firewall.',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.classification).toBe('TRUE_POSITIVE');
    expect(res.body.data.containment_notes).toContain('198.51.100.23');
  });

  it('should assign incident to another analyst and record audit', async () => {
    const res = await request(app)
      .patch(`/api/v1/incidents/${createdIncidentId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        analyst_id: null, // unassign to pool
        note: 'Returning incident to unassigned triage pool.',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.assigned_to).toBeNull();
  });
});
