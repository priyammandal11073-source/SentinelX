import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

import {
  registerAllModels,
  User,
  Role,
  Endpoint,
  Agent,
  Alert,
  Incident,
  AuditLog,
  ResponsePlaybook,
  PlaybookExecution,
} from '../models/index.js';
import { generateAccessToken } from '../utils/token.js';
import { playbookRouter } from '../routes/playbooks.js';
import { errorHandler } from '../middleware/errorHandler.js';

let mongoServer: MongoMemoryServer;
let app: express.Express;
let adminToken: string;
let managerToken: string;
let analystToken: string;

let testEndpointId: string;
let testAgentId: string;
let testAlertId: string;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);

  registerAllModels();

  app = express();
  app.use(express.json());
  app.use('/api/v1/playbooks', playbookRouter);
  app.use(errorHandler);

  // Seed Roles with granular permissions
  const adminRole = await Role.create({
    name: 'ADMIN',
    display_name: 'Administrator',
    description: 'Universal administrative access',
    permissions: [{ module: '*', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] }],
  });

  const managerRole = await Role.create({
    name: 'SOC_MANAGER',
    display_name: 'SOC Manager',
    description: 'Playbook authoring, editing, and approval governance',
    permissions: [
      { module: 'playbooks', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] },
      { module: 'endpoints', actions: ['READ', 'UPDATE'] },
      { module: 'alerts', actions: ['READ', 'UPDATE'] },
      { module: 'incidents', actions: ['CREATE', 'READ', 'UPDATE'] },
    ],
  });

  const analystRole = await Role.create({
    name: 'SECURITY_ANALYST',
    display_name: 'Security Analyst',
    description: 'Can trigger executions and view playbooks, but cannot approve sensitive actions',
    permissions: [
      { module: 'playbooks', actions: ['READ', 'EXECUTE'] },
      { module: 'alerts', actions: ['READ'] },
      { module: 'endpoints', actions: ['READ'] },
    ],
  });

  const adminUser = await User.create({
    username: 'admin_user',
    email: 'admin@sentinelx.local',
    password_hash: 'hash',
    status: 'ACTIVE',
    role_id: adminRole._id,
    profile: { first_name: 'Admin', last_name: 'User' },
  });

  const managerUser = await User.create({
    username: 'soc_manager',
    email: 'manager@sentinelx.local',
    password_hash: 'hash',
    status: 'ACTIVE',
    role_id: managerRole._id,
    profile: { first_name: 'SOC', last_name: 'Manager' },
  });

  const analystUser = await User.create({
    username: 'tier1_analyst',
    email: 'analyst@sentinelx.local',
    password_hash: 'hash',
    status: 'ACTIVE',
    role_id: analystRole._id,
    profile: { first_name: 'Tier1', last_name: 'Analyst' },
  });

  adminToken = generateAccessToken({
    sub: adminUser._id.toString(),
    username: adminUser.username,
    email: adminUser.email,
    role: 'ADMIN',
  });

  managerToken = generateAccessToken({
    sub: managerUser._id.toString(),
    username: managerUser.username,
    email: managerUser.email,
    role: 'SOC_MANAGER',
  });

  analystToken = generateAccessToken({
    sub: analystUser._id.toString(),
    username: analystUser.username,
    email: analystUser.email,
    role: 'SECURITY_ANALYST',
  });

  // Seed sample Agent & Endpoint
  const agent = await Agent.create({
    agent_id: 'agt_playbook_test_01',
    endpoint_id: new mongoose.Types.ObjectId(),
    version: '1.0.0',
    status: 'ONLINE',
    auth: {
      api_key_hash: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
      key_prefix: 'sen_live_pb',
      enrolled_at: new Date(),
    },
    health: {
      cpu_usage_pct: 5,
      ram_usage_mb: 45,
      spool_queue_depth: 0,
      total_events_sent: 100,
      total_batches_sent: 5,
    },
    last_heartbeat_at: new Date(),
  });
  testAgentId = agent.agent_id;

  const endpoint = await Endpoint.create({
    endpoint_id: 'EP-PLAYBOOK-WS01',
    hostname: 'WS-FINANCE-PLAYBOOK',
    os_family: 'windows',
    os_details: { platform: 'Windows', release: '11', arch: 'x64' },
    network_interfaces: [{ interface_name: 'Ethernet', mac_address: '00:11:22:33:44:55', ipv4: ['10.0.1.25'] }],
    environment: 'PRODUCTION',
    criticality: 'HIGH',
    active_agent_id: agent._id,
    is_isolated: false,
    is_disabled: false,
    first_seen_at: new Date(),
    last_seen_at: new Date(),
  });
  testEndpointId = endpoint.endpoint_id;

  agent.endpoint_id = endpoint._id;
  await agent.save();

  // Seed sample Alert
  const alert = await Alert.create({
    alert_id: 'ALT-PLAYBOOK-001',
    rule_id: 'R-RANSOM-BEACON',
    title: 'Ransomware C2 Beaconing Detected',
    severity: 'CRITICAL',
    confidence: 90,
    status: 'NEW',
    trigger_event_ids: ['evt-pb-101'],
    trigger_summary: {
      hostname: 'WS-FINANCE-PLAYBOOK',
      details: 'Cobalt Strike malleable C2 profile traffic detected',
    },
    mitre_mappings: [{ tactic: 'Command and Control', technique_id: 'T1071.001' }],
    suppression_fingerprint: 'suppress-pb-001',
  });
  testAlertId = alert.alert_id;
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Stage 16: Playbook Definition & Strict Action Allowlist', () => {
  it('should reject non-allowlisted arbitrary command actions with 400 Bad Request', async () => {
    const res = await request(app)
      .post('/api/v1/playbooks')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Dangerous Arbitrary Shell Playbook',
        description: 'Attempts to run arbitrary bash commands',
        actions: [
          {
            action_type: 'EXEC_SHELL_SCRIPT', // ILLEGAL
            name: 'Run Shell Command',
          },
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('not allowlisted');
  });

  it('should create a valid playbook with allowlisted actions and record version snapshot', async () => {
    const res = await request(app)
      .post('/api/v1/playbooks')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Compromised Host Containment & Triage',
        description: 'Flags endpoint, revokes agent key, and creates incident',
        category: 'CONTAINMENT',
        severity: 'CRITICAL',
        actions: [
          {
            action_type: 'MARK_ENDPOINT_INVESTIGATING',
            name: 'Flag Endpoint Under Investigation',
          },
          {
            action_type: 'REVOKE_AGENT_CREDENTIAL',
            name: 'Revoke Endpoint Agent Key',
          },
          {
            action_type: 'CREATE_INCIDENT_FROM_ALERT',
            name: 'Declare Containment Incident',
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.playbook_id).toMatch(/^PB-/);
    expect(res.body.data.is_sensitive).toBe(true); // Automatically detected from REVOKE_AGENT_CREDENTIAL
    expect(res.body.data.version).toBe(1);
    expect(res.body.data.version_history.length).toBe(1);
  });

  it('should update playbook, increment version, and preserve immutable version history', async () => {
    const playbooks = await ResponsePlaybook.find();
    const targetPb = playbooks[0];

    const res = await request(app)
      .patch(`/api/v1/playbooks/${targetPb.playbook_id}`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        description: 'Updated containment playbook with refined description',
        change_summary: 'Refined analyst guidance notes',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.version).toBe(2);
    expect(res.body.data.version_history.length).toBe(2);
    expect(res.body.data.version_history[0].version).toBe(1);
  });

  it('should toggle playbook enabled status', async () => {
    const playbooks = await ResponsePlaybook.find();
    const targetPb = playbooks[0];

    const res = await request(app)
      .patch(`/api/v1/playbooks/${targetPb.playbook_id}/toggle`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ enabled: false });

    expect(res.status).toBe(200);
    expect(res.body.data.enabled).toBe(false);

    // Re-enable for subsequent tests
    await ResponsePlaybook.updateOne({ playbook_id: targetPb.playbook_id }, { enabled: true });
  });
});

describe('Stage 16: Approval Lifecycle & RBAC Separation of Duties', () => {
  let sensitivePlaybookId: string;
  let nonSensitivePlaybookId: string;
  let executionId: string;

  beforeAll(async () => {
    // Create sensitive playbook
    const p1 = await ResponsePlaybook.create({
      playbook_id: 'PB-TEST-SENSITIVE',
      name: 'Agent Key Revocation Playbook',
      description: 'Revokes credentials',
      actions: [
        {
          action_id: 'act-1',
          order: 1,
          action_type: 'REVOKE_AGENT_CREDENTIAL',
          name: 'Revoke Key',
          requires_approval: true,
        },
      ],
      is_sensitive: true,
      created_by: 'soc_manager',
      updated_by: 'soc_manager',
    });
    sensitivePlaybookId = p1.playbook_id;

    // Create non-sensitive playbook
    const p2 = await ResponsePlaybook.create({
      playbook_id: 'PB-TEST-NON-SENSITIVE',
      name: 'Endpoint Telemetry Ping Playbook',
      description: 'Requests telemetry',
      actions: [
        {
          action_id: 'act-1',
          order: 1,
          action_type: 'REQUEST_ENDPOINT_TELEMETRY',
          name: 'Request Telemetry',
          requires_approval: false,
        },
      ],
      is_sensitive: false,
      created_by: 'soc_manager',
      updated_by: 'soc_manager',
    });
    nonSensitivePlaybookId = p2.playbook_id;
  });

  it('should allow Tier-1 Analyst to request execution for sensitive playbook, placing it in PENDING_APPROVAL', async () => {
    const res = await request(app)
      .post(`/api/v1/playbooks/${sensitivePlaybookId}/execute`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        target: { endpoint_id: testEndpointId },
        execution_reason: 'Host WS-FINANCE-PLAYBOOK exhibits ransomware staging activity.',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('PENDING_APPROVAL');
    expect(res.body.data.approval.required).toBe(true);
    expect(res.body.data.approval.status).toBe('PENDING');
    expect(res.body.data.requested_by.username).toBe('tier1_analyst');

    executionId = res.body.data.execution_id;
  });

  it('should forbid Tier-1 Analyst from approving sensitive execution (Separation of Duties)', async () => {
    const res = await request(app)
      .post(`/api/v1/playbooks/executions/${executionId}/approve`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ rationale: 'Self-approving my own sensitive request' });

    expect(res.status).toBe(403);
  });

  it('should require mandatory approval rationale when approving', async () => {
    const res = await request(app)
      .post(`/api/v1/playbooks/executions/${executionId}/approve`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ rationale: '' }); // Missing rationale

    expect(res.status).toBe(400);
  });

  it('should reject execution with mandatory rejection rationale when rejected by SOC Manager', async () => {
    const res = await request(app)
      .post(`/api/v1/playbooks/executions/${executionId}/reject`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ rationale: 'Host is critical domain infrastructure; cannot revoke credentials before triage.' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('REJECTED');
    expect(res.body.data.approval.status).toBe('REJECTED');
    expect(res.body.data.approval.approver.username).toBe('soc_manager');
  });

  it('should allow cancellation of pending execution by requester', async () => {
    // Request a new execution to test cancellation
    const reqRes = await request(app)
      .post(`/api/v1/playbooks/${sensitivePlaybookId}/execute`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        target: { endpoint_id: 'EP-DIFF-01' },
        execution_reason: 'False positive suspected; testing cancellation.',
      });

    const cancelTargetId = reqRes.body.data.execution_id;

    const cancelRes = await request(app)
      .post(`/api/v1/playbooks/executions/${cancelTargetId}/cancel`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ reason: 'Identified as benign penetration test.' });

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('CANCELLED');
    expect(cancelRes.body.data.cancellation.cancelled_by).toBe('tier1_analyst');
  });

  it('should execute non-sensitive playbooks immediately for authorized roles and block missing target-module permissions', async () => {
    // SECURITY_ANALYST lacks endpoints:UPDATE so REQUEST_ENDPOINT_TELEMETRY must be blocked (403)
    const deniedRes = await request(app)
      .post(`/api/v1/playbooks/${nonSensitivePlaybookId}/execute`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        target: { endpoint_id: testEndpointId },
        execution_reason: 'Unauthorized telemetry collection attempt.',
      });

    expect(deniedRes.status).toBe(403);

    // SOC_MANAGER has endpoints:UPDATE and executes non-sensitive playbook immediately
    const res = await request(app)
      .post(`/api/v1/playbooks/${nonSensitivePlaybookId}/execute`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        target: { endpoint_id: testEndpointId },
        execution_reason: 'Requesting diagnostic telemetry from endpoint.',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('COMPLETED');
    expect(res.body.data.approval.required).toBe(false);
    expect(res.body.data.actions_results[0].status).toBe('COMPLETED');
  });

  it('should block non-manager/non-admin users from modifying playbook definitions via PATCH', async () => {
    const res = await request(app)
      .patch(`/api/v1/playbooks/${nonSensitivePlaybookId}`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ description: 'Unauthorized playbook modification attempt' });

    expect(res.status).toBe(403);
  });
});

describe('Stage 16: Idempotency & Active Target Conflict Prevention', () => {
  let playbookId: string;

  beforeAll(async () => {
    const pb = await ResponsePlaybook.create({
      playbook_id: 'PB-TEST-IDEMPOTENCY',
      name: 'Idempotent Triage Playbook',
      description: 'Tests idempotency',
      actions: [
        {
          action_id: 'act-1',
          order: 1,
          action_type: 'MARK_ENDPOINT_INVESTIGATING',
          name: 'Mark Investigating',
        },
      ],
      created_by: 'admin',
      updated_by: 'admin',
    });
    playbookId = pb.playbook_id;
  });

  it('should return existing execution when called with identical idempotency_key', async () => {
    const key = `idem-key-${Date.now()}`;

    const res1 = await request(app)
      .post(`/api/v1/playbooks/${playbookId}/execute`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        target: { endpoint_id: 'EP-IDEM-01' },
        execution_reason: 'Initial submission',
        idempotency_key: key,
      });

    const res2 = await request(app)
      .post(`/api/v1/playbooks/${playbookId}/execute`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        target: { endpoint_id: 'EP-IDEM-01' },
        execution_reason: 'Duplicate submission attempt',
        idempotency_key: key,
      });

    expect(res1.body.data.execution_id).toBe(res2.body.data.execution_id);
  });
});

describe('Stage 16: Action Execution & Honest Unsupported Handling', () => {
  it('should execute REVOKE_AGENT_CREDENTIAL and revoke the real agent credentials', async () => {
    const pb = await ResponsePlaybook.create({
      playbook_id: 'PB-REVOKE-REAL',
      name: 'Real Revocation Playbook',
      description: 'Revokes endpoint agent',
      actions: [
        {
          action_id: 'act-1',
          order: 1,
          action_type: 'REVOKE_AGENT_CREDENTIAL',
          name: 'Revoke Credentials',
          requires_approval: true,
        },
      ],
      created_by: 'admin',
      updated_by: 'admin',
    });

    // Request (Analyst requests, requiring SOC Manager dual authorization approval)
    const reqRes = await request(app)
      .post(`/api/v1/playbooks/${pb.playbook_id}/execute`)
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        target: { endpoint_id: testEndpointId },
        execution_reason: 'Active credential exfiltration confirmed.',
      });

    const execId = reqRes.body.data.execution_id;

    // Non-ADMIN (SOC_MANAGER) must be blocked from approving REVOKE_AGENT_CREDENTIAL (requires ADMIN)
    const managerDenied = await request(app)
      .post(`/api/v1/playbooks/executions/${execId}/approve`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ rationale: 'Manager attempt to approve admin-only credential revocation.' });

    expect(managerDenied.status).toBe(403);

    // Approve as ADMIN
    const approveRes = await request(app)
      .post(`/api/v1/playbooks/executions/${execId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ rationale: 'Confirmed malicious compromise. Revoking agent key immediately.' });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('COMPLETED');
    expect(approveRes.body.data.actions_results[0].status).toBe('COMPLETED');

    // Verify Agent status in DB
    const updatedAgent = await Agent.findOne({ agent_id: testAgentId });
    expect(updatedAgent?.status).toBe('REVOKED');
  });

  it('should honestly report ISOLATE_ENDPOINT as UNSUPPORTED without faking success', async () => {
    const pb = await ResponsePlaybook.create({
      playbook_id: 'PB-ISOLATE-REAL',
      name: 'Isolation Playbook',
      description: 'Tests endpoint isolation capability',
      actions: [
        {
          action_id: 'act-1',
          order: 1,
          action_type: 'ISOLATE_ENDPOINT',
          name: 'Network Isolate Host',
          requires_approval: true,
        },
      ],
      created_by: 'admin',
      updated_by: 'admin',
    });

    const reqRes = await request(app)
      .post(`/api/v1/playbooks/${pb.playbook_id}/execute`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        target: { endpoint_id: testEndpointId },
        execution_reason: 'Attempting network isolation.',
      });

    const execId = reqRes.body.data.execution_id;

    const approveRes = await request(app)
      .post(`/api/v1/playbooks/executions/${execId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ rationale: 'Authorizing network isolation attempt.' });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('FAILED');
    expect(approveRes.body.data.actions_results[0].status).toBe('UNSUPPORTED');
    expect(approveRes.body.data.actions_results[0].output.unsupported).toBe(true);
    expect(approveRes.body.data.actions_results[0].output.message).toContain('not supported by current agent');
  });

  it('should execute CREATE_INCIDENT_FROM_ALERT and create a real Incident in the database', async () => {
    const pb = await ResponsePlaybook.create({
      playbook_id: 'PB-INCIDENT-REAL',
      name: 'Incident Escalation Playbook',
      description: 'Creates incident from alert',
      actions: [
        {
          action_id: 'act-1',
          order: 1,
          action_type: 'CREATE_INCIDENT_FROM_ALERT',
          name: 'Create Escalation Incident',
          requires_approval: false,
        },
      ],
      created_by: 'admin',
      updated_by: 'admin',
    });

    const res = await request(app)
      .post(`/api/v1/playbooks/${pb.playbook_id}/execute`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        target: { alert_id: testAlertId },
        execution_reason: 'Critical ransomware beacon escalated to security incident.',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('COMPLETED');
    expect(res.body.data.actions_results[0].status).toBe('COMPLETED');
    expect(res.body.data.actions_results[0].output.incident_id).toMatch(/^INC-/);

    // Verify incident was saved in database
    const createdInc = await Incident.findOne({ alert_ids: testAlertId });
    expect(createdInc).toBeDefined();
    expect(createdInc?.classification).toBe('SECURITY_INCIDENT');
  });
});

describe('Stage 16: Audit Trail Verification', () => {
  it('should record comprehensive audit log entries for playbook actions', async () => {
    const audits = await AuditLog.find({
      'target_resource.collection_name': { $in: ['response_playbooks', 'playbook_executions'] },
    });

    expect(audits.length).toBeGreaterThan(0);
    const actions = audits.map((a) => a.action);
    expect(actions).toContain('PLAYBOOK_CREATED');
    expect(actions).toContain('PLAYBOOK_EXECUTION_REQUESTED_PENDING_APPROVAL');
    expect(actions).toContain('PLAYBOOK_EXECUTION_APPROVED');
    expect(actions).toContain('PLAYBOOK_EXECUTION_REJECTED');
  });
});
