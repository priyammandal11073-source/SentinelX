import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sliders,
  Palette,
  ShieldCheck,
  Server,
  Cpu,
  Database,
  Bell,
  Save,
  RotateCcw,
  AlertTriangle,
  Lock,
  Volume2,
  VolumeX,
  Sparkles,
  Info,
  KeyRound,
  Moon,
  Sun,
  Fingerprint,
} from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/toast/ToastContext';
import { useTheme } from '../context/ThemeContext';
import { usePreferences, AnalystPreferences } from '../context/PreferencesContext';
import { useLiquidGlass, useLiquidGlassRef } from '../components/glass/LiquidGlassProvider';
import { usePlatformSettings } from '../context/PlatformSettingsContext';
import { useRouter } from '../context/RouterContext';
import { playAlertChime } from '../lib/audio';
import { DURATION, EASING, SPRINGS, useReducedMotionPreference } from '../lib/motion';
import { cn } from '../lib/utils';

import {
  getAdminSettings,
  updateAdminSettings,
  executeRetentionCleanup,
} from '../services/api';
import { AdminSystemSetting, RetentionSummaryData } from '../types/admin';
import { RetentionPurgeModal } from '../components/admin/RetentionPurgeModal';
import { AccountSecuritySection } from '../components/settings/AccountSecuritySection';
import { MotionSwitch, AnimatedSelect, SocPageHeader, MotionModal } from '../components/common';

type SettingsSection =
  | 'general'
  | 'appearance'
  | 'account-security'
  | 'security'
  | 'agent'
  | 'detection'
  | 'retention'
  | 'notifications';

const NUMERIC_SETTING_BOUNDS: Record<string, { min: number; max: number }> = {
  session_timeout_minutes: { min: 15, max: 480 },
  password_min_length: { min: 8, max: 32 },
  max_failed_logins: { min: 3, max: 10 },
  lockout_duration_minutes: { min: 5, max: 1440 },
  agent_heartbeat_timeout_sec: { min: 30, max: 600 },
  agent_heartbeat_interval_sec: { min: 10, max: 300 },
  ingestion_max_batch_size: { min: 50, max: 2000 },
  rate_limit_per_agent: { min: 10, max: 1000 },
  detection_batch_interval_ms: { min: 500, max: 30000 },
  detection_max_workers: { min: 1, max: 16 },
  retention_days: { min: 1, max: 365 },
  retention_days_audit: { min: 30, max: 3650 },
  retention_days_playbooks: { min: 7, max: 365 },
  retention_days_reports: { min: 7, max: 365 },
};

export const SettingsPage: React.FC = () => {
  const { authFetch, user } = useAuth();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();
  const { preferences, updatePreferences } = usePreferences();
  const { tint, setTint, refraction, setRefraction, isChromium } = useLiquidGlass();
  const liquidPreviewRef = useLiquidGlassRef<HTMLDivElement>('ios');
  const { applyPlatformConfigPatch, refreshPlatformConfig } = usePlatformSettings();
  const { path, search } = useRouter();
  const isReduced = useReducedMotionPreference();

  const isAdmin = user?.role === 'ADMIN';

  // Active Category Section (supports ?section=account-security deep links)
  const [activeSection, setActiveSection] = useState<SettingsSection>(() => {
    if (typeof window !== 'undefined') {
      const sec = new URLSearchParams(window.location.search).get('section');
      if (
        sec === 'general' ||
        sec === 'appearance' ||
        sec === 'account-security' ||
        sec === 'security' ||
        sec === 'agent' ||
        sec === 'detection' ||
        sec === 'retention' ||
        sec === 'notifications'
      ) {
        return sec;
      }
    }
    return 'general';
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sec = new URLSearchParams(search || window.location.search).get('section');
    if (
      sec === 'general' ||
      sec === 'appearance' ||
      sec === 'account-security' ||
      sec === 'security' ||
      sec === 'agent' ||
      sec === 'detection' ||
      sec === 'retention' ||
      sec === 'notifications'
    ) {
      setActiveSection(sec);
    }
  }, [path, search]);

  // Backend System Settings
  const [, setSettings] = useState<AdminSystemSetting[]>([]);
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [initialFormValues, setInitialFormValues] = useState<Record<string, any>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Secret Key Edit Modal State
  const [isSecretKeyModalOpen, setIsSecretKeyModalOpen] = useState(false);
  const [newSecretKey, setNewSecretKey] = useState('');

  // Retention Purge State
  const [isRetentionModalOpen, setIsRetentionModalOpen] = useState(false);
  const [retentionSummary, setRetentionSummary] = useState<RetentionSummaryData | null>(null);
  const [isRetentionLoading, setIsRetentionLoading] = useState(false);

  // Fetch Global System Settings from Backend (admin-only endpoint)
  const fetchSettings = useCallback(async () => {
    if (!isAdmin) return;
    try {
      setIsLoading(true);
      const data = await getAdminSettings(authFetch);
      setSettings(data);

      const valMap: Record<string, any> = {};
      data.forEach((s) => {
        valMap[s.key] = s.value;
      });
      setFormValues(valMap);
      setInitialFormValues(valMap);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load system settings', 'Settings Load Failed');
    } finally {
      setIsLoading(false);
    }
  }, [authFetch, isAdmin, toast]);

  useEffect(() => {
    if (!isAdmin) return;
    fetchSettings();
  }, [fetchSettings, isAdmin]);

  // Track Unsaved Changes
  const hasUnsavedChanges = useMemo(() => {
    return Object.keys(formValues).some((key) => formValues[key] !== initialFormValues[key]);
  }, [formValues, initialFormValues]);

  const invalidNumericKeys = useMemo(() => {
    const invalid = new Set<string>();
    for (const [key, bounds] of Object.entries(NUMERIC_SETTING_BOUNDS)) {
      if (!(key in formValues)) continue;
      const val = formValues[key];
      if (val === '' || val === null || val === undefined) {
        invalid.add(key);
        continue;
      }
      const num = typeof val === 'number' ? val : Number(val);
      if (!Number.isFinite(num) || !Number.isInteger(num) || num < bounds.min || num > bounds.max) {
        invalid.add(key);
      }
    }
    return invalid;
  }, [formValues]);

  const hasInvalidNumericSettings = invalidNumericKeys.size > 0;

  // Update a single setting in formValues
  const handleSettingChange = (key: string, value: any) => {
    setFormValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleNumericSettingChange = (key: string, rawValue: string) => {
    if (rawValue.trim() === '') {
      setFormValues((prev) => ({ ...prev, [key]: '' }));
      return;
    }
    const parsed = Number.parseInt(rawValue, 10);
    if (Number.isNaN(parsed)) {
      return;
    }
    setFormValues((prev) => ({ ...prev, [key]: parsed }));
  };

  const handleNumericSettingBlur = (key: string) => {
    const bounds = NUMERIC_SETTING_BOUNDS[key];
    if (!bounds) return;
    const current = formValues[key];
    if (current === '' || current === null || current === undefined) return;
    const parsed = typeof current === 'number' ? current : Number.parseInt(String(current), 10);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.min(bounds.max, Math.max(bounds.min, parsed));
    if (clamped !== current) {
      setFormValues((prev) => ({ ...prev, [key]: clamped }));
    }
  };

  // Discard Unsaved Changes
  const handleDiscardChanges = () => {
    setFormValues({ ...initialFormValues });
    setNewSecretKey('');
    toast.info('Reverted uncommitted configuration changes', 'Changes Discarded');
  };

  // Save Modified Settings to Backend
  const handleSaveSettings = async () => {
    if (!isAdmin) {
      toast.error('Only administrators can modify platform configuration', 'Access Denied');
      return;
    }

    if (hasInvalidNumericSettings) {
      toast.error('Please enter valid numeric values within the allowed ranges before saving.', 'Validation Error');
      return;
    }

    try {
      setIsSaving(true);
      const updates = Object.keys(formValues)
        .filter((key) => formValues[key] !== initialFormValues[key])
        .map((key) => {
          const bounds = NUMERIC_SETTING_BOUNDS[key];
          if (bounds) {
            const parsed = Number.parseInt(String(formValues[key]), 10);
            const clamped = Math.min(bounds.max, Math.max(bounds.min, parsed));
            return { key, value: clamped };
          }
          return { key, value: formValues[key] };
        });

      if (updates.length === 0) return;

      const updated = await updateAdminSettings(authFetch, updates);
      setSettings(updated);

      const valMap: Record<string, any> = {};
      updated.forEach((s) => {
        valMap[s.key] = s.value;
      });
      setFormValues(valMap);
      setInitialFormValues(valMap);
      setNewSecretKey('');

      applyPlatformConfigPatch(valMap);
      refreshPlatformConfig().catch(() => { });

      toast.success(
        `Successfully applied and persisted ${updates.length} configuration parameter(s)`,
        'Settings Saved'
      );
    } catch (err: any) {
      toast.error(err.message || 'Failed to save configuration settings', 'Save Error');
    } finally {
      setIsSaving(false);
    }
  };

  // Save Analyst Personal Preferences
  const handleUpdatePreferences = (partial: Partial<AnalystPreferences>) => {
    updatePreferences(partial);
    toast.success('Analyst interface preferences applied', 'Preferences Updated');
  };

  // Retention Dry Run Analysis
  const handleRunRetentionDryRun = async () => {
    if (!isAdmin) {
      toast.error('Only administrators can execute retention policies', 'Access Denied');
      return;
    }
    try {
      setIsRetentionLoading(true);
      const summary = await executeRetentionCleanup(authFetch, { dryRun: true });
      setRetentionSummary(summary);
      setIsRetentionModalOpen(true);
    } catch (err: any) {
      toast.error(err.message || 'Failed to analyze retention candidate records', 'Analysis Failed');
    } finally {
      setIsRetentionLoading(false);
    }
  };

  // Live Retention Purge Execution
  const handleConfirmLiveRetention = async () => {
    if (!isAdmin) return;
    try {
      setIsRetentionLoading(true);
      await executeRetentionCleanup(authFetch, { dryRun: false });
      toast.success('Data retention purge executed successfully', 'Purge Complete');
    } catch (err: any) {
      toast.error(err.message || 'Data retention execution failed', 'Purge Error');
      throw err;
    } finally {
      setIsRetentionLoading(false);
    }
  };

  // Play Test Audio Chime
  const handleTestAudioChime = () => {
    if (playAlertChime('high')) {
      toast.info('Auditory alert chime played successfully', 'Sound Check');
    } else {
      toast.warning('Web Audio API not supported in this browser environment', 'Audio Unavailable');
    }
  };

  const navCategories = [
    { id: 'general', label: 'General', icon: Sliders, description: 'Platform identity, timezone & formats' },
    { id: 'appearance', label: 'Appearance', icon: Palette, description: 'Theme, density & motion preferences' },
    { id: 'account-security', label: 'Account Security', icon: Fingerprint, description: 'MFA, passkeys, sessions & login log' },
    { id: 'security', label: 'Security & Auth', icon: ShieldCheck, description: 'Session timeout, lockout & MFA policy' },
    { id: 'agent', label: 'Agent & Ingestion', icon: Server, description: 'Heartbeat, batch & rate thresholds' },
    { id: 'detection', label: 'Detection Engine', icon: Cpu, description: 'Evaluation cadence & shared keys' },
    { id: 'retention', label: 'Data & Retention', icon: Database, description: 'Event lifecycle & storage cleanup' },
    { id: 'notifications', label: 'Notifications', icon: Bell, description: 'In-app toasts & alert chimes' },
  ] as const;

  return (
    <div
      data-sx-scene="core"
      className="-m-6 min-h-[calc(100vh-3.5rem)] bg-transparent p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200"
    >

      <div className="relative z-10 w-full space-y-6 sm:space-y-8">
        {/* Header with Title and Unsaved Action Bar */}
        <SocPageHeader
          eyebrow="System Preferences"
          title="Application Settings"
          description="Configure platform behavior, detection engine parameters, ingestion thresholds, data retention policies, and analyst preferences."
          withDivider
          actions={
            <>
              {hasUnsavedChanges && (
                <span className="whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono text-xs font-semibold bg-[#4A111A]/15 dark:bg-[#4A111A]/55 text-[#4A111A] dark:text-[#FFF0DC]/90">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  <span>Unsaved Changes</span>
                </span>
              )}

              {hasUnsavedChanges && (
                <button
                  type="button"
                  onClick={handleDiscardChanges}
                  disabled={isSaving}
                  className="h-9 px-3.5 rounded-lg glass-pill text-foreground text-xs font-mono font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors duration-150 disabled:opacity-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  <span>Reset</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSaveSettings}
                disabled={!hasUnsavedChanges || hasInvalidNumericSettings || isSaving || !isAdmin}
                className={cn(
                  "h-9 px-4 rounded-lg text-xs font-semibold font-mono inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]",
                  hasUnsavedChanges && !hasInvalidNumericSettings && isAdmin
                    ? 'bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer shadow-xs'
                    : 'bg-[var(--card-subtle)] text-muted-foreground cursor-not-allowed'
                )}
              >
                <Save className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </>
          }
        />

        {/* Non-Admin Notice Banner */}
        {!isAdmin && (
          <div className="p-3.5 rounded-2xl border border-transparent bg-[#4A111A]/5 text-[#4A111A] dark:text-[#FFF0DC]/85 flex items-start gap-3 text-xs">
            <Info className="h-4 w-4 mt-0.5 shrink-0" strokeWidth={1.75} />
            <div>
              <span className="font-semibold">Analyst Mode: </span>
              Global platform parameters are displayed in read-only mode and require administrative privileges to modify. Your personal interface appearance, density, and sound preferences can be customized freely.
            </div>
          </div>
        )}

        {/* Master-Detail Settings Layout */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Navigation Category Sidebar (4 cols on desktop) */}
          <nav className="soc-card md:col-span-4 lg:col-span-3 p-2 space-y-1">
            {navCategories.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeSection === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveSection(cat.id as SettingsSection)}
                  className={cn(
                    "relative w-full flex items-start gap-3 p-3 rounded-lg text-left transition-colors duration-150 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]",
                    isActive
                      ? "text-primary-foreground font-semibold"
                      : "hover:bg-[var(--card-subtle)] text-muted-foreground hover:text-foreground"
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId={isReduced ? undefined : 'settings-nav-pill'}
                      transition={SPRINGS.tab}
                      className="absolute inset-0 rounded-lg bg-primary z-0"
                      aria-hidden="true"
                    />
                  )}
                  <div className="relative z-10 flex items-start gap-3 w-full">
                    <Icon className="h-4 w-4 mt-0.5 shrink-0" strokeWidth={1.75} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm leading-tight flex items-center gap-1.5">
                        <span>{cat.label}</span>
                        {(cat.id === 'appearance' || cat.id === 'account-security') && (
                          <span className={cn(
                            "text-[10px] px-1.5 py-0.5 rounded font-normal",
                            isActive ? "bg-[#FFF0DC]/15 dark:bg-[#0B090A]/15 text-primary-foreground" : "bg-[var(--card-subtle)] text-muted-foreground"
                          )}>
                            {cat.id === 'appearance' ? 'Local' : 'Personal'}
                          </span>
                        )}
                      </div>
                      <p className={cn("text-[11px] mt-0.5 truncate", isActive ? "opacity-80" : "text-muted-foreground/80")}>
                        {cat.description}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Active Settings Panel (8 cols on desktop) */}
          <div className="soc-card md:col-span-8 lg:col-span-9 p-6 min-h-[500px]">
            <AnimatePresence mode="wait">
              {/* 1. GENERAL CONFIGURATION */}
              {activeSection === 'general' && (
                <motion.div
                  key="general"
                  initial={{ opacity: 0, y: isReduced ? 0 : 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: isReduced ? 0 : -8 }}
                  transition={{ duration: DURATION.fast, ease: EASING.enter }}
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-base font-bold text-foreground flex items-center gap-2.5">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[rgba(121,11,19,0.10)] text-[#790B13] shadow-[inset_0_1px_0_rgba(255,240,220,0.85)] dark:bg-[rgba(121,11,19,0.28)] dark:text-[#FFF0DC] dark:shadow-[inset_0_0_0_1px_rgba(121,11,19,0.48)] shrink-0">
                        <Sliders className="h-4 w-4" />
                      </span>
                      General Platform Identity
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Configure organization labels, default timezones, date formatting, and startup landing page.
                    </p>
                  </div>

                  <div className="space-y-4 pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                          Enterprise Organization Name
                        </label>
                        <input
                          type="text"
                          disabled={!isAdmin || isLoading}
                          value={formValues.system_organization_name ?? ''}
                          onChange={(e) => handleSettingChange('system_organization_name', e.target.value)}
                          className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                          placeholder="e.g. SentinelX SOC Operations"
                        />
                        <span className="text-[11px] text-muted-foreground mt-1 block">
                          Displayed on top headers and executive compliance reports.
                        </span>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                          Platform Instance Title
                        </label>
                        <input
                          type="text"
                          disabled={!isAdmin || isLoading}
                          value={formValues.system_platform_title ?? 'SentinelX SOC Platform'}
                          onChange={(e) => handleSettingChange('system_platform_title', e.target.value)}
                          className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                          placeholder="SentinelX SOC Platform"
                        />
                        <span className="text-[11px] text-muted-foreground mt-1 block">
                          Platform title displayed across browser tabs.
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2">
                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                          Default Timezone
                        </label>
                        <AnimatedSelect
                          disabled={!isAdmin || isLoading}
                          value={formValues.system_default_timezone ?? 'UTC'}
                          onChange={(val) => handleSettingChange('system_default_timezone', val)}
                          options={[
                            { value: 'UTC', label: 'UTC (Universal Coordinated Time)' },
                            { value: 'America/New_York', label: 'America/New_York (EST/EDT)' },
                            { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
                            { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST)' },
                            { value: 'Asia/Tokyo', label: 'Asia/Tokyo (JST)' },
                            { value: 'Australia/Sydney', label: 'Australia/Sydney (AEST)' },
                          ]}
                          className="w-full"
                          size="md"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                          Datetime Format
                        </label>
                        <AnimatedSelect
                          disabled={!isAdmin || isLoading}
                          value={formValues.system_datetime_format ?? 'YYYY-MM-DD HH:mm:ss'}
                          onChange={(val) => handleSettingChange('system_datetime_format', val)}
                          options={[
                            { value: 'YYYY-MM-DD HH:mm:ss', label: 'YYYY-MM-DD HH:mm:ss (ISO 8601)' },
                            { value: 'DD/MM/YYYY HH:mm:ss', label: 'DD/MM/YYYY HH:mm:ss' },
                            { value: 'MM/DD/YYYY hh:mm:ss A', label: 'MM/DD/YYYY hh:mm:ss A' },
                          ]}
                          className="w-full"
                          size="md"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                          Default Landing Module
                        </label>
                        <AnimatedSelect
                          disabled={!isAdmin || isLoading}
                          value={formValues.system_default_landing_page ?? 'dashboard'}
                          onChange={(val) => handleSettingChange('system_default_landing_page', val)}
                          options={[
                            { value: 'dashboard', label: 'Executive Dashboard' },
                            { value: 'alerts', label: 'Alerts Triage' },
                            { value: 'incidents', label: 'Active Incidents' },
                            { value: 'events', label: 'Telemetry Events' },
                            { value: 'threat-intel', label: 'Threat Intelligence' },
                          ]}
                          className="w-full"
                          size="md"
                        />
                      </div>
                    </div>

                    <div className="pt-2">
                      <label className="block text-xs font-semibold text-foreground mb-1.5">
                        Security Warning & Compliance Banner
                      </label>
                      <textarea
                        disabled={!isAdmin || isLoading}
                        rows={2}
                        value={formValues.system_banner_message ?? ''}
                        onChange={(e) => handleSettingChange('system_banner_message', e.target.value)}
                        className="w-full p-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono disabled:opacity-60 resize-none"
                        placeholder="Security banner text shown upon analyst login..."
                      />
                      <span className="text-[11px] text-muted-foreground mt-1 block">
                        Mandatory compliance banner presented during analyst authentication.
                      </span>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* 2. APPEARANCE PREFERENCES */}
              {activeSection === 'appearance' && (
                <motion.div
                  key="appearance"
                  initial={{ opacity: 0, y: isReduced ? 0 : 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: isReduced ? 0 : -8 }}
                  transition={{ duration: DURATION.fast, ease: EASING.enter }}
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-base font-bold text-foreground flex items-center gap-2.5">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[rgba(121,11,19,0.10)] text-[#790B13] shadow-[inset_0_1px_0_rgba(255,240,220,0.85)] dark:bg-[rgba(121,11,19,0.28)] dark:text-[#FFF0DC] dark:shadow-[inset_0_0_0_1px_rgba(121,11,19,0.48)] shrink-0">
                        <Palette className="h-4 w-4" strokeWidth={1.75} />
                      </span>
                      Analyst Interface &amp; Appearance
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Personal display preferences stored on your workstation. Does not alter other analysts' environments.
                    </p>
                  </div>

                  <div className="space-y-6 pt-2">
                    {/* Theme Switcher */}
                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-2">
                        Theme Mode
                      </label>
                      <div className="grid grid-cols-2 gap-3 max-w-md">
                        <button
                          onClick={() => setTheme('dark')}
                          className={`p-3 rounded-lg border text-left transition-colors duration-150 flex items-center gap-3 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] ${theme === 'dark'
                            ? 'border-[var(--fg)] bg-primary text-primary-foreground font-semibold'
                            : 'border-[var(--line)] bg-[var(--card-subtle)] hover:bg-[var(--card)] text-foreground'
                            }`}
                        >
                          <div className="h-6 w-6 rounded-md bg-[#171416] border border-[#2B090E] flex items-center justify-center shrink-0">
                            <Moon className="h-3.5 w-3.5 text-[#FFF0DC]" strokeWidth={1.75} />
                          </div>
                          <div>
                            <div className="text-xs font-semibold">Dark Operations</div>
                            <div className={theme === 'dark' ? 'text-[11px] opacity-80' : 'text-[11px] text-muted-foreground'}>SOC Low-light mode</div>
                          </div>
                        </button>

                        <button
                          onClick={() => setTheme('light')}
                          className={`p-3 rounded-lg border text-left transition-colors duration-150 flex items-center gap-3 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] ${theme === 'light'
                            ? 'border-[var(--fg)] bg-primary text-primary-foreground font-semibold'
                            : 'border-[var(--line)] bg-[var(--card-subtle)] hover:bg-[var(--card)] text-foreground'
                            }`}
                        >
                          <div className="h-6 w-6 rounded-md bg-[#FFF0DC] border border-[#0B090A]/15 flex items-center justify-center shrink-0">
                            <Sun className="h-3.5 w-3.5 text-[#171416]" strokeWidth={1.75} />
                          </div>
                          <div>
                            <div className="text-xs font-semibold">Light Neutral</div>
                            <div className={theme === 'light' ? 'text-[11px] opacity-80' : 'text-[11px] text-muted-foreground'}>Bright ambient daylight</div>
                          </div>
                        </button>
                      </div>
                    </div>

                    {/* Table Density */}
                    <div className="pt-4 border-t border-[var(--line)]">
                      <label className="block text-xs font-semibold text-foreground mb-2">
                        Interface Table Density
                      </label>
                      <div className="grid grid-cols-2 gap-3 max-w-md">
                        <button
                          onClick={() => handleUpdatePreferences({ density: 'comfortable' })}
                          className={`p-3 rounded-lg border text-left transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] ${preferences.density === 'comfortable'
                            ? 'border-[var(--fg)] bg-primary text-primary-foreground font-semibold'
                            : 'border-[var(--line)] bg-[var(--card-subtle)] hover:bg-[var(--card)] text-foreground'
                            }`}
                        >
                          <div className="text-xs font-semibold">Comfortable</div>
                          <div className={preferences.density === 'comfortable' ? 'text-[11px] opacity-80' : 'text-[11px] text-muted-foreground'}>Standard spacing & padding</div>
                        </button>

                        <button
                          onClick={() => handleUpdatePreferences({ density: 'compact' })}
                          className={`p-3 rounded-lg border text-left transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] ${preferences.density === 'compact'
                            ? 'border-[var(--fg)] bg-primary text-primary-foreground font-semibold'
                            : 'border-[var(--line)] bg-[var(--card-subtle)] hover:bg-[var(--card)] text-foreground'
                            }`}
                        >
                          <div className="text-xs font-semibold">Compact SOC</div>
                          <div className={preferences.density === 'compact' ? 'text-[11px] opacity-80' : 'text-[11px] text-muted-foreground'}>Dense high-throughput view</div>
                        </button>
                      </div>
                    </div>

                    {/* Motion Preferences */}
                    <div className="pt-4 border-t border-[var(--line)]">
                      <label className="block text-xs font-semibold text-foreground mb-2">
                        Motion & Transitions
                      </label>
                      <div className="grid grid-cols-2 gap-3 max-w-md">
                        <button
                          onClick={() => handleUpdatePreferences({ motionPreference: 'standard' })}
                          className={`p-3 rounded-lg border text-left transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] ${preferences.motionPreference === 'standard'
                            ? 'border-[var(--fg)] bg-primary text-primary-foreground font-semibold'
                            : 'border-[var(--line)] bg-[var(--card-subtle)] hover:bg-[var(--card)] text-foreground'
                            }`}
                        >
                          <div className="text-xs font-semibold flex items-center gap-1.5">
                            <Sparkles className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                            <span>Standard Motion</span>
                          </div>
                          <div className={preferences.motionPreference === 'standard' ? 'text-[11px] opacity-80' : 'text-[11px] text-muted-foreground'}>Restrained UI transitions</div>
                        </button>

                        <button
                          onClick={() => handleUpdatePreferences({ motionPreference: 'reduced' })}
                          className={`p-3 rounded-lg border text-left transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] ${preferences.motionPreference === 'reduced'
                            ? 'border-[var(--fg)] bg-primary text-primary-foreground font-semibold'
                            : 'border-[var(--line)] bg-[var(--card-subtle)] hover:bg-[var(--card)] text-foreground'
                            }`}
                        >
                          <div className="text-xs font-semibold">Reduced Motion</div>
                          <div className={preferences.motionPreference === 'reduced' ? 'text-[11px] opacity-80' : 'text-[11px] text-muted-foreground'}>Instant non-animated transitions</div>
                        </button>
                      </div>
                    </div>

                    {/* Table Row Striping */}
                    <div className="pt-2 border-t border-border flex items-center justify-between max-w-md">
                      <div>
                        <div className="text-xs font-semibold text-foreground">Zebra Row Striping</div>
                        <div className="text-[11px] text-muted-foreground">Alternate background shading on dense telemetry tables</div>
                      </div>
                      <MotionSwitch
                        checked={preferences.tableStriping}
                        onChange={(checked) => handleUpdatePreferences({ tableStriping: checked })}
                        ariaLabel="Zebra Row Striping"
                        size="md"
                      />
                    </div>

                    {/* Sidebar Default State */}
                    <div className="pt-2 border-t border-border flex items-center justify-between max-w-md">
                      <div>
                        <div className="text-xs font-semibold text-foreground">Collapse Navigation Rail</div>
                        <div className="text-[11px] text-muted-foreground">Syncs sidebar layout across sessions (or toggle with Ctrl+B)</div>
                      </div>
                      <MotionSwitch
                        checked={preferences.sidebarState === 'collapsed'}
                        onChange={(checked) =>
                          handleUpdatePreferences({ sidebarState: checked ? 'collapsed' : 'expanded' })
                        }
                        ariaLabel="Collapse Navigation Rail"
                        size="md"
                      />
                    </div>

                    {/* Liquid Glass Optical Material (Clear <-> Tinted + Refraction) */}
                    <div className="pt-4 border-t border-border space-y-4 max-w-lg">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-xs font-semibold text-foreground">Liquid Glass Material</div>
                          <div className="text-[11px] text-muted-foreground">
                            Tune surface opacity from Clear glass to Tinted contrast, plus optical edge refraction
                          </div>
                        </div>
                        <span className="shrink-0 rounded-md border border-[var(--line)] bg-[var(--card-subtle)] px-2 py-0.5 text-[10px] font-mono text-muted-foreground">
                          {isChromium ? 'Optical SVG Lens' : 'Specular Fallback'}
                        </span>
                      </div>

                      {/* Clear <-> Tinted Slider */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <label htmlFor="lg-tint-slider" className="font-medium text-foreground">
                            Appearance Tone
                          </label>
                          <span className="font-mono text-muted-foreground">
                            {tint <= 0.45 ? 'Clear' : tint >= 1.2 ? 'Tinted' : 'Balanced'} ({tint.toFixed(2)})
                          </span>
                        </div>
                        <input
                          id="lg-tint-slider"
                          type="range"
                          min={0.15}
                          max={1.85}
                          step={0.05}
                          value={tint}
                          onChange={(e) => setTint(parseFloat(e.target.value))}
                          className="w-full accent-primary cursor-pointer"
                          aria-label="Liquid Glass Clear to Tinted appearance"
                        />
                        <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground">
                          <button
                            type="button"
                            onClick={() => setTint(0.25)}
                            className="hover:text-foreground cursor-pointer transition-colors"
                          >
                            Clear
                          </button>
                          <button
                            type="button"
                            onClick={() => setTint(0.65)}
                            className="hover:text-foreground cursor-pointer transition-colors"
                          >
                            Default
                          </button>
                          <button
                            type="button"
                            onClick={() => setTint(1.45)}
                            className="hover:text-foreground cursor-pointer transition-colors"
                          >
                            Tinted
                          </button>
                        </div>
                      </div>

                      {/* Edge Refraction Slider */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <label htmlFor="lg-refraction-slider" className="font-medium text-foreground">
                            Optical Edge Refraction
                          </label>
                          <span className="font-mono text-muted-foreground">
                            {refraction <= 0.01 ? 'Disabled' : `${refraction.toFixed(2)}x`}
                          </span>
                        </div>
                        <input
                          id="lg-refraction-slider"
                          type="range"
                          min={0}
                          max={1.8}
                          step={0.05}
                          value={refraction}
                          onChange={(e) => setRefraction(parseFloat(e.target.value))}
                          className="w-full accent-primary cursor-pointer"
                          aria-label="Liquid Glass optical edge refraction intensity"
                        />
                      </div>

                      {/* Interactive Live Sample */}
                      <div
                        className="relative overflow-hidden rounded-xl border border-[var(--line)] p-4 flex items-center justify-center"
                        style={{
                          backgroundImage:
                            'repeating-linear-gradient(125deg, rgba(74, 17, 26, 0.22) 0px, rgba(74, 17, 26, 0.22) 10px, transparent 10px, transparent 22px), linear-gradient(90deg, rgba(74, 17, 26, 0.16), rgba(74, 17, 26, 0.16))',
                        }}
                      >
                        <div
                          ref={liquidPreviewRef}
                          data-lg-adaptive="true"
                          data-lg-preview="true"
                          className="lg lg-pressable px-5 py-2.5 rounded-full text-xs font-medium text-foreground cursor-pointer select-none"
                        >
                          Press or hover to test Liquid Glass lensing
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* 3. ACCOUNT SECURITY (MFA, Passkeys, Sessions & Activity) */}
              {activeSection === 'account-security' && (
                <motion.div
                  key="account-security"
                  initial={{ opacity: 0, y: isReduced ? 0 : 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: isReduced ? 0 : -8 }}
                  transition={{ duration: DURATION.fast, ease: EASING.enter }}
                >
                  <AccountSecuritySection />
                </motion.div>
              )}

              {/* 4. SECURITY & AUTHENTICATION */}
              {activeSection === 'security' && (
                <motion.div
                  key="security"
                  initial={{ opacity: 0, y: isReduced ? 0 : 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: isReduced ? 0 : -8 }}
                  transition={{ duration: DURATION.fast, ease: EASING.enter }}
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-base font-bold text-foreground flex items-center gap-2.5">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[rgba(121,11,19,0.10)] text-[#790B13] shadow-[inset_0_1px_0_rgba(255,240,220,0.85)] dark:bg-[rgba(121,11,19,0.28)] dark:text-[#FFF0DC] dark:shadow-[inset_0_0_0_1px_rgba(121,11,19,0.48)] shrink-0">
                        <ShieldCheck className="h-4 w-4" />
                      </span>
                      Security & Authentication Governance
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Session duration timeouts, password complexity rules, lockout barriers, and multi-factor authentication.
                    </p>
                  </div>

                  <div className="space-y-5 pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                          Inactivity Session Timeout (Minutes)
                        </label>
                        <input
                          type="number"
                          min={15}
                          max={480}
                          disabled={!isAdmin || isLoading}
                          value={formValues.session_timeout_minutes ?? 60}
                          onChange={(e) => handleNumericSettingChange('session_timeout_minutes', e.target.value)}
                          onBlur={() => handleNumericSettingBlur('session_timeout_minutes')}
                          aria-invalid={invalidNumericKeys.has('session_timeout_minutes')}
                          className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                        />
                        <span className="text-[11px] text-muted-foreground mt-1 block">
                          Forces analyst re-authentication after inactivity window (15–480 mins).
                        </span>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                          Minimum Password Length
                        </label>
                        <input
                          type="number"
                          min={8}
                          max={32}
                          disabled={!isAdmin || isLoading}
                          value={formValues.password_min_length ?? 8}
                          onChange={(e) => handleNumericSettingChange('password_min_length', e.target.value)}
                          onBlur={() => handleNumericSettingBlur('password_min_length')}
                          aria-invalid={invalidNumericKeys.has('password_min_length')}
                          className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                        />
                        <span className="text-[11px] text-muted-foreground mt-1 block">
                          Enforced by Argon2id password validation rules (8–32 chars).
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                          Max Failed Logins Before Lockout
                        </label>
                        <input
                          type="number"
                          min={3}
                          max={10}
                          disabled={!isAdmin || isLoading}
                          value={formValues.max_failed_logins ?? 5}
                          onChange={(e) => handleNumericSettingChange('max_failed_logins', e.target.value)}
                          onBlur={() => handleNumericSettingBlur('max_failed_logins')}
                          aria-invalid={invalidNumericKeys.has('max_failed_logins')}
                          className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                        />
                        <span className="text-[11px] text-muted-foreground mt-1 block">
                          Consecutive invalid attempts before account status changes to LOCKED.
                        </span>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                          Lockout Duration (Minutes)
                        </label>
                        <input
                          type="number"
                          min={5}
                          max={1440}
                          disabled={!isAdmin || isLoading}
                          value={formValues.lockout_duration_minutes ?? 30}
                          onChange={(e) => handleNumericSettingChange('lockout_duration_minutes', e.target.value)}
                          onBlur={() => handleNumericSettingBlur('lockout_duration_minutes')}
                          aria-invalid={invalidNumericKeys.has('lockout_duration_minutes')}
                          className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                        />
                        <span className="text-[11px] text-muted-foreground mt-1 block">
                          Cool-off window before auto-unlock (or admin manual unlock).
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-border flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                          <Lock className="h-3.5 w-3.5 text-primary" />
                          <span>Enforce Multi-Factor Authentication (MFA)</span>
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          Mandate hardware key or TOTP token verification for all privileged roles.
                        </div>
                      </div>
                      <MotionSwitch
                        disabled={!isAdmin || isLoading}
                        checked={Boolean(formValues.mfa_enforced)}
                        onChange={(checked) => handleSettingChange('mfa_enforced', checked)}
                        ariaLabel="Enforce Multi-Factor Authentication"
                        size="md"
                      />
                    </div>
                  </div>
                </motion.div>
              )}

              {/* 4. AGENT & INGESTION */}
              {activeSection === 'agent' && (
                <motion.div
                  key="agent"
                  initial={{ opacity: 0, y: isReduced ? 0 : 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: isReduced ? 0 : -8 }}
                  transition={{ duration: DURATION.fast, ease: EASING.enter }}
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-base font-bold text-foreground flex items-center gap-2.5">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[rgba(121,11,19,0.10)] text-[#790B13] shadow-[inset_0_1px_0_rgba(255,240,220,0.85)] dark:bg-[rgba(121,11,19,0.28)] dark:text-[#FFF0DC] dark:shadow-[inset_0_0_0_1px_rgba(121,11,19,0.48)] shrink-0">
                        <Server className="h-4 w-4" />
                      </span>
                      Endpoint Agent & Telemetry Ingestion
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Configure Windows agent heartbeat thresholds, payload limits, rate limits, and transport security.
                    </p>
                  </div>

                  <div className="space-y-5 pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                          Agent Offline Timeout (Seconds)
                        </label>
                        <input
                          type="number"
                          min={30}
                          max={600}
                          disabled={!isAdmin || isLoading}
                          value={formValues.agent_heartbeat_timeout_sec ?? 90}
                          onChange={(e) => handleNumericSettingChange('agent_heartbeat_timeout_sec', e.target.value)}
                          onBlur={() => handleNumericSettingBlur('agent_heartbeat_timeout_sec')}
                          aria-invalid={invalidNumericKeys.has('agent_heartbeat_timeout_sec')}
                          className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                        />
                        <span className="text-[11px] text-muted-foreground mt-1 block">
                          Unresponsive period before an agent is transitioned from ONLINE to OFFLINE.
                        </span>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                          Target Heartbeat Interval (Seconds)
                        </label>
                        <input
                          type="number"
                          min={10}
                          max={300}
                          disabled={!isAdmin || isLoading}
                          value={formValues.agent_heartbeat_interval_sec ?? 30}
                          onChange={(e) => handleNumericSettingChange('agent_heartbeat_interval_sec', e.target.value)}
                          onBlur={() => handleNumericSettingBlur('agent_heartbeat_interval_sec')}
                          aria-invalid={invalidNumericKeys.has('agent_heartbeat_interval_sec')}
                          className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                        />
                        <span className="text-[11px] text-muted-foreground mt-1 block">
                          Recommended telemetry heartbeat cadence dispatched to Windows agents.
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                          Max Events Per Batch
                        </label>
                        <input
                          type="number"
                          min={50}
                          max={2000}
                          disabled={!isAdmin || isLoading}
                          value={formValues.ingestion_max_batch_size ?? 500}
                          onChange={(e) => handleNumericSettingChange('ingestion_max_batch_size', e.target.value)}
                          onBlur={() => handleNumericSettingBlur('ingestion_max_batch_size')}
                          aria-invalid={invalidNumericKeys.has('ingestion_max_batch_size')}
                          className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                        />
                        <span className="text-[11px] text-muted-foreground mt-1 block">
                          Ceiling limit on raw security events accepted in a single HTTP batch.
                        </span>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                          Rate Limit Per Agent (Batches / Minute)
                        </label>
                        <input
                          type="number"
                          min={10}
                          max={1000}
                          disabled={!isAdmin || isLoading}
                          value={formValues.rate_limit_per_agent ?? 100}
                          onChange={(e) => handleNumericSettingChange('rate_limit_per_agent', e.target.value)}
                          onBlur={() => handleNumericSettingBlur('rate_limit_per_agent')}
                          aria-invalid={invalidNumericKeys.has('rate_limit_per_agent')}
                          className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                        />
                        <span className="text-[11px] text-muted-foreground mt-1 block">
                          Defends ingestion gateway from flood or compromised endpoint loops.
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-border flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-foreground">
                          Enforce Strict TLS Transport
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          Mandate valid TLS/HTTPS certificates on remote network connections (disable plain HTTP).
                        </div>
                      </div>
                      <MotionSwitch
                        disabled={!isAdmin || isLoading}
                        checked={Boolean(formValues.agent_require_tls)}
                        onChange={(checked) => handleSettingChange('agent_require_tls', checked)}
                        ariaLabel="Enforce Strict TLS Transport"
                        size="md"
                      />
                    </div>
                  </div>
                </motion.div>
              )}

              {/* 5. DETECTION ENGINE */}
              {activeSection === 'detection' && (
                <motion.div
                  key="detection"
                  initial={{ opacity: 0, y: isReduced ? 0 : 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: isReduced ? 0 : -8 }}
                  transition={{ duration: DURATION.fast, ease: EASING.enter }}
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-base font-bold text-foreground flex items-center gap-2.5">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[rgba(121,11,19,0.10)] text-[#790B13] shadow-[inset_0_1px_0_rgba(255,240,220,0.85)] dark:bg-[rgba(121,11,19,0.28)] dark:text-[#FFF0DC] dark:shadow-[inset_0_0_0_1px_rgba(121,11,19,0.48)] shrink-0">
                        <Cpu className="h-4 w-4" />
                      </span>
                      Threat Detection Engine Parameters
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Tune rule evaluation frequency, parallel worker threads, alert deduplication, and internal API credentials.
                    </p>
                  </div>

                  <div className="space-y-5 pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                          Evaluation Batch Interval (Milliseconds)
                        </label>
                        <input
                          type="number"
                          min={500}
                          max={30000}
                          disabled={!isAdmin || isLoading}
                          value={formValues.detection_batch_interval_ms ?? 2000}
                          onChange={(e) => handleNumericSettingChange('detection_batch_interval_ms', e.target.value)}
                          onBlur={() => handleNumericSettingBlur('detection_batch_interval_ms')}
                          aria-invalid={invalidNumericKeys.has('detection_batch_interval_ms')}
                          className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                        />
                        <span className="text-[11px] text-muted-foreground mt-1 block">
                          Cadence for Python detection engine batch sweep over ingested events.
                        </span>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1.5">
                          Max Parallel Evaluation Workers
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={16}
                          disabled={!isAdmin || isLoading}
                          value={formValues.detection_max_workers ?? 4}
                          onChange={(e) => handleNumericSettingChange('detection_max_workers', e.target.value)}
                          onBlur={() => handleNumericSettingBlur('detection_max_workers')}
                          aria-invalid={invalidNumericKeys.has('detection_max_workers')}
                          className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                        />
                        <span className="text-[11px] text-muted-foreground mt-1 block">
                          Parallel thread pool allocated to evaluate complex correlation rules.
                        </span>
                      </div>
                    </div>

                    <div className="pt-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-xs font-semibold text-foreground">
                            Automatic Duplicate Alert Suppression
                          </div>
                          <div className="text-[11px] text-muted-foreground mt-0.5">
                            Group repeating identical alert triggers into an existing open alert to prevent alert fatigue.
                          </div>
                        </div>
                        <MotionSwitch
                          disabled={!isAdmin || isLoading}
                          checked={Boolean(formValues.alert_auto_suppress_duplicates ?? true)}
                          onChange={(checked) => handleSettingChange('alert_auto_suppress_duplicates', checked)}
                          ariaLabel="Automatic Duplicate Alert Suppression"
                          size="md"
                        />
                      </div>
                    </div>

                    {/* Sensitive Detection API Key */}
                    <div className="pt-4 border-t border-border">
                      <label className="block text-xs font-semibold text-foreground mb-1.5">
                        Detection Engine Shared API Key
                      </label>
                      <div className="flex items-center gap-2 max-w-lg">
                        <div className="relative flex-1">
                          <input
                            type="text"
                            readOnly
                            disabled
                            value={
                              formValues.detection_api_key !== initialFormValues.detection_api_key
                                ? '•••••••••••• (staged — unsaved)'
                                : '••••••••••••'
                            }
                            className="w-full h-9 px-3 rounded-lg border border-border bg-muted/60 text-xs font-mono text-muted-foreground tracking-widest"
                          />
                          <span className="absolute right-2.5 top-2 text-[10px] text-[#171416] dark:text-[#FFF0DC] font-semibold flex items-center gap-1">
                            <Lock className="h-3 w-3" />
                            AES-256 Encrypted
                          </span>
                        </div>

                        {isAdmin && (
                          <motion.button
                            whileHover={isReduced ? {} : { scale: 1.015 }}
                            whileTap={isReduced ? {} : { scale: 0.975 }}
                            onClick={() => {
                              setNewSecretKey('');
                              setIsSecretKeyModalOpen(true);
                            }}
                            className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none shadow-sm cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            <KeyRound className="h-3.5 w-3.5 shrink-0" />
                            <span>Change Key</span>
                          </motion.button>
                        )}
                      </div>
                      <span className="text-[11px] text-muted-foreground mt-1.5 block">
                        Encrypted at rest using AES-256-GCM. Used for mutual authentication between Node.js core and FastAPI detection worker.
                      </span>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* 6. DATA RETENTION & LIFECYCLE */}
              {activeSection === 'retention' && (
                <motion.div
                  key="retention"
                  initial={{ opacity: 0, y: isReduced ? 0 : 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: isReduced ? 0 : -8 }}
                  transition={{ duration: DURATION.fast, ease: EASING.enter }}
                  className="space-y-6"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-base font-bold text-foreground flex items-center gap-2.5">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[rgba(121,11,19,0.10)] text-[#790B13] shadow-[inset_0_1px_0_rgba(255,240,220,0.85)] dark:bg-[rgba(121,11,19,0.28)] dark:text-[#FFF0DC] dark:shadow-[inset_0_0_0_1px_rgba(121,11,19,0.48)] shrink-0">
                          <Database className="h-4 w-4" />
                        </span>
                        Data Retention & Storage Lifecycle
                      </h2>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Manage automated Time-To-Live (TTL) retention windows and trigger storage maintenance purges.
                      </p>
                    </div>

                    {isAdmin && (
                      <motion.button
                        whileHover={isReduced ? {} : { scale: 1.015 }}
                        whileTap={isReduced ? {} : { scale: 0.975 }}
                        onClick={handleRunRetentionDryRun}
                        disabled={isRetentionLoading}
                        className="group relative overflow-hidden h-9 px-3.5 rounded-lg border border-[var(--line)] bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors shadow-sm disabled:opacity-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                      >
                        <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-[#FFF0DC]/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
                        <Database className="h-3.5 w-3.5 transition-transform duration-200 group-hover:rotate-12 shrink-0" />
                        <span>{isRetentionLoading ? 'Analyzing...' : 'Retention Analysis (Dry Run)'}</span>
                      </motion.button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">
                        Security Events TTL (Days)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        disabled={!isAdmin || isLoading}
                        value={formValues.retention_days ?? 14}
                        onChange={(e) => handleNumericSettingChange('retention_days', e.target.value)}
                        onBlur={() => handleNumericSettingBlur('retention_days')}
                        aria-invalid={invalidNumericKeys.has('retention_days')}
                        className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                      />
                      <span className="text-[11px] text-muted-foreground mt-1 block">
                        Raw telemetry event storage window. Events linked to active incidents or evidence are preserved.
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">
                        Audit Logs Retention (Days)
                      </label>
                      <input
                        type="number"
                        min={30}
                        max={3650}
                        disabled={!isAdmin || isLoading}
                        value={formValues.retention_days_audit ?? 90}
                        onChange={(e) => handleNumericSettingChange('retention_days_audit', e.target.value)}
                        onBlur={() => handleNumericSettingBlur('retention_days_audit')}
                        aria-invalid={invalidNumericKeys.has('retention_days_audit')}
                        className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                      />
                      <span className="text-[11px] text-muted-foreground mt-1 block">
                        Retention window for administrative actions and security mutation audit trails.
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">
                        Playbook Executions Retention (Days)
                      </label>
                      <input
                        type="number"
                        min={7}
                        max={365}
                        disabled={!isAdmin || isLoading}
                        value={formValues.retention_days_playbooks ?? 60}
                        onChange={(e) => handleNumericSettingChange('retention_days_playbooks', e.target.value)}
                        onBlur={() => handleNumericSettingBlur('retention_days_playbooks')}
                        aria-invalid={invalidNumericKeys.has('retention_days_playbooks')}
                        className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                      />
                      <span className="text-[11px] text-muted-foreground mt-1 block">
                        Historical playbook run logs and automated step execution outputs.
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">
                        Generated Report Files Retention (Days)
                      </label>
                      <input
                        type="number"
                        min={7}
                        max={365}
                        disabled={!isAdmin || isLoading}
                        value={formValues.retention_days_reports ?? 30}
                        onChange={(e) => handleNumericSettingChange('retention_days_reports', e.target.value)}
                        onBlur={() => handleNumericSettingBlur('retention_days_reports')}
                        aria-invalid={invalidNumericKeys.has('retention_days_reports')}
                        className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                      />
                      <span className="text-[11px] text-muted-foreground mt-1 block">
                        Retention period for exported executive summary and compliance documents.
                      </span>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-transparent bg-[#4A111A]/5 text-xs text-[#4A111A] dark:text-[#FFF0DC]/90 space-y-1">
                    <div className="font-semibold flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4" />
                      Evidentiary Safeguards Active
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      SentinelX retention sweeps automatically identify and protect all security events attached to active incidents or forensic evidence records from accidental purging, ensuring continuous chain-of-custody compliance.
                    </p>
                  </div>
                </motion.div>
              )}

              {/* 7. NOTIFICATIONS & ALERTS */}
              {activeSection === 'notifications' && (
                <motion.div
                  key="notifications"
                  initial={{ opacity: 0, y: isReduced ? 0 : 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: isReduced ? 0 : -8 }}
                  transition={{ duration: DURATION.fast, ease: EASING.enter }}
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-base font-bold text-foreground flex items-center gap-2.5">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[rgba(121,11,19,0.10)] text-[#790B13] shadow-[inset_0_1px_0_rgba(255,240,220,0.85)] dark:bg-[rgba(121,11,19,0.28)] dark:text-[#FFF0DC] dark:shadow-[inset_0_0_0_1px_rgba(121,11,19,0.48)] shrink-0">
                        <Bell className="h-4 w-4" />
                      </span>
                      Alert & Notification Preferences
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Configure real-time in-app toast banners, severity filter thresholds, and auditory alert chimes.
                    </p>
                  </div>

                  <div className="space-y-5 pt-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-foreground">
                          Real-Time In-App Alert Banners
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          Display toast popups when high or critical security alerts trigger in the SOC.
                        </div>
                      </div>
                      <MotionSwitch
                        checked={Boolean(formValues.notifications_enabled ?? true)}
                        onChange={(checked) => handleSettingChange('notifications_enabled', checked)}
                        disabled={!isAdmin || isLoading}
                        ariaLabel="Real-Time In-App Alert Banners"
                        size="md"
                      />
                    </div>

                    <div className="pt-3 border-t border-border">
                      <label className="block text-xs font-semibold text-foreground mb-1.5">
                        Minimum Notification Severity
                      </label>
                      <AnimatedSelect
                        value={formValues.notifications_min_severity ?? 'HIGH'}
                        onChange={(val) => handleSettingChange('notifications_min_severity', val)}
                        disabled={!isAdmin || isLoading}
                        options={[
                          { value: 'LOW', label: 'LOW (All alert events)' },
                          { value: 'MEDIUM', label: 'MEDIUM (Medium, High & Critical)' },
                          { value: 'HIGH', label: 'HIGH (High & Critical only)' },
                          { value: 'CRITICAL', label: 'CRITICAL (Critical severity only)' },
                        ]}
                        className="w-full sm:w-64"
                        size="md"
                      />
                      <span className="text-[11px] text-muted-foreground mt-1 block">
                        Suppresses visual notification banners for lower-priority informational items.
                      </span>
                    </div>

                    <div className="pt-3 border-t border-border flex items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-semibold text-foreground flex items-center gap-2 flex-wrap">
                          {preferences.soundEnabled ? (
                            <Volume2 className="h-3.5 w-3.5 text-primary" />
                          ) : (
                            <VolumeX className="h-3.5 w-3.5 text-muted-foreground" />
                          )}
                          <span>Critical Alert Auditory Chime</span>
                          <span className="px-1.5 py-0.5 rounded bg-[var(--card-subtle)] border border-[var(--line)] font-mono text-[10px] font-medium text-muted-foreground">
                            Personal · Auto-saved
                          </span>
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          Plays an audio alert tone in your browser when critical events arrive. Saved per analyst automatically.
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={handleTestAudioChime}
                          className="h-7 px-2.5 rounded-lg border border-[var(--line)] bg-[var(--card-subtle)] hover:bg-[var(--card)] text-[11px] font-semibold text-muted-foreground hover:text-foreground inline-flex items-center justify-center gap-1 whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                        >
                          <Volume2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                          <span>Test</span>
                        </button>

                        <MotionSwitch
                          checked={preferences.soundEnabled}
                          onChange={(checked) => handleUpdatePreferences({ soundEnabled: checked })}
                          ariaLabel="Critical Alert Auditory Chime"
                          size="md"
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Change Sensitive Key Modal */}
      <MotionModal
        isOpen={isSecretKeyModalOpen}
        onClose={() => {
          setNewSecretKey('');
          setIsSecretKeyModalOpen(false);
        }}
        maxWidthClassName="max-w-md"
        ariaLabel="Rotate Detection Shared Key"
        className="p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-[var(--card-subtle)] text-foreground">
            <KeyRound className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </div>
          <h3 className="text-base font-bold text-foreground">Rotate Detection Shared Key</h3>
        </div>
        <p className="text-xs text-muted-foreground">
          Enter the new shared API key for pipeline communications. This secret will be encrypted using authenticated AES-256-GCM before saving to the database.
        </p>

        <div>
          <label className="block text-xs font-semibold text-foreground mb-1.5">New API Key Secret</label>
          <input
            type="password"
            value={newSecretKey}
            onChange={(e) => setNewSecretKey(e.target.value)}
            placeholder="sk_live_sentinelx_..."
            className="w-full h-9 px-3 rounded-lg border border-[var(--line)] bg-[var(--card-subtle)] text-xs font-mono text-foreground focus:outline-none focus:border-[var(--fg)]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              setNewSecretKey('');
              setIsSecretKeyModalOpen(false);
            }}
            className="h-9 px-4 rounded-lg glass-pill text-xs font-semibold text-foreground inline-flex items-center justify-center whitespace-nowrap select-none leading-none cursor-pointer transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
          >
            <span>Cancel</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!newSecretKey.trim()) {
                toast.error('API key cannot be empty', 'Validation Error');
                return;
              }
              handleSettingChange('detection_api_key', newSecretKey.trim());
              setNewSecretKey('');
              setIsSecretKeyModalOpen(false);
              toast.success('Updated detection API key staged. Click Save Changes to commit.', 'Key Staged');
            }}
            className="h-9 px-4 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap select-none leading-none cursor-pointer transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
          >
            <span>Stage Key</span>
          </button>
        </div>
      </MotionModal>

      {/* Retention Purge Modal */}
      <RetentionPurgeModal
        isOpen={isRetentionModalOpen}
        onClose={() => setIsRetentionModalOpen(false)}
        onConfirmLivePurge={handleConfirmLiveRetention}
        summary={retentionSummary}
        isLoading={isRetentionLoading}
      />
    </div>
  );
};

export default SettingsPage;