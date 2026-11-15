import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  Settings,
  Sliders,
  Shield,
  Palette,
  Sun,
  Moon,
  RefreshCw,
  Lock,
  Database,
  User,
  Sparkles,
} from 'lucide-react';
import { SocAmbientBackdrop } from '../components/dashboard/SocAmbientBackdrop';
import { KpiSparklineCard } from '../components/dashboard/KpiSparklineCard';
import { SystemSettingsRetentionTab } from '../components/admin/SystemSettingsRetentionTab';
import { RetentionPurgeModal } from '../components/admin/RetentionPurgeModal';
import { AnalystAvatar } from '../components/common/AnalystAvatar';
import {
  getAdminSettings,
  updateAdminSettings,
  executeRetentionCleanup,
} from '../services/api';
import { AdminSystemSetting, RetentionSummaryData } from '../types/admin';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/toast/ToastContext';
import { useTheme } from '../context/ThemeContext';
import { useReducedMotionPreference } from '../lib/motion';

export const SettingsPage: React.FC = () => {
  const { authFetch, user } = useAuth();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();
  const isReduced = useReducedMotionPreference();

  // Scroll parallax state
  const [scrollProgress, setScrollProgress] = useState(0);
  const [scrollY, setScrollY] = useState(0);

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

  // Active Tab
  const [activeTab, setActiveTab] = useState<'system' | 'preferences'>('system');

  // Settings State
  const [settings, setSettings] = useState<AdminSystemSetting[]>([]);
  const [isLoadingSettings, setIsLoadingSettings] = useState(false);

  // Retention Modal State
  const [retentionSummary, setRetentionSummary] = useState<RetentionSummaryData | null>(null);
  const [isRetentionModalOpen, setIsRetentionModalOpen] = useState(false);
  const [isRetentionLoading, setIsRetentionLoading] = useState(false);

  // Fetch Settings
  const fetchSettings = useCallback(async () => {
    try {
      setIsLoadingSettings(true);
      const data = await getAdminSettings(authFetch);
      setSettings(data);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load system settings', 'Settings Error');
    } finally {
      setIsLoadingSettings(false);
    }
  }, [authFetch, toast]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  // Update Settings
  const handleSaveSettings = async (updates: Array<{ key: string; value: any }>) => {
    try {
      const updated = await updateAdminSettings(authFetch, updates);
      setSettings(updated);
      toast.success(`Successfully saved ${updates.length} configuration parameter(s)`, 'Settings Saved');
    } catch (err: any) {
      toast.error(err.message || 'Failed to update system settings', 'Update Error');
      throw err;
    }
  };

  // Dry run retention
  const handleRunRetentionDryRun = async () => {
    try {
      setIsRetentionLoading(true);
      setIsRetentionModalOpen(true);
      const summary = await executeRetentionCleanup(authFetch, { dryRun: true });
      setRetentionSummary(summary);
    } catch (err: any) {
      toast.error(err.message || 'Failed to calculate retention purge estimate', 'Retention Error');
    } finally {
      setIsRetentionLoading(false);
    }
  };

  // Confirm live retention
  const handleConfirmLiveRetention = async () => {
    try {
      setIsRetentionLoading(true);
      await executeRetentionCleanup(authFetch, { dryRun: false });
      toast.success('Data retention purge executed successfully', 'Purge Complete');
    } catch (err: any) {
      toast.error(err.message || 'Retention purge failed', 'Purge Error');
      throw err;
    } finally {
      setIsRetentionLoading(false);
    }
  };

  const sectionVariants = {
    hidden: { opacity: 0, y: isReduced ? 0 : 12 },
    visible: (customDelay = 0) => ({
      opacity: 1,
      y: 0,
      transition: { duration: 0.48, ease: [0.16, 1, 0.3, 1], delay: customDelay },
    }),
  };

  const totalSettingsCount = settings.length;
  const sensitiveSettingsCount = settings.filter((s) => s.is_sensitive).length;
  const retentionRulesCount = settings.filter((s) => s.category === 'RETENTION').length;

  return (
    <div className="-m-6 min-h-[calc(100vh-3.5rem)] bg-[#F7F6F2] dark:bg-[#08090D] p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200">
      {/* Real-time 3D Ambient Backdrop */}
      <SocAmbientBackdrop scrollProgress={scrollProgress} scrollY={scrollY} />

      <div className="relative z-10 max-w-7xl mx-auto w-full space-y-6 sm:space-y-8">
        {/* Page Header */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <Settings className="h-5 w-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Platform Settings & Configuration
              </h1>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
                Settings
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Global system parameters, data retention governance, and analyst workstation preferences.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            <button
              onClick={fetchSettings}
              className="h-9 px-3.5 rounded-lg border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
              title="Refresh Settings"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </motion.div>

        {/* 4 Summary KPI Cards */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0.06}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <KpiSparklineCard
            title="Parameters Configured"
            value={totalSettingsCount}
            icon={Sliders}
            iconColor="#3B82F6"
            sparklineColor="#3B82F6"
            sparklineData={[totalSettingsCount, totalSettingsCount, totalSettingsCount]}
            trend={{ value: 'Across 7 categories', isPositive: true }}
            supportingText="Active platform configurations"
            onClick={() => setActiveTab('system')}
          />

          <KpiSparklineCard
            title="Sensitive Secrets"
            value={sensitiveSettingsCount}
            icon={Lock}
            iconColor="#EC4899"
            sparklineColor="#EC4899"
            sparklineData={[sensitiveSettingsCount, sensitiveSettingsCount, sensitiveSettingsCount]}
            trend={{ value: 'Masked at rest', isPositive: true }}
            supportingText="Credentials & API keys"
            onClick={() => setActiveTab('system')}
          />

          <KpiSparklineCard
            title="Retention Policies"
            value={retentionRulesCount}
            icon={Database}
            iconColor="#10B981"
            sparklineColor="#10B981"
            sparklineData={[retentionRulesCount, retentionRulesCount, retentionRulesCount]}
            trend={{ value: 'Evidentiary protection', isPositive: true }}
            supportingText="Alert & event lifecycle rules"
            onClick={() => setActiveTab('system')}
          />

          <KpiSparklineCard
            title="Theme & Workstation"
            value={theme === 'dark' ? 100 : 0}
            valueSuffix="%"
            icon={Palette}
            iconColor="#F59E0B"
            sparklineColor="#F59E0B"
            sparklineData={[50, 75, theme === 'dark' ? 100 : 0]}
            trend={{ value: `${theme.toUpperCase()} Mode`, isNeutral: true }}
            supportingText="Analyst display profile"
            onClick={() => setActiveTab('preferences')}
          />
        </motion.div>

        {/* Sub-Navigation Tabs */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0.12}
        >
          <div className="flex items-center gap-1 border-b border-border text-xs font-semibold relative">
            <button
              onClick={() => setActiveTab('system')}
              className={`pb-3 px-4 relative flex items-center gap-2 transition-colors cursor-pointer ${
                activeTab === 'system' ? 'text-primary font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Sliders className="h-4 w-4" />
              <span>System & Retention Configuration</span>
              <span className="ml-1 text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                {totalSettingsCount}
              </span>
              {activeTab === 'system' && (
                <motion.div
                  layoutId="activeSettingsTabIndicator"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              )}
            </button>

            <button
              onClick={() => setActiveTab('preferences')}
              className={`pb-3 px-4 relative flex items-center gap-2 transition-colors cursor-pointer ${
                activeTab === 'preferences' ? 'text-primary font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Palette className="h-4 w-4" />
              <span>Analyst Workstation Preferences</span>
              {activeTab === 'preferences' && (
                <motion.div
                  layoutId="activeSettingsTabIndicator"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              )}
            </button>
          </div>
        </motion.div>

        {/* Tab Content Panes */}
        <div className="pt-2">
          {activeTab === 'system' && (
            <SystemSettingsRetentionTab
              settings={settings}
              onSaveSettings={handleSaveSettings}
              onRunRetentionDryRun={handleRunRetentionDryRun}
              isLoading={isLoadingSettings}
            />
          )}

          {activeTab === 'preferences' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Appearance / Theme Selector */}
              <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-5">
                <div className="flex items-center gap-2.5 pb-3 border-b border-border">
                  <div className="p-2 rounded-lg bg-primary/10 text-primary">
                    <Palette className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Theme & Visual Experience</h3>
                    <p className="text-xs text-muted-foreground">Choose your SOC console color profile</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={`relative p-4 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                      theme === 'dark'
                        ? 'border-primary ring-2 ring-primary/20 bg-[#11141C]'
                        : 'border-border bg-[#11141C]/40 hover:border-border/80'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="p-2 rounded-lg bg-white/10 text-white">
                        <Moon className="h-4 w-4" />
                      </div>
                      {theme === 'dark' && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-primary text-primary-foreground">
                          Active
                        </span>
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-white">Dark Theme</div>
                      <div className="text-[11px] text-gray-400 mt-0.5">High-contrast SOC cockpit</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={`relative p-4 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                      theme === 'light'
                        ? 'border-primary ring-2 ring-primary/20 bg-[#F7F6F2]'
                        : 'border-border bg-[#F7F6F2]/40 hover:border-border/80'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="p-2 rounded-lg bg-black/10 text-black">
                        <Sun className="h-4 w-4" />
                      </div>
                      {theme === 'light' && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-primary text-primary-foreground">
                          Active
                        </span>
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-gray-900">Light Theme</div>
                      <div className="text-[11px] text-gray-500 mt-0.5">Warm paper daytime palette</div>
                    </div>
                  </button>
                </div>

                <div className="p-3.5 rounded-lg bg-muted/50 border border-border text-xs text-muted-foreground flex items-center gap-2.5">
                  <Sparkles className="h-4 w-4 text-primary shrink-0" />
                  <span>
                    Theme is persisted across sessions in your browser local storage.
                  </span>
                </div>
              </div>

              {/* Analyst Profile Snapshot */}
              <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-5">
                <div className="flex items-center gap-2.5 pb-3 border-b border-border">
                  <div className="p-2 rounded-lg bg-primary/10 text-primary">
                    <User className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Current Analyst Profile</h3>
                    <p className="text-xs text-muted-foreground">Session identity and role claims</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 p-4 rounded-xl bg-muted/40 border border-border">
                  <AnalystAvatar
                    avatarUrl={user?.profile?.avatar_url}
                    firstName={user?.profile?.first_name}
                    lastName={user?.profile?.last_name}
                    username={user?.username}
                    size="lg"
                    className="w-14 h-14 rounded-2xl"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-semibold text-foreground truncate">
                        {user?.profile?.first_name
                          ? `${user.profile.first_name} ${user.profile.last_name || ''}`
                          : user?.username || 'Analyst'}
                      </h4>
                      <span className="px-2 py-0.5 text-[10px] font-mono font-semibold text-primary bg-primary/10 border border-primary/20 rounded">
                        {user?.role || 'ANALYST'}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground font-mono mt-0.5 truncate">
                      {user?.email || 'admin@sentinelx.local'}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      User ID: <span className="font-mono">{user?.id || 'n/a'}</span>
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-muted/50 border border-border text-xs text-muted-foreground flex items-center gap-2.5">
                  <Shield className="h-4 w-4 text-emerald-500 shrink-0" />
                  <span>
                    Role privileges are governed by RBAC Matrix under Administration.
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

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
