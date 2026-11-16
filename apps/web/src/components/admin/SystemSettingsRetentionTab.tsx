import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { MotionSwitch } from '../common';
import {
  Sliders,
  Save,
  Trash2,
  Eye,
  EyeOff,
  ShieldCheck,
  RotateCcw,
  Clock,
  Shield,
  Activity,
  Layers,
} from 'lucide-react';
import { AdminSystemSetting, SettingCategory } from '../../types/admin';

interface SystemSettingsRetentionTabProps {
  settings: AdminSystemSetting[];
  onSaveSettings: (updates: Array<{ key: string; value: any }>) => Promise<void>;
  onRunRetentionDryRun: () => Promise<void>;
  isLoading: boolean;
}

const CATEGORY_META: Record<SettingCategory, { label: string; icon: any; description: string }> = {
  GENERAL: {
    label: 'General & Platform',
    icon: Layers,
    description: 'Platform branding, notifications, and organization context',
  },
  SECURITY: {
    label: 'Security & Authentication',
    icon: Shield,
    description: 'Session timeout, authentication lockout, and MFA governance',
  },
  AGENT: {
    label: 'Agent & Heartbeat',
    icon: Activity,
    description: 'Endpoint sensor telemetry heartbeat thresholds and timeout delays',
  },
  INGESTION: {
    label: 'Ingestion & Rate Limits',
    icon: Sliders,
    description: 'API rate limits, batch throughput caps, and payload sizing',
  },
  DETECTION: {
    label: 'Detection Engine',
    icon: ShieldCheck,
    description: 'Internal API keys, evaluation intervals, and pipeline timeouts',
  },
  RETENTION: {
    label: 'Data Retention & Purge Windows',
    icon: Clock,
    description: 'Automated Time-To-Live (TTL) retention windows across collections',
  },
  NOTIFICATION: {
    label: 'Notification Channels',
    icon: Activity,
    description: 'Webhook and alert notification dispatch settings',
  },
};

export const SystemSettingsRetentionTab: React.FC<SystemSettingsRetentionTabProps> = ({
  settings,
  onSaveSettings,
  onRunRetentionDryRun,
  isLoading,
}) => {
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, boolean>>({});
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const initial: Record<string, any> = {};
    settings.forEach((s) => {
      initial[s.key] = s.value;
    });
    setFormValues(initial);
    setIsDirty(false);
  }, [settings]);

  const handleValueChange = (key: string, value: any) => {
    setFormValues((prev) => ({
      ...prev,
      [key]: value,
    }));
    setIsDirty(true);
  };

  const toggleReveal = (key: string) => {
    setRevealedSecrets((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      const updates = Object.entries(formValues).map(([key, value]) => ({
        key,
        value,
      }));
      await onSaveSettings(updates);
      setIsDirty(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    const initial: Record<string, any> = {};
    settings.forEach((s) => {
      initial[s.key] = s.value;
    });
    setFormValues(initial);
    setIsDirty(false);
  };

  // Group settings by category
  const categories = Array.from(new Set(settings.map((s) => s.category))) as SettingCategory[];

  return (
    <div className="space-y-6">
      {/* Retention Lifecycle Action Card */}
      <div className="p-5 rounded-xl border border-primary/20 bg-primary/5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Clock className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-bold text-foreground">
              Automated Data Retention & Compliance Lifecycle
            </h3>
          </div>
          <p className="text-xs text-muted-foreground mt-1 max-w-2xl">
            Aged security telemetry is automatically purged according to configured policy windows.
            Active incident evidence artifacts and linked events are cryptographically sealed and permanently preserved.
          </p>
        </div>

        <motion.button
          whileHover={{ scale: 1.03, y: -1 }}
          whileTap={{ scale: 0.95 }}
          onClick={onRunRetentionDryRun}
          disabled={isLoading}
          className="group relative overflow-hidden h-9 px-4 rounded-lg bg-card hover:bg-muted border border-border text-foreground text-xs font-bold flex items-center gap-2 transition-colors shadow-sm self-start md:self-auto cursor-pointer"
        >
          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
          <Trash2 className="h-4 w-4 text-primary transition-transform duration-200 group-hover:scale-110" />
          <span>Analyze Retention Cleanup</span>
        </motion.button>
      </div>

      {/* Global Actions Save Bar */}
      <div className="flex items-center justify-between p-4 rounded-xl border border-border bg-card shadow-sm">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-primary" />
          <span className="text-xs font-bold text-foreground">System Parameters & Configuration</span>
          {isDirty && (
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">
              Unsaved Changes
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleReset}
            disabled={!isDirty || isSaving}
            className="group relative overflow-hidden h-8 px-3 rounded-lg border border-border bg-background hover:bg-muted text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
          >
            <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
            <RotateCcw className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-rotate-90" />
            <span>Reset</span>
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.03, y: -1 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleSave}
            disabled={!isDirty || isSaving}
            className="group relative overflow-hidden h-8 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm disabled:opacity-40 cursor-pointer"
          >
            <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
            <Save className="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110" />
            <span>{isSaving ? 'Saving...' : 'Apply Settings'}</span>
          </motion.button>
        </div>
      </div>

      {/* Categorized Settings Grid */}
      <div className="space-y-6">
        {categories.map((cat) => {
          const catMeta = CATEGORY_META[cat] || {
            label: cat,
            icon: Sliders,
            description: 'System configuration parameters',
          };
          const Icon = catMeta.icon;
          const catSettings = settings.filter((s) => s.category === cat);

          return (
            <div
              key={cat}
              className="rounded-xl border border-border bg-card shadow-sm overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-border bg-muted/30 flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-foreground">{catMeta.label}</h4>
                  <p className="text-[11px] text-muted-foreground">{catMeta.description}</p>
                </div>
              </div>

              <div className="p-5 divide-y divide-border">
                {catSettings.map((setting) => {
                  const currentValue = formValues[setting.key] ?? setting.value;
                  const isRevealed = revealedSecrets[setting.key];

                  return (
                    <div
                      key={setting.key}
                      className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="max-w-md">
                        <div className="text-xs font-bold text-foreground font-mono">
                          {setting.key}
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {setting.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        {setting.value_type === 'BOOLEAN' ? (
                          <div className="flex items-center gap-2.5">
                            <MotionSwitch
                              checked={Boolean(currentValue)}
                              onChange={(val) => handleValueChange(setting.key, val)}
                              ariaLabel={setting.key}
                              size="md"
                            />
                            <span className="text-xs font-mono font-semibold text-foreground">
                              {currentValue ? 'ENABLED' : 'DISABLED'}
                            </span>
                          </div>
                        ) : setting.value_type === 'NUMBER' ? (
                          <div className="flex items-center gap-1.5 w-full sm:w-36">
                            <input
                              type="number"
                              min={setting.category === 'RETENTION' ? 1 : 0}
                              value={currentValue ?? ''}
                              onChange={(e) => handleValueChange(setting.key, Number(e.target.value))}
                              className="w-full h-8 px-3 rounded-lg border border-border bg-background text-foreground text-xs font-mono focus:outline-none focus:ring-1 focus:ring-primary text-right"
                            />
                            <span className="text-[11px] text-muted-foreground shrink-0">
                              {setting.category === 'RETENTION'
                                ? 'days'
                                : setting.key.includes('sec')
                                ? 's'
                                : setting.key.includes('ms')
                                ? 'ms'
                                : 'units'}
                            </span>
                          </div>
                        ) : (
                          <div className="relative w-full sm:w-72 flex items-center">
                            <input
                              type={setting.is_sensitive && !isRevealed ? 'password' : 'text'}
                              value={currentValue ?? ''}
                              onChange={(e) => handleValueChange(setting.key, e.target.value)}
                              className="w-full h-8 px-3 pr-8 rounded-lg border border-border bg-background text-foreground text-xs font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                              placeholder={setting.is_sensitive ? '••••••••••••' : ''}
                            />
                            {setting.is_sensitive && (
                              <button
                                type="button"
                                onClick={() => toggleReveal(setting.key)}
                                className="absolute right-2 text-muted-foreground hover:text-foreground"
                                title={isRevealed ? 'Hide secret' : 'Reveal secret'}
                              >
                                {isRevealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
