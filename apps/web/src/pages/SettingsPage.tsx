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
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/toast/ToastContext';
import { useTheme } from '../context/ThemeContext';
import { SocAmbientBackdrop } from '../components/dashboard/SocAmbientBackdrop';
import { useReducedMotionPreference } from '../lib/motion';
import { cn } from '../lib/utils';

import {
  getAdminSettings,
  updateAdminSettings,
  executeRetentionCleanup,
} from '../services/api';
import { AdminSystemSetting, RetentionSummaryData } from '../types/admin';
import { RetentionPurgeModal } from '../components/admin/RetentionPurgeModal';
import { MotionSwitch, AnimatedSelect } from '../components/common';

type SettingsSection =
  | 'general'
  | 'appearance'
  | 'security'
  | 'agent'
  | 'detection'
  | 'retention'
  | 'notifications';

interface AnalystPreferences {
  density: 'comfortable' | 'compact';
  sidebarState: 'expanded' | 'collapsed';
  motionPreference: 'standard' | 'reduced';
  tableStriping: boolean;
  soundEnabled: boolean;
}

const DEFAULT_PREFERENCES: AnalystPreferences = {
  density: 'comfortable',
  sidebarState: 'expanded',
  motionPreference: 'standard',
  tableStriping: true,
  soundEnabled: true,
};

export const SettingsPage: React.FC = () => {
  const { authFetch, user } = useAuth();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();
  const isReduced = useReducedMotionPreference();

  const isAdmin = user?.role === 'ADMIN';

  // Active Category Section
  const [activeSection, setActiveSection] = useState<SettingsSection>('general');

  // Backend System Settings
  const [, setSettings] = useState<AdminSystemSetting[]>([]);
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [initialFormValues, setInitialFormValues] = useState<Record<string, any>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Local Analyst Preferences (stored per user in localStorage)
  const prefKey = useMemo(() => `sentinelx_prefs_${user?.id || 'guest'}`, [user?.id]);
  const [preferences, setPreferences] = useState<AnalystPreferences>(() => {
    try {
      const stored = localStorage.getItem(prefKey);
      return stored ? { ...DEFAULT_PREFERENCES, ...JSON.parse(stored) } : DEFAULT_PREFERENCES;
    } catch {
      return DEFAULT_PREFERENCES;
    }
  });

  // Secret Key Edit Modal State
  const [isSecretKeyModalOpen, setIsSecretKeyModalOpen] = useState(false);
  const [newSecretKey, setNewSecretKey] = useState('');

  // Retention Purge State
  const [isRetentionModalOpen, setIsRetentionModalOpen] = useState(false);
  const [retentionSummary, setRetentionSummary] = useState<RetentionSummaryData | null>(null);
  const [isRetentionLoading, setIsRetentionLoading] = useState(false);

  // Scroll tracking for SocAmbientBackdrop 60fps parallax
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [scrollY, setScrollY] = useState<number>(0);

  useEffect(() => {
    const scrollContainer = document.querySelector('main') || window;
    const handleScroll = () => {
      let progress = 0;
      let yOffset = 0;
      if (scrollContainer instanceof HTMLElement) {
        const { scrollTop, scrollHeight, clientHeight } = scrollContainer;
        yOffset = scrollTop;
        const maxScroll = scrollHeight - clientHeight;
        if (maxScroll > 0) progress = Math.min(1, Math.max(0, scrollTop / maxScroll));
      } else {
        const docElem = document.documentElement;
        yOffset = window.scrollY;
        const maxScroll = docElem.scrollHeight - window.innerHeight;
        if (maxScroll > 0) progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      }
      setScrollProgress(progress);
      setScrollY(yOffset);
    };

    scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => scrollContainer.removeEventListener('scroll', handleScroll);
  }, []);

  // Fetch Global System Settings from Backend
  const fetchSettings = useCallback(async () => {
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
  }, [authFetch, toast]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  // Track Unsaved Changes
  const hasUnsavedChanges = useMemo(() => {
    return Object.keys(formValues).some((key) => formValues[key] !== initialFormValues[key]);
  }, [formValues, initialFormValues]);

  // Update a single setting in formValues
  const handleSettingChange = (key: string, value: any) => {
    setFormValues((prev) => ({ ...prev, [key]: value }));
  };

  // Discard Unsaved Changes
  const handleDiscardChanges = () => {
    setFormValues({ ...initialFormValues });
    toast.info('Reverted uncommitted configuration changes', 'Changes Discarded');
  };

  // Save Modified Settings to Backend
  const handleSaveSettings = async () => {
    if (!isAdmin) {
      toast.error('Only administrators can modify platform configuration', 'Access Denied');
      return;
    }

    try {
      setIsSaving(true);
      const updates = Object.keys(formValues)
        .filter((key) => formValues[key] !== initialFormValues[key])
        .map((key) => ({ key, value: formValues[key] }));

      if (updates.length === 0) return;

      const updated = await updateAdminSettings(authFetch, updates);
      setSettings(updated);

      const valMap: Record<string, any> = {};
      updated.forEach((s) => {
        valMap[s.key] = s.value;
      });
      setFormValues(valMap);
      setInitialFormValues(valMap);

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
    const updated = { ...preferences, ...partial };
    setPreferences(updated);
    try {
      localStorage.setItem(prefKey, JSON.stringify(updated));
      toast.success('Analyst interface preferences saved', 'Preferences Updated');
    } catch {
      // Ignored
    }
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
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime); // A5
      osc.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + 0.35); // A4
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.35);
      toast.info('Auditory alert chime played successfully', 'Sound Check');
    } catch {
      toast.warning('Web Audio API not supported in this browser environment', 'Audio Unavailable');
    }
  };

  const navCategories = [
    { id: 'general', label: 'General', icon: Sliders, description: 'Platform identity, timezone & formats' },
    { id: 'appearance', label: 'Appearance', icon: Palette, description: 'Theme, density & motion preferences' },
    { id: 'security', label: 'Security & Auth', icon: ShieldCheck, description: 'Session timeout, lockout & MFA' },
    { id: 'agent', label: 'Agent & Ingestion', icon: Server, description: 'Heartbeat, batch & rate thresholds' },
    { id: 'detection', label: 'Detection Engine', icon: Cpu, description: 'Evaluation cadence & shared keys' },
    { id: 'retention', label: 'Data & Retention', icon: Database, description: 'Event lifecycle & storage cleanup' },
    { id: 'notifications', label: 'Notifications', icon: Bell, description: 'In-app toasts & alert chimes' },
  ] as const;

  return (
    <div className="-m-6 min-h-[calc(100vh-3.5rem)] bg-[#F7F6F2] dark:bg-[#08090D] p-6 text-foreground relative flex flex-col space-y-6 pb-20 transition-colors duration-200">
      {/* Real-time 3D Ambient Backdrop with 60fps parallax */}
      <SocAmbientBackdrop scrollProgress={scrollProgress} scrollY={scrollY} />

      <div className="relative z-10 max-w-7xl mx-auto w-full space-y-6">
        {/* Header with Title and Unsaved Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <Sliders className="h-5 w-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Application Settings
              </h1>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
                Configuration
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Configure platform behavior, detection engine parameters, ingestion thresholds, data retention policies, and analyst preferences.
            </p>
          </div>

          {/* Action Bar (Save / Discard) */}
          <div className="flex items-center gap-2 self-start sm:self-center">
            {hasUnsavedChanges && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 animate-pulse">
                <AlertTriangle className="h-3 w-3" />
                Unsaved Changes
              </span>
            )}

            {hasUnsavedChanges && (
              <motion.button
                whileHover={isReduced ? {} : { scale: 1.03, y: -1 }}
                whileTap={isReduced ? {} : { scale: 0.96, y: 1 }}
                onClick={handleDiscardChanges}
                disabled={isSaving}
                className="group relative overflow-hidden h-9 px-3.5 rounded-lg border border-border bg-card/80 hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
                <RotateCcw className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-rotate-90" />
                <span>Reset</span>
              </motion.button>
            )}

            <motion.button
              whileHover={isReduced || !hasUnsavedChanges || isSaving || !isAdmin ? {} : { scale: 1.03, y: -1 }}
              whileTap={isReduced || !hasUnsavedChanges || isSaving || !isAdmin ? {} : { scale: 0.96, y: 1 }}
              onClick={handleSaveSettings}
              disabled={!hasUnsavedChanges || isSaving || !isAdmin}
              className={cn(
                "group relative overflow-hidden h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm",
                hasUnsavedChanges && isAdmin
                  ? 'bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer'
                  : 'bg-muted text-muted-foreground cursor-not-allowed border border-border'
              )}
            >
              {hasUnsavedChanges && isAdmin && (
                <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
              )}
              <Save className="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110" />
              <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
            </motion.button>
          </div>
        </div>

        {/* Non-Admin Notice Banner */}
        {!isAdmin && (
          <div className="p-3.5 rounded-xl border border-blue-500/20 bg-blue-500/5 text-blue-600 dark:text-blue-400 flex items-start gap-3 text-xs">
            <Info className="h-4 w-4 mt-0.5 shrink-0" />
            <div>
              <span className="font-semibold">Analyst Mode: </span>
              Global platform parameters are displayed in read-only mode and require administrative privileges to modify. Your personal interface appearance, density, and sound preferences can be customized freely.
            </div>
          </div>
        )}

        {/* Master-Detail Settings Layout */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Navigation Category Sidebar (4 cols on desktop) */}
          <nav className="md:col-span-4 lg:col-span-3 rounded-2xl border border-border bg-card/60 backdrop-blur-md p-2 space-y-1 shadow-sm">
            {navCategories.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeSection === cat.id;
              return (
                <motion.button
                  key={cat.id}
                  whileHover={isReduced ? {} : { x: 2 }}
                  whileTap={isReduced ? {} : { scale: 0.98 }}
                  onClick={() => setActiveSection(cat.id as SettingsSection)}
                  className={cn(
                    "group relative overflow-hidden w-full flex items-start gap-3 p-3 rounded-xl text-left transition-colors cursor-pointer select-none",
                    isActive
                      ? "text-primary font-semibold"
                      : "hover:bg-muted/60 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
                  {isActive && (
                    <motion.div
                      layoutId="settings-nav-pill"
                      className="absolute inset-0 z-0 rounded-xl bg-primary/10 border border-primary/25 dark:bg-white/[0.06] dark:border-white/10"
                      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                    />
                  )}
                  <div className="relative z-10 flex items-start gap-3 w-full">
                    <Icon className={cn("h-4 w-4 mt-0.5 shrink-0 transition-transform duration-200 group-hover:scale-110", isActive ? "text-primary" : "")} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm leading-tight flex items-center gap-1.5">
                        <span>{cat.label}</span>
                        {cat.id === 'appearance' && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-muted font-normal text-muted-foreground">
                            Local
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground/80 mt-0.5 truncate">
                        {cat.description}
                      </p>
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </nav>

          {/* Active Settings Panel (8 cols on desktop) */}
          <div className="md:col-span-8 lg:col-span-9 rounded-2xl border border-border bg-card/60 backdrop-blur-md p-6 shadow-sm min-h-[500px]">
            <AnimatePresence mode="wait">
              {/* 1. GENERAL CONFIGURATION */}
              {activeSection === 'general' && (
                <motion.div
                  key="general"
                  initial={{ opacity: 0, y: isReduced ? 0 : 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: isReduced ? 0 : -8 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                      <Sliders className="h-4 w-4 text-primary" />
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
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                      <Palette className="h-4 w-4 text-primary" />
                      Analyst Interface & Appearance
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
                      <div className="grid grid-cols-2 gap-4 max-w-md">
                        <motion.button
                          whileHover={isReduced ? {} : { scale: 1.02, y: -1 }}
                          whileTap={isReduced ? {} : { scale: 0.96 }}
                          onClick={() => setTheme('dark')}
                          className={`group relative overflow-hidden p-3.5 rounded-xl border text-left transition-all flex items-center gap-3 cursor-pointer ${
                            theme === 'dark'
                              ? 'border-primary bg-primary/10 text-primary font-semibold shadow-xs'
                              : 'border-border bg-card hover:bg-muted text-muted-foreground'
                          }`}
                        >
                          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
                          <div className="h-5 w-5 rounded-md bg-[#08090D] border border-border flex items-center justify-center text-xs shrink-0">
                            🌙
                          </div>
                          <div className="relative z-10">
                            <div className="text-xs font-bold text-foreground">Dark Operations</div>
                            <div className="text-[11px] text-muted-foreground">SOC Low-light mode</div>
                          </div>
                        </motion.button>

                        <motion.button
                          whileHover={isReduced ? {} : { scale: 1.02, y: -1 }}
                          whileTap={isReduced ? {} : { scale: 0.96 }}
                          onClick={() => setTheme('light')}
                          className={`group relative overflow-hidden p-3.5 rounded-xl border text-left transition-all flex items-center gap-3 cursor-pointer ${
                            theme === 'light'
                              ? 'border-primary bg-primary/10 text-primary font-semibold shadow-xs'
                              : 'border-border bg-card hover:bg-muted text-muted-foreground'
                          }`}
                        >
                          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
                          <div className="h-5 w-5 rounded-md bg-[#F7F6F2] border border-border flex items-center justify-center text-xs shrink-0">
                            ☀️
                          </div>
                          <div className="relative z-10">
                            <div className="text-xs font-bold text-foreground">Light High-Contrast</div>
                            <div className="text-[11px] text-muted-foreground">Bright ambient daylight</div>
                          </div>
                        </motion.button>
                      </div>
                    </div>

                    {/* Table Density */}
                    <div className="pt-2 border-t border-border">
                      <label className="block text-xs font-semibold text-foreground mb-2">
                        Interface Table Density
                      </label>
                      <div className="grid grid-cols-2 gap-4 max-w-md">
                        <motion.button
                          whileHover={isReduced ? {} : { scale: 1.02, y: -1 }}
                          whileTap={isReduced ? {} : { scale: 0.96 }}
                          onClick={() => handleUpdatePreferences({ density: 'comfortable' })}
                          className={`group relative overflow-hidden p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            preferences.density === 'comfortable'
                              ? 'border-primary bg-primary/10 text-primary font-semibold shadow-xs'
                              : 'border-border bg-card hover:bg-muted text-muted-foreground'
                          }`}
                        >
                          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
                          <div className="relative z-10">
                            <div className="text-xs font-bold text-foreground">Comfortable</div>
                            <div className="text-[11px] text-muted-foreground">Standard spacing & padding</div>
                          </div>
                        </motion.button>

                        <motion.button
                          whileHover={isReduced ? {} : { scale: 1.02, y: -1 }}
                          whileTap={isReduced ? {} : { scale: 0.96 }}
                          onClick={() => handleUpdatePreferences({ density: 'compact' })}
                          className={`group relative overflow-hidden p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            preferences.density === 'compact'
                              ? 'border-primary bg-primary/10 text-primary font-semibold shadow-xs'
                              : 'border-border bg-card hover:bg-muted text-muted-foreground'
                          }`}
                        >
                          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
                          <div className="relative z-10">
                            <div className="text-xs font-bold text-foreground">Compact SOC</div>
                            <div className="text-[11px] text-muted-foreground">Dense high-throughput view</div>
                          </div>
                        </motion.button>
                      </div>
                    </div>

                    {/* Motion & Visual Physics */}
                    <div className="pt-2 border-t border-border">
                      <label className="block text-xs font-semibold text-foreground mb-2">
                        Motion & Fluid Physics
                      </label>
                      <div className="grid grid-cols-2 gap-4 max-w-md">
                        <motion.button
                          whileHover={isReduced ? {} : { scale: 1.02, y: -1 }}
                          whileTap={isReduced ? {} : { scale: 0.96 }}
                          onClick={() => handleUpdatePreferences({ motionPreference: 'standard' })}
                          className={`group relative overflow-hidden p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            preferences.motionPreference === 'standard'
                              ? 'border-primary bg-primary/10 text-primary font-semibold shadow-xs'
                              : 'border-border bg-card hover:bg-muted text-muted-foreground'
                          }`}
                        >
                          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
                          <div className="relative z-10">
                            <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                              <Sparkles className="h-3.5 w-3.5 text-primary" />
                              <span>Standard Motion</span>
                            </div>
                            <div className="text-[11px] text-muted-foreground">Physics springs & ambient depth</div>
                          </div>
                        </motion.button>

                        <motion.button
                          whileHover={isReduced ? {} : { scale: 1.02, y: -1 }}
                          whileTap={isReduced ? {} : { scale: 0.96 }}
                          onClick={() => handleUpdatePreferences({ motionPreference: 'reduced' })}
                          className={`group relative overflow-hidden p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            preferences.motionPreference === 'reduced'
                              ? 'border-primary bg-primary/10 text-primary font-semibold shadow-xs'
                              : 'border-border bg-card hover:bg-muted text-muted-foreground'
                          }`}
                        >
                          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
                          <div className="relative z-10">
                            <div className="text-xs font-bold text-foreground">Reduced Motion</div>
                            <div className="text-[11px] text-muted-foreground">Instant non-animated transitions</div>
                          </div>
                        </motion.button>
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
                  </div>
                </motion.div>
              )}

              {/* 3. SECURITY & AUTHENTICATION */}
              {activeSection === 'security' && (
                <motion.div
                  key="security"
                  initial={{ opacity: 0, y: isReduced ? 0 : 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: isReduced ? 0 : -8 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-primary" />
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
                          onChange={(e) => handleSettingChange('session_timeout_minutes', parseInt(e.target.value, 10))}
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
                          onChange={(e) => handleSettingChange('password_min_length', parseInt(e.target.value, 10))}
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
                          onChange={(e) => handleSettingChange('max_failed_logins', parseInt(e.target.value, 10))}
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
                          onChange={(e) => handleSettingChange('lockout_duration_minutes', parseInt(e.target.value, 10))}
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
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                      <Server className="h-4 w-4 text-primary" />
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
                          onChange={(e) => handleSettingChange('agent_heartbeat_timeout_sec', parseInt(e.target.value, 10))}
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
                          onChange={(e) => handleSettingChange('agent_heartbeat_interval_sec', parseInt(e.target.value, 10))}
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
                          onChange={(e) => handleSettingChange('ingestion_max_batch_size', parseInt(e.target.value, 10))}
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
                          onChange={(e) => handleSettingChange('rate_limit_per_agent', parseInt(e.target.value, 10))}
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
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                      <Cpu className="h-4 w-4 text-primary" />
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
                          onChange={(e) => handleSettingChange('detection_batch_interval_ms', parseInt(e.target.value, 10))}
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
                          onChange={(e) => handleSettingChange('detection_max_workers', parseInt(e.target.value, 10))}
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
                            value={formValues.detection_api_key ?? '••••••••••••'}
                            className="w-full h-9 px-3 rounded-lg border border-border bg-muted/60 text-xs font-mono text-muted-foreground tracking-widest"
                          />
                          <span className="absolute right-2.5 top-2 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                            <Lock className="h-3 w-3" />
                            AES-256 Encrypted
                          </span>
                        </div>

                        {isAdmin && (
                          <button
                            onClick={() => {
                              setNewSecretKey('');
                              setIsSecretKeyModalOpen(true);
                            }}
                            className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            <span>Change Key</span>
                          </button>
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
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                        <Database className="h-4 w-4 text-primary" />
                        Data Retention & Storage Lifecycle
                      </h2>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Manage automated Time-To-Live (TTL) retention windows and trigger storage maintenance purges.
                      </p>
                    </div>

                    {isAdmin && (
                      <motion.button
                        whileHover={isReduced ? {} : { scale: 1.03, y: -1 }}
                        whileTap={isReduced ? {} : { scale: 0.95 }}
                        onClick={handleRunRetentionDryRun}
                        disabled={isRetentionLoading}
                        className="group relative overflow-hidden h-9 px-3.5 rounded-lg border border-primary/20 bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
                      >
                        <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
                        <Database className="h-3.5 w-3.5 transition-transform duration-200 group-hover:rotate-12" />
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
                        onChange={(e) => handleSettingChange('retention_days', parseInt(e.target.value, 10))}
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
                        onChange={(e) => handleSettingChange('retention_days_audit', parseInt(e.target.value, 10))}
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
                        onChange={(e) => handleSettingChange('retention_days_playbooks', parseInt(e.target.value, 10))}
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
                        onChange={(e) => handleSettingChange('retention_days_reports', parseInt(e.target.value, 10))}
                        className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                      />
                      <span className="text-[11px] text-muted-foreground mt-1 block">
                        Retention period for exported executive summary and compliance documents.
                      </span>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 text-xs text-amber-700 dark:text-amber-300 space-y-1">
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
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                      <Bell className="h-4 w-4 text-primary" />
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

                    <div className="pt-3 border-t border-border flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                          {preferences.soundEnabled ? (
                            <Volume2 className="h-3.5 w-3.5 text-primary" />
                          ) : (
                            <VolumeX className="h-3.5 w-3.5 text-muted-foreground" />
                          )}
                          <span>Critical Alert Auditory Chime</span>
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          Play an audio alert tone when critical ransomware or intrusion events occur.
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <motion.button
                          whileHover={isReduced ? {} : { scale: 1.05 }}
                          whileTap={isReduced ? {} : { scale: 0.95 }}
                          type="button"
                          onClick={handleTestAudioChime}
                          className="group relative overflow-hidden h-7 px-2.5 rounded-md border border-border bg-muted/60 hover:bg-muted text-[11px] font-semibold text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
                          <Volume2 className="h-3 w-3 transition-transform duration-200 group-hover:scale-110" />
                          <span>Test</span>
                        </motion.button>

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
      {isSecretKeyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <KeyRound className="h-5 w-5" />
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
                className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <motion.button
                whileHover={isReduced ? {} : { scale: 1.03 }}
                whileTap={isReduced ? {} : { scale: 0.96 }}
                onClick={() => setIsSecretKeyModalOpen(false)}
                className="group relative overflow-hidden h-9 px-4 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
                <span>Cancel</span>
              </motion.button>
              <motion.button
                whileHover={isReduced ? {} : { scale: 1.03, y: -1 }}
                whileTap={isReduced ? {} : { scale: 0.95 }}
                onClick={() => {
                  if (!newSecretKey.trim()) {
                    toast.error('API key cannot be empty', 'Validation Error');
                    return;
                  }
                  handleSettingChange('detection_api_key', newSecretKey.trim());
                  setIsSecretKeyModalOpen(false);
                  toast.success('Updated detection API key staged. Click Save Changes to commit.', 'Key Staged');
                }}
                className="group relative overflow-hidden h-9 px-4 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold cursor-pointer shadow-sm"
              >
                <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
                <span>Stage Key</span>
              </motion.button>
            </div>
          </div>
        </div>
      )}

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