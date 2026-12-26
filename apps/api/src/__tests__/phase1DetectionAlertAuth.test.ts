import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

import { registerAllModels, Alert, AuditLog, ThreatIndicator } from '../models/index.js';
import { alertRouter } from '../routes/alerts.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { env } from '../config/env.js';
import { timingSafeEqualStrings } from '../utils/crypto.js';
import * as socketService from '../services/socketService.js';

let mongoServer: MongoMemoryServer;
let app: express.Express;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  registerAllModels();
  await Alert.init();

  app = express();
  app.use(express.json());
  app.use('/api/v1/alerts', alertRouter);
  app.use(errorHandler);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  vi.restoreAllMocks();
  await Alert.deleteMany({});
  await AuditLog.deleteMany({});
  await ThreatIndicator.deleteMany({});
});

describe('Phase 1 — timingSafeEqualStrings', () => {
  it('compares matching and non-matching strings safely', () => {
    expect(timingSafeEqualStrings('secret_abc_123', 'secret_abc_123')).toBe(true);
    expect(timingSafeEqualStrings('secret_abc_123', 'secret_abc_124')).toBe(false);
    expect(timingSafeEqualStrings('short', 'much_longer_secret')).toBe(false);
    expect(timingSafeEqualStrings('', '')).toBe(false);
    expect(timingSafeEqualStrings('', 'nonempty')).toBe(false);
  });
});

describe('Phase 1 — Internal Service Authentication (fail closed)', () => {
  it('rejects missing, empty, and invalid X-Internal-Service-Key even in development mode', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    try {
      const missingRes = await request(app)
        .post('/api/v1/alerts/internal')
        .send({ alert_id: 'alt_unauth_1', rule_id: 'R1', title: 'Test', suppression_fingerprint: 'fp_1', trigger_summary: { hostname: 'H1', details: 'D' } });
      expect(missingRes.status).toBe(401);

      const emptyRes = await request(app)
        .post('/api/v1/alerts/internal')
        .set('X-Internal-Service-Key', '')
        .send({ alert_id: 'alt_unauth_2', rule_id: 'R1', title: 'Test', suppression_fingerprint: 'fp_2', trigger_summary: { hostname: 'H1', details: 'D' } });
      expect(emptyRes.status).toBe(401);

      const invalidRes = await request(app)
        .post('/api/v1/alerts/internal')
        .set('X-Internal-Service-Key', 'wrong_secret_key')
        .send({ alert_id: 'alt_unauth_3', rule_id: 'R1', title: 'Test', suppression_fingerprint: 'fp_3', trigger_summary: { hostname: 'H1', details: 'D' } });
      expect(invalidRes.status).toBe(401);
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
    }
  });
});

describe('Phase 1 — Alert Idempotency & Downstream Processing', () => {
  const basePayload = {
    alert_id: 'alt_phase1_001',
    rule_id: 'WIN-POWERSHELL-ENCODED-002',
    title: 'Suspicious Encoded PowerShell',
    severity: 'HIGH',
    trigger_summary: {
      hostname: 'WS-FIN-01',
      source_ip: '203.0.113.55',
      user_name: 'alice',
      details: 'Encoded PowerShell command detected',
    },
    mitre_mappings: [{ tactic: 'Execution', technique_id: 'T1059.001' }],
    suppression_fingerprint: 'fp_phase1_001',
  };

  it('persists new alert once, enriches TI, writes one audit log, and broadcasts once', async () => {
    const broadcastSpy = vi.spyOn(socketService, 'broadcastNewAlert').mockImplementation(() => {});

    await ThreatIndicator.create({
      type: 'ipv4',
      value: '203.0.113.55',
      normalizedValue: '203.0.113.55',
      classification: 'c2',
      severity: 'high',
      confidence: 90,
      source: 'local-feed',
      status: 'active',
    });

    const first = await request(app)
      .post('/api/v1/alerts/internal')
      .set('X-Internal-Service-Key', env.INTERNAL_SERVICE_KEY)
      .send(basePayload);

    expect(first.status).toBe(201);
    expect(first.body.deduplicated).toBe(false);
    expect(broadcastSpy).toHaveBeenCalledTimes(1);

    const stored = await Alert.findOne({ alert_id: 'alt_phase1_001' });
    expect(stored).not.toBeNull();
    expect(stored?.processing_state?.ti_enriched).toBe(true);
    expect(stored?.processing_state?.audit_logged).toBe(true);
    expect(stored?.processing_state?.broadcast_sent).toBe(true);
    expect((stored?.threat_intel_matches || []).length).toBeGreaterThanOrEqual(1);

    const auditsAfterFirst = await AuditLog.countDocuments({
      action: 'ALERT_CREATED',
      'target_resource.resource_id': 'alt_phase1_001',
    });
    expect(auditsAfterFirst).toBe(1);

    // Retry identical alert_id -> no duplicate alert, no duplicate audit, no duplicate broadcast
    const retry = await request(app)
      .post('/api/v1/alerts/internal')
      .set('X-Internal-Service-Key', env.INTERNAL_SERVICE_KEY)
      .send(basePayload);

    expect(retry.status).toBe(201);
    expect(retry.body.deduplicated).toBe(true);
    expect(await Alert.countDocuments({ alert_id: 'alt_phase1_001' })).toBe(1);
    expect(broadcastSpy).toHaveBeenCalledTimes(1);
    expect(
      await AuditLog.countDocuments({
        action: 'ALERT_CREATED',
        'target_resource.resource_id': 'alt_phase1_001',
      })
    ).toBe(1);
  });

  it('completes missing downstream processing for fallback-persisted alert without duplicating on retry', async () => {
    const broadcastSpy = vi.spyOn(socketService, 'broadcastNewAlert').mockImplementation(() => {});

    // Simulate alert inserted directly into MongoDB by Python fallback (no processing_state flags)
    await Alert.collection.insertOne({
      alert_id: 'alt_fallback_001',
      rule_id: 'WIN-BRUTE-FORCE-001',
      title: 'Fallback Inserted Alert',
      severity: 'HIGH',
      confidence: 85,
      status: 'NEW',
      trigger_summary: {
        hostname: 'DC-01',
        details: 'Inserted while API was temporarily unreachable',
      },
      trigger_event_ids: [],
      evidence: [],
      mitre_mappings: [],
      threat_intel_matches: [],
      triage_history: [],
      suppression_fingerprint: 'fp_fallback_001',
      created_at: new Date(),
      updated_at: new Date(),
    });

    const firstWebhook = await request(app)
      .post('/api/v1/alerts/internal')
      .set('X-Internal-Service-Key', env.INTERNAL_SERVICE_KEY)
      .send({
        alert_id: 'alt_fallback_001',
        rule_id: 'WIN-BRUTE-FORCE-001',
        title: 'Fallback Inserted Alert',
        severity: 'HIGH',
        trigger_summary: { hostname: 'DC-01', details: 'Inserted while API was temporarily unreachable' },
        suppression_fingerprint: 'fp_fallback_001',
      });

    expect(firstWebhook.status).toBe(201);
    expect(firstWebhook.body.deduplicated).toBe(true);
    expect(broadcastSpy).toHaveBeenCalledTimes(1);
    expect(
      await AuditLog.countDocuments({
        action: 'ALERT_CREATED',
        'target_resource.resource_id': 'alt_fallback_001',
      })
    ).toBe(1);

    // Subsequent retry must NOT re-emit or re-audit
    const secondWebhook = await request(app)
      .post('/api/v1/alerts/internal')
      .set('X-Internal-Service-Key', env.INTERNAL_SERVICE_KEY)
      .send({
        alert_id: 'alt_fallback_001',
        rule_id: 'WIN-BRUTE-FORCE-001',
        title: 'Fallback Inserted Alert',
        severity: 'HIGH',
        trigger_summary: { hostname: 'DC-01', details: 'Retry' },
        suppression_fingerprint: 'fp_fallback_001',
      });

    expect(secondWebhook.status).toBe(201);
    expect(broadcastSpy).toHaveBeenCalledTimes(1);
    expect(
      await AuditLog.countDocuments({
        action: 'ALERT_CREATED',
        'target_resource.resource_id': 'alt_fallback_001',
      })
    ).toBe(1);
  });

  it('handles concurrent submissions of same alert_id without duplicates', async () => {
    const broadcastSpy = vi.spyOn(socketService, 'broadcastNewAlert').mockImplementation(() => {});

    const payload = {
      ...basePayload,
      alert_id: 'alt_concurrent_001',
      suppression_fingerprint: 'fp_concurrent_001',
    };

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post('/api/v1/alerts/internal')
          .set('X-Internal-Service-Key', env.INTERNAL_SERVICE_KEY)
          .send(payload)
      )
    );

    expect(responses.every((r) => r.status === 201)).toBe(true);
    expect(await Alert.countDocuments({ alert_id: 'alt_concurrent_001' })).toBe(1);
    expect(broadcastSpy).toHaveBeenCalledTimes(1);
    expect(
      await AuditLog.countDocuments({
        action: 'ALERT_CREATED',
        'target_resource.resource_id': 'alt_concurrent_001',
      })
    ).toBe(1);
  });
});
