import React, { useState, useEffect } from 'react';
import {
  X,
  Radio,
  Server,
  Activity,
  Settings2,
  ListFilter,
  History,
  Copy,
  Check,
  ExternalLink,
  ShieldAlert,
  Cpu,
  Power,
  Edit,
  Trash2,
  RefreshCw,
  Info,
} from '../icons';
import { LogSourceDetails } from '../../types/logSource';
import { getLogSource, toggleLogSourceStatus } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import { LogSourceStatusBadge } from './LogSourceStatusBadge';
import { MotionDrawer } from '../common';
import { cn } from '../../lib/utils';

interface LogSourceDetailsDrawerProps {
  sourceId: string | null;
  onClose: () => void;
  onEdit: (source: LogSourceDetails) => void;
  onDelete: (source: LogSourceDetails) => void;
  onNavigateToEvents?: (sourceId: string, channel: string) => void;
  onSourceUpdated?: () => void;
}

type DrawerTab = 'overview' | 'config' | 'events' | 'audit';

// Known Windows / Sysmon event ID dictionary for helpful visual tags
const EVENT_ID_LABELS: Record<number, string> = {
  4624: 'Successful Logon',
  4625: 'Failed Logon',
  4688: 'Process Creation',
  4672: 'Special Privileges Assigned',
  4648: 'Explicit Credentials Logon',
  4720: 'User Account Created',
  4726: 'User Account Deleted',
  4738: 'User Account Modified',
  7045: 'New Service Installed',
  1: 'Sysmon Process Creation',
  3: 'Sysmon Network Connect',
  7: 'Sysmon Image Loaded',
  11: 'Sysmon File Created',
  13: 'Sysmon Registry Value Set',
  22: 'Sysmon DNS Query',
  4104: 'PowerShell ScriptBlock Execute',
};

export const LogSourceDetailsDrawer: React.FC<LogSourceDetailsDrawerProps> = ({
  sourceId,
  onClose,
  onEdit,
  onDelete,
  onNavigateToEvents,
  onSourceUpdated,
}) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<DrawerTab>('overview');
  const [details, setDetails] = useState<LogSourceDetails | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isToggling, setIsToggling] = useState<boolean>(false);

  useEffect(() => {
    if (!sourceId) {
      setDetails(null);
      return;
    }

    let isMounted = true;
    setIsLoading(true);
    setError(null);

    getLogSource(authFetch, sourceId)
      .then((data) => {
        if (isMounted) {
          setDetails(data);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(err.message || 'Failed to load log source details');
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [sourceId, authFetch]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && sourceId) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sourceId, onClose]);

  const handleCopyJson = () => {
    if (!details) return;
    const jsonStr = JSON.stringify(
      {
        source_id: details.source_id,
        name: details.name,
        provider: details.provider,
        channel: details.channel,
        os_type: details.os_type,
        filter_rules: details.filter_rules,
      },
      null,
      2
    );
    navigator.clipboard.writeText(jsonStr);
    setIsCopied(true);
    toast.info('Log source JSON configuration copied', 'Copied to Clipboard');
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleToggleStatus = async () => {
    if (!details) return;
    try {
      setIsToggling(true);
      const nextStatus = !details.is_enabled;
      const updated = await toggleLogSourceStatus(authFetch, details.source_id, nextStatus);
      setDetails(updated);
      toast.success(
        `${details.name} is now ${nextStatus ? 'active' : 'disabled'}.`,
        nextStatus ? 'Log Source Enabled' : 'Log Source Disabled'
      );
      if (onSourceUpdated) onSourceUpdated();
    } catch (err: any) {
      toast.error(
        err.message || 'Could not toggle log source status',
        'Action Failed'
      );
    } finally {
      setIsToggling(false);
    }
  };

  return (
    <MotionDrawer
      isOpen={Boolean(sourceId)}
      onClose={onClose}
      maxWidthClassName="max-w-2xl"
      ariaLabel="Log Source Details"
      className="overflow-hidden font-mono"
    >
      {sourceId && (
        <>
          {/* 1. Header */}
          <div className="flex items-center justify-between border-b border-[#4A111A]/20 dark:border-[#4A111A]/45 px-6 py-4 shrink-0 bg-[#FFF0DC]/60 dark:bg-[#171416]/60">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-[var(--line)] shadow-xs">
                <Radio className="h-5 w-5" />
              </div>
              <div className="truncate">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-[#0B090A] dark:text-[#FFF0DC] truncate">
                    {details ? details.name : 'Loading Log Source...'}
                  </h2>
                  {details && <LogSourceStatusBadge status={details.status} />}
                </div>
                <div className="flex items-center gap-2 text-xs text-[#4A111A]/75 dark:text-[#FFF0DC]/70 mt-0.5">
                  <span className="font-mono">{details?.source_id}</span>
                  <span>•</span>
                  <span>{details?.channel}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#4A111A]/75 hover:text-[#0B090A] dark:text-[#FFF0DC]/70 dark:hover:text-[#FFF0DC] hover:bg-[#4A111A]/10/60 dark:hover:bg-[#FFF0DC]/[0.06] active:scale-95 transition-all cursor-pointer"
                aria-label="Close details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* 2. Navigation Tabs */}
          <div className="flex border-b border-[#4A111A]/20 dark:border-[#4A111A]/45 px-6 shrink-0 bg-[#FFF0DC] dark:bg-[#0B090A]">
            {[
              { id: 'overview', label: 'Overview & Health', icon: Activity },
              { id: 'config', label: 'Filter Rules', icon: Settings2 },
              { id: 'events', label: 'Recent Events', icon: ListFilter, count: details?.recent_events?.length },
              { id: 'audit', label: 'Audit History', icon: History, count: details?.audit_history?.length },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as DrawerTab)}
                  className={cn(
                    'group relative flex items-center gap-2 py-3 px-3 text-xs font-mono font-medium border-b-2 transition-colors cursor-pointer select-none',
                    isActive
                      ? 'border-foreground text-[#790B13] dark:text-[#FFF0DC] font-semibold'
                      : 'border-transparent text-[#4A111A]/75 dark:text-[#4A111A]/70 hover:text-[#0B090A] dark:hover:text-[#FFF0DC]'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={cn(
                        'ml-1 px-1.5 py-0.2 rounded-md text-[10px] font-mono font-semibold',
                        isActive
                          ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-[#FFF0DC]'
                          : 'bg-[#4A111A]/10/60 dark:bg-[#FFF0DC]/[0.06] text-[#4A111A]/75 dark:text-[#FFF0DC]/70'
                      )}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* 3. Body Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {isLoading ? (
              <div className="flex h-64 items-center justify-center">
                <RefreshCw className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : error ? (
              <div className="p-4 rounded-xl border border-[var(--line)] bg-[#790B13] dark:bg-[#790B13]/10 text-[#790B13] dark:text-[#FFF0DC] text-xs flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : details ? (
              <>
                {/* TAB 1: OVERVIEW & HEALTH */}
                {activeTab === 'overview' && (
                  <div className="space-y-5">
                    {/* Status Alert Banner */}
                    <div
                      className={cn(
                        'p-3.5 rounded-xl border flex items-start gap-3',
                        details.status === 'ACTIVE'
                          ? 'bg-emerald-700/10 border-emerald-700/25 text-emerald-800 dark:bg-[#2BD48D]/10 dark:border-[#2BD48D]/30 dark:text-[#2BD48D]'
                          : details.status === 'WARNING'
                          ? 'bg-amber-700/10 border-amber-700/25 text-amber-800 dark:bg-[#F5B73B]/10 dark:border-[#F5B73B]/30 dark:text-[#F5B73B]'
                          : details.status === 'ERROR'
                          ? 'bg-[#790B13]/10 border-[#790B13]/25 text-[#790B13] dark:bg-[#F2455A]/12 dark:border-[#F2455A]/30 dark:text-[#FF8A98]'
                          : 'bg-slate-700/10 border-slate-700/20 text-slate-700 dark:bg-slate-400/10 dark:border-slate-400/25 dark:text-slate-300'
                      )}
                    >
                      <Info className="h-4 w-4 shrink-0 mt-0.5" />
                      <div className="text-xs leading-relaxed">
                        <span className="font-semibold">{details.status}: </span>
                        <span>{details.status_reason || 'Normal operational status.'}</span>
                      </div>
                    </div>

                    {/* Operational Telemetry Metrics */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3.5 rounded-xl border border-[#4A111A]/20 dark:border-[#4A111A]/45 bg-[#FFF0DC]/40 dark:bg-[#171416]/40">
                        <span className="text-[11px] font-medium text-[#4A111A]/75 dark:text-[#4A111A]/70">
                          24h Events
                        </span>
                        <div className="text-lg font-bold text-[#0B090A] dark:text-[#FFF0DC] mt-0.5">
                          {details.telemetry.event_count_24h.toLocaleString()}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl border border-[#4A111A]/20 dark:border-[#4A111A]/45 bg-[#FFF0DC]/40 dark:bg-[#171416]/40">
                        <span className="text-[11px] font-medium text-[#4A111A]/75 dark:text-[#4A111A]/70">
                          Average EPS
                        </span>
                        <div className="text-lg font-bold text-[#0B090A] dark:text-[#FFF0DC] mt-0.5 font-mono">
                          {details.telemetry.avg_eps}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl border border-[#4A111A]/20 dark:border-[#4A111A]/45 bg-[#FFF0DC]/40 dark:bg-[#171416]/40">
                        <span className="text-[11px] font-medium text-[#4A111A]/75 dark:text-[#4A111A]/70">
                          Total Ingested
                        </span>
                        <div className="text-lg font-bold text-[#0B090A] dark:text-[#FFF0DC] mt-0.5">
                          {details.telemetry.event_count_total.toLocaleString()}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl border border-[#4A111A]/20 dark:border-[#4A111A]/45 bg-[#FFF0DC]/40 dark:bg-[#171416]/40">
                        <span className="text-[11px] font-medium text-[#4A111A]/75 dark:text-[#4A111A]/70">
                          Last Event
                        </span>
                        <div className="text-xs font-semibold text-[#0B090A] dark:text-[#FFF0DC] mt-1.5 truncate">
                          {details.telemetry.last_event_at
                            ? new Date(details.telemetry.last_event_at).toLocaleTimeString()
                            : 'None recorded'}
                        </div>
                      </div>
                    </div>

                    {/* Linked Host & Endpoint Information */}
                    <div className="p-4 rounded-xl border border-[#4A111A]/20 dark:border-[#4A111A]/45 bg-[#FFF0DC]/30 dark:bg-[#171416]/30 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#4A111A]/75 dark:text-[#FFF0DC]/70">
                          <Server className="h-3.5 w-3.5" />
                          <span>Connected Endpoint</span>
                        </div>
                        {details.endpoint?.is_isolated && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#790B13]/10 text-[#790B13] dark:text-[#FFF0DC] border border-[var(--line)]">
                            ISOLATED
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-y-2 text-xs">
                        <div>
                          <span className="text-[#4A111A]/75 dark:text-[#4A111A]/70">Hostname:</span>{' '}
                          <span className="font-semibold text-[#0B090A] dark:text-[#FFF0DC]">
                            {details.endpoint ? details.endpoint.hostname : details.hostname}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#4A111A]/75 dark:text-[#4A111A]/70">Platform:</span>{' '}
                          <span className="capitalize text-[#0B090A] dark:text-[#FFF0DC]">
                            {details.os_type}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#4A111A]/75 dark:text-[#4A111A]/70">Environment:</span>{' '}
                          <span className="text-[#0B090A] dark:text-[#FFF0DC]">
                            {details.endpoint?.environment || 'PRODUCTION'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#4A111A]/75 dark:text-[#4A111A]/70">Criticality:</span>{' '}
                          <span className="text-[#0B090A] dark:text-[#FFF0DC]">
                            {details.endpoint?.criticality || 'MEDIUM'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Endpoint Agent Health */}
                    <div className="p-4 rounded-xl border border-[#4A111A]/20 dark:border-[#4A111A]/45 bg-[#FFF0DC]/30 dark:bg-[#171416]/30 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#4A111A]/75 dark:text-[#FFF0DC]/70">
                          <Cpu className="h-3.5 w-3.5" />
                          <span>Telemetry Agent Status</span>
                        </div>
                        <span className="text-xs font-mono font-medium text-[#4A111A]/75 dark:text-[#FFF0DC]/70">
                          {details.agent?.agent_id || 'N/A'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="p-2.5 rounded-lg bg-[#4A111A]/10/50 dark:bg-[#FFF0DC]/[0.03] text-center">
                          <span className="text-[10px] text-[#4A111A]/75 dark:text-[#FFF0DC]/70 block">Agent CPU</span>
                          <span className="text-xs font-mono font-bold text-[#0B090A] dark:text-[#FFF0DC]">
                            {details.agent?.health?.cpu_usage_pct ?? 0}%
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#4A111A]/10/50 dark:bg-[#FFF0DC]/[0.03] text-center">
                          <span className="text-[10px] text-[#4A111A]/75 dark:text-[#FFF0DC]/70 block">RAM Usage</span>
                          <span className="text-xs font-mono font-bold text-[#0B090A] dark:text-[#FFF0DC]">
                            {details.agent?.health?.ram_usage_mb ?? 0} MB
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-[#4A111A]/10/50 dark:bg-[#FFF0DC]/[0.03] text-center">
                          <span className="text-[10px] text-[#4A111A]/75 dark:text-[#FFF0DC]/70 block">Spool Queue</span>
                          <span className="text-xs font-mono font-bold text-[#0B090A] dark:text-[#FFF0DC]">
                            {details.agent?.health?.spool_queue_depth ?? 0} queued
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Ingestion Activity History */}
                    {details.telemetry.hourly_volume.length > 0 && (
                      <div className="p-4 rounded-xl border border-[#4A111A]/80 dark:border-[#FFF0DC]/[0.08] bg-[#FFF0DC] dark:bg-[#FFF0DC]/[0.01] space-y-3">
                        <div className="text-xs font-bold uppercase tracking-wider text-[#4A111A]/60 dark:text-[#4A111A]/70">
                          24-Hour Event Timeline
                        </div>
                        <div className="flex items-end gap-1.5 h-16 pt-2">
                          {details.telemetry.hourly_volume.map((b, idx) => {
                            const maxVal = Math.max(...details.telemetry.hourly_volume.map((v) => v.count), 1);
                            const heightPct = Math.max(10, Math.round((b.count / maxVal) * 100));
                            return (
                              <div
                                key={idx}
                                className="flex-1 bg-primary/20 hover:bg-primary/40 rounded-t transition-all group relative cursor-pointer"
                                style={{ height: `${heightPct}%` }}
                              >
                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block bg-[#0B090A] text-[#FFF0DC] text-[10px] px-1.5 py-0.5 rounded shadow whitespace-nowrap z-20">
                                  {b.count} events ({new Date(b.timestamp).getHours()}:00)
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: CONFIGURATION & FILTER RULES */}
                {activeTab === 'config' && (
                  <div className="space-y-5">
                    <div className="p-4 rounded-xl border border-[#4A111A]/80 dark:border-[#FFF0DC]/[0.08] bg-[#FFF0DC] dark:bg-[#FFF0DC]/[0.01] space-y-3">
                      <div className="text-xs font-bold uppercase tracking-wider text-[#4A111A]/60 dark:text-[#4A111A]/70">
                        Feed Parameters
                      </div>

                      <div className="grid grid-cols-2 gap-y-3 text-xs">
                        <div>
                          <span className="text-[#4A111A]/80 dark:text-[#4A111A]/70 block text-[11px]">Provider:</span>
                          <span className="font-mono font-medium text-[#0B090A] dark:text-[#FFF0DC]">
                            {details.provider}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#4A111A]/80 dark:text-[#4A111A]/70 block text-[11px]">Channel:</span>
                          <span className="font-mono font-medium text-[#0B090A] dark:text-[#FFF0DC]">
                            {details.channel}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#4A111A]/80 dark:text-[#4A111A]/70 block text-[11px]">Batch Size Ceiling:</span>
                          <span className="font-mono text-[#0B090A] dark:text-[#FFF0DC]">
                            {details.filter_rules.max_batch_size} events
                          </span>
                        </div>
                        <div>
                          <span className="text-[#4A111A]/80 dark:text-[#4A111A]/70 block text-[11px]">Flush Cadence:</span>
                          <span className="font-mono text-[#0B090A] dark:text-[#FFF0DC]">
                            {details.filter_rules.flush_interval_sec} seconds
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Included Event IDs */}
                    <div className="p-4 rounded-xl border border-[#4A111A]/80 dark:border-[#FFF0DC]/[0.08] bg-[#FFF0DC] dark:bg-[#FFF0DC]/[0.01] space-y-3">
                      <div className="text-xs font-bold uppercase tracking-wider text-[#4A111A]/60 dark:text-[#4A111A]/70">
                        Ingested Event IDs ({details.filter_rules.included_event_ids?.length || 0})
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {details.filter_rules.included_event_ids && details.filter_rules.included_event_ids.length > 0 ? (
                          details.filter_rules.included_event_ids.map((code) => (
                            <span
                              key={code}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium border border-[var(--line)] bg-primary/10 text-primary dark:text-[#FFF0DC]"
                            >
                              <span>{code}</span>
                              {EVENT_ID_LABELS[code] && (
                                <span className="text-[10px] opacity-75 font-sans font-normal">
                                  ({EVENT_ID_LABELS[code]})
                                </span>
                              )}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-[#4A111A]/80">All events ingested (no filter applied)</span>
                        )}
                      </div>
                    </div>

                    {/* JSON Config Representation */}
                    <div className="p-4 rounded-xl border border-[#4A111A]/80 dark:border-[#FFF0DC]/[0.08] bg-[#0B090A] text-[#FFF0DC] font-mono text-xs space-y-2 relative">
                      <div className="flex items-center justify-between text-[11px] text-[#4A111A]/60 pb-1 border-b border-[#FFF0DC]/10">
                        <span>agent-source-config.json</span>
                        <button
                          type="button"
                          onClick={handleCopyJson}
                          className="inline-flex items-center gap-1 hover:text-[#FFF0DC] whitespace-nowrap select-none leading-none active:scale-95 transition-all cursor-pointer"
                        >
                          {isCopied ? <Check className="h-3.5 w-3.5 text-[#4A111A]" /> : <Copy className="h-3.5 w-3.5" />}
                          <span>{isCopied ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                      <pre className="overflow-x-auto text-[11px] leading-relaxed pt-2">
                        {JSON.stringify(
                          {
                            source_id: details.source_id,
                            provider: details.provider,
                            channel: details.channel,
                            filter_rules: details.filter_rules,
                          },
                          null,
                          2
                        )}
                      </pre>
                    </div>
                  </div>
                )}

                {/* TAB 3: RECENT EVENTS */}
                {activeTab === 'events' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#171416] dark:text-[#FFF0DC]/70">
                        Latest Ingested Telemetry
                      </span>
                      {onNavigateToEvents && (
                        <button
                          type="button"
                          onClick={() => onNavigateToEvents(details.source_id, details.channel)}
                          className="inline-flex items-center gap-1.5 text-xs text-primary font-medium hover:underline cursor-pointer"
                        >
                          <span>Query in Events Workspace</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {details.recent_events && details.recent_events.length > 0 ? (
                      <div className="divide-y divide-[#4A111A]/80 dark:divide-[#FFF0DC]/[0.06] border border-[#4A111A]/80 dark:border-[#FFF0DC]/[0.08] rounded-xl overflow-hidden">
                        {details.recent_events.map((ev) => (
                          <div
                            key={ev.event_uuid || ev._id}
                            className="p-3 bg-[#FFF0DC] dark:bg-[#FFF0DC]/[0.01] hover:bg-[#FFF0DC] dark:hover:bg-[#FFF0DC]/[0.03] transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-[#4A111A]/70 dark:bg-[#FFF0DC]/[0.08] text-[#171416] dark:text-[#FFF0DC]">
                                  ID {ev.event.code}
                                </span>
                                <span className="text-xs font-semibold text-[#0B090A] dark:text-[#FFF0DC]">
                                  {ev.event.action}
                                </span>
                              </div>
                              <span className="text-[11px] text-[#4A111A]/60 font-mono">
                                {new Date(ev['@timestamp']).toLocaleTimeString()}
                              </span>
                            </div>
                            <p className="text-xs text-[#4A111A]/80 dark:text-[#FFF0DC]/70 mt-1 line-clamp-2">
                              {ev.message}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-12 text-center text-xs text-[#4A111A]/80 dark:text-[#FFF0DC]/70">
                        No events have been recorded for this source yet.
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 4: AUDIT HISTORY */}
                {activeTab === 'audit' && (
                  <div className="space-y-3">
                    <span className="text-xs font-semibold text-[#171416] dark:text-[#FFF0DC]/70 block">
                      Configuration Lifecycle Log
                    </span>

                    {details.audit_history && details.audit_history.length > 0 ? (
                      <div className="space-y-2.5">
                        {details.audit_history.map((log) => (
                          <div
                            key={log._id}
                            className="p-3 rounded-xl border border-[#4A111A]/80 dark:border-[#FFF0DC]/[0.08] bg-[#FFF0DC] dark:bg-[#FFF0DC]/[0.01] text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-bold text-[#0B090A] dark:text-[#FFF0DC]">
                                {log.action}
                              </span>
                              <span className="text-[11px] text-[#4A111A]/60">
                                {new Date(log.timestamp).toLocaleString()}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#4A111A]/80 dark:text-[#4A111A]/70 mt-1">
                              By <span className="font-medium text-[#171416] dark:text-[#FFF0DC]">{log.actor.username}</span> ({log.actor.ip_address})
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-12 text-center text-xs text-[#4A111A]/80 dark:text-[#FFF0DC]/70">
                        No administrative modifications logged for this source.
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : null}
          </div>

          {/* 4. Footer Actions */}
          {details && (
            <div className="border-t border-[#4A111A]/20 dark:border-[#4A111A]/45 px-6 py-3.5 bg-[#FFF0DC]/60 dark:bg-[#171416]/60 flex items-center justify-between shrink-0 font-mono">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isToggling}
                  onClick={handleToggleStatus}
                  className={cn(
                    'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer disabled:opacity-50',
                    details.is_enabled
                      ? 'border-[#4A111A]/20 dark:border-[#4A111A]/50 bg-[#FFF0DC]/60 dark:bg-[#171416]/50 text-[#0B090A] dark:text-[#FFF0DC] hover:bg-[#FFF0DC] dark:hover:bg-[#171416]'
                      : 'border-[#4A111A]/30 bg-[#4A111A]/10 text-[#4A111A] dark:text-[#FFF0DC] hover:bg-[#4A111A]/20'
                  )}
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>{details.is_enabled ? 'Disable Feed' : 'Enable Feed'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onEdit(details)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#4A111A]/20 dark:border-[#4A111A]/50 bg-[#FFF0DC]/60 dark:bg-[#171416]/50 text-[#0B090A] dark:text-[#FFF0DC] hover:bg-[#FFF0DC] dark:hover:bg-[#171416] whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer"
                >
                  <Edit className="h-3.5 w-3.5" />
                  <span>Edit Config</span>
                </button>

                <button
                  type="button"
                  onClick={() => onDelete(details)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--line)] bg-[#790B13]/10 text-[#790B13] dark:text-[#FFF0DC] hover:bg-[#790B13]/20 whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </MotionDrawer>
  );
};
