import path from 'path';
import { Types } from 'mongoose';
import {
  ThreatIndicator,
  IThreatIndicator,
  IndicatorType,
  IndicatorClassification,
  IndicatorSeverity,
  IndicatorStatus,
  IThreatIntelMatch,
} from '../models/ThreatIndicator.js';
import { ThreatFeed, IThreatFeed, FeedFormat } from '../models/ThreatFeed.js';
import { ThreatIntelMatchLog, IThreatIntelMatchLog } from '../models/ThreatIntelMatchLog.js';
import { Alert } from '../models/Alert.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import { getSocketServer } from './socketService.js';
import { sanitizeCsvCell } from './csvGenerator.js';
import { ApiError } from '../utils/errors.js';
import { createSafeRegExp } from '../utils/regex.js';

const ALLOWED_INDICATOR_TYPES = new Set<IndicatorType>([
  'ipv4',
  'ipv6',
  'domain',
  'url',
  'md5',
  'sha1',
  'sha256',
  'filename',
]);

const ALLOWED_INDICATOR_SEVERITIES = new Set<IndicatorSeverity>([
  'critical',
  'high',
  'medium',
  'low',
  'info',
]);

const ALLOWED_INDICATOR_CLASSIFICATIONS = new Set<IndicatorClassification>([
  'malware',
  'c2',
  'phishing',
  'scanner',
  'ransomware',
  'suspicious',
  'other',
]);

const MAX_FEED_IMPORT_ITEMS = 5_000;
const MAX_EXPORT_INDICATORS = 10_000;

/**
 * Canonicalizes an IPv6 address per RFC 5952:
 * - Strips outer brackets
 * - Lowercases hexadecimal digits
 * - Removes leading zeros in 16-bit fields
 * - Compresses the longest run of >= 2 consecutive 16-bit zero fields into '::'
 */
export function canonicalizeIPv6(ip: string): string {
  if (!ip || typeof ip !== 'string') return '';
  const clean = ip.trim().replace(/^\[|\]$/g, '').toLowerCase();
  if (!clean.includes(':') || !/^[0-9a-f:]+$/.test(clean)) return '';

  const parts = clean.split('::');
  if (parts.length > 2) return ''; // Invalid multiple '::'

  let hextets: string[];
  if (parts.length === 2) {
    const left = parts[0] ? parts[0].split(':') : [];
    const right = parts[1] ? parts[1].split(':') : [];
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return '';
    const middle = new Array(missing).fill('0');
    hextets = [...left, ...middle, ...right];
  } else {
    hextets = clean.split(':');
  }

  if (hextets.length !== 8) return '';
  for (const h of hextets) {
    if (!/^[0-9a-f]{1,4}$/.test(h)) return '';
  }

  // Parse each hextet to eliminate leading zeros
  const numbers = hextets.map((h) => parseInt(h, 16));
  const normalizedHextets = numbers.map((n) => n.toString(16));

  // Find longest run of consecutive 0s (must be >= 2 per RFC 5952)
  let bestStart = -1;
  let bestLen = 0;
  let curStart = -1;
  let curLen = 0;

  for (let i = 0; i < 8; i++) {
    if (normalizedHextets[i] === '0') {
      if (curStart === -1) curStart = i;
      curLen++;
      if (curLen > bestLen) {
        bestStart = curStart;
        bestLen = curLen;
      }
    } else {
      curStart = -1;
      curLen = 0;
    }
  }

  if (bestLen >= 2) {
    const leftPart = normalizedHextets.slice(0, bestStart).join(':');
    const rightPart = normalizedHextets.slice(bestStart + bestLen).join(':');
    return `${leftPart}::${rightPart}`;
  }

  return normalizedHextets.join(':');
}

/**
 * Checks if an IPv4 or IPv6 address is in a private, loopback, or link-local range.
 */
export function isPrivateOrLoopbackIP(ip: string): boolean {
  if (!ip) return true;
  const trimmed = ip.trim();

  // IPv6 loopback & private ranges
  const canonicalIpv6 = canonicalizeIPv6(trimmed);
  if (canonicalIpv6 === '::1' || canonicalIpv6 === '::' || trimmed === '::1' || trimmed === '0:0:0:0:0:0:0:1') return true;
  if (/^fe80:/i.test(canonicalIpv6) || /^fe80:/i.test(trimmed)) return true; // Link-local
  if (/^fc00:|^fd00:/i.test(canonicalIpv6) || /^fc00:|^fd00:/i.test(trimmed)) return true; // Unique local

  // IPv4 checks
  const ipv4Match = trimmed.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!ipv4Match) return false;

  const octets = ipv4Match.slice(1, 5).map(Number);
  if (octets.some((o) => o < 0 || o > 255)) return false;

  // 127.0.0.0/8 (Loopback)
  if (octets[0] === 127) return true;
  // 10.0.0.0/8 (Private RFC1918)
  if (octets[0] === 10) return true;
  // 172.16.0.0/12 (Private RFC1918: 172.16.x.x - 172.31.x.x)
  if (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) return true;
  // 192.168.0.0/16 (Private RFC1918)
  if (octets[0] === 192 && octets[1] === 168) return true;
  // 169.254.0.0/16 (Link-local / APIPA)
  if (octets[0] === 169 && octets[1] === 254) return true;
  // 0.0.0.0 or 255.255.255.255
  if (octets[0] === 0 || (octets[0] === 255 && octets[1] === 255)) return true;

  return false;
}

/**
 * Normalizes an indicator value according to its observable type.
 */
export function normalizeIndicator(type: IndicatorType, value: string): string {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';

  switch (type) {
    case 'ipv4': {
      const parts = trimmed.split('.');
      if (parts.length !== 4) return '';
      for (const p of parts) {
        if (!/^\d{1,3}$/.test(p)) return '';
        const n = Number(p);
        if (n < 0 || n > 255) return '';
      }
      return parts.map(Number).join('.');
    }
    case 'ipv6': {
      const canonical = canonicalizeIPv6(trimmed);
      return canonical || trimmed.toLowerCase().replace(/^\[|\]$/g, '');
    }
    case 'domain': {
      let d = trimmed.toLowerCase();
      // Remove protocol if prepended
      d = d.replace(/^https?:\/\//i, '');
      // Strip path, query, port
      d = d.split('/')[0].split(':')[0].trim();
      d = d.replace(/\.+$/, '');
      return d;
    }
    case 'url': {
      let u = trimmed;
      // Ensure lowercase scheme
      if (/^https?:\/\//i.test(u)) {
        const parts = u.split('://');
        u = `${parts[0].toLowerCase()}://${parts.slice(1).join('://')}`;
      }
      return u;
    }
    case 'md5': {
      const lower = trimmed.toLowerCase();
      return /^[a-f0-9]{32}$/.test(lower) ? lower : '';
    }
    case 'sha1': {
      const lower = trimmed.toLowerCase();
      return /^[a-f0-9]{40}$/.test(lower) ? lower : '';
    }
    case 'sha256': {
      const lower = trimmed.toLowerCase();
      return /^[a-f0-9]{64}$/.test(lower) ? lower : '';
    }
    case 'filename': {
      // Extract basename and lowercase, safe from traversal attacks
      const normalizedPath = trimmed.replace(/\\/g, '/');
      const base = path.posix.basename(normalizedPath);
      return base.toLowerCase();
    }
    default:
      return trimmed.toLowerCase();
  }
}

/**
 * Heuristically infers the IOC type from a raw string value.
 */
export function detectIndicatorType(val: string): IndicatorType | null {
  if (!val) return null;
  const str = val.trim();

  // Hash checks
  if (/^[a-fA-F0-9]{64}$/.test(str)) return 'sha256';
  if (/^[a-fA-F0-9]{40}$/.test(str)) return 'sha1';
  if (/^[a-fA-F0-9]{32}$/.test(str)) return 'md5';

  // IPv4 check
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(str)) {
    const octets = str.split('.').map(Number);
    if (octets.every((o) => o >= 0 && o <= 255)) return 'ipv4';
  }

  // IPv6 check
  if (str.includes(':') && /^[a-fA-F0-9:]+$/.test(str) && str.length >= 3) return 'ipv6';

  // URL check
  if (/^https?:\/\//i.test(str)) return 'url';

  // Filename check (has common executable/script/library extension)
  if (/\.(exe|dll|sys|bat|cmd|ps1|vbs|sh|elf|bin|scr|js|jar|py)$/i.test(str)) {
    return 'filename';
  }

  // Domain check
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(str) && !str.includes('/') && !str.includes(' ')) {
    return 'domain';
  }

  return null;
}

/**
 * Extracts candidate observables from a normalized CES security event.
 */
export function extractObservablesFromEvent(event: any): {
  type: IndicatorType;
  value: string;
  normalizedValue: string;
}[] {
  const observables: { type: IndicatorType; value: string; normalizedValue: string }[] = [];
  const seen = new Set<string>();

  const add = (type: IndicatorType, value?: string | null) => {
    if (!value || typeof value !== 'string') return;
    const clean = value.trim();
    if (!clean) return;

    if ((type === 'ipv4' || type === 'ipv6') && isPrivateOrLoopbackIP(clean)) {
      return; // Skip private/loopback addresses from threat intel matches
    }

    const normalized = normalizeIndicator(type, clean);
    if (!normalized) return;

    const key = `${type}:${normalized}`;
    if (!seen.has(key)) {
      seen.add(key);
      observables.push({ type, value: clean, normalizedValue: normalized });
    }
  };

  const addIp = (val?: string | null) => {
    if (!val || typeof val !== 'string') return;
    const clean = val.trim();
    if (!clean) return;
    const detected = detectIndicatorType(clean);
    if (detected === 'ipv4' || detected === 'ipv6') {
      add(detected, clean);
    }
  };

  // Host IPs
  if (event.host?.ip) addIp(event.host.ip);

  // Network observables
  if (event.network?.source_ip) addIp(event.network.source_ip);
  if (event.network?.destination_ip) addIp(event.network.destination_ip);
  if (event.network?.destination_domain) add('domain', event.network.destination_domain);
  if (event.network?.url) add('url', event.network.url);

  // Process observables
  if (event.process?.hash_sha256) add('sha256', event.process.hash_sha256);
  if (event.process?.hash_sha1) add('sha1', event.process.hash_sha1);
  if (event.process?.hash_md5) add('md5', event.process.hash_md5);
  if (event.process?.name) add('filename', event.process.name);

  // File observables
  if (event.file?.name) add('filename', event.file.name);
  if (event.file?.hash_sha256) add('sha256', event.file.hash_sha256);
  if (event.file?.hash_md5) add('md5', event.file.hash_md5);

  // Deep inspect source_data / raw for potential observables
  const inspectObject = (obj: any) => {
    if (!obj || typeof obj !== 'object') return;
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === 'string') {
        const lowerKey = k.toLowerCase();
        if (lowerKey.includes('ip')) {
          addIp(v);
        } else if (lowerKey.includes('hash') || lowerKey.includes('sha256')) {
          if (v.length === 64) add('sha256', v);
          if (v.length === 40) add('sha1', v);
          if (v.length === 32) add('md5', v);
        } else if (lowerKey.includes('domain')) {
          add('domain', v);
        } else if (lowerKey.includes('url') && v.startsWith('http')) {
          add('url', v);
        }
      }
    }
  };

  if (event.source_data) inspectObject(event.source_data);
  if (event.raw) inspectObject(event.raw);

  return observables;
}

/**
 * Matches candidate observables against active, non-expired threat indicators in MongoDB.
 */
export async function matchObservables(
  observables: { type: IndicatorType; value: string; normalizedValue: string }[]
): Promise<IThreatIntelMatch[]> {
  if (!observables || observables.length === 0) return [];

  const normalizedValues = observables.map((o) => o.normalizedValue);
  const now = new Date();

  const matchedIndicators = await ThreatIndicator.find({
    normalizedValue: { $in: normalizedValues },
    status: 'active',
    $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
  });

  if (matchedIndicators.length === 0) return [];

  const matches: IThreatIntelMatch[] = [];
  const matchedIds: Types.ObjectId[] = [];

  for (const indicator of matchedIndicators) {
    matches.push({
      indicatorId: indicator._id.toString(),
      type: indicator.type,
      value: indicator.value,
      classification: indicator.classification,
      severity: indicator.severity,
      confidence: indicator.confidence,
      source: indicator.source,
      tags: indicator.tags || [],
      matchedAt: now,
    });
    matchedIds.push(indicator._id);
  }

  // Update match counts and lastMatchedAt
  if (matchedIds.length > 0) {
    try {
      await ThreatIndicator.updateMany(
        { _id: { $in: matchedIds } },
        {
          $inc: { matchCount: 1 },
          $set: { lastSeen: now, lastMatchedAt: now },
        }
      );
    } catch (err) {
      console.warn('[ThreatIntelService] Error updating indicator match counters:', err);
    }
  }

  return matches;
}

/**
 * Bulk-enriches a batch of normalized security events with active, non-expired
 * threat intelligence indicators using deduplicated, chunked MongoDB queries,
 * a single bulkWrite for match counters, and a single unordered insertMany for logs.
 * Non-blocking: returns match count and never drops events on lookup failure.
 */
export async function enrichEventsBatchWithThreatIntel(
  events: any[],
  chunkSize = 500
): Promise<{ totalMatches: number; queryCount: number }> {
  if (!Array.isArray(events) || events.length === 0) {
    return { totalMatches: 0, queryCount: 0 };
  }

  const eventObservables = events.map((ev) => extractObservablesFromEvent(ev));
  const uniqueNormalized = new Set<string>();
  for (const obsList of eventObservables) {
    for (const obs of obsList) {
      uniqueNormalized.add(obs.normalizedValue);
    }
  }

  if (uniqueNormalized.size === 0) {
    return { totalMatches: 0, queryCount: 0 };
  }

  const allValues = Array.from(uniqueNormalized);
  const now = new Date();
  const indicatorByNormalized = new Map<string, IThreatIndicator[]>();
  let queryCount = 0;

  // Query active, non-expired indicators in bounded chunks
  for (let i = 0; i < allValues.length; i += chunkSize) {
    const chunk = allValues.slice(i, i + chunkSize);
    queryCount += 1;
    const found = await ThreatIndicator.find({
      normalizedValue: { $in: chunk },
      status: 'active',
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    });
    for (const indicator of found) {
      const bucket = indicatorByNormalized.get(indicator.normalizedValue) || [];
      bucket.push(indicator);
      indicatorByNormalized.set(indicator.normalizedValue, bucket);
    }
  }

  if (indicatorByNormalized.size === 0) {
    return { totalMatches: 0, queryCount };
  }

  const matchIncrements = new Map<string, { oid: Types.ObjectId; inc: number }>();
  const matchLogs: any[] = [];
  let totalMatches = 0;

  for (let idx = 0; idx < events.length; idx++) {
    const event = events[idx];
    const obsList = eventObservables[idx];
    if (!obsList || obsList.length === 0) continue;

    const existingIds = new Set<string>(
      (event.threat_intel_matches || []).map((m: any) => String(m.indicatorId))
    );
    const newMatches: IThreatIntelMatch[] = [];

    for (const obs of obsList) {
      const indicators = indicatorByNormalized.get(obs.normalizedValue);
      if (!indicators) continue;
      for (const indicator of indicators) {
        const indicatorId = indicator._id.toString();
        if (existingIds.has(indicatorId)) continue;
        existingIds.add(indicatorId);

        const match: IThreatIntelMatch = {
          indicatorId,
          type: indicator.type,
          value: indicator.value,
          classification: indicator.classification,
          severity: indicator.severity,
          confidence: indicator.confidence,
          source: indicator.source,
          tags: indicator.tags || [],
          matchedAt: now,
        };
        newMatches.push(match);
        totalMatches += 1;

        const counter = matchIncrements.get(indicatorId);
        if (counter) {
          counter.inc += 1;
        } else {
          matchIncrements.set(indicatorId, { oid: indicator._id, inc: 1 });
        }

        matchLogs.push({
          indicator_id: indicator._id,
          indicator_value: match.value,
          indicator_type: match.type,
          classification: match.classification,
          severity: match.severity,
          confidence: match.confidence,
          target_type: 'event' as const,
          target_id: String(event.event_uuid || (event._id ? event._id.toString() : 'unknown')),
          matched_observable: match.value,
          source: match.source,
          tags: match.tags,
          endpoint_hostname: event.host?.hostname || (event.endpoint_id ? event.endpoint_id.toString() : undefined),
          matched_at: now,
        });
      }
    }

    if (newMatches.length > 0) {
      event.threat_intel_matches = [...(event.threat_intel_matches || []), ...newMatches];
    }
  }

  // Single bulkWrite for indicator match counters
  if (matchIncrements.size > 0) {
    try {
      const ops = Array.from(matchIncrements.values()).map(({ oid, inc }) => ({
        updateOne: {
          filter: { _id: oid },
          update: {
            $inc: { matchCount: inc },
            $set: { lastSeen: now, lastMatchedAt: now },
          },
        },
      }));
      await ThreatIndicator.bulkWrite(ops, { ordered: false });
    } catch (err) {
      console.warn('[ThreatIntelService] Bulk match counter update failed:', err);
    }
  }

  // Single unordered insertMany for persistent match logs
  if (matchLogs.length > 0) {
    try {
      await ThreatIntelMatchLog.insertMany(matchLogs, { ordered: false });
    } catch (err) {
      console.warn('[ThreatIntelService] Bulk match log persistence failed:', err);
    }
  }

  return { totalMatches, queryCount };
}

/**
 * Enriches a security event with matched threat intelligence and persists match history.
 */
export async function enrichEventWithThreatIntel(event: any): Promise<IThreatIntelMatch[]> {
  const observables = extractObservablesFromEvent(event);
  const matches = await matchObservables(observables);

  if (matches.length > 0) {
    const existingIds = new Set((event.threat_intel_matches || []).map((m: any) => m.indicatorId));
    const uniqueNewMatches = matches.filter((m) => !existingIds.has(m.indicatorId));

    if (uniqueNewMatches.length > 0) {
      event.threat_intel_matches = [...(event.threat_intel_matches || []), ...uniqueNewMatches];

      const targetId = event.event_uuid || (event._id ? event._id.toString() : 'unknown');
      const hostname = event.host?.hostname || (event.endpoint_id ? event.endpoint_id.toString() : undefined);

      // Asynchronously log to ThreatIntelMatchLog
      try {
        const logRecords = uniqueNewMatches.map((m) => ({
          indicator_id: new Types.ObjectId(m.indicatorId),
          indicator_value: m.value,
          indicator_type: m.type,
          classification: m.classification,
          severity: m.severity,
          confidence: m.confidence,
          target_type: 'event' as const,
          target_id: String(targetId),
          matched_observable: m.value,
          source: m.source,
          tags: m.tags || [],
          endpoint_hostname: hostname,
          matched_at: m.matchedAt || new Date(),
        }));
        await ThreatIntelMatchLog.insertMany(logRecords, { ordered: false });
      } catch {
        // Non-blocking log persistence
      }

      // Broadcast real-time IOC match event strictly to authorized IOC listeners
      try {
        const io = getSocketServer();
        if (io) {
          io.to('iocs').emit('threat-intel:match', {
            targetType: 'event',
            targetId,
            matches: uniqueNewMatches,
            timestamp: new Date().toISOString(),
          });
        }
      } catch {
        // Non-blocking
      }
    }
  }

  return matches;
}

/**
 * Enriches an alert with threat intelligence observables derived from trigger summary & evidence.
 */
export async function enrichAlertWithThreatIntel(alert: any): Promise<IThreatIntelMatch[]> {
  const observables: { type: IndicatorType; value: string; normalizedValue: string }[] = [];
  const seen = new Set<string>();

  const add = (type: IndicatorType, value?: string | null) => {
    if (!value || typeof value !== 'string') return;
    const clean = value.trim();
    if (!clean) return;
    if ((type === 'ipv4' || type === 'ipv6') && isPrivateOrLoopbackIP(clean)) return;

    const normalized = normalizeIndicator(type, clean);
    if (!normalized) return;

    const key = `${type}:${normalized}`;
    if (!seen.has(key)) {
      seen.add(key);
      observables.push({ type, value: clean, normalizedValue: normalized });
    }
  };

  const addIp = (val?: string | null) => {
    if (!val || typeof val !== 'string') return;
    const clean = val.trim();
    if (!clean) return;
    const detected = detectIndicatorType(clean);
    if (detected === 'ipv4' || detected === 'ipv6') {
      add(detected, clean);
    }
  };

  // Inspect trigger summary
  if (alert.trigger_summary?.source_ip) addIp(alert.trigger_summary.source_ip);
  if (alert.trigger_summary?.destination_ip) addIp(alert.trigger_summary.destination_ip);
  if (alert.trigger_summary?.process_name) add('filename', alert.trigger_summary.process_name);
  if (alert.trigger_summary?.domain) add('domain', alert.trigger_summary.domain);

  // Inspect evidence data
  if (Array.isArray(alert.evidence)) {
    for (const item of alert.evidence) {
      if (item.data) {
        if (item.data.source_ip) addIp(item.data.source_ip);
        if (item.data.destination_ip) addIp(item.data.destination_ip);
        if (item.data.hash_sha256) add('sha256', item.data.hash_sha256);
        if (item.data.hash_sha1) add('sha1', item.data.hash_sha1);
        if (item.data.hash_md5) add('md5', item.data.hash_md5);
        if (item.data.process_name) add('filename', item.data.process_name);
        if (item.data.file_name) add('filename', item.data.file_name);
        if (item.data.domain) add('domain', item.data.domain);
        if (item.data.url) add('url', item.data.url);
      }
    }
  }

  const matches = await matchObservables(observables);

  if (matches.length > 0) {
    const existingIds = new Set((alert.threat_intel_matches || []).map((m: any) => m.indicatorId));
    const uniqueNewMatches = matches.filter((m) => !existingIds.has(m.indicatorId));

    if (uniqueNewMatches.length > 0) {
      const combined = [...(alert.threat_intel_matches || []), ...uniqueNewMatches];
      alert.threat_intel_matches = combined;

      // Save alert with attached threat intelligence
      if (typeof alert.save === 'function') {
        await alert.save();
      } else if (alert._id) {
        await Alert.findByIdAndUpdate(alert._id, {
          $set: { threat_intel_matches: combined },
        });
      }

      const alertIdentifier = alert.alert_id || (alert._id ? alert._id.toString() : 'unknown');

      // Asynchronously log to ThreatIntelMatchLog
      try {
        const logRecords = uniqueNewMatches.map((m) => ({
          indicator_id: new Types.ObjectId(m.indicatorId),
          indicator_value: m.value,
          indicator_type: m.type,
          classification: m.classification,
          severity: m.severity,
          confidence: m.confidence,
          target_type: 'alert' as const,
          target_id: String(alertIdentifier),
          matched_observable: m.value,
          source: m.source,
          tags: m.tags || [],
          endpoint_hostname: alert.trigger_summary?.hostname || undefined,
          matched_at: m.matchedAt || new Date(),
        }));
        await ThreatIntelMatchLog.insertMany(logRecords, { ordered: false });
      } catch {
        // Non-blocking log persistence
      }

      // Broadcast socket event strictly to authorized IOC listeners
      try {
        const io = getSocketServer();
        if (io) {
          io.to('iocs').emit('threat-intel:match', {
            targetType: 'alert',
            targetId: alertIdentifier,
            matches: uniqueNewMatches,
            timestamp: new Date().toISOString(),
          });
        }
      } catch {
        // Non-blocking
      }
    }
  }

  return matches;
}

/**
 * Performs an instant lookup for any string across all indicator types.
 */
export async function lookupSingleIndicator(rawSearch: string): Promise<{
  matched: boolean;
  value: string;
  detectedType: IndicatorType | null;
  indicator: IThreatIndicator | null;
}> {
  const trimmed = (rawSearch || '').trim();
  if (!trimmed) {
    return { matched: false, value: '', detectedType: null, indicator: null };
  }

  const detected = detectIndicatorType(trimmed);
  const now = new Date();

  // Try exact normalized query if type was detected
  if (detected) {
    const normalized = normalizeIndicator(detected, trimmed);
    const indicator = await ThreatIndicator.findOne({
      type: detected,
      normalizedValue: normalized,
      status: 'active',
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    });

    if (indicator) {
      return { matched: true, value: trimmed, detectedType: detected, indicator };
    }
  }

  // Fallback: search by normalized lowercased value or raw value match
  const lower = trimmed.toLowerCase();
  const indicator = await ThreatIndicator.findOne({
    $and: [
      { $or: [{ normalizedValue: lower }, { value: trimmed }] },
      { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
    ],
    status: 'active',
  });

  return {
    matched: !!indicator,
    value: trimmed,
    detectedType: indicator ? indicator.type : detected,
    indicator,
  };
}

/**
 * Threat feed parser for CSV data.
 */
export function parseCsvFeed(content: string): Partial<IThreatIndicator>[] {
  const lines = content.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/^["']|["']$/g, ''));
  const hasHeaders = headers.includes('value') || headers.includes('indicator') || headers.includes('type');

  const indicators: Partial<IThreatIndicator>[] = [];
  const dataRows = hasHeaders ? lines.slice(1) : lines;

  for (const row of dataRows) {
    const cols = row.split(',').map((c) => c.trim().replace(/^["']|["']$/g, ''));
    if (cols.length === 0 || !cols[0]) continue;

    let value = '';
    let type: IndicatorType | null = null;
    let classification: IndicatorClassification = 'suspicious';
    let severity: IndicatorSeverity = 'medium';
    let confidence = 75;
    let tags: string[] = [];

    if (hasHeaders) {
      const rowObj: Record<string, string> = {};
      headers.forEach((h, i) => {
        if (cols[i]) rowObj[h] = cols[i];
      });

      value = rowObj['value'] || rowObj['indicator'] || cols[0];
      type = (rowObj['type'] as IndicatorType) || detectIndicatorType(value);
      if (rowObj['classification']) classification = rowObj['classification'] as any;
      if (rowObj['severity']) severity = rowObj['severity'].toLowerCase() as any;
      if (rowObj['confidence']) confidence = Number(rowObj['confidence']) || 75;
      if (rowObj['tags']) tags = rowObj['tags'].split(';').map((t) => t.trim()).filter(Boolean);
    } else {
      // Heuristic format: col0 = value, col1 = type (optional), col2 = severity (optional)
      value = cols[0];
      type = (cols[1] as IndicatorType) || detectIndicatorType(value);
      if (cols[2]) severity = cols[2].toLowerCase() as any;
    }

    if (!type) type = detectIndicatorType(value);
    if (value && type) {
      indicators.push({
        value,
        type,
        normalizedValue: normalizeIndicator(type, value),
        classification,
        severity,
        confidence,
        tags,
      });
    }
  }

  return indicators;
}

/**
 * Threat feed parser for JSON array data.
 */
export function parseJsonFeed(raw: string | any[]): Partial<IThreatIndicator>[] {
  const items = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!Array.isArray(items)) {
    throw ApiError.badRequest('JSON threat feed payload must be an array of indicator objects');
  }
  if (items.length > MAX_FEED_IMPORT_ITEMS) {
    throw ApiError.badRequest(
      `Threat feed batch exceeds maximum allowed size of ${MAX_FEED_IMPORT_ITEMS} indicators`
    );
  }

  const indicators: Partial<IThreatIndicator>[] = [];
  for (const item of items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;

    const rawValue = item.value ?? item.indicator;
    if (typeof rawValue !== 'string' || !rawValue.trim()) continue;
    const value = rawValue.trim();

    let resolvedType: IndicatorType | null = null;
    if (item.type !== undefined && item.type !== null) {
      if (typeof item.type !== 'string') {
        // Reject non-string (e.g. NoSQL operator objects/arrays) in type field
        continue;
      }
      const lowerType = item.type.trim().toLowerCase() as IndicatorType;
      if (!ALLOWED_INDICATOR_TYPES.has(lowerType)) {
        continue;
      }
      resolvedType = lowerType;
    } else {
      resolvedType = detectIndicatorType(value);
    }
    if (!resolvedType) continue;

    let classification: IndicatorClassification = 'suspicious';
    if (typeof item.classification === 'string') {
      const lowerClass = item.classification.trim().toLowerCase() as IndicatorClassification;
      if (ALLOWED_INDICATOR_CLASSIFICATIONS.has(lowerClass)) {
        classification = lowerClass;
      }
    }

    let severity: IndicatorSeverity = 'medium';
    if (typeof item.severity === 'string') {
      const lowerSev = item.severity.trim().toLowerCase() as IndicatorSeverity;
      if (ALLOWED_INDICATOR_SEVERITIES.has(lowerSev)) {
        severity = lowerSev;
      }
    }

    const confidence =
      typeof item.confidence === 'number' && Number.isFinite(item.confidence)
        ? Math.max(0, Math.min(100, item.confidence))
        : 75;

    const rawMitre = item.mitreTechniques ?? item.mitre_techniques;
    const mitreTechniques = Array.isArray(rawMitre)
      ? rawMitre.filter((m: unknown): m is string => typeof m === 'string' && m.trim().length > 0)
      : [];

    const tags = Array.isArray(item.tags)
      ? item.tags.filter((t: unknown): t is string => typeof t === 'string' && t.trim().length > 0)
      : [];

    indicators.push({
      value,
      type: resolvedType,
      normalizedValue: normalizeIndicator(resolvedType, value),
      classification,
      severity,
      confidence,
      mitreTechniques,
      tags,
    });
  }

  return indicators;
}

/**
 * Threat feed parser for STIX 2.1 bundles.
 */
export function parseStixFeed(raw: string | Record<string, any>): Partial<IThreatIndicator>[] {
  const bundle = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!bundle || bundle.type !== 'bundle' || !Array.isArray(bundle.objects)) {
    throw ApiError.badRequest('Invalid STIX 2.1 bundle format: expected type "bundle" with "objects" array');
  }

  const indicators: Partial<IThreatIndicator>[] = [];

  for (const obj of bundle.objects) {
    if (obj.type !== 'indicator' || !obj.pattern) continue;

    const pattern: string = obj.pattern;
    let extractedType: IndicatorType | null = null;
    let extractedValue: string | null = null;

    // Pattern matching STIX 2.1 indicator patterns
    // e.g. [ipv4-addr:value = '198.51.100.1']
    const ipv4Match = pattern.match(/ipv4-addr:value\s*=\s*['"]([^'"]+)['"]/i);
    const ipv6Match = pattern.match(/ipv6-addr:value\s*=\s*['"]([^'"]+)['"]/i);
    const domainMatch = pattern.match(/domain-name:value\s*=\s*['"]([^'"]+)['"]/i);
    const urlMatch = pattern.match(/url:value\s*=\s*['"]([^'"]+)['"]/i);
    const sha256Match = pattern.match(/file:hashes\.(?:'SHA-256'|"SHA-256"|SHA256)\s*=\s*['"]([^'"]+)['"]/i);
    const sha1Match = pattern.match(/file:hashes\.(?:'SHA-1'|"SHA-1"|SHA1)\s*=\s*['"]([^'"]+)['"]/i);
    const md5Match = pattern.match(/file:hashes\.(?:'MD5'|"MD5"|MD5)\s*=\s*['"]([^'"]+)['"]/i);
    const fileMatch = pattern.match(/file:name\s*=\s*['"]([^'"]+)['"]/i);

    if (ipv4Match) {
      extractedType = 'ipv4';
      extractedValue = ipv4Match[1];
    } else if (ipv6Match) {
      extractedType = 'ipv6';
      extractedValue = ipv6Match[1];
    } else if (domainMatch) {
      extractedType = 'domain';
      extractedValue = domainMatch[1];
    } else if (urlMatch) {
      extractedType = 'url';
      extractedValue = urlMatch[1];
    } else if (sha256Match) {
      extractedType = 'sha256';
      extractedValue = sha256Match[1];
    } else if (sha1Match) {
      extractedType = 'sha1';
      extractedValue = sha1Match[1];
    } else if (md5Match) {
      extractedType = 'md5';
      extractedValue = md5Match[1];
    } else if (fileMatch) {
      extractedType = 'filename';
      extractedValue = fileMatch[1];
    }

    if (extractedType && extractedValue) {
      const tags = Array.isArray(obj.labels) ? obj.labels : [];
      let severity: IndicatorSeverity = 'medium';
      if (tags.some((t: string) => /critical/i.test(t))) severity = 'critical';
      else if (tags.some((t: string) => /high/i.test(t))) severity = 'high';
      else if (tags.some((t: string) => /low/i.test(t))) severity = 'low';

      indicators.push({
        value: extractedValue,
        type: extractedType,
        normalizedValue: normalizeIndicator(extractedType, extractedValue),
        classification: tags.includes('malware') ? 'malware' : tags.includes('c2') ? 'c2' : 'suspicious',
        severity,
        confidence: typeof obj.confidence === 'number' ? obj.confidence : 80,
        tags,
        firstSeen: obj.valid_from ? new Date(obj.valid_from) : new Date(),
        expiresAt: obj.valid_until ? new Date(obj.valid_until) : undefined,
      });
    }
  }

  return indicators;
}

/**
 * Ingests a bulk batch of indicators from a feed or file into the database.
 */
export async function importThreatFeedIndicators(params: {
  feedName: string;
  description?: string;
  format: FeedFormat;
  sourceType: 'file_upload' | 'local_paste' | 'optional_url';
  content: string;
  importedBy: string;
}): Promise<{
  feed: IThreatFeed;
  stats: { added: number; updated: number; skipped: number; errors: number };
}> {
  const { feedName, description, format, sourceType, content, importedBy } = params;

  let parsed: Partial<IThreatIndicator>[] = [];
  try {
    if (format === 'csv') {
      parsed = parseCsvFeed(content);
    } else if (format === 'json') {
      parsed = parseJsonFeed(content);
    } else if (format === 'stix') {
      parsed = parseStixFeed(content);
    }
  } catch (err: any) {
    throw ApiError.badRequest(`Feed parsing failed: ${err.message}`);
  }

  if (parsed.length === 0) {
    throw ApiError.badRequest('No valid threat indicators could be extracted from the feed content');
  }
  if (parsed.length > MAX_FEED_IMPORT_ITEMS) {
    throw ApiError.badRequest(
      `Threat feed batch exceeds maximum allowed size of ${MAX_FEED_IMPORT_ITEMS} indicators`
    );
  }

  // Find or create ThreatFeed container
  let feed = await ThreatFeed.findOne({ name: feedName });
  if (!feed) {
    feed = new ThreatFeed({
      name: feedName,
      description: description || `Local threat feed imported by ${importedBy}`,
      format,
      sourceType,
      status: 'active',
      totalIndicators: 0,
    });
  }

  let added = 0;
  let updated = 0;
  let skipped = 0;
  let errors = 0;
  const now = new Date();

  for (const item of parsed) {
    if (
      typeof item.value !== 'string' ||
      !item.value.trim() ||
      typeof item.type !== 'string' ||
      !ALLOWED_INDICATOR_TYPES.has(item.type)
    ) {
      skipped++;
      continue;
    }

    const normalizedValue = normalizeIndicator(item.type, item.value);
    if (!normalizedValue) {
      skipped++;
      continue;
    }

    try {
      const existing = await ThreatIndicator.findOne({
        type: item.type,
        normalizedValue,
      });

      if (existing) {
        // Update existing indicator confidence and lastSeen
        existing.lastSeen = now;
        if (item.confidence && item.confidence > existing.confidence) {
          existing.confidence = item.confidence;
        }
        if (item.severity) {
          existing.severity = item.severity;
        }
        if (item.tags && item.tags.length > 0) {
          existing.tags = Array.from(new Set([...existing.tags, ...item.tags]));
        }
        existing.feedId = feed._id;
        existing.source = feedName;
        existing.updatedBy = importedBy;
        await existing.save();
        updated++;
      } else {
        // Create new IOC
        await ThreatIndicator.create({
          type: item.type,
          value: item.value,
          normalizedValue,
          classification: item.classification || 'suspicious',
          severity: item.severity || 'medium',
          confidence: item.confidence ?? 75,
          status: 'active',
          source: feedName,
          feedId: feed._id,
          mitreTechniques: item.mitreTechniques || [],
          tags: item.tags || [],
          firstSeen: item.firstSeen || now,
          lastSeen: now,
          expiresAt: item.expiresAt,
          matchCount: 0,
          createdBy: importedBy,
        });
        added++;
      }
    } catch (err) {
      errors++;
    }
  }

  // Update feed statistics
  feed.lastImportedAt = now;
  feed.totalIndicators = await ThreatIndicator.countDocuments({ feedId: feed._id, status: 'active' });
  feed.lastImportStats = { added, updated, skipped, errors };
  feed.importHistory.unshift({
    timestamp: now,
    importedBy,
    added,
    updated,
    skipped,
    status: errors > 0 && added === 0 ? 'FAILED' : errors > 0 ? 'PARTIAL' : 'SUCCESS',
  });

  // Keep last 25 import history runs
  if (feed.importHistory.length > 25) {
    feed.importHistory = feed.importHistory.slice(0, 25);
  }

  await feed.save();

  return {
    feed,
    stats: { added, updated, skipped, errors },
  };
}

/**
 * Retrieves aggregate overview metrics for the Threat Intelligence workspace.
 */
export async function getThreatIntelOverview(): Promise<{
  activeIocs: number;
  matches24h: number;
  criticalHighIocs: number;
  totalFeeds: number;
  byType: Record<string, number>;
  bySeverity: Record<string, number>;
  recentMatches: any[];
}> {
  const now = new Date();
  const past24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [activeIocs, criticalHighIocs, totalFeeds, typeAgg, sevAgg, recentMatches, alertsWithIoc24h] =
    await Promise.all([
      ThreatIndicator.countDocuments({
        status: 'active',
        $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
      }),
      ThreatIndicator.countDocuments({
        status: 'active',
        severity: { $in: ['critical', 'high'] },
        $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
      }),
      ThreatFeed.countDocuments({ status: 'active' }),
      ThreatIndicator.aggregate([
        { $match: { status: 'active' } },
        { $group: { _id: '$type', count: { $sum: 1 } } },
      ]),
      ThreatIndicator.aggregate([
        { $match: { status: 'active' } },
        { $group: { _id: '$severity', count: { $sum: 1 } } },
      ]),
      ThreatIndicator.find({ lastMatchedAt: { $ne: null } })
        .sort({ lastMatchedAt: -1 })
        .limit(10)
        .select('value type classification severity confidence matchCount lastMatchedAt tags source'),
      Alert.countDocuments({
        created_at: { $gte: past24h },
        'threat_intel_matches.0': { $exists: true },
      }),
    ]);

  const byType: Record<string, number> = {
    ipv4: 0,
    ipv6: 0,
    domain: 0,
    url: 0,
    sha256: 0,
    sha1: 0,
    md5: 0,
    filename: 0,
  };
  typeAgg.forEach((item) => {
    byType[item._id] = item.count;
  });

  const bySeverity: Record<string, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
  };
  sevAgg.forEach((item) => {
    bySeverity[item._id] = item.count;
  });

  // Calculate 24h matches from alerts with IOCs + indicator matches
  const indicatorMatches24h = await ThreatIndicator.aggregate([
    { $match: { lastMatchedAt: { $gte: past24h } } },
    { $group: { _id: null, total: { $sum: '$matchCount' } } },
  ]);
  const matches24h = (indicatorMatches24h[0]?.total || 0) + alertsWithIoc24h;

  return {
    activeIocs,
    matches24h,
    criticalHighIocs,
    totalFeeds,
    byType,
    bySeverity,
    recentMatches,
  };
}

/**
 * Automatically syncs expired indicators by updating status from 'active' to 'expired'
 * when expiresAt has passed.
 */
export async function syncExpiredIndicators(): Promise<number> {
  const now = new Date();
  const res = await ThreatIndicator.updateMany(
    {
      status: 'active',
      expiresAt: { $ne: null, $lte: now },
    },
    {
      $set: { status: 'expired' },
    }
  );
  return res.modifiedCount;
}

/**
 * Exports threat indicators in CSV or JSON format according to filter query.
 */
export async function exportIndicators(
  query: Record<string, any>,
  format: 'csv' | 'json' = 'json'
): Promise<{
  data: string;
  contentType: string;
  filename: string;
}> {
  const indicators = await ThreatIndicator.find(query)
    .sort({ createdAt: -1 })
    .limit(MAX_EXPORT_INDICATORS)
    .lean();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

  if (format === 'csv') {
    const headers = [
      'id',
      'type',
      'value',
      'normalizedValue',
      'classification',
      'severity',
      'confidence',
      'status',
      'source',
      'tags',
      'mitreTechniques',
      'matchCount',
      'expiresAt',
      'createdAt',
    ];

    const rows = indicators.map((ind) => [
      sanitizeCsvCell(ind._id.toString()),
      sanitizeCsvCell(ind.type),
      sanitizeCsvCell(ind.value),
      sanitizeCsvCell(ind.normalizedValue),
      sanitizeCsvCell(ind.classification),
      sanitizeCsvCell(ind.severity),
      sanitizeCsvCell(ind.confidence),
      sanitizeCsvCell(ind.status),
      sanitizeCsvCell(ind.source),
      sanitizeCsvCell((ind.tags || []).join(';')),
      sanitizeCsvCell((ind.mitreTechniques || []).join(';')),
      sanitizeCsvCell(ind.matchCount || 0),
      sanitizeCsvCell(ind.expiresAt ? ind.expiresAt.toISOString() : ''),
      sanitizeCsvCell(ind.createdAt ? ind.createdAt.toISOString() : ''),
    ]);

    const csvContent = [headers.map(sanitizeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    return {
      data: csvContent,
      contentType: 'text/csv',
      filename: `sentinelx_iocs_${timestamp}.csv`,
    };
  }

  // JSON format
  const jsonContent = JSON.stringify(indicators, null, 2);
  return {
    data: jsonContent,
    contentType: 'application/json',
    filename: `sentinelx_iocs_${timestamp}.json`,
  };
}

export interface ListEnrichmentsParams {
  page?: number;
  limit?: number;
  target_type?: 'event' | 'alert';
  indicator_type?: IndicatorType;
  severity?: IndicatorSeverity;
  search?: string;
}

/**
 * Retrieves paginated threat intelligence enrichment match history.
 */
export async function listEnrichmentHistory(params: ListEnrichmentsParams = {}) {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 25));
  const skip = (page - 1) * limit;

  const query: Record<string, any> = {};

  if (params.target_type) {
    query.target_type = params.target_type;
  }
  if (params.indicator_type) {
    query.indicator_type = params.indicator_type;
  }
  if (params.severity) {
    query.severity = params.severity;
  }
  if (params.search && params.search.trim()) {
    const term = params.search.trim();
    const regex = createSafeRegExp(term, 'i');
    query.$or = [
      { indicator_value: regex },
      { target_id: regex },
      { matched_observable: regex },
      { endpoint_hostname: regex },
    ];
  }

  const [matches, total] = await Promise.all([
    ThreatIntelMatchLog.find(query).sort({ matched_at: -1 }).skip(skip).limit(limit).lean(),
    ThreatIntelMatchLog.countDocuments(query),
  ]);

  return {
    matches,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit) || 1,
    },
  };
}

/**
 * Bulk deletes indicators by an array of ObjectIds.
 */
export async function bulkDeleteIndicators(ids: string[]): Promise<number> {
  if (!Array.isArray(ids) || ids.length === 0) return 0;
  const validIds = ids.filter((id) => Types.ObjectId.isValid(id)).map((id) => new Types.ObjectId(id));
  if (validIds.length === 0) return 0;

  const res = await ThreatIndicator.deleteMany({ _id: { $in: validIds } });
  return res.deletedCount || 0;
}

/**
 * Bulk updates indicator status by an array of ObjectIds.
 */
export async function bulkUpdateIndicatorsStatus(
  ids: string[],
  status: IndicatorStatus,
  updatedBy: string
): Promise<number> {
  if (!Array.isArray(ids) || ids.length === 0) return 0;
  const validIds = ids.filter((id) => Types.ObjectId.isValid(id)).map((id) => new Types.ObjectId(id));
  if (validIds.length === 0) return 0;

  const res = await ThreatIndicator.updateMany(
    { _id: { $in: validIds } },
    { $set: { status, updatedBy, updatedAt: new Date() } }
  );
  return res.modifiedCount || 0;
}
