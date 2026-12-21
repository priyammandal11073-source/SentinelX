import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import fs from 'fs';
import os from 'os';
import path from 'path';

import { registerAllModels, AuditLog } from '../models/index.js';
import * as auditService from '../services/auditService.js';
import {
  withCrossProcessFileLock,
  executeTrackedRepairOperation,
  reconcilePendingAuditOperations,
  startAuditReconciliationWorker,
  stopAuditReconciliationWorker,
  getAuditReconciliationWorkerState,
  AuditActor,
} from '../services/uiAuditService.js';

let mongoServer: MongoMemoryServer;
let tmpReportsDir: string;

const testActor: AuditActor = {
  user_id: new mongoose.Types.ObjectId().toString(),
  username: 'ops_manager',
  role: 'SOC_MANAGER',
  ip_address: '10.0.0.5',
  user_agent: 'Vitest/1.0',
};

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  registerAllModels();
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
  tmpReportsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sx-phase21-'));
});

describe('Phase 2.1 — Cross-Process File Locking', () => {
  it('acquires and releases lock cleanly even when callback throws', async () => {
    const lockPath = path.join(tmpReportsDir, '.test.lock');

    await expect(
      withCrossProcessFileLock(lockPath, async () => {
        expect(fs.existsSync(lockPath)).toBe(true);
        throw new Error('simulated failure inside lock');
      })
    ).rejects.toThrow('simulated failure inside lock');

    expect(fs.existsSync(lockPath)).toBe(false);
  });

  it('times out when an active lock is held past timeoutMs', async () => {
    const lockPath = path.join(tmpReportsDir, '.active.lock');
    // Simulate an active lock owned by the current live process
    fs.writeFileSync(
      lockPath,
      JSON.stringify({ pid: process.pid, owner: 'other-owner', created_at_ms: Date.now() })
    );

    await expect(
      withCrossProcessFileLock(lockPath, async () => 'should-not-run', {
        timeoutMs: 150,
        staleMs: 60_000,
      })
    ).rejects.toThrow(/Timed out/i);

    // Must not delete the other live owner's lock
    expect(fs.existsSync(lockPath)).toBe(true);
    fs.unlinkSync(lockPath);
  });

  it('reclaims a stale lock left behind by an expired timestamp', async () => {
    const lockPath = path.join(tmpReportsDir, '.stale.lock');
    fs.writeFileSync(
      lockPath,
      JSON.stringify({ pid: process.pid, owner: 'crashed-owner', created_at_ms: Date.now() - 300_000 })
    );

    const result = await withCrossProcessFileLock(lockPath, async () => 'reclaimed', {
      timeoutMs: 500,
      staleMs: 1_000,
    });

    expect(result).toBe('reclaimed');
    expect(fs.existsSync(lockPath)).toBe(false);
  });

  it('serializes concurrent tasks cleanly without lost updates', async () => {
    const lockPath = path.join(tmpReportsDir, '.concurrent.lock');
    const counterPath = path.join(tmpReportsDir, 'counter.json');
    fs.writeFileSync(counterPath, JSON.stringify({ count: 0 }));

    await Promise.all(
      Array.from({ length: 6 }, () =>
        withCrossProcessFileLock(lockPath, async () => {
          const current = JSON.parse(fs.readFileSync(counterPath, 'utf8')).count;
          await new Promise((r) => setTimeout(r, 10));
          fs.writeFileSync(counterPath, JSON.stringify({ count: current + 1 }));
        })
      )
    );

    expect(JSON.parse(fs.readFileSync(counterPath, 'utf8')).count).toBe(6);
  });
});

describe('Phase 2.1 — Durable Audit Operation Tracking & Recovery', () => {
  it('completes happy path with one execution and one AuditLog entry', async () => {
    let execCount = 0;
    const res = await executeTrackedRepairOperation({
      id: 'prop-happy-1',
      action: 'UI_AUDIT_PROPOSAL_APPLIED',
      actor: testActor,
      cliArgs: [],
      operationId: 'op_happy_001',
      reportsDir: tmpReportsDir,
      executorFn: async () => {
        execCount++;
      },
    });

    expect(res.replayed).toBe(false);
    expect(res.executionOutcome).toBe('SUCCESS');
    expect(execCount).toBe(1);
    expect(await AuditLog.countDocuments({ 'metadata.operation_id': 'op_happy_001' })).toBe(1);

    // Duplicate retry with same operation_id must NOT re-execute or duplicate AuditLog
    const retry = await executeTrackedRepairOperation({
      id: 'prop-happy-1',
      action: 'UI_AUDIT_PROPOSAL_APPLIED',
      actor: testActor,
      cliArgs: [],
      operationId: 'op_happy_001',
      reportsDir: tmpReportsDir,
      executorFn: async () => {
        execCount++;
      },
    });

    expect(retry.replayed).toBe(true);
    expect(execCount).toBe(1);
    expect(await AuditLog.countDocuments({ 'metadata.operation_id': 'op_happy_001' })).toBe(1);
  });

  it('recovers missing SUCCESS AuditLog on retry without re-executing repair', async () => {
    let execCount = 0;
    const spy = vi.spyOn(auditService, 'recordAudit').mockResolvedValueOnce(null);

    await expect(
      executeTrackedRepairOperation({
        id: 'prop-recover-1',
        action: 'UI_AUDIT_PROPOSAL_APPLIED',
        actor: testActor,
        cliArgs: [],
        operationId: 'op_recover_001',
        reportsDir: tmpReportsDir,
        executorFn: async () => {
          execCount++;
        },
      })
    ).rejects.toMatchObject({ statusCode: 503, code: 'AUDIT_RECONCILIATION_PENDING' });

    expect(execCount).toBe(1);
    expect(await AuditLog.countDocuments({ 'metadata.operation_id': 'op_recover_001' })).toBe(0);

    // Now restore MongoDB AuditLog persistence and retry same operation_id
    spy.mockRestore();

    const retry = await executeTrackedRepairOperation({
      id: 'prop-recover-1',
      action: 'UI_AUDIT_PROPOSAL_APPLIED',
      actor: testActor,
      cliArgs: [],
      operationId: 'op_recover_001',
      reportsDir: tmpReportsDir,
      executorFn: async () => {
        execCount++;
      },
    });

    expect(retry.replayed).toBe(true);
    expect(retry.executionOutcome).toBe('SUCCESS');
    expect(execCount).toBe(1); // MUST NOT have executed repair a second time!
    const audit = await AuditLog.findOne({ 'metadata.operation_id': 'op_recover_001' });
    expect(audit?.status).toBe('SUCCESS');
    expect(audit?.actor?.username).toBe('ops_manager');
  });

  it('reconciles FAILED_AUDIT_PENDING records via reconcilePendingAuditOperations()', async () => {
    const spy = vi.spyOn(auditService, 'recordAudit').mockResolvedValueOnce(null);

    await expect(
      executeTrackedRepairOperation({
        id: 'prop-fail-rec-1',
        action: 'UI_AUDIT_PROPOSAL_ROLLED_BACK',
        actor: testActor,
        cliArgs: [],
        operationId: 'op_fail_rec_001',
        reportsDir: tmpReportsDir,
        executorFn: async () => {
          throw new Error('backup missing');
        },
      })
    ).rejects.toMatchObject({ statusCode: 400 });

    spy.mockRestore();

    const recon = await reconcilePendingAuditOperations(tmpReportsDir);
    expect(recon.checked).toBe(1);
    expect(recon.reconciled).toBe(1);
    expect(recon.still_pending).toBe(0);

    const audit = await AuditLog.findOne({ 'metadata.operation_id': 'op_fail_rec_001' });
    expect(audit?.status).toBe('FAILURE');
    expect(audit?.actor?.username).toBe('ops_manager');
  });

  it('blocks duplicate execution when an operation is still STARTED (uncertain outcome)', async () => {
    const journalPath = path.join(tmpReportsDir, '.ui-audit-operations.json');
    fs.writeFileSync(
      journalPath,
      JSON.stringify({
        op_uncertain_001: {
          operation_id: 'op_uncertain_001',
          proposal_id: 'prop-x',
          action: 'UI_AUDIT_PROPOSAL_APPLIED',
          actor: testActor,
          execution_outcome: null,
          status: 'STARTED',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      })
    );

    let execCount = 0;
    await expect(
      executeTrackedRepairOperation({
        id: 'prop-x',
        action: 'UI_AUDIT_PROPOSAL_APPLIED',
        actor: testActor,
        cliArgs: [],
        operationId: 'op_uncertain_001',
        reportsDir: tmpReportsDir,
        executorFn: async () => {
          execCount++;
        },
      })
    ).rejects.toMatchObject({ statusCode: 409, code: 'OPERATION_IN_PROGRESS' });

    expect(execCount).toBe(0);
  });
});

describe('Phase 2.1 — Automatic Audit Recovery Scheduler', () => {
  it('runs startup recovery, avoids duplicate reconciliation, and shuts down cleanly', async () => {
    const spy = vi.spyOn(auditService, 'recordAudit').mockResolvedValueOnce(null);

    await expect(
      executeTrackedRepairOperation({
        id: 'prop-worker-1',
        action: 'UI_AUDIT_PROPOSAL_APPROVED',
        actor: testActor,
        cliArgs: [],
        operationId: 'op_worker_001',
        reportsDir: tmpReportsDir,
        executorFn: async () => {},
      })
    ).rejects.toMatchObject({ statusCode: 503 });

    spy.mockRestore();

    startAuditReconciliationWorker(500, { reportsDir: tmpReportsDir, runImmediately: true });
    expect(getAuditReconciliationWorkerState().running).toBe(true);

    // Wait briefly for the immediate startup tick to finish reconciling
    await new Promise((r) => setTimeout(r, 150));

    expect(await AuditLog.countDocuments({ 'metadata.operation_id': 'op_worker_001' })).toBe(1);

    // Running reconciliation again must produce 0 pending and NO duplicate AuditLog
    const secondPass = await reconcilePendingAuditOperations(tmpReportsDir);
    expect(secondPass.checked).toBe(0);
    expect(await AuditLog.countDocuments({ 'metadata.operation_id': 'op_worker_001' })).toBe(1);

    stopAuditReconciliationWorker();
    expect(getAuditReconciliationWorkerState().running).toBe(false);
  });

  it('tracks failure backoff cleanly when MongoDB AuditLog is unavailable', async () => {
    const journalPath = path.join(tmpReportsDir, '.ui-audit-operations.json');
    fs.writeFileSync(
      journalPath,
      JSON.stringify({
        op_backoff_001: {
          operation_id: 'op_backoff_001',
          proposal_id: 'prop-b',
          action: 'UI_AUDIT_PROPOSAL_APPLIED',
          actor: testActor,
          execution_outcome: 'SUCCESS',
          status: 'SUCCEEDED_AUDIT_PENDING',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      })
    );

    vi.spyOn(auditService, 'recordAudit').mockResolvedValue(null);

    startAuditReconciliationWorker(200, { reportsDir: tmpReportsDir, runImmediately: true, maxBackoffMs: 5_000 });
    await new Promise((r) => setTimeout(r, 120));

    expect(getAuditReconciliationWorkerState().consecutive_failures).toBeGreaterThanOrEqual(1);
    stopAuditReconciliationWorker();
    expect(getAuditReconciliationWorkerState().running).toBe(false);
    expect(getAuditReconciliationWorkerState().consecutive_failures).toBe(0);
  });
});
