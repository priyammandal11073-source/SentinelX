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
import { Alert } from '../models/Alert.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import { getSocketServer } from './socketService.js';
import { ApiError } from '../utils/errors.js';

/**
 * Checks if an IPv4 or IPv6 address is in a private, loopback, or link-local range.
 */
export function isPrivateOrLoopbackIP(ip: string): boolean {
  if (!ip) return true;
  const trimmed = ip.trim();

  // IPv6 loopback & private ranges
  if (trimmed === '::1' || trimmed === '0:0:0:0:0:0:0:1') return true;
  if (/^fe80:/i.test(trimmed)) return true; // Link-local
  if (/^fc00:|^fd00:/i.test(trimmed)) return true; // Unique local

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
  if (!value) return '';
  const trimmed = value.trim();

  switch (type) {
    case 'ipv4':
      return trimmed;
    case 'ipv6':
      return trimmed.toLowerCase();
    case 'domain': {
      let d = trimmed.toLowerCase();
      // Remove protocol if prepended
      d = d.replace(/^https?:\/\//i, '');
      // Strip path, query, port
      d = d.split('/')[0].split(':')[0].trim();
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
    case 'md5':
    case 'sha1':
    case 'sha256':
      return trimmed.toLowerCase();
    case 'filename': {
      // Extract basename and lowercase
      const parts = trimmed.split(/[\\/]/);
      return parts[parts.length - 1].toLowerCase();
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

  // Host IPs
  if (event.host?.ip) add('ipv4', event.host.ip);

  // Network observables
  if (event.network?.source_ip) add('ipv4', event.network.source_ip);
  if (event.network?.destination_ip) add('ipv4', event.network.destination_ip);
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
        if (lowerKey.includes('ip') && /^(?:\d{1,3}\.){3}\d{1,3}$/.test(v)) {
          add('ipv4', v);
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
 * Enriches a security event with matched threat intelligence and persists if changed.
 */
export async function enrichEventWithThreatIntel(event: any): Promise<IThreatIntelMatch[]> {
  const observables = extractObservablesFromEvent(event);
  const matches = await matchObservables(observables);

  if (matches.length > 0) {
    event.threat_intel_matches = matches;

    // Broadcast real-time IOC match event via Socket.IO
    try {
      const io = getSocketServer();
      if (io) {
        io.emit('threat-intel:match', {
          targetType: 'event',
          targetId: event.event_uuid || event._id,
          matches,
          timestamp: new Date().toISOString(),
        });
      }
    } catch {
      // Non-blocking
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

  // Inspect trigger summary
  if (alert.trigger_summary?.source_ip) add('ipv4', alert.trigger_summary.source_ip);
  if (alert.trigger_summary?.process_name) add('filename', alert.trigger_summary.process_name);

  // Inspect evidence data
  if (Array.isArray(alert.evidence)) {
    for (const item of alert.evidence) {
      if (item.data) {
        if (item.data.source_ip) add('ipv4', item.data.source_ip);
        if (item.data.destination_ip) add('ipv4', item.data.destination_ip);
        if (item.data.hash_sha256) add('sha256', item.data.hash_sha256);
        if (item.data.process_name) add('filename', item.data.process_name);
        if (item.data.domain) add('domain', item.data.domain);
        if (item.data.url) add('url', item.data.url);
      }
    }
  }

  const matches = await matchObservables(observables);

  if (matches.length > 0) {
    alert.threat_intel_matches = matches;

    // Save alert with attached threat intelligence
    if (typeof alert.save === 'function') {
      await alert.save();
    } else if (alert._id) {
      await Alert.findByIdAndUpdate(alert._id, {
        $set: { threat_intel_matches: matches },
      });
    }

    // Broadcast socket event
    try {
      const io = getSocketServer();
      if (io) {
        io.emit('threat-intel:match', {
          targetType: 'alert',
          targetId: alert.alert_id || alert._id,
          matches,
          timestamp: new Date().toISOString(),
        });
      }
    } catch {
      // Non-blocking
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

  const indicators: Partial<IThreatIndicator>[] = [];
  for (const item of items) {
    const value = item.value || item.indicator;
    if (!value) continue;

    const type = item.type || detectIndicatorType(value);
    if (!type) continue;

    indicators.push({
      value,
      type,
      normalizedValue: normalizeIndicator(type, value),
      classification: item.classification || 'suspicious',
      severity: item.severity ? (item.severity.toLowerCase() as any) : 'medium',
      confidence: typeof item.confidence === 'number' ? item.confidence : 75,
      mitreTechniques: item.mitreTechniques || item.mitre_techniques || [],
      tags: item.tags || [],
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
    const domainMatch = pattern.match(/domain-name:value\s*=\s*['"]([^'"]+)['"]/i);
    const urlMatch = pattern.match(/url:value\s*=\s*['"]([^'"]+)['"]/i);
    const sha256Match = pattern.match(/file:hashes\.(?:'SHA-256'|"SHA-256"|SHA256)\s*=\s*['"]([^'"]+)['"]/i);
    const md5Match = pattern.match(/file:hashes\.(?:'MD5'|"MD5"|MD5)\s*=\s*['"]([^'"]+)['"]/i);
    const fileMatch = pattern.match(/file:name\s*=\s*['"]([^'"]+)['"]/i);

    if (ipv4Match) {
      extractedType = 'ipv4';
      extractedValue = ipv4Match[1];
    } else if (domainMatch) {
      extractedType = 'domain';
      extractedValue = domainMatch[1];
    } else if (urlMatch) {
      extractedType = 'url';
      extractedValue = urlMatch[1];
    } else if (sha256Match) {
      extractedType = 'sha256';
      extractedValue = sha256Match[1];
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
    if (!item.value || !item.type) {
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
