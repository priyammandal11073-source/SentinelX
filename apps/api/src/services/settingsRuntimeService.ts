import mongoose from 'mongoose';
import { SystemSetting } from '../models/SystemSetting.js';

const CACHE_TTL_MS = 10_000;

interface SettingCacheEntry {
  fetchedAt: number;
  values: Map<string, { value: unknown; is_sensitive: boolean }>;
}

let cache: SettingCacheEntry | null = null;

/**
 * Clears the cached SystemSetting map so administrative mutations take effect immediately.
 */
export function invalidateRuntimeSettingsCache(): void {
  cache = null;
}

/**
 * Loads non-sensitive (or raw stored) SystemSetting records from MongoDB with short TTL caching.
 * Safe when database is disconnected (returns empty map so fallbacks apply).
 */
export async function getRuntimeSettingMap(): Promise<
  Map<string, { value: unknown; is_sensitive: boolean }>
> {
  if (mongoose.connection.readyState !== 1) {
    return new Map();
  }

  const now = Date.now();
  if (cache && now - cache.fetchedAt < CACHE_TTL_MS) {
    return cache.values;
  }

  const docs = await SystemSetting.find().select('key value is_sensitive').lean();
  const map = new Map<string, { value: unknown; is_sensitive: boolean }>();
  for (const doc of docs) {
    map.set(doc.key, { value: doc.value, is_sensitive: Boolean(doc.is_sensitive) });
  }
  cache = { fetchedAt: now, values: map };
  return map;
}

export async function getSettingNumber(
  key: string,
  fallback: number,
  min?: number,
  max?: number
): Promise<number> {
  try {
    const map = await getRuntimeSettingMap();
    const entry = map.get(key);
    if (!entry) return fallback;
    const n = Number(entry.value);
    if (!Number.isFinite(n)) return fallback;
    let clamped = n;
    if (min !== undefined) clamped = Math.max(min, clamped);
    if (max !== undefined) clamped = Math.min(max, clamped);
    return clamped;
  } catch {
    return fallback;
  }
}

export function parseBooleanValue(val: unknown, fallback = false): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0') return false;
    return fallback;
  }
  if (typeof val === 'number') return val !== 0;
  return fallback;
}

export async function getSettingBoolean(key: string, fallback: boolean): Promise<boolean> {
  try {
    const map = await getRuntimeSettingMap();
    const entry = map.get(key);
    if (!entry) return fallback;
    return parseBooleanValue(entry.value, fallback);
  } catch {
    return fallback;
  }
}

export async function getSettingString(key: string, fallback: string): Promise<string> {
  try {
    const map = await getRuntimeSettingMap();
    const entry = map.get(key);
    if (!entry || entry.is_sensitive) return fallback;
    return typeof entry.value === 'string' ? entry.value : String(entry.value ?? fallback);
  } catch {
    return fallback;
  }
}

export interface PublicPlatformConfig {
  system_organization_name: string;
  system_platform_title: string;
  system_default_timezone: string;
  system_datetime_format: string;
  system_default_landing_page: string;
  system_banner_message: string;
  session_timeout_minutes: number;
  password_min_length: number;
  mfa_enforced: boolean;
  notifications_enabled: boolean;
  notifications_min_severity: string;
  detection_batch_interval_ms: number;
  detection_max_workers: number;
  alert_auto_suppress_duplicates: boolean;
}

/**
 * Returns non-sensitive runtime configuration consumed by the web UI
 * across unauthenticated login screens and authenticated analyst consoles.
 */
export async function getPublicPlatformConfig(): Promise<PublicPlatformConfig> {
  return {
    system_organization_name: await getSettingString(
      'system_organization_name',
      'SentinelX SOC Operations'
    ),
    system_platform_title: await getSettingString(
      'system_platform_title',
      'SentinelX SOC Platform'
    ),
    system_default_timezone: await getSettingString('system_default_timezone', 'UTC'),
    system_datetime_format: await getSettingString(
      'system_datetime_format',
      'YYYY-MM-DD HH:mm:ss'
    ),
    system_default_landing_page: await getSettingString(
      'system_default_landing_page',
      'dashboard'
    ),
    system_banner_message: await getSettingString(
      'system_banner_message',
      'UNAUTHORIZED ACCESS PROHIBITED - All activities are monitored and logged.'
    ),
    session_timeout_minutes: await getSettingNumber('session_timeout_minutes', 60, 15, 480),
    password_min_length: await getSettingNumber('password_min_length', 8, 8, 32),
    mfa_enforced: await getSettingBoolean('mfa_enforced', false),
    notifications_enabled: await getSettingBoolean('notifications_enabled', true),
    notifications_min_severity: await getSettingString('notifications_min_severity', 'HIGH'),
    detection_batch_interval_ms: await getSettingNumber(
      'detection_batch_interval_ms',
      2000,
      500,
      30000
    ),
    detection_max_workers: await getSettingNumber('detection_max_workers', 4, 1, 16),
    alert_auto_suppress_duplicates: await getSettingBoolean(
      'alert_auto_suppress_duplicates',
      true
    ),
  };
}
