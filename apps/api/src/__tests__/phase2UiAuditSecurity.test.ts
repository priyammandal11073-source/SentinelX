import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

import { registerAllModels, User, Role, AuditLog } from '../models/index.js';
import { generateAccessToken } from '../utils/token.js';
import { uiAuditRouter } from '../routes/uiAudit.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { env } from '../config/env.js';
import {
  getScreenshotPath,
  resolveTrustedPythonExecutable,
  approveProposal,
  rejectProposal,
  applyProposal,
  rollbackProposal,
  getReportsDir,
} from '../services/uiAuditService.js';
import * as auditService from '../services/auditService.js';

let mongoServer: MongoMemoryServer;
let app: express.Express;
let adminToken: string;
let managerToken: string;
let analystToken: string;
let managerUser: any;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  registerAllModels();

  app = express();
  app.use(express.json());
  app.use('/api/v1/ui-audit', uiAuditRouter);
  app.use(errorHandler);

  const adminRole = await Role.create({
    name: 'ADMIN',
    display_name: 'Platform Administrator',
    description: 'Full admin access',
    is_system_role: true,
    permissions: [{ module: 'admin', actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'EXECUTE'] }],
  });

  const managerRole = await Role.create({
    name: 'SOC_MANAGER',
    display_name: 'SOC Manager',
    description: 'SOC oversight',
    is_system_role: true,
    permissions: [{ module: 'admin', actions: ['READ'] }],
  });

  const analystRole = await Role.create({
    name: 'SECURITY_ANALYST',
    display_name: 'Security Analyst',
    description: 'Analyst',
    is_system_role: true,
    permissions: [{ module: 'alerts', actions: ['READ'] }],
  });

  const adminUser = await User.create({
    username: 'ui_audit_admin',
    email: 'ui_audit_admin@sentinelx.local',
    password_hash: 'dummyhash',
    role_id: adminRole._id,
    status: 'ACTIVE',
    profile: { first_name: 'Audit', last_name: 'Admin', title: 'Platform Admin' },
  });

  managerUser = await User.create({
    username: 'lead_manager',
    email: 'lead@sentinelx.local',
    password_hash: 'dummyhash',
    role_id: managerRole._id,
    status: 'ACTIVE',
    profile: { first_name: 'Lead', last_name: 'Manager', title: 'SOC Lead' },
  });

  const analystUser = await User.create({
    username: 'tier1_analyst',
    email: 'tier1@sentinelx.local',
    password_hash: 'dummyhash',
    role_id: analystRole._id,
    status: 'ACTIVE',
    profile: { first_name: 'Tier1', last_name: 'Analyst', title: 'Analyst' },
  });

  adminToken = generateAccessToken({
    sub: adminUser._id.toString(),
    username: adminUser.username,
    role: 'ADMIN',
  });

  managerToken = generateAccessToken({
    sub: managerUser._id.toString(),
    username: managerUser.username,
    role: 'SOC_MANAGER',
  });

  analystToken = generateAccessToken({
    sub: analystUser._id.toString(),
    username: analystUser.username,
    role: 'SECURITY_ANALYST',
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  vi.restoreAllMocks();
  await AuditLog.deleteMany({});
});

describe('Phase 2 — Screenshot Path Traversal Hardening', () => {
  const maliciousInputs = [
    '../../package.json',
    '..\\..\\windows\\win.ini',
    '/etc/passwd.png',
    'C:\\Windows\\system32\\cmd.png',
    '..%2F..%2Fsecret.png',
    '..%5C..%5Csecret.png',
    'evil\0image.png',
    'subdir/image.png',
    'subdir\\image.png',
    'not_an_image.txt',
  ];

  for (const input of maliciousInputs) {
    it(`rejects unsafe screenshot path: ${JSON.stringify(input)}`, () => {
      expect(() => getScreenshotPath(input)).toThrow();
    });
  }

  it('rejects sibling prefix bypass directory outside screenshots root', () => {
    const reportsDir = getReportsDir();
    const siblingDir = path.join(reportsDir, 'screenshots_evil');
    expect(path.relative(path.join(reportsDir, 'screenshots'), path.join(siblingDir, 'a.png')).startsWith('..')).toBe(true);
    expect(() => getScreenshotPath('../screenshots_evil/a.png')).toThrow();
  });

  it('allows valid existing screenshot inside screenshots dir without exposing host paths on 404', () => {
    expect(() => getScreenshotPath('does_not_exist_phase2.png')).toThrow(/Requested screenshot was not found/);
    const reportsDir = getReportsDir();
    const screenshotsDir = path.join(reportsDir, 'screenshots');
    if (fs.existsSync(screenshotsDir)) {
      const validPng = fs.readdirSync(screenshotsDir).find((f) => f.endsWith('.png'));
      if (validPng) {
        const resolved = getScreenshotPath(validPng);
        expect(path.basename(resolved)).toBe(validPng);
      }
    }
  });
});

describe('Phase 2 — Trusted Python Executable Selection', () => {
  it('fails closed when neither AUDIT_PYTHON_EXECUTABLE nor root .venv is configured', () => {
    const prev = env.AUDIT_PYTHON_EXECUTABLE;
    (env as any).AUDIT_PYTHON_EXECUTABLE = undefined;
    try {
      expect(() => resolveTrustedPythonExecutable()).toThrow(/AUDIT_PYTHON_EXECUTABLE/i);
    } finally {
      (env as any).AUDIT_PYTHON_EXECUTABLE = prev;
    }
  });

  it('rejects arbitrary non-python executable configured via AUDIT_PYTHON_EXECUTABLE', () => {
    const prev = env.AUDIT_PYTHON_EXECUTABLE;
    (env as any).AUDIT_PYTHON_EXECUTABLE = process.execPath; // node.exe — not python
    try {
      expect(() => resolveTrustedPythonExecutable()).toThrow(/invalid/i);
    } finally {
      (env as any).AUDIT_PYTHON_EXECUTABLE = prev;
    }
  });

  it('rejects non-existent python executable path', () => {
    const prev = env.AUDIT_PYTHON_EXECUTABLE;
    (env as any).AUDIT_PYTHON_EXECUTABLE = path.join(process.cwd(), 'nonexistent', 'python.exe');
    try {
      expect(() => resolveTrustedPythonExecutable()).toThrow(/not found/i);
    } finally {
      (env as any).AUDIT_PYTHON_EXECUTABLE = prev;
    }
  });
});

describe('Phase 2 — Authenticated Actor Attribution & No Hardcoded Fallback', () => {
  it('rejects missing or empty actor identity in service mutation functions', async () => {
    const badActor: any = { user_id: '', username: '', role: 'ADMIN', ip_address: '127.0.0.1' };
    await expect(approveProposal('prop-test-001', badActor)).rejects.toThrow(/Authenticated operator identity/i);
    await expect(rejectProposal('prop-test-001', 'reason', badActor)).rejects.toThrow(/Authenticated operator identity/i);
    await expect(applyProposal('prop-test-001', badActor)).rejects.toThrow(/Authenticated operator identity/i);
    await expect(rollbackProposal('prop-test-001', badActor)).rejects.toThrow(/Authenticated operator identity/i);
  });

  it('ignores forged approver in request body and attributes audit log to authenticated user', async () => {
    const res = await request(app)
      .post('/api/v1/ui-audit/proposals/prop-nonexistent-audit-test/approve')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ approver: 'forged_superadmin' });

    // Proposal does not exist so CLI exits non-zero -> 400 + FAILURE AuditLog
    expect(res.status).toBe(400);

    const log = await AuditLog.findOne({
      action: 'UI_AUDIT_PROPOSAL_APPROVED',
      'target_resource.resource_id': 'prop-nonexistent-audit-test',
    });
    expect(log).not.toBeNull();
    expect(log?.status).toBe('FAILURE');
    expect(log?.actor?.username).toBe('lead_manager');
    expect(log?.actor?.username).not.toBe('forged_superadmin');
    expect(log?.actor?.username).not.toBe('admin');
  });

  it('rejects unauthorized role on repair mutations with 403', async () => {
    const res = await request(app)
      .post('/api/v1/ui-audit/proposals/prop-123/approve')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({});
    expect(res.status).toBe(403);
  });

  it('restricts apply and rollback to ADMIN only and records FAILURE audit logs on missing proposals', async () => {
    const rReject = await request(app)
      .post('/api/v1/ui-audit/proposals/prop-miss-reject/reject')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ reason: 'Not applicable' });
    expect(rReject.status).toBe(400);

    // SOC_MANAGER must be denied apply and rollback (ADMIN-only code mutation routes)
    const rApplyDenied = await request(app)
      .post('/api/v1/ui-audit/proposals/prop-miss-apply/apply')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(rApplyDenied.status).toBe(403);

    const rRollbackDenied = await request(app)
      .post('/api/v1/ui-audit/proposals/prop-miss-rollback/rollback')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(rRollbackDenied.status).toBe(403);

    // ADMIN can invoke apply/rollback and missing proposal failures are audited
    const rApply = await request(app)
      .post('/api/v1/ui-audit/proposals/prop-miss-apply/apply')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(rApply.status).toBe(400);

    const rRollback = await request(app)
      .post('/api/v1/ui-audit/proposals/prop-miss-rollback/rollback')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(rRollback.status).toBe(400);

    const managerActions = (await AuditLog.find({ 'actor.username': 'lead_manager' })).map((l) => l.action);
    expect(managerActions).toContain('UI_AUDIT_PROPOSAL_REJECTED');

    const adminActions = (await AuditLog.find({ 'actor.username': 'ui_audit_admin' })).map((l) => l.action);
    expect(adminActions).toContain('UI_AUDIT_PROPOSAL_APPLIED');
    expect(adminActions).toContain('UI_AUDIT_PROPOSAL_ROLLED_BACK');
  });

  it('fails closed when mandatory audit log persistence fails on a valid transition', async () => {
    vi.spyOn(auditService, 'recordAudit').mockResolvedValue(null);
    const actor = {
      user_id: managerUser._id.toString(),
      username: managerUser.username,
      role: 'SOC_MANAGER',
      ip_address: '127.0.0.1',
    };
    await expect(approveProposal('prop-audit-fail-test', actor)).rejects.toThrow();
  });
});
