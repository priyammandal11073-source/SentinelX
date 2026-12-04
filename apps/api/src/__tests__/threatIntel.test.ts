import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { app } from '../index.js';
import { ThreatIndicator } from '../models/ThreatIndicator.js';
import { ThreatFeed } from '../models/ThreatFeed.js';
import { Alert } from '../models/Alert.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { AuditLog } from '../models/AuditLog.js';
import { ThreatIntelMatchLog } from '../models/ThreatIntelMatchLog.js';
import { generateAccessToken } from '../utils/token.js';
import { runSeed } from '../scripts/seed.js';
import {
  normalizeIndicator,
  detectIndicatorType,
  isPrivateOrLoopbackIP,
  canonicalizeIPv6,
  extractObservablesFromEvent,
  enrichEventWithThreatIntel,
  enrichAlertWithThreatIntel,
  parseCsvFeed,
  parseJsonFeed,
  parseStixFeed,
  importThreatFeedIndicators,
  syncExpiredIndicators,
  exportIndicators,
  bulkDeleteIndicators,
  bulkUpdateIndicatorsStatus,
} from '../services/threatIntelService.js';

let mongoServer: MongoMemoryServer;
let adminToken: string;
let analystToken: string;
let responderToken: string;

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

  // Create Security Analyst (read-only for IOCs)
  const analystRole = await Role.findOne({ name: 'SECURITY_ANALYST' });
  const analystUser = await User.create({
    username: 'analyst_alice',
    email: 'alice@sentinelx.local',
    password_hash: '$argon2id$v=19$m=65536,t=3,p=4$fake_hash_value',
    role_id: analystRole?._id,
    status: 'ACTIVE',
    profile: { first_name: 'Alice', last_name: 'Analyst' },
  });
  analystToken = generateAccessToken({
    sub: analystUser._id.toString(),
    username: analystUser.username,
    email: analystUser.email,
    role: 'SECURITY_ANALYST',
  });

  // Create Incident Responder
  const responderRole = await Role.findOne({ name: 'INCIDENT_RESPONDER' });
  const responderUser = await User.create({
    username: 'ir_bob',
    email: 'bob@sentinelx.local',
    password_hash: '$argon2id$v=19$m=65536,t=3,p=4$fake_hash_value',
    role_id: responderRole?._id,
    status: 'ACTIVE',
    profile: { first_name: 'Bob', last_name: 'Responder' },
  });
  responderToken = generateAccessToken({
    sub: responderUser._id.toString(),
    username: responderUser.username,
    email: responderUser.email,
    role: 'INCIDENT_RESPONDER',
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Threat Intelligence — Unit & Service Tests', () => {
  describe('Indicator Normalization & Type Detection', () => {
    it('should correctly normalize domain observables', () => {
      expect(normalizeIndicator('domain', 'https://Evil-C2.com/path?query=1')).toBe('evil-c2.com');
      expect(normalizeIndicator('domain', 'BAD-DOMAIN.ORG:8080')).toBe('bad-domain.org');
    });

    it('should correctly normalize hash observables', () => {
      const sha256 = 'A5B3E8F01234567890ABCDEF1234567890ABCDEF1234567890ABCDEF12345678';
      expect(normalizeIndicator('sha256', sha256)).toBe(sha256.toLowerCase());
      expect(normalizeIndicator('md5', 'D41D8CD98F00B204E9800998ECF8427E')).toBe('d41d8cd98f00b204e9800998ecf8427e');
    });

    it('should extract filename basename and lowercase it while preventing path traversal', () => {
      expect(normalizeIndicator('filename', 'C:\\Windows\\System32\\MimiKatz.EXE')).toBe('mimikatz.exe');
      expect(normalizeIndicator('filename', '/usr/bin/Netcat')).toBe('netcat');
      expect(normalizeIndicator('filename', '../../../../etc/shadow')).toBe('shadow');
      expect(normalizeIndicator('filename', '..\\..\\malicious_tool.bat')).toBe('malicious_tool.bat');
    });

    it('should correctly normalize and detect sha1, ipv6, and url indicators with canonicalization', () => {
      const sha1 = 'A9993E364706816ABA3E25717850C26C9CD0D89D';
      expect(normalizeIndicator('sha1', sha1)).toBe(sha1.toLowerCase());
      expect(detectIndicatorType(sha1)).toBe('sha1');

      // Canonical IPv6 per RFC 5952
      expect(canonicalizeIPv6('2001:0db8:85a3:0000:0000:8a2e:0370:7334')).toBe('2001:db8:85a3::8a2e:370:7334');
      expect(canonicalizeIPv6('[2001:db8::1]')).toBe('2001:db8::1');
      expect(canonicalizeIPv6('0:0:0:0:0:0:0:1')).toBe('::1');
      expect(canonicalizeIPv6('::1')).toBe('::1');
      expect(normalizeIndicator('ipv6', '[2001:0DB8::0001]')).toBe('2001:db8::1');
      expect(detectIndicatorType('2001:db8::1')).toBe('ipv6');

      expect(normalizeIndicator('url', 'HTTPS://Evil-C2.com/payload.exe')).toBe('https://Evil-C2.com/payload.exe');
      expect(detectIndicatorType('https://attacker.com/revshell.sh')).toBe('url');
    });

    it('should correctly identify private and loopback IPs', () => {
      expect(isPrivateOrLoopbackIP('127.0.0.1')).toBe(true);
      expect(isPrivateOrLoopbackIP('10.0.0.5')).toBe(true);
      expect(isPrivateOrLoopbackIP('192.168.1.100')).toBe(true);
      expect(isPrivateOrLoopbackIP('172.16.5.10')).toBe(true);
      expect(isPrivateOrLoopbackIP('169.254.1.1')).toBe(true);
      expect(isPrivateOrLoopbackIP('::1')).toBe(true);
      // External IP
      expect(isPrivateOrLoopbackIP('198.51.100.42')).toBe(false);
      expect(isPrivateOrLoopbackIP('203.0.113.1')).toBe(false);
    });

    it('should accurately detect indicator type heuristically', () => {
      expect(detectIndicatorType('198.51.100.42')).toBe('ipv4');
      expect(detectIndicatorType('evil-threat.com')).toBe('domain');
      expect(detectIndicatorType('https://c2.apt29.ru/beacon')).toBe('url');
      expect(detectIndicatorType('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')).toBe('sha256');
      expect(detectIndicatorType('malware.exe')).toBe('filename');
    });

    it('should extract observables from CES security events while skipping private IPs', () => {
      const mockEvent = {
        host: { ip: '192.168.1.50', hostname: 'DC01' },
        network: {
          source_ip: '10.0.0.1',
          destination_ip: '198.51.100.22',
          destination_domain: 'c2-beacon.attacker.net',
        },
        process: {
          name: 'cmd.exe',
          hash_sha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
        },
      };

      const extracted = extractObservablesFromEvent(mockEvent);
      const values = extracted.map((e) => e.normalizedValue);

      expect(values).toContain('198.51.100.22');
      expect(values).toContain('c2-beacon.attacker.net');
      expect(values).toContain('9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08');
      expect(values).toContain('cmd.exe');
      // Private IPs must be omitted
      expect(values).not.toContain('192.168.1.50');
      expect(values).not.toContain('10.0.0.1');
    });
  });

  describe('Threat Feed Parsers (Offline-First)', () => {
    it('should parse CSV feed data with headers', () => {
      const csv = `value,type,severity,classification,confidence\n198.51.100.99,ipv4,high,c2,90\nmalicious-domain.xyz,domain,critical,malware,95`;
      const parsed = parseCsvFeed(csv);
      expect(parsed).toHaveLength(2);
      expect(parsed[0].value).toBe('198.51.100.99');
      expect(parsed[0].type).toBe('ipv4');
      expect(parsed[0].severity).toBe('high');
      expect(parsed[1].normalizedValue).toBe('malicious-domain.xyz');
    });

    it('should parse JSON array threat feeds', () => {
      const json = [
        { value: '203.0.113.88', type: 'ipv4', severity: 'medium', tags: ['scanner'] },
        { value: 'trojan_payload.exe', type: 'filename', severity: 'critical' },
      ];
      const parsed = parseJsonFeed(json);
      expect(parsed).toHaveLength(2);
      expect(parsed[0].normalizedValue).toBe('203.0.113.88');
      expect(parsed[1].normalizedValue).toBe('trojan_payload.exe');
    });

    it('should parse STIX 2.1 bundles with indicator objects', () => {
      const stixBundle = {
        type: 'bundle',
        id: 'bundle--01234567-89ab-cdef-0123-456789abcdef',
        objects: [
          {
            type: 'indicator',
            id: 'indicator--1',
            pattern: "[ipv4-addr:value = '198.51.100.77']",
            labels: ['malicious-activity', 'critical'],
            confidence: 90,
          },
          {
            type: 'indicator',
            id: 'indicator--2',
            pattern: "[domain-name:value = 'apt29-dropzone.org']",
            labels: ['c2', 'high'],
            confidence: 85,
          },
        ],
      };

      const parsed = parseStixFeed(stixBundle);
      expect(parsed).toHaveLength(2);
      expect(parsed[0].type).toBe('ipv4');
      expect(parsed[0].value).toBe('198.51.100.77');
      expect(parsed[1].type).toBe('domain');
      expect(parsed[1].value).toBe('apt29-dropzone.org');

      // STIX IPv6 and SHA1
      const stixBundleAdvanced = {
        type: 'bundle',
        id: 'bundle--2',
        objects: [
          {
            type: 'indicator',
            id: 'indicator--3',
            pattern: "[ipv6-addr:value = '2001:db8::1']",
            labels: ['c2', 'high'],
          },
          {
            type: 'indicator',
            id: 'indicator--4',
            pattern: "[file:hashes.'SHA-1' = 'a9993e364706816aba3e25717850c26c9cd0d89d']",
            labels: ['malware'],
          },
        ],
      };
      const parsedAdv = parseStixFeed(stixBundleAdvanced);
      expect(parsedAdv).toHaveLength(2);
      expect(parsedAdv[0].type).toBe('ipv6');
      expect(parsedAdv[1].type).toBe('sha1');
    });

    it('should import threat feed and deduplicate by (type, normalizedValue)', async () => {
      const jsonPayload = [
        { value: '198.51.100.10', type: 'ipv4', severity: 'high', confidence: 80, tags: ['c2'] },
        { value: 'bad-actor.com', type: 'domain', severity: 'critical', confidence: 90, tags: ['phishing'] },
      ];

      const res = await importThreatFeedIndicators({
        feedName: 'Test-Threat-Feed',
        description: 'Unit test feed import',
        format: 'json',
        sourceType: 'local_paste',
        content: JSON.stringify(jsonPayload),
        importedBy: 'test_admin',
      });

      expect(res.stats.added).toBe(2);
      expect(res.feed.totalIndicators).toBe(2);
      expect(res.feed.importHistory).toHaveLength(1);

      // Re-importing same items should update, not duplicate
      const reimportRes = await importThreatFeedIndicators({
        feedName: 'Test-Threat-Feed',
        format: 'json',
        sourceType: 'local_paste',
        content: JSON.stringify(jsonPayload),
        importedBy: 'test_admin',
      });

      expect(reimportRes.stats.added).toBe(0);
      expect(reimportRes.stats.updated).toBe(2);
    });
  });

  describe('Event & Alert Threat Intel Enrichment', () => {
    it('should enrich security event when matching active IOC exists', async () => {
      // Seed an active IOC
      await ThreatIndicator.create({
        type: 'ipv4',
        value: '198.51.100.44',
        normalizedValue: '198.51.100.44',
        classification: 'c2',
        severity: 'critical',
        confidence: 95,
        status: 'active',
        source: 'APT-Report',
        tags: ['apt', 'c2'],
        createdBy: 'admin',
      });

      const event = {
        event_uuid: 'ev-test-enrichment-01',
        network: { destination_ip: '198.51.100.44' },
      };

      const matches = await enrichEventWithThreatIntel(event);
      expect(matches).toHaveLength(1);
      expect(matches[0].value).toBe('198.51.100.44');
      expect(matches[0].severity).toBe('critical');

      // Check that indicator matchCount was incremented
      const updatedIoc = await ThreatIndicator.findOne({ normalizedValue: '198.51.100.44' });
      expect(updatedIoc?.matchCount).toBeGreaterThanOrEqual(1);
    });

    it('should enrich alert when trigger_summary or evidence matches active IOC', async () => {
      const alert = new Alert({
        alert_id: 'alt_ti_test_01',
        rule_id: 'RULE_TI_01',
        title: 'Network Communication to Malicious C2',
        severity: 'HIGH',
        confidence: 85,
        status: 'NEW',
        trigger_summary: {
          hostname: 'SRV-01',
          source_ip: '198.51.100.44',
          details: 'Outbound beacon detected',
        },
        evidence: [],
        suppression_fingerprint: 'suppress_ti_test_01',
      });

      const matches = await enrichAlertWithThreatIntel(alert);
      expect(matches).toHaveLength(1);
      expect(alert.threat_intel_matches).toHaveLength(1);
      expect(alert.threat_intel_matches[0].value).toBe('198.51.100.44');
    });

    it('should NOT match expired or revoked indicators', async () => {
      await ThreatIndicator.create({
        type: 'domain',
        value: 'expired-malware.com',
        normalizedValue: 'expired-malware.com',
        classification: 'malware',
        severity: 'high',
        confidence: 80,
        status: 'expired',
        source: 'old-feed',
        createdBy: 'admin',
      });

      const event = {
        event_uuid: 'ev-test-expired-01',
        network: { destination_domain: 'expired-malware.com' },
      };

      const matches = await enrichEventWithThreatIntel(event);
      expect(matches).toHaveLength(0);
    });

    it('should prevent duplicate matches on re-enrichment and log to ThreatIntelMatchLog', async () => {
      const event = {
        event_uuid: 'ev-test-dedup-01',
        network: { destination_ip: '198.51.100.44' },
      };

      const firstMatches = await enrichEventWithThreatIntel(event);
      expect(firstMatches).toHaveLength(1);
      expect((event as any).threat_intel_matches).toHaveLength(1);

      // Re-running enrichment on same event
      const secondMatches = await enrichEventWithThreatIntel(event);
      expect(secondMatches).toHaveLength(1);
      expect((event as any).threat_intel_matches).toHaveLength(1); // Still exactly 1 match attached

      // Verify persistent match log in ThreatIntelMatchLog
      const log = await ThreatIntelMatchLog.findOne({ target_id: 'ev-test-dedup-01' });
      expect(log).not.toBeNull();
      expect(log?.indicator_value).toBe('198.51.100.44');
      expect(log?.target_type).toBe('event');
    });

    it('should transition expired indicators to expired status via syncExpiredIndicators', async () => {
      const past = new Date(Date.now() - 3600000); // 1 hour ago
      const expiredIoc = await ThreatIndicator.create({
        type: 'domain',
        value: 'auto-expired.com',
        normalizedValue: 'auto-expired.com',
        status: 'active',
        expiresAt: past,
        createdBy: 'admin',
      });

      const modifiedCount = await syncExpiredIndicators();
      expect(modifiedCount).toBeGreaterThanOrEqual(1);

      const refreshed = await ThreatIndicator.findById(expiredIoc._id);
      expect(refreshed?.status).toBe('expired');
    });
  });
});

describe('Threat Intelligence — REST APIs & RBAC', () => {
  let testIocId: string;

  it('GET /api/v1/threat-intel/overview should return aggregate summary statistics', async () => {
    const res = await request(app)
      .get('/api/v1/threat-intel/overview')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.activeIocs).toBeGreaterThanOrEqual(1);
    expect(res.body.data.byType).toBeDefined();
    expect(res.body.data.bySeverity).toBeDefined();
  });

  it('POST /api/v1/threat-intel/indicators should allow ADMIN to create manual IOC', async () => {
    const res = await request(app)
      .post('/api/v1/threat-intel/indicators')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        value: 'evil-phish.net',
        type: 'domain',
        classification: 'phishing',
        severity: 'high',
        confidence: 88,
        tags: ['credential-harvesting'],
        notes: 'Observed in spearphishing email campaign',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.normalizedValue).toBe('evil-phish.net');
    testIocId = res.body.data._id;
  });

  it('RBAC: should deny SECURITY_ANALYST from creating indicators (insufficient permissions)', async () => {
    const res = await request(app)
      .post('/api/v1/threat-intel/indicators')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        value: 'unauthorized-ioc.org',
        type: 'domain',
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN_INSUFFICIENT_ROLE');
  });

  it('GET /api/v1/threat-intel/indicators/lookup should perform instant lookup', async () => {
    const res = await request(app)
      .get('/api/v1/threat-intel/indicators/lookup?value=evil-phish.net')
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.matched).toBe(true);
    expect(res.body.data.indicator.normalizedValue).toBe('evil-phish.net');
  });

  it('GET /api/v1/threat-intel/indicators should list indicators with pagination and search', async () => {
    const res = await request(app)
      .get('/api/v1/threat-intel/indicators?search=phish&page=1&limit=10')
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.indicators).toBeInstanceOf(Array);
    expect(res.body.data.indicators.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data.pagination.total).toBeGreaterThanOrEqual(1);
  });

  it('GET /api/v1/threat-intel/indicators/:id should retrieve details and correlated alerts', async () => {
    const res = await request(app)
      .get(`/api/v1/threat-intel/indicators/${testIocId}`)
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.indicator._id).toBe(testIocId);
    expect(res.body.data.relatedAlerts).toBeInstanceOf(Array);
  });

  it('PATCH /api/v1/threat-intel/indicators/:id should allow INCIDENT_RESPONDER to update status and confidence', async () => {
    const res = await request(app)
      .patch(`/api/v1/threat-intel/indicators/${testIocId}`)
      .set('Authorization', `Bearer ${responderToken}`)
      .send({
        severity: 'critical',
        confidence: 99,
        tags: ['verified', 'apt'],
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.severity).toBe('critical');
    expect(res.body.data.confidence).toBe(99);
  });

  it('POST /api/v1/threat-intel/indicators/:id/notes should append analyst notes', async () => {
    const res = await request(app)
      .post(`/api/v1/threat-intel/indicators/${testIocId}/notes`)
      .set('Authorization', `Bearer ${responderToken}`)
      .send({
        content: 'Confirmed active beaconing on honeypot sensors',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.notes.length).toBeGreaterThanOrEqual(2);
  });

  it('POST /api/v1/threat-intel/feeds/import should bulk import threat feed via API', async () => {
    const csvData = `value,type,severity,classification\n198.51.100.123,ipv4,high,c2\nmalicious-payload.sh,filename,critical,malware`;

    const res = await request(app)
      .post('/api/v1/threat-intel/feeds/import')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        feedName: 'API-Bulk-Feed',
        format: 'csv',
        sourceType: 'local_paste',
        content: csvData,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.stats.added).toBe(2);
  });

  it('DELETE /api/v1/threat-intel/indicators/:id should allow ADMIN to remove IOC and record audit', async () => {
    const res = await request(app)
      .delete(`/api/v1/threat-intel/indicators/${testIocId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    // Verify audit log
    const audit = await AuditLog.findOne({
      action: 'THREAT_INTEL_IOC_DELETED',
      'target_resource.resource_id': testIocId,
    });
    expect(audit).not.toBeNull();
  });

  it('GET /api/v1/threat-intel/indicators/export should export indicators in CSV format', async () => {
    const res = await request(app)
      .get('/api/v1/threat-intel/indicators/export?format=csv')
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('attachment');
    expect(res.text).toContain('id,type,value,normalizedValue');
  });

  it('GET /api/v1/threat-intel/indicators/export should export indicators in JSON format', async () => {
    const res = await request(app)
      .get('/api/v1/threat-intel/indicators/export?format=json')
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/json');
    const parsed = JSON.parse(res.text);
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed.length).toBeGreaterThanOrEqual(1);
  });

  it('PATCH /api/v1/threat-intel/indicators/bulk-status should allow updating multiple IOC statuses', async () => {
    const iocA = await ThreatIndicator.create({
      type: 'ipv4',
      value: '203.0.113.10',
      normalizedValue: '203.0.113.10',
      status: 'active',
      createdBy: 'admin',
    });
    const iocB = await ThreatIndicator.create({
      type: 'ipv4',
      value: '203.0.113.11',
      normalizedValue: '203.0.113.11',
      status: 'active',
      createdBy: 'admin',
    });

    const res = await request(app)
      .patch('/api/v1/threat-intel/indicators/bulk-status')
      .set('Authorization', `Bearer ${responderToken}`)
      .send({
        ids: [iocA._id.toString(), iocB._id.toString()],
        status: 'false_positive',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.modifiedCount).toBe(2);

    const checkA = await ThreatIndicator.findById(iocA._id);
    expect(checkA?.status).toBe('false_positive');
  });

  it('POST /api/v1/threat-intel/indicators/bulk-delete should enforce RBAC and delete multiple IOCs', async () => {
    const iocToDelete = await ThreatIndicator.create({
      type: 'domain',
      value: 'bulk-delete-test.net',
      normalizedValue: 'bulk-delete-test.net',
      status: 'active',
      createdBy: 'admin',
    });

    // Security analyst should be denied (lacks DELETE permission)
    const denyRes = await request(app)
      .post('/api/v1/threat-intel/indicators/bulk-delete')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ ids: [iocToDelete._id.toString()] });

    expect(denyRes.status).toBe(403);

    // Admin should succeed
    const okRes = await request(app)
      .post('/api/v1/threat-intel/indicators/bulk-delete')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ids: [iocToDelete._id.toString()] });

    expect(okRes.status).toBe(200);
    expect(okRes.body.success).toBe(true);
    expect(okRes.body.data.deletedCount).toBe(1);

    const check = await ThreatIndicator.findById(iocToDelete._id);
    expect(check).toBeNull();
  });

  it('GET /api/v1/threat-intel/enrichments should list persistent match history logs', async () => {
    const res = await request(app)
      .get('/api/v1/threat-intel/enrichments?page=1&limit=10')
      .set('Authorization', `Bearer ${analystToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.matches)).toBe(true);
    expect(res.body.data.pagination).toBeDefined();
  });
});
