import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

import {
  registerAllModels,
  User,
  Role,
  Incident,
  Alert,
  SecurityEvent,
  InvestigationEvidence,
  InvestigationFinding,
} from '../models/index.js';
import { generateAccessToken } from '../utils/token.js';
import { incidentRouter } from '../routes/incidents.js';
import { errorHandler } from '../middleware/errorHandler.js';

let mongoServer: MongoMemoryServer;
let app: express.Express;
let adminToken: string;
let analystToken: string;
let incidentMongoId: string;
let incidentCustomId: string;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);

  registerAllModels();

  app = express();
  app.use(express.json());
  app.use('/api/v1/incidents', incidentRouter);
  app.use(errorHandler);

  const adminRole = await Role.create({
    name: 'ADMIN',
    display_name: 'Administrator',
    description: 'Administrator role',
    permissions: [{ module: '*', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] }],
  });

  const adminUser = await User.create({
    username: 'forensic_admin',
    email: 'admin@forensics.local',
    password_hash: 'hash',
    status: 'ACTIVE',
    role_id: adminRole._id,
    profile: { first_name: 'Forensic', last_name: 'Admin' },
  });

  adminToken = generateAccessToken({
    sub: adminUser._id.toString(),
    username: adminUser.username,
    email: adminUser.email,
    role: 'ADMIN',
  });

  // Create test alerts
  const alert1 = await Alert.create({
    alert_id: 'ALT-FORENSIC-001',
    rule_id: 'R-SUSP-POWERSHELL',
    title: 'Encoded PowerShell Execution Detected',
    severity: 'HIGH',
    confidence: 85,
    status: 'UNDER_INVESTIGATION',
    trigger_event_ids: ['evt-forensic-101'],
    trigger_summary: {
      hostname: 'WS-FINANCE-01',
      user_name: 'alice.finance',
      source_ip: '10.0.1.50',
      process_name: 'powershell.exe',
      details: 'powershell.exe -enc JAB3AGgAbwBhAG0AaQA=',
    },
    mitre_mappings: [
      { tactic: 'Execution', technique_id: 'T1059.001', technique_name: 'PowerShell' },
    ],
    triage_history: [
      {
        author: 'forensic_admin',
        action: 'TRIAGE_CONFIRMED',
        notes: 'Confirmed suspicious obfuscated payload.',
        timestamp: new Date(),
      },
    ],
    evidence: [],
    suppression_fingerprint: 'suppress-001',
  });

  // Create test security events
  await SecurityEvent.create([
    {
      event_uuid: 'evt-forensic-100',
      schema_version: '1.0.0',
      agent_id: new mongoose.Types.ObjectId(),
      endpoint_id: new mongoose.Types.ObjectId(),
      source_record_id: 1,
      '@timestamp': new Date(Date.now() - 3600000),
      ingested_at: new Date(Date.now() - 3600000),
      event: {
        code: 4688,
        action: 'Process Creation',
        category: 'process',
        severity: 'INFORMATIONAL',
        provider: 'Microsoft-Windows-Security-Auditing',
        channel: 'Security',
      },
      host: { hostname: 'WS-FINANCE-01', ip: '10.0.1.50', os: 'windows' },
      user: { name: 'alice.finance' },
      process: {
        name: 'explorer.exe',
        path: 'C:\\Windows\\explorer.exe',
        command_line: 'explorer.exe',
        pid: 1000,
        parent_name: 'userinit.exe',
        parent_pid: 800,
      },
      message: 'Process explorer.exe spawned',
      source_data: {},
      raw: {},
      metadata: { batch_id: 'b1', agent_version: '1.0', normalized_by: 'sentinelx' },
    },
    {
      event_uuid: 'evt-forensic-101',
      schema_version: '1.0.0',
      agent_id: new mongoose.Types.ObjectId(),
      endpoint_id: new mongoose.Types.ObjectId(),
      source_record_id: 2,
      '@timestamp': new Date(Date.now() - 1800000),
      ingested_at: new Date(Date.now() - 1800000),
      event: {
        code: 4688,
        action: 'Process Creation',
        category: 'process',
        severity: 'HIGH',
        provider: 'Microsoft-Windows-Security-Auditing',
        channel: 'Security',
      },
      host: { hostname: 'WS-FINANCE-01', ip: '10.0.1.50', os: 'windows' },
      user: { name: 'alice.finance' },
      process: {
        name: 'powershell.exe',
        path: 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
        command_line: 'powershell.exe -enc JAB3AGgAbwBhAG0AaQA=',
        pid: 2450,
        parent_name: 'explorer.exe',
        parent_pid: 1000,
        hash_sha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
      },
      network: {
        source_ip: '10.0.1.50',
        destination_ip: '198.51.100.45',
        destination_port: 443,
        protocol: 'TCP',
      },
      message: 'Suspicious PowerShell execution with encoded command',
      source_data: {},
      raw: {},
      metadata: { batch_id: 'b2', agent_version: '1.0', normalized_by: 'sentinelx' },
    },
  ]);

  // Create test Incident
  const incident = await Incident.create({
    incident_id: 'INC-20261115-001',
    title: 'Financial Workstation Compromise Investigation',
    description: 'Suspicious beaconing and encoded PowerShell payload detected on WS-FINANCE-01.',
    severity: 'HIGH',
    priority: 'P1',
    status: 'INVESTIGATING',
    classification: 'SECURITY_INCIDENT',
    created_by: adminUser._id,
    alert_ids: [alert1.alert_id],
    affected_endpoints: [{ hostname: 'WS-FINANCE-01', ip: '10.0.1.50', os: 'windows' }],
    affected_users: ['alice.finance'],
    mitre_techniques: [
      { tactic: 'Execution', technique_id: 'T1059.001', technique_name: 'PowerShell' },
    ],
    timeline: [
      {
        timestamp: new Date(Date.now() - 7200000),
        type: 'CREATED',
        author: 'forensic_admin',
        title: 'Incident Opened',
        description: 'Incident initialized from correlation alerts.',
      },
    ],
    comments: [
      {
        author: 'forensic_admin',
        content: 'Initiating forensic memory acquisition and endpoint isolation.',
        created_at: new Date(Date.now() - 3600000),
      },
    ],
  });

  incidentMongoId = incident._id.toString();
  incidentCustomId = incident.incident_id;
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Stage 15: Unified Investigation Timeline', () => {
  it('should retrieve unified timeline combining alerts, security events, timeline and comments', async () => {
    const res = await request(app)
      .get(`/api/v1/incidents/${incidentCustomId}/forensics/timeline`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);

    const entryTypes = res.body.data.map((e: any) => e.entry_type);
    expect(entryTypes).toContain('analyst_action');
    expect(entryTypes).toContain('alert');
    expect(entryTypes).toContain('security_event');
    expect(res.body.pagination).toBeDefined();
    expect(res.body.pagination.total).toBeGreaterThan(0);
  });

  it('should filter unified timeline by entry_type', async () => {
    const res = await request(app)
      .get(`/api/v1/incidents/${incidentCustomId}/forensics/timeline?entry_type=alert`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    for (const entry of res.body.data) {
      expect(entry.entry_type).toBe('alert');
    }
  });

  it('should filter unified timeline by keyword search and sort asc/desc', async () => {
    const res = await request(app)
      .get(`/api/v1/incidents/${incidentCustomId}/forensics/timeline?search=powershell&sort=asc`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    for (const entry of res.body.data) {
      const text = `${entry.title} ${entry.description}`.toLowerCase();
      expect(text).toContain('powershell');
    }
  });
});

describe('Stage 15: Forensic Evidence Management & SHA-256 Verification', () => {
  let createdEvidenceId: string;
  const sampleEvidenceContent = 'BASE64_MEMDUMP_OR_LOG_SNIPPET_CONTENT_FOR_HASHING_2026';

  it('should reject evidence storage_ref with path traversal sequences', async () => {
    const res = await request(app)
      .post(`/api/v1/incidents/${incidentCustomId}/evidence`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Malicious Path Traversal Attempt',
        evidence_type: 'file',
        storage_ref: '../../../../windows/system32/cmd.exe',
      });

    expect(res.status).toBe(400);
  });

  it('should create an evidence record with deterministic SHA-256 computation', async () => {
    const res = await request(app)
      .post(`/api/v1/incidents/${incidentCustomId}/evidence`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'PowerShell Memory Extraction',
        description: 'Raw memory capture of PID 2450 containing obfuscated payload',
        evidence_type: 'memory_dump',
        source_endpoint_id: 'WS-FINANCE-01',
        source_record_ref: 'evt-forensic-101',
        content_snapshot: sampleEvidenceContent,
        file_name: 'powershell_pid_2450.raw',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.evidence_id).toMatch(/^EVD-/);
    expect(res.body.data.sha256_hash).toBeDefined();
    expect(res.body.data.sha256_hash.length).toBe(64);
    expect(res.body.data.verification_status).toBe('unverified');

    createdEvidenceId = res.body.data.evidence_id;
  });

  it('should verify evidence cryptographic SHA-256 integrity (match scenario)', async () => {
    const res = await request(app)
      .post(`/api/v1/incidents/${incidentCustomId}/evidence/${createdEvidenceId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.is_valid).toBe(true);
    expect(res.body.data.evidence.verification_status).toBe('verified');
    expect(res.body.data.evidence.verification_history.length).toBe(1);
    expect(res.body.data.evidence.verification_history[0].status).toBe('verified');
  });

  it('should detect cryptographic SHA-256 integrity mismatch if content was tampered with', async () => {
    // Tamper with the evidence in database directly to simulate bit rot or tampering
    await InvestigationEvidence.updateOne(
      { evidence_id: createdEvidenceId },
      { $set: { content_snapshot: 'TAMPERED_MALICIOUS_SUBSTITUTION' } }
    );

    const res = await request(app)
      .post(`/api/v1/incidents/${incidentCustomId}/evidence/${createdEvidenceId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.is_valid).toBe(false);
    expect(res.body.data.evidence.verification_status).toBe('mismatch');
    expect(res.body.data.evidence.verification_history[0].status).toBe('mismatch');
  });

  it('should list evidence for incident', async () => {
    const res = await request(app)
      .get(`/api/v1/incidents/${incidentCustomId}/evidence`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
  });
});

describe('Stage 15: Process & Endpoint Investigation (Parent-Child Hierarchy)', () => {
  it('should construct hierarchical parent-child process tree', async () => {
    const res = await request(app)
      .get(`/api/v1/incidents/${incidentCustomId}/forensics/processes`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.total_processes).toBeGreaterThan(0);
    expect(Array.isArray(res.body.data.trees)).toBe(true);

    // Verify parent-child relationship (explorer PID 1000 spawned powershell PID 2450)
    const explorer = res.body.data.trees.find((p: any) => p.pid === 1000);
    expect(explorer).toBeDefined();
    expect(explorer.children.length).toBe(1);
    expect(explorer.children[0].pid).toBe(2450);
    expect(explorer.children[0].process_name).toBe('powershell.exe');
  });
});

describe('Stage 15: Investigation Relationship Graph', () => {
  it('should generate bounded relationship graph with confirmed and inferred edges', async () => {
    const res = await request(app)
      .get(`/api/v1/incidents/${incidentCustomId}/forensics/graph`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.nodes.length).toBeGreaterThan(0);
    expect(res.body.data.nodes.length).toBeLessThanOrEqual(150);
    expect(res.body.data.edges.length).toBeGreaterThan(0);

    const nodeTypes = res.body.data.nodes.map((n: any) => n.type);
    expect(nodeTypes).toContain('incident');
    expect(nodeTypes).toContain('alert');
    expect(nodeTypes).toContain('endpoint');
    expect(nodeTypes).toContain('user');
    expect(nodeTypes).toContain('process');
  });
});

describe('Stage 15: Forensic Findings & Dossier Report', () => {
  let createdFindingId: string;

  it('should create and update forensic finding', async () => {
    const createRes = await request(app)
      .post(`/api/v1/incidents/${incidentCustomId}/findings`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Root Cause: Spearphishing Delivery via Obfuscated Script',
        description: 'Attacker gained initial foothold by executing encoded PowerShell command from User session.',
        category: 'root_cause',
        confidence: 'high',
        verification_status: 'confirmed',
        mitre_technique_id: 'T1059.001',
        mitre_technique_name: 'Command and Scripting Interpreter: PowerShell',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    expect(createRes.body.data.finding_id).toMatch(/^FND-/);
    createdFindingId = createRes.body.data.finding_id;

    const patchRes = await request(app)
      .patch(`/api/v1/incidents/${incidentCustomId}/findings/${createdFindingId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        confidence: 'confirmed',
        description: 'Root cause confirmed through memory dump and registry inspection.',
      });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.confidence).toBe('confirmed');
  });

  it('should compile full forensic investigation dossier report', async () => {
    const res = await request(app)
      .get(`/api/v1/incidents/${incidentCustomId}/forensics/report`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.report_metadata).toBeDefined();
    expect(res.body.data.incident.incident_id).toBe(incidentCustomId);
    expect(res.body.data.metrics.total_alerts).toBeGreaterThan(0);
    expect(res.body.data.evidence_ledger.length).toBeGreaterThan(0);
    expect(res.body.data.findings.length).toBeGreaterThan(0);
    expect(res.body.data.chain_of_custody_statement.statement).toBeDefined();
  });
});
