import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { formatConfiguredTimestamp, setRuntimeDateConfig } from '../lib/formatters';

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

export const DEFAULT_PLATFORM_CONFIG: PublicPlatformConfig = {
  system_organization_name: 'SentinelX SOC Operations',
  system_platform_title: 'SentinelX SOC Platform',
  system_default_timezone: 'UTC',
  system_datetime_format: 'YYYY-MM-DD HH:mm:ss',
  system_default_landing_page: 'dashboard',
  system_banner_message: 'UNAUTHORIZED ACCESS PROHIBITED - All activities are monitored and logged.',
  session_timeout_minutes: 60,
  password_min_length: 8,
  mfa_enforced: false,
  notifications_enabled: true,
  notifications_min_severity: 'HIGH',
  detection_batch_interval_ms: 2000,
  detection_max_workers: 4,
  alert_auto_suppress_duplicates: true,
};

const STORAGE_CACHE_KEY = 'sentinelx_platform_config_cache';
const API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

function readCachedConfig(): PublicPlatformConfig {
  if (typeof window === 'undefined') return DEFAULT_PLATFORM_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_CACHE_KEY);
    if (!raw) return DEFAULT_PLATFORM_CONFIG;
    return { ...DEFAULT_PLATFORM_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PLATFORM_CONFIG;
  }
}

interface PlatformSettingsContextType {
  config: PublicPlatformConfig;
  isLoaded: boolean;
  refreshPlatformConfig: () => Promise<void>;
  applyPlatformConfigPatch: (patch: Record<string, unknown>) => void;
  formatTimestamp: (value: string | number | Date | null | undefined) => string;
}

const PlatformSettingsContext = createContext<PlatformSettingsContextType | undefined>(undefined);

export const PlatformSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [config, setConfig] = useState<PublicPlatformConfig>(() => readCachedConfig());
  const [isLoaded, setIsLoaded] = useState(false);

  const syncRuntime = useCallback((next: PublicPlatformConfig) => {
    setRuntimeDateConfig(next.system_default_timezone, next.system_datetime_format);
    try {
      localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const refreshPlatformConfig = useCallback(async () => {
    // Skip unauthenticated config probe on public landing route to prevent 404 console/network noise
    if (
      typeof window !== 'undefined' &&
      window.location.pathname === '/' &&
      !document.cookie.includes('sx_has_session=1')
    ) {
      setIsLoaded(true);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/config`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && json?.data) {
          const merged: PublicPlatformConfig = {
            ...DEFAULT_PLATFORM_CONFIG,
            ...json.data,
          };
          setConfig(merged);
          syncRuntime(merged);
        }
      }
    } catch {
      // Offline-first fallback: keep cached/default config silently
    } finally {
      setIsLoaded(true);
    }
  }, [syncRuntime]);

  const applyPlatformConfigPatch = useCallback(
    (patch: Record<string, unknown>) => {
      setConfig((prev) => {
        const next: PublicPlatformConfig = {
          ...prev,
          ...(typeof patch.system_organization_name === 'string' && {
            system_organization_name: patch.system_organization_name,
          }),
          ...(typeof patch.system_platform_title === 'string' && {
            system_platform_title: patch.system_platform_title,
          }),
          ...(typeof patch.system_default_timezone === 'string' && {
            system_default_timezone: patch.system_default_timezone,
          }),
          ...(typeof patch.system_datetime_format === 'string' && {
            system_datetime_format: patch.system_datetime_format,
          }),
          ...(typeof patch.system_default_landing_page === 'string' && {
            system_default_landing_page: patch.system_default_landing_page,
          }),
          ...(typeof patch.system_banner_message === 'string' && {
            system_banner_message: patch.system_banner_message,
          }),
          ...(patch.session_timeout_minutes !== undefined && {
            session_timeout_minutes: Number(patch.session_timeout_minutes) || prev.session_timeout_minutes,
          }),
          ...(patch.password_min_length !== undefined && {
            password_min_length: Number(patch.password_min_length) || prev.password_min_length,
          }),
          ...(patch.mfa_enforced !== undefined && {
            mfa_enforced: Boolean(patch.mfa_enforced),
          }),
          ...(patch.notifications_enabled !== undefined && {
            notifications_enabled: Boolean(patch.notifications_enabled),
          }),
          ...(typeof patch.notifications_min_severity === 'string' && {
            notifications_min_severity: patch.notifications_min_severity,
          }),
          ...(patch.detection_batch_interval_ms !== undefined && {
            detection_batch_interval_ms:
              Number(patch.detection_batch_interval_ms) || prev.detection_batch_interval_ms,
          }),
          ...(patch.detection_max_workers !== undefined && {
            detection_max_workers: Number(patch.detection_max_workers) || prev.detection_max_workers,
          }),
          ...(patch.alert_auto_suppress_duplicates !== undefined && {
            alert_auto_suppress_duplicates: Boolean(patch.alert_auto_suppress_duplicates),
          }),
        };
        syncRuntime(next);
        return next;
      });
    },
    [syncRuntime],
  );

  useEffect(() => {
    syncRuntime(config);
    refreshPlatformConfig();
  }, [refreshPlatformConfig]);

  const formatTimestamp = useCallback(
    (value: string | number | Date | null | undefined) =>
      formatConfiguredTimestamp(value, config.system_default_timezone, config.system_datetime_format),
    [config.system_default_timezone, config.system_datetime_format],
  );

  return (
    <PlatformSettingsContext.Provider
      value={{ config, isLoaded, refreshPlatformConfig, applyPlatformConfigPatch, formatTimestamp }}
    >
      {children}
    </PlatformSettingsContext.Provider>
  );
};

export const usePlatformSettings = (): PlatformSettingsContextType => {
  const ctx = useContext(PlatformSettingsContext);
  if (!ctx) {
    throw new Error('usePlatformSettings must be used within a PlatformSettingsProvider');
  }
  return ctx;
};
