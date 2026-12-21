import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

import { registerAllModels, ThreatIndicator, ThreatIntelMatchLog } from '../models/index.js';
import { enrichEventsBatchWithThreatIntel } from '../services/threatIntelService.js';
import { isAllowedCorsOrigin } from '../utils/cors.js';

let mongoServer: MongoMemoryServer;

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
  await ThreatIndicator.deleteMany({});
  await ThreatIntelMatchLog.deleteMany({});
});

describe('Phase 3 — Bulk Threat Intelligence Enrichment', () => {
  it('deduplicates observables across a large batch and issues bounded queries', async () => {
    const activeIp = await ThreatIndicator.create({
      type: 'ipv4',
      value: '198.51.100.42',
      normalizedValue: '198.51.100.42',
      classification: 'c2',
      severity: 'high',
      confidence: 95,
      source: 'local-feed',
      status: 'active',
      matchCount: 0,
    });

    await ThreatIndicator.create({
      type: 'domain',
      value: 'expired-c2.example',
      normalizedValue: 'expired-c2.example',
      classification: 'malware',
      severity: 'high',
      confidence: 80,
      source: 'local-feed',
      status: 'active',
      expiresAt: new Date(Date.now() - 60_000), // expired
    });

    const events = Array.from({ length: 50 }, (_, i) => ({
      event_uuid: `ev_bulk_${i}`,
      host: { hostname: `WS-${i}`, ip: '10.0.0.10' },
      network: {
        source_ip: i % 2 === 0 ? '198.51.100.42' : '192.0.2.99',
        destination_domain: 'expired-c2.example',
      },
      threat_intel_matches: [],
    }));

    const findSpy = vi.spyOn(ThreatIndicator, 'find');
    const result = await enrichEventsBatchWithThreatIntel(events);

    // Must execute ONLY 1 chunked ThreatIndicator.find() query for all 50 events!
    expect(findSpy).toHaveBeenCalledTimes(1);
    expect(result.queryCount).toBe(1);
    expect(result.totalMatches).toBe(25); // 25 even-indexed events matched active IP

    const updatedIndicator = await ThreatIndicator.findById(activeIp._id);
    expect(updatedIndicator?.matchCount).toBe(25);

    const logCount = await ThreatIntelMatchLog.countDocuments({ indicator_id: activeIp._id });
    expect(logCount).toBe(25);

    // Expired indicator must NOT match
    expect(events[0].threat_intel_matches.length).toBe(1);
    expect(events[1].threat_intel_matches.length).toBe(0);
  });

  it('handles empty batches cleanly without querying MongoDB', async () => {
    const findSpy = vi.spyOn(ThreatIndicator, 'find');
    const res = await enrichEventsBatchWithThreatIntel([]);
    expect(res).toEqual({ totalMatches: 0, queryCount: 0 });
    expect(findSpy).not.toHaveBeenCalled();
  });
});

describe('Phase 3 — Unified Express & Socket.IO CORS Policy', () => {
  it('allows explicitly configured origins and rejects unknown or wildcard origins', () => {
    const opts = { allowedOrigins: 'https://soc.sentinelx.local,https://admin.sentinelx.local', nodeEnv: 'production' };

    expect(isAllowedCorsOrigin(undefined, opts)).toBe(true); // non-browser agents
    expect(isAllowedCorsOrigin('https://soc.sentinelx.local', opts)).toBe(true);
    expect(isAllowedCorsOrigin('https://evil.example.com', opts)).toBe(false);
    expect(isAllowedCorsOrigin('*', { allowedOrigins: '*', nodeEnv: 'production' })).toBe(false);
    // Dev LAN/localhost must NOT be permitted in production!
    expect(isAllowedCorsOrigin('http://localhost:5173', opts)).toBe(false);
    expect(isAllowedCorsOrigin('http://192.168.1.50:5173', opts)).toBe(false);
  });

  it('allows localhost and RFC1918 LAN origins only in development mode', () => {
    const opts = { allowedOrigins: 'http://localhost:5173', nodeEnv: 'development' };

    expect(isAllowedCorsOrigin('http://localhost:5173', opts)).toBe(true);
    expect(isAllowedCorsOrigin('http://127.0.0.1:3000', opts)).toBe(true);
    expect(isAllowedCorsOrigin('http://192.168.1.42:5173', opts)).toBe(true);
    expect(isAllowedCorsOrigin('http://10.0.0.5:5173', opts)).toBe(true);
    expect(isAllowedCorsOrigin('http://172.16.0.12:5173', opts)).toBe(true);
    expect(isAllowedCorsOrigin('https://attacker.example.com', opts)).toBe(false);
  });
});

describe('Phase 3 — Opt-In ngrok Development Script', () => {
  it('does not start ngrok in default dev script and exposes opt-in dev:tunnel', () => {
    const rootPkgPath = path.resolve(process.cwd(), '..', '..', 'package.json');
    const pkg = JSON.parse(fs.readFileSync(rootPkgPath, 'utf8'));

    expect(pkg.scripts.dev).not.toMatch(/ngrok/i);
    expect(pkg.scripts['dev:tunnel']).toMatch(/ngrok/i);
  });
});
