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
import { generateAccessToken } from '../utils/token.js';
import { runSeed } from '../scripts/seed.js';
import {
  normalizeIndicator,
  detectIndicatorType,
  isPrivateOrLoopbackIP,
  extractObservablesFromEvent,
  enrichEventWithThreatIntel,
  enrichAlertWithThreatIntel,
  parseCsvFeed,
  parseJsonFeed,
  parseStixFeed,
  importThreatFeedIndicators,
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

    it('should extract filename basename and lowercase it', () => {
      expect(normalizeIndicator('filename', 'C:\\Windows\\System32\\MimiKatz.EXE')).toBe('mimikatz.exe');
      expect(normalizeIndicator('filename', '/usr/bin/Netcat')).toBe('netcat');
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
});
