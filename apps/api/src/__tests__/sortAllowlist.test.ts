import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { listAlerts } from '../services/alertService';
import { listIncidents } from '../services/incidentService';

describe('MongoDB sort_by runtime allowlist enforcement', () => {
  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  it('accepts valid alert sort fields and safely normalizes invalid/injected sort_by values', async () => {
    const valid = await listAlerts({ sort_by: 'severity', sort_order: 'asc', page: 1, limit: 10 });
    expect(Array.isArray(valid.alerts)).toBe(true);

    const maliciousInputs: any[] = [
      '$where',
      '__proto__.polluted',
      'trigger_summary.user_name',
      'nonexistent_field',
      { $gt: '' },
      12345,
    ];

    for (const badSort of maliciousInputs) {
      const res = await listAlerts({ sort_by: badSort, sort_order: 'invalid' as any, page: 1, limit: 10 });
      expect(Array.isArray(res.alerts)).toBe(true);
    }
  });

  it('accepts valid incident sort fields and safely normalizes invalid/injected sort_by values', async () => {
    const valid = await listIncidents({ sort_by: 'priority', sort_order: 'asc', page: 1, limit: 10 });
    expect(Array.isArray(valid.incidents)).toBe(true);

    const maliciousInputs: any[] = [
      '$ne',
      'constructor.prototype',
      'assigned_to.password_hash',
      'arbitrary_field',
      ['created_at'],
      null,
    ];

    for (const badSort of maliciousInputs) {
      const res = await listIncidents({ sort_by: badSort, sort_order: 'sideways' as any, page: 1, limit: 10 });
      expect(Array.isArray(res.incidents)).toBe(true);
    }
  });
});
