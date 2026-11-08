import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Server,
  Activity,
  AlertTriangle,
  Cpu,
  HardDrive,
  Shield,
  Layers,
  Network,
  Clock,
  KeyRound,
  ShieldBan,
  Power,
  ChevronLeft,
  ChevronRight,
  Search,
  RefreshCw,
  Code,
  FileText,
} from 'lucide-react';
import {
  IEndpoint,
  IEndpointSecurityEvent,
} from '../../types/endpoint';
import { IAlert } from '../../types/alert';
import {
  getEndpoint,
  getEndpointEvents,
  getEndpointAlerts,
} from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { EndpointStatusBadge } from './EndpointStatusBadge';
import { StatusBadge } from '../alerts/StatusBadge';
import { SeverityBadge } from '../alerts/SeverityBadge';
import { EndpointActionDialog, ActionDialogType } from './EndpointActionDialog';
import { cn } from '../../lib/utils';

interface EndpointDetailsModalProps {
  endpointId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onEndpointUpdated?: () => void;
}

type TabType = 'overview' | 'events' | 'alerts' | 'agent';

export const EndpointDetailsModal: React.FC<EndpointDetailsModalProps> = ({
  endpointId,
  isOpen,
  onClose,
  onEndpointUpdated,
}) => {
  const { authFetch, user } = useAuth();

  const [endpoint, setEndpoint] = useState<IEndpoint | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Action Dialog state
  const [actionType, setActionType] = useState<ActionDialogType>(null);

  // Events tab state
  const [events, setEvents] = useState<IEndpointSecurityEvent[]>([]);
  const [eventsTotal, setEventsTotal] = useState<number>(0);
  const [eventsPage, setEventsPage] = useState<number>(1);
  const [eventsLimit] = useState<number>(15);
  const [eventsLoading, setEventsLoading] = useState<boolean>(false);
  const [eventsSeverity, setEventsSeverity] = useState<string>('ALL');
  const [eventsSearch, setEventsSearch] = useState<string>('');
  const [selectedEvent, setSelectedEvent] = useState<IEndpointSecurityEvent | null>(null);

  // Alerts tab state
  const [alerts, setAlerts] = useState<IAlert[]>([]);
  const [alertsTotal, setAlertsTotal] = useState<number>(0);
  const [alertsPage, setAlertsPage] = useState<number>(1);
  const [alertsLimit] = useState<number>(15);
  const [alertsLoading, setAlertsLoading] = useState<boolean>(false);
  const [alertsSeverity, setAlertsSeverity] = useState<string>('ALL');

  const canManageEndpoints = user?.role === 'ADMIN' || user?.role === 'SOC_MANAGER';

  const fetchEndpointData = useCallback(async () => {
    if (!endpointId) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getEndpoint(authFetch, endpointId);
      setEndpoint(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load endpoint details');
    } finally {
      setIsLoading(false);
    }
  }, [authFetch, endpointId]);

  const fetchEvents = useCallback(async () => {
    if (!endpointId) return;
    setEventsLoading(true);
    try {
      const data = await getEndpointEvents(authFetch, endpointId, {
        page: eventsPage,
        limit: eventsLimit,
        severity: eventsSeverity,
        search: eventsSearch,
      });
      setEvents(data.events);
      setEventsTotal(data.total);
    } catch {
      setEvents([]);
    } finally {
      setEventsLoading(false);
    }
  }, [authFetch, endpointId, eventsPage, eventsLimit, eventsSeverity, eventsSearch]);

  const fetchAlerts = useCallback(async () => {
    if (!endpointId) return;
    setAlertsLoading(true);
    try {
      const data = await getEndpointAlerts(authFetch, endpointId, {
        page: alertsPage,
        limit: alertsLimit,
        severity: alertsSeverity,
      });
      setAlerts(data.alerts);
      setAlertsTotal(data.total);
    } catch {
      setAlerts([]);
    } finally {
      setAlertsLoading(false);
    }
  }, [authFetch, endpointId, alertsPage, alertsLimit, alertsSeverity]);

  useEffect(() => {
    if (isOpen && endpointId) {
      fetchEndpointData();
    }
  }, [isOpen, endpointId, fetchEndpointData]);

  useEffect(() => {
    if (isOpen && endpointId && activeTab === 'events') {
      fetchEvents();
    }
  }, [isOpen, endpointId, activeTab, fetchEvents]);

  useEffect(() => {
    if (isOpen && endpointId && activeTab === 'alerts') {
      fetchAlerts();
    }
  }, [isOpen, endpointId, activeTab, fetchAlerts]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xl animate-in fade-in duration-150">
      <div className="relative flex h-[90vh] w-full max-w-6xl flex-col rounded-2xl border border-black/[0.1] dark:border-white/[0.15] glass-prominent glass-specular shadow-glass-prominent overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* MODAL HEADER */}
        <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.02] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shadow-[0_0_12px_rgba(59,130,246,0.25)]">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                  {endpoint?.hostname || endpointId}
                </h2>
                {endpoint && <EndpointStatusBadge status={endpoint.computed_status} />}
                {endpoint?.is_disabled && (
                  <span className="rounded-full bg-orange-500/15 border border-orange-500/30 px-2 py-0.5 text-[10px] font-mono font-medium text-orange-400">
                    INGESTION PAUSED
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground font-mono">
                ID: {endpoint?.endpoint_id || endpointId}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {canManageEndpoints && endpoint && (
              <div className="flex items-center gap-1.5 mr-2">
                <button
                  onClick={() => setActionType('TOGGLE_STATUS')}
                  className={`rounded-full inline-flex items-center gap-1.5 px-3.5 py-1 text-xs font-bold transition-all active:scale-[0.98] border shadow-sm ${
                    endpoint.is_disabled
                      ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/30'
                      : 'border-amber-500/40 bg-amber-500/20 text-amber-600 dark:text-amber-300 hover:bg-amber-500/30'
                  }`}
                  title={endpoint.is_disabled ? 'Enable endpoint ingestion' : 'Disable endpoint ingestion'}
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>{endpoint.is_disabled ? 'Enable' : 'Disable'}</span>
                </button>

                {endpoint.active_agent && endpoint.active_agent.status !== 'REVOKED' && (
                  <>
                    <button
                      onClick={() => setActionType('ROTATE_KEY')}
                      className="glass-pill inline-flex items-center gap-1.5 px-3.5 py-1 text-xs font-bold text-foreground transition-all shadow-glass-subtle hover:border-glass-highlight active:scale-[0.98]"
                      title="Rotate agent API key"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>Rotate Key</span>
                    </button>

                    <button
                      onClick={() => setActionType('REVOKE')}
                      className="rounded-full inline-flex items-center gap-1.5 border border-rose-500/40 bg-rose-500/20 px-3.5 py-1 text-xs font-bold text-rose-600 dark:text-rose-300 hover:bg-rose-500/30 transition-all shadow-sm active:scale-[0.98]"
                      title="Permanently revoke agent credentials"
                    >
                      <ShieldBan className="h-3.5 w-3.5" />
                      <span>Revoke</span>
                    </button>
                  </>
                )}
              </div>
            )}

            <button
              onClick={onClose}
              className="rounded-full p-1.5 text-muted-foreground hover:bg-glass-interactive hover:text-foreground transition-all active:scale-[0.98]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* TAB NAVIGATION */}
        <div className="flex border-b border-black/[0.08] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.02] px-6 gap-1 pt-2">
          <button
            onClick={() => setActiveTab('overview')}
            className={cn(
              'flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-all rounded-t-lg',
              activeTab === 'overview'
                ? 'border-blue-600 dark:border-blue-400 text-blue-600 dark:text-blue-400 bg-blue-500/10'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            <Server className="h-4 w-4" />
            <span>Overview</span>
          </button>
          <button
            onClick={() => setActiveTab('events')}
            className={cn(
              'flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-all rounded-t-lg',
              activeTab === 'events'
                ? 'border-blue-600 dark:border-blue-400 text-blue-600 dark:text-blue-400 bg-blue-500/10'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            <Activity className="h-4 w-4" />
            <span>Event History</span>
            <span className="rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] px-2 py-0.5 text-[10px] font-mono text-slate-700 dark:text-slate-300 font-bold">
              {endpoint?.event_count ?? 0}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('alerts')}
            className={cn(
              'flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-all rounded-t-lg',
              activeTab === 'alerts'
                ? 'border-blue-600 dark:border-blue-400 text-blue-600 dark:text-blue-400 bg-blue-500/10'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            <AlertTriangle className="h-4 w-4" />
            <span>Associated Alerts</span>
            <span className="rounded-full bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 text-[10px] font-mono text-rose-700 dark:text-rose-300 font-bold">
              {endpoint?.alert_count ?? 0}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('agent')}
            className={cn(
              'flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-all rounded-t-lg',
              activeTab === 'agent'
                ? 'border-blue-600 dark:border-blue-400 text-blue-600 dark:text-blue-400 bg-blue-500/10'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            <Shield className="h-4 w-4" />
            <span>Agent Information</span>
          </button>
        </div>

        {/* TAB CONTENT */}
        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="flex h-64 items-center justify-center">
              <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : error ? (
            <div className="rounded border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-900 dark:text-rose-300">
              {error}
            </div>
          ) : !endpoint ? (
            <div className="text-center text-xs text-muted-foreground py-12">
              Endpoint record not found.
            </div>
          ) : (
            <>
              {/* TAB 1: OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* METRIC GAUGES */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="glass-subtle glass-specular rounded-2xl border border-glass-border p-4 shadow-glass-subtle hover:border-glass-border-highlight transition-all">
                      <div className="flex items-center justify-between text-muted-foreground mb-1">
                        <span className="text-xs font-medium">CPU Utilization</span>
                        <div className="rounded-lg p-1.5 bg-primary/10 text-primary shadow-glass-glow-primary">
                          <Cpu className="h-4 w-4" />
                        </div>
                      </div>
                      <div className="text-2xl font-bold font-mono text-foreground mt-2">
                        {endpoint.active_agent?.health?.cpu_usage_pct !== undefined
                          ? `${endpoint.active_agent.health.cpu_usage_pct.toFixed(1)}%`
                          : 'Unknown'}
                      </div>
                      <div className="mt-3 h-1.5 w-full bg-glass-subtle rounded-full overflow-hidden border border-glass-border/30">
                        <div
                          className={`h-full transition-all ${
                            (endpoint.active_agent?.health?.cpu_usage_pct ?? 0) > 80
                              ? 'bg-rose-500 shadow-glass-glow-critical'
                              : 'bg-primary shadow-glass-glow-primary'
                          }`}
                          style={{
                            width: `${Math.min(
                              100,
                              endpoint.active_agent?.health?.cpu_usage_pct ?? 0
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="glass-subtle glass-specular rounded-2xl border border-glass-border p-4 shadow-glass-subtle hover:border-glass-border-highlight transition-all">
                      <div className="flex items-center justify-between text-muted-foreground mb-1">
                        <span className="text-xs font-medium">RAM Utilization</span>
                        <div className="rounded-lg p-1.5 bg-primary/10 text-primary shadow-glass-glow-primary">
                          <HardDrive className="h-4 w-4" />
                        </div>
                      </div>
                      <div className="text-2xl font-bold font-mono text-foreground mt-2">
                        {endpoint.active_agent?.health?.ram_usage_mb !== undefined
                          ? `${endpoint.active_agent.health.ram_usage_mb.toFixed(0)} MB`
                          : 'Unknown'}
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-2">Active Working Set</p>
                    </div>

                    <div className="glass-subtle glass-specular rounded-2xl border border-glass-border p-4 shadow-glass-subtle hover:border-glass-border-highlight transition-all">
                      <div className="flex items-center justify-between text-muted-foreground mb-1">
                        <span className="text-xs font-bold">Spool Queue</span>
                        <div className="rounded-lg p-1.5 bg-amber-500/15 text-amber-600 dark:text-amber-400">
                          <Layers className="h-4 w-4" />
                        </div>
                      </div>
                      <div className="text-2xl font-bold font-mono text-foreground mt-2">
                        {endpoint.active_agent?.health?.spool_queue_depth ?? 0}
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-2">
                        {(endpoint.active_agent?.health?.spool_queue_depth ?? 0) > 1000
                          ? 'High Backpressure'
                          : 'Healthy Spool Depth'}
                      </p>
                    </div>

                    <div className="glass-subtle glass-specular rounded-2xl border border-glass-border p-4 shadow-glass-subtle hover:border-glass-border-highlight transition-all">
                      <div className="flex items-center justify-between text-muted-foreground mb-1">
                        <span className="text-xs font-bold">Events Transmitted</span>
                        <div className="rounded-lg p-1.5 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shadow-glass-glow-emerald">
                          <Activity className="h-4 w-4" />
                        </div>
                      </div>
                      <div className="text-2xl font-bold font-mono text-foreground mt-2">
                        {endpoint.active_agent?.health?.total_events_sent ?? 0}
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-2">
                        {endpoint.active_agent?.health?.total_batches_sent ?? 0} Batches Delivered
                      </p>
                    </div>
                  </div>

                  {/* HOST & OS INFORMATION */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="glass-subtle rounded-2xl border border-glass-border p-5 space-y-4 shadow-glass-subtle">
                      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <Server className="h-4 w-4 text-primary" />
                        Host &amp; Operating System
                      </h3>
                      <div className="grid grid-cols-2 gap-y-3 text-xs">
                        <div className="text-muted-foreground">Hostname:</div>
                        <div className="font-mono text-foreground font-semibold">{endpoint.hostname}</div>

                        <div className="text-muted-foreground">OS Family:</div>
                        <div className="capitalize text-foreground font-medium">
                          {endpoint.os_family}
                        </div>

                        <div className="text-muted-foreground">Platform / OS:</div>
                        <div className="text-foreground">
                          {endpoint.os_details?.platform || 'Unknown'}
                        </div>

                        <div className="text-muted-foreground">Release / Build:</div>
                        <div className="font-mono text-foreground">
                          {endpoint.os_details?.release || 'Unknown'}{' '}
                          {endpoint.os_details?.build ? `(Build ${endpoint.os_details.build})` : ''}
                        </div>

                        <div className="text-muted-foreground">Architecture:</div>
                        <div className="font-mono text-foreground uppercase">
                          {endpoint.os_details?.arch || 'x64'}
                        </div>

                        <div className="text-muted-foreground">Environment Tier:</div>
                        <div className="font-mono text-foreground">{endpoint.environment}</div>

                        <div className="text-muted-foreground">Criticality Level:</div>
                        <div className="font-mono text-foreground font-semibold">
                          {endpoint.criticality}
                        </div>
                      </div>
                    </div>

                    <div className="glass-subtle rounded-2xl border border-glass-border p-5 space-y-4 shadow-glass-subtle">
                      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <Clock className="h-4 w-4 text-primary" />
                        Lifecycle &amp; Activity Timestamps
                      </h3>
                      <div className="grid grid-cols-2 gap-y-3 text-xs">
                        <div className="text-muted-foreground">First Seen:</div>
                        <div className="font-mono text-foreground">
                          {endpoint.first_seen_at
                            ? new Date(endpoint.first_seen_at).toLocaleString()
                            : 'Unknown'}
                        </div>

                        <div className="text-muted-foreground">Last Activity:</div>
                        <div className="font-mono text-foreground">
                          {endpoint.last_seen_at
                            ? new Date(endpoint.last_seen_at).toLocaleString()
                            : 'Unknown'}
                        </div>

                        <div className="text-muted-foreground">Last Heartbeat:</div>
                        <div className="font-mono text-foreground">
                          {endpoint.active_agent?.last_heartbeat_at
                            ? new Date(endpoint.active_agent.last_heartbeat_at).toLocaleString()
                            : 'Never'}
                        </div>

                        <div className="text-muted-foreground">Agent Enrolled:</div>
                        <div className="font-mono text-foreground">
                          {endpoint.active_agent?.auth?.enrolled_at
                            ? new Date(endpoint.active_agent.auth.enrolled_at).toLocaleString()
                            : 'Unknown'}
                        </div>

                        <div className="text-muted-foreground">Ingestion State:</div>
                        <div>
                          {endpoint.is_disabled ? (
                            <span className="text-orange-600 dark:text-orange-400 font-bold">Paused (Administrative)</span>
                          ) : (
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">Active Ingestion</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* NETWORK INTERFACES */}
                  <div className="glass-subtle rounded-2xl border border-glass-border p-5 space-y-3 shadow-glass-subtle">
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <Network className="h-4 w-4 text-primary" />
                      Network Interfaces
                    </h3>
                    {endpoint.network_interfaces && endpoint.network_interfaces.length > 0 ? (
                      <div className="divide-y divide-glass-border/40 rounded-xl border border-glass-border bg-glass-subtle/30 overflow-hidden">
                        {endpoint.network_interfaces.map((iface, idx) => (
                          <div key={idx} className="flex flex-wrap items-center justify-between p-3 text-xs">
                            <div className="space-y-0.5">
                              <span className="font-semibold text-foreground">{iface.interface_name}</span>
                              <div className="text-[11px] text-muted-foreground font-mono">
                                MAC: {iface.mac_address || 'Unavailable'}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 font-mono text-[11px]">
                              {iface.ipv4 && iface.ipv4.length > 0 ? (
                                iface.ipv4.map((ip, ipIdx) => (
                                  <span
                                    key={ipIdx}
                                    className="rounded-lg bg-glass-subtle border border-glass-border px-2 py-0.5 text-foreground"
                                  >
                                    IPv4: {ip}
                                  </span>
                                ))
                              ) : (
                                <span className="text-muted-foreground">No IPv4 assigned</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">No network interfaces reported.</p>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: EVENT HISTORY */}
              {activeTab === 'events' && (
                <div className="space-y-4">
                  {/* Filter bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 flex-1 max-w-md">
                      <div className="relative flex-1">
                        <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                        <input
                          type="text"
                          placeholder="Search events (action, message, user)..."
                          value={eventsSearch}
                          onChange={(e) => {
                            setEventsSearch(e.target.value);
                            setEventsPage(1);
                          }}
                          className="glass-input w-full rounded-xl pl-8 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 font-mono"
                        />
                      </div>

                      <select
                        value={eventsSeverity}
                        onChange={(e) => {
                          setEventsSeverity(e.target.value);
                          setEventsPage(1);
                        }}
                        className="glass-input rounded-xl px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                      >
                        <option value="ALL" className="bg-surface text-foreground">All Severities</option>
                        <option value="CRITICAL" className="bg-surface text-foreground">Critical</option>
                        <option value="HIGH" className="bg-surface text-foreground">High</option>
                        <option value="MEDIUM" className="bg-surface text-foreground">Medium</option>
                        <option value="LOW" className="bg-surface text-foreground">Low</option>
                        <option value="INFORMATIONAL" className="bg-surface text-foreground">Informational</option>
                      </select>
                    </div>

                    <button
                      onClick={fetchEvents}
                      className="glass-interactive inline-flex items-center gap-1.5 rounded-xl border border-glass-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-all shadow-sm"
                    >
                      <RefreshCw className={cn('h-3.5 w-3.5', eventsLoading && 'animate-spin')} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {/* Events Table */}
                  <div className="glass-subtle rounded-2xl border border-glass-border overflow-hidden shadow-glass-subtle">
                    <table className="w-full text-left text-xs">
                      <thead className="glass-table-header font-mono text-muted-foreground">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Timestamp</th>
                          <th className="px-4 py-2.5 font-medium">Event Code</th>
                          <th className="px-4 py-2.5 font-medium">Action</th>
                          <th className="px-4 py-2.5 font-medium">Severity</th>
                          <th className="px-4 py-2.5 font-medium">User</th>
                          <th className="px-4 py-2.5 font-medium">Details</th>
                          <th className="px-4 py-2.5 text-right font-medium">Payload</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-glass-border/40">
                        {eventsLoading ? (
                          <tr>
                            <td colSpan={7} className="text-center py-8 text-muted-foreground">
                              Loading events...
                            </td>
                          </tr>
                        ) : events.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="text-center py-8 text-muted-foreground">
                              No security events found matching the criteria.
                            </td>
                          </tr>
                        ) : (
                          events.map((evt) => (
                            <tr key={evt._id || evt.event_uuid} className="glass-table-row transition">
                              <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                                {new Date(evt['@timestamp']).toLocaleString()}
                              </td>
                              <td className="px-4 py-2.5 font-mono font-medium text-foreground">
                                {evt.event?.code}
                              </td>
                              <td className="px-4 py-2.5 text-foreground font-medium">
                                {evt.event?.action || 'Unknown'}
                              </td>
                              <td className="px-4 py-2.5">
                                <SeverityBadge severity={evt.event?.severity || 'INFORMATIONAL'} />
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                                {evt.user?.name || '-'}
                              </td>
                              <td className="px-4 py-2.5 text-muted-foreground max-w-xs truncate">
                                {evt.message || evt.process?.command_line || '-'}
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                <button
                                  onClick={() => setSelectedEvent(evt)}
                                  className="glass-interactive rounded-lg border border-glass-border p-1.5 text-muted-foreground hover:text-foreground transition-all"
                                  title="Inspect CES payload"
                                >
                                  <Code className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  <div className="flex items-center justify-between text-xs text-muted-foreground pt-2">
                    <span>
                      Showing {events.length} of {eventsTotal} events
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setEventsPage((p) => Math.max(1, p - 1))}
                        disabled={eventsPage <= 1 || eventsLoading}
                        className="glass-interactive rounded-lg border border-glass-border p-1.5 hover:bg-glass-interactive disabled:opacity-40 transition-all"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <span className="font-mono text-foreground font-medium">
                        Page {eventsPage} of {Math.max(1, Math.ceil(eventsTotal / eventsLimit))}
                      </span>
                      <button
                        onClick={() => setEventsPage((p) => p + 1)}
                        disabled={eventsPage >= Math.ceil(eventsTotal / eventsLimit) || eventsLoading}
                        className="glass-interactive rounded-lg border border-glass-border p-1.5 hover:bg-glass-interactive disabled:opacity-40 transition-all"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: ASSOCIATED ALERTS */}
              {activeTab === 'alerts' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <select
                      value={alertsSeverity}
                      onChange={(e) => {
                        setAlertsSeverity(e.target.value);
                        setAlertsPage(1);
                      }}
                      className="glass-input rounded-xl px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                    >
                      <option value="ALL" className="bg-surface text-foreground">All Severities</option>
                      <option value="CRITICAL" className="bg-surface text-foreground">Critical</option>
                      <option value="HIGH" className="bg-surface text-foreground">High</option>
                      <option value="MEDIUM" className="bg-surface text-foreground">Medium</option>
                      <option value="LOW" className="bg-surface text-foreground">Low</option>
                    </select>

                    <button
                      onClick={fetchAlerts}
                      className="glass-interactive inline-flex items-center gap-1.5 rounded-xl border border-glass-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-all shadow-sm"
                    >
                      <RefreshCw className={cn('h-3.5 w-3.5', alertsLoading && 'animate-spin')} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  <div className="glass-subtle rounded-2xl border border-glass-border overflow-hidden shadow-glass-subtle">
                    <table className="w-full text-left text-xs">
                      <thead className="glass-table-header font-mono text-muted-foreground">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Alert ID</th>
                          <th className="px-4 py-2.5 font-medium">Title &amp; Rule</th>
                          <th className="px-4 py-2.5 font-medium">Severity</th>
                          <th className="px-4 py-2.5 font-medium">Status</th>
                          <th className="px-4 py-2.5 font-medium">MITRE Technique</th>
                          <th className="px-4 py-2.5 font-medium">Created</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-glass-border/40">
                        {alertsLoading ? (
                          <tr>
                            <td colSpan={6} className="text-center py-8 text-muted-foreground">
                              Loading alerts...
                            </td>
                          </tr>
                        ) : alerts.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="text-center py-8 text-muted-foreground">
                              No security alerts currently associated with this endpoint.
                            </td>
                          </tr>
                        ) : (
                          alerts.map((al) => (
                            <tr key={al._id || al.alert_id} className="glass-table-row transition">
                              <td className="px-4 py-2.5 font-mono text-[11px] font-semibold text-primary">
                                {al.alert_id}
                              </td>
                              <td className="px-4 py-2.5">
                                <span className="font-semibold text-foreground block">{al.title}</span>
                                <span className="text-[11px] text-muted-foreground font-mono">
                                  {al.rule_id}
                                </span>
                              </td>
                              <td className="px-4 py-2.5">
                                <SeverityBadge severity={al.severity} />
                              </td>
                              <td className="px-4 py-2.5">
                                <StatusBadge status={al.status} />
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                                {al.mitre_mappings && al.mitre_mappings.length > 0
                                  ? `${al.mitre_mappings[0].technique_id} (${al.mitre_mappings[0].tactic})`
                                  : '-'}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                                {new Date(al.created_at).toLocaleString()}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  <div className="flex items-center justify-between text-xs text-muted-foreground pt-2">
                    <span>
                      Showing {alerts.length} of {alertsTotal} alerts
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setAlertsPage((p) => Math.max(1, p - 1))}
                        disabled={alertsPage <= 1 || alertsLoading}
                        className="glass-interactive rounded-lg border border-glass-border p-1.5 hover:bg-glass-interactive disabled:opacity-40 transition-all"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <span className="font-mono text-foreground font-medium">
                        Page {alertsPage} of {Math.max(1, Math.ceil(alertsTotal / alertsLimit))}
                      </span>
                      <button
                        onClick={() => setAlertsPage((p) => p + 1)}
                        disabled={alertsPage >= Math.ceil(alertsTotal / alertsLimit) || alertsLoading}
                        className="glass-interactive rounded-lg border border-glass-border p-1.5 hover:bg-glass-interactive disabled:opacity-40 transition-all"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: AGENT INFORMATION */}
              {activeTab === 'agent' && (
                <div className="space-y-6">
                  {endpoint.active_agent ? (
                    <div className="glass-subtle rounded-2xl border border-glass-border p-5 space-y-4 shadow-glass-subtle">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                          <Shield className="h-4 w-4 text-primary" />
                          Native Agent Registration &amp; Cryptographic Credentials
                        </h3>
                        <EndpointStatusBadge status={endpoint.active_agent.status} />
                      </div>

                      <div className="grid grid-cols-2 gap-y-3 text-xs">
                        <div className="text-muted-foreground">Agent ID:</div>
                        <div className="font-mono text-foreground font-semibold">
                          {endpoint.active_agent.agent_id}
                        </div>

                        <div className="text-muted-foreground">Agent Version:</div>
                        <div className="font-mono text-foreground">
                          v{endpoint.active_agent.version}
                        </div>

                        <div className="text-muted-foreground">Authentication Method:</div>
                        <div className="text-foreground">
                          HMAC / SHA-256 API Key Verification
                        </div>

                        <div className="text-muted-foreground">Key Prefix:</div>
                        <div className="font-mono text-foreground">
                          {endpoint.active_agent.auth?.key_prefix || 'agk_live_'}...
                        </div>

                        <div className="text-muted-foreground">Enrolled At:</div>
                        <div className="font-mono text-foreground">
                          {endpoint.active_agent.auth?.enrolled_at
                            ? new Date(endpoint.active_agent.auth.enrolled_at).toLocaleString()
                            : 'Unknown'}
                        </div>

                        <div className="text-muted-foreground">Last Heartbeat Acknowledged:</div>
                        <div className="font-mono text-foreground">
                          {endpoint.active_agent.last_heartbeat_at
                            ? new Date(endpoint.active_agent.last_heartbeat_at).toLocaleString()
                            : 'Never'}
                        </div>

                        <div className="text-muted-foreground">Spool Queue Depth:</div>
                        <div className="font-mono text-foreground">
                          {endpoint.active_agent.health?.spool_queue_depth ?? 0} events
                        </div>

                        <div className="text-muted-foreground">Total Events Ingested:</div>
                        <div className="font-mono text-foreground">
                          {endpoint.active_agent.health?.total_events_sent ?? 0}
                        </div>

                        <div className="text-muted-foreground">Total Batches Dispatched:</div>
                        <div className="font-mono text-foreground">
                          {endpoint.active_agent.health?.total_batches_sent ?? 0}
                        </div>

                        <div className="text-muted-foreground">Revocation Status:</div>
                        <div>
                          {endpoint.active_agent.status === 'REVOKED' ? (
                            <span className="text-rose-600 dark:text-rose-400 font-bold">
                              Permanently Revoked (
                              {endpoint.active_agent.auth?.revoked_at
                                ? new Date(endpoint.active_agent.auth.revoked_at).toLocaleDateString()
                                : 'Active'}
                              )
                            </span>
                          ) : (
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">Valid Active Credentials</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="glass-subtle rounded-2xl border border-glass-border p-8 text-center text-xs text-muted-foreground shadow-glass-subtle">
                      No agent is actively enrolled or associated with this endpoint record.
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* EVENT PAYLOAD INSPECTION DIALOG */}
        {selectedEvent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-md animate-in fade-in duration-150">
            <div className="relative w-full max-w-2xl rounded-2xl glass-floating border border-glass-border-highlight p-6 shadow-glass-floating">
              <div className="flex items-center justify-between pb-3 border-b border-glass-border mb-4">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-semibold text-foreground tracking-tight">
                    Common Event Schema (CES) Payload
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedEvent(null)}
                  className="rounded-full p-1.5 text-muted-foreground hover:bg-glass-interactive hover:text-foreground transition-all active:scale-[0.98]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-96 overflow-y-auto rounded-xl glass-solid-backing p-3.5 font-mono text-[11px] text-foreground border border-glass-border">
                <pre>{JSON.stringify(selectedEvent, null, 2)}</pre>
              </div>

              <div className="flex justify-end pt-4 border-t border-glass-border mt-4">
                <button
                  onClick={() => setSelectedEvent(null)}
                  className="glass-pill px-4 py-1.5 text-xs font-medium text-foreground hover:border-glass-highlight active:scale-[0.98] transition-all"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ACTION CONFIRMATION MODAL */}
        <EndpointActionDialog
          endpoint={endpoint}
          actionType={actionType}
          isOpen={actionType !== null}
          onClose={() => setActionType(null)}
          onSuccess={(updated) => {
            if (updated) {
              setEndpoint(updated);
            } else {
              fetchEndpointData();
            }
            onEndpointUpdated?.();
          }}
        />
      </div>
    </div>
  );
};
