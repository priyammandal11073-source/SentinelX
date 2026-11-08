import React, { useState, useEffect, useCallback } from 'react';
import {
  Server,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Power,
  KeyRound,
  ShieldBan,
  ArrowUpDown,
  MoreVertical,
} from 'lucide-react';
import {
  IEndpoint,
  EndpointStatus,
  OSFamily,
  EndpointMetrics,
} from '../types/endpoint';
import { getEndpoints } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { EndpointStatusBadge } from '../components/endpoints/EndpointStatusBadge';
import { EndpointDetailsModal } from '../components/endpoints/EndpointDetailsModal';
import {
  EndpointActionDialog,
  ActionDialogType,
} from '../components/endpoints/EndpointActionDialog';
import { cn } from '../lib/utils';

export const EndpointsPage: React.FC = () => {
  const { authFetch, user } = useAuth();
  const { onEndpointStatus, onEndpointTelemetry, isConnected } = useSocket();

  // Inventory state
  const [endpoints, setEndpoints] = useState<IEndpoint[]>([]);
  const [totalEndpoints, setTotalEndpoints] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(25);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Metrics
  const [metrics, setMetrics] = useState<EndpointMetrics>({
    total: 0,
    online: 0,
    offline: 0,
    degraded: 0,
    disabled: 0,
    revoked: 0,
  });

  // Filters
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [selectedOS, setSelectedOS] = useState<OSFamily | 'ALL'>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<EndpointStatus | 'ALL'>('ALL');

  // Sorting
  const [sortBy, setSortBy] = useState<'hostname' | 'last_seen_at' | 'status'>('last_seen_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Modals & Actions
  const [selectedEndpointId, setSelectedEndpointId] = useState<string | null>(null);
  const [actionEndpoint, setActionEndpoint] = useState<IEndpoint | null>(null);
  const [actionType, setActionType] = useState<ActionDialogType>(null);
  const [actionMenuOpenId, setActionMenuOpenId] = useState<string | null>(null);

  const canManageEndpoints = user?.role === 'ADMIN' || user?.role === 'SOC_MANAGER';

  // Search debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Data fetching
  const fetchInventory = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getEndpoints(authFetch, {
        page,
        limit,
        search: debouncedSearch || undefined,
        os_family: selectedOS !== 'ALL' ? selectedOS : undefined,
        status: selectedStatus !== 'ALL' ? selectedStatus : undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
      });

      setEndpoints(data.endpoints);
      setTotalEndpoints(data.total);
      setTotalPages(data.total_pages);
      setMetrics(data.metrics);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch endpoint inventory');
    } finally {
      setIsLoading(false);
    }
  }, [authFetch, page, limit, debouncedSearch, selectedOS, selectedStatus, sortBy, sortOrder]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  // Real-time Socket.IO listeners
  useEffect(() => {
    const unsubscribeStatus = onEndpointStatus((payload) => {
      const data = payload?.data || payload;
      if (!data) return;

      setEndpoints((prev) =>
        prev.map((ep) => {
          if (
            (data.endpoint_id && ep.endpoint_id === data.endpoint_id) ||
            (data.agent_id && ep.active_agent?.agent_id === data.agent_id)
          ) {
            return {
              ...ep,
              computed_status: data.status,
              active_agent: ep.active_agent
                ? { ...ep.active_agent, status: data.status }
                : ep.active_agent,
            };
          }
          return ep;
        })
      );
    });

    const unsubscribeTelemetry = onEndpointTelemetry((payload) => {
      const data = payload?.data || payload;
      if (!data) return;

      setEndpoints((prev) =>
        prev.map((ep) => {
          if (
            (data.endpoint_id && ep.endpoint_id === data.endpoint_id) ||
            (data.agent_id && ep.active_agent?.agent_id === data.agent_id)
          ) {
            return {
              ...ep,
              active_agent: ep.active_agent
                ? {
                    ...ep.active_agent,
                    health: {
                      ...ep.active_agent.health,
                      cpu_usage_pct: data.cpu_usage_pct ?? ep.active_agent.health?.cpu_usage_pct,
                      ram_usage_mb: data.ram_usage_mb ?? ep.active_agent.health?.ram_usage_mb,
                      spool_queue_depth:
                        data.spool_queue_depth ?? ep.active_agent.health?.spool_queue_depth,
                      total_events_sent:
                        data.total_events_sent ?? ep.active_agent.health?.total_events_sent,
                    },
                  }
                : ep.active_agent,
            };
          }
          return ep;
        })
      );
    });

    return () => {
      unsubscribeStatus();
      unsubscribeTelemetry();
    };
  }, [onEndpointStatus, onEndpointTelemetry]);

  const handleSort = (field: 'hostname' | 'last_seen_at' | 'status') => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
    setPage(1);
  };

  return (
    <div className="flex-1 space-y-6 p-6">
      {/* PAGE HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
            <Server className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            Endpoint Management &amp; Asset Inventory
          </h1>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1">
            Monitor native endpoint telemetry, track agent connectivity, and enforce administrative controls.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`flex items-center gap-2 rounded-full px-2.5 py-1 text-[11px] font-mono font-bold border backdrop-blur-md shadow-sm transition-all ${
              isConnected
                ? 'border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-500/20 dark:text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.25)]'
                : 'border-rose-600/30 bg-rose-500/10 text-rose-700 dark:border-rose-400/40 dark:bg-rose-500/20 dark:text-rose-300'
            }`}
          >
            <span className="relative flex h-2 w-2 shrink-0">
              {isConnected && (
                <span className="animate-radar absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-80" />
              )}
              <span className={cn('relative inline-flex rounded-full h-2 w-2', isConnected ? 'bg-emerald-500' : 'bg-rose-500')} />
            </span>
            <span>{isConnected ? 'Telemetry Stream Active' : 'Offline'}</span>
          </div>

          <button
            onClick={() => fetchInventory()}
            className="glass-pill rounded-full inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-slate-800 dark:text-white transition-all shadow-glass-subtle hover:border-glass-highlight active:scale-[0.98]"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-slate-600 dark:text-slate-300', isLoading && 'animate-spin')} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* METRIC SUMMARY CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="glass-subtle glass-specular rounded-2xl border border-black/[0.08] dark:border-white/[0.08] p-4 shadow-glass-subtle hover:border-blue-400/40 transition-all">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Endpoints</span>
          <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">{metrics.total}</div>
        </div>
        <div className="glass-subtle rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 shadow-glass-subtle hover:border-emerald-500/50 transition-all">
          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">Online</span>
          <div className="text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-300 mt-1">{metrics.online}</div>
        </div>
        <div className="glass-subtle rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 shadow-glass-subtle hover:border-amber-500/50 transition-all">
          <span className="text-xs font-bold text-amber-700 dark:text-amber-300">Degraded</span>
          <div className="text-2xl font-bold font-mono text-amber-700 dark:text-amber-300 mt-1">{metrics.degraded}</div>
        </div>
        <div className="glass-subtle rounded-2xl border border-slate-500/30 bg-slate-500/10 p-4 shadow-glass-subtle hover:border-slate-500/50 transition-all">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Offline</span>
          <div className="text-2xl font-bold font-mono text-slate-800 dark:text-slate-200 mt-1">{metrics.offline}</div>
        </div>
        <div className="glass-subtle rounded-2xl border border-orange-500/30 bg-orange-500/10 p-4 shadow-glass-subtle hover:border-orange-500/50 transition-all">
          <span className="text-xs font-bold text-orange-700 dark:text-orange-400">Disabled</span>
          <div className="text-2xl font-bold font-mono text-orange-700 dark:text-orange-300 mt-1">{metrics.disabled}</div>
        </div>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-glass-border glass-regular glass-specular p-3 shadow-glass-regular">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by hostname, endpoint ID..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="glass-input w-full rounded-xl pl-9 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 font-mono"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedOS}
              onChange={(e) => {
                setSelectedOS(e.target.value as any);
                setPage(1);
              }}
              className="glass-input rounded-xl px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
            >
              <option value="ALL" className="bg-surface text-foreground">All OS Families</option>
              <option value="windows" className="bg-surface text-foreground">Windows</option>
              <option value="linux" className="bg-surface text-foreground">Linux</option>
              <option value="darwin" className="bg-surface text-foreground">macOS (Darwin)</option>
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value as any);
                setPage(1);
              }}
              className="glass-input rounded-xl px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="ALL" className="bg-surface text-foreground">All Statuses</option>
              <option value="ONLINE" className="bg-surface text-foreground">Online</option>
              <option value="DEGRADED" className="bg-surface text-foreground">Degraded</option>
              <option value="OFFLINE" className="bg-surface text-foreground">Offline</option>
              <option value="DISABLED" className="bg-surface text-foreground">Disabled</option>
              <option value="REVOKED" className="bg-surface text-foreground">Revoked</option>
            </select>
          </div>
        </div>

        {(debouncedSearch || selectedOS !== 'ALL' || selectedStatus !== 'ALL') && (
          <button
            onClick={() => {
              setSearchInput('');
              setSelectedOS('ALL');
              setSelectedStatus('ALL');
              setPage(1);
            }}
            className="text-xs text-primary hover:underline font-medium"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 backdrop-blur-md p-3 text-xs text-rose-600 dark:text-rose-300 font-bold">
          {error}
        </div>
      )}

      {/* ENDPOINT INVENTORY TABLE */}
      <div className="glass-regular glass-specular rounded-2xl border border-glass-border overflow-hidden shadow-glass-regular">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="glass-table-header font-mono text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">
                <button
                  onClick={() => handleSort('hostname')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                >
                  <span>Hostname / ID</span>
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-3">OS &amp; Platform</th>
              <th className="px-4 py-3">Network Interface</th>
              <th className="px-4 py-3">Agent Version</th>
              <th className="px-4 py-3">
                <button
                  onClick={() => handleSort('status')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                >
                  <span>Status</span>
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-3">CPU / RAM</th>
              <th className="px-4 py-3 text-center">Alerts</th>
              <th className="px-4 py-3">
                <button
                  onClick={() => handleSort('last_seen_at')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                >
                  <span>Last Seen</span>
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="text-center py-12 text-slate-500 dark:text-slate-400 font-mono font-medium">
                  <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-blue-600 dark:text-blue-400" />
                  Loading endpoint assets...
                </td>
              </tr>
            ) : endpoints.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center py-12 text-slate-500 dark:text-slate-400 font-medium">
                  <Server className="h-8 w-8 mx-auto mb-2 text-slate-400 opacity-50" />
                  No endpoints found matching the active filters.
                </td>
              </tr>
            ) : (
              endpoints.map((ep) => {
                const primaryIface =
                  ep.network_interfaces && ep.network_interfaces.length > 0
                    ? ep.network_interfaces[0]
                    : null;
                const ipStr =
                  primaryIface?.ipv4 && primaryIface.ipv4.length > 0
                    ? primaryIface.ipv4[0]
                    : 'Unavailable';

                return (
                  <tr
                    key={ep._id || ep.endpoint_id}
                    className="glass-table-row transition-colors cursor-pointer hover:bg-blue-500/[0.04] dark:hover:bg-blue-500/[0.08]"
                    onClick={() => setSelectedEndpointId(ep.endpoint_id)}
                  >
                    <td className="px-4 py-3">
                      <span className="font-bold text-slate-900 dark:text-white block">{ep.hostname}</span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                        {ep.endpoint_id}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="capitalize font-bold text-slate-800 dark:text-slate-200 block">
                        {ep.os_family}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        {ep.os_details?.platform || 'Unknown'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      <span className="text-slate-900 dark:text-slate-100 font-bold block">{ipStr}</span>
                      <span className="text-slate-500 dark:text-slate-400 font-semibold">
                        {primaryIface?.mac_address || 'No MAC'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600 dark:text-slate-300 font-bold">
                      {ep.active_agent ? `v${ep.active_agent.version}` : 'No Agent'}
                    </td>
                    <td className="px-4 py-3">
                      <EndpointStatusBadge status={ep.computed_status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      {ep.active_agent?.health ? (
                        <>
                          <span
                            className={
                              (ep.active_agent.health.cpu_usage_pct ?? 0) > 80
                                ? 'text-rose-600 dark:text-rose-400 font-bold'
                                : 'text-slate-800 dark:text-slate-200 font-semibold'
                            }
                          >
                            CPU: {(ep.active_agent.health.cpu_usage_pct ?? 0).toFixed(0)}%
                          </span>
                          <span className="text-slate-500 dark:text-slate-400 block font-medium">
                            RAM: {(ep.active_agent.health.ram_usage_mb ?? 0).toFixed(0)} MB
                          </span>
                        </>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400 font-medium">Unavailable</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-mono font-bold backdrop-blur-md ${
                          (ep.alert_count ?? 0) > 0
                            ? 'bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 shadow-[0_0_10px_rgba(244,63,94,0.3)]'
                            : 'bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {ep.alert_count ?? 0}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 font-semibold whitespace-nowrap">
                      {ep.last_seen_at ? new Date(ep.last_seen_at).toLocaleString() : 'Unknown'}
                    </td>
                    <td
                      className="px-4 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="relative inline-block text-left">
                        <button
                          onClick={() =>
                            setActionMenuOpenId(actionMenuOpenId === ep.endpoint_id ? null : ep.endpoint_id)
                          }
                          className="rounded-lg p-1.5 text-muted-foreground hover:bg-glass-interactive hover:text-foreground transition-colors"
                          title="Endpoint actions"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>

                        {actionMenuOpenId === ep.endpoint_id && (
                          <div className="absolute right-0 mt-1 w-48 rounded-2xl glass-floating border border-glass-border-highlight p-1.5 shadow-glass-floating z-20 animate-in fade-in zoom-in-95">
                            <button
                              onClick={() => {
                                setSelectedEndpointId(ep.endpoint_id);
                                setActionMenuOpenId(null);
                              }}
                              className="w-full text-left rounded-xl px-2.5 py-1.5 text-xs text-foreground hover:bg-glass-interactive transition-colors flex items-center gap-2 active:scale-[0.98]"
                            >
                              <Server className="h-3.5 w-3.5 text-primary" />
                              <span>View Details</span>
                            </button>

                            {canManageEndpoints && (
                              <>
                                <button
                                  onClick={() => {
                                    setActionEndpoint(ep);
                                    setActionType('TOGGLE_STATUS');
                                    setActionMenuOpenId(null);
                                  }}
                                  className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs text-foreground hover:bg-glass-interactive transition-colors flex items-center gap-2"
                                >
                                  <Power className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                                  <span>{ep.is_disabled ? 'Enable Ingestion' : 'Disable Ingestion'}</span>
                                </button>

                                {ep.active_agent && ep.active_agent.status !== 'REVOKED' && (
                                  <>
                                    <button
                                      onClick={() => {
                                        setActionEndpoint(ep);
                                        setActionType('ROTATE_KEY');
                                        setActionMenuOpenId(null);
                                      }}
                                      className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs text-foreground hover:bg-glass-interactive transition-colors flex items-center gap-2"
                                    >
                                      <KeyRound className="h-3.5 w-3.5 text-primary" />
                                      <span>Rotate API Key</span>
                                    </button>

                                    <button
                                      onClick={() => {
                                        setActionEndpoint(ep);
                                        setActionType('REVOKE');
                                        setActionMenuOpenId(null);
                                      }}
                                      className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 transition-colors flex items-center gap-2"
                                    >
                                      <ShieldBan className="h-3.5 w-3.5" />
                                      <span>Revoke Agent</span>
                                    </button>
                                  </>
                                )}
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* PAGINATION BAR */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground pt-1 border-t border-glass-border">
        <span>
          Showing <span className="font-mono text-foreground font-medium">{endpoints.length}</span> of <span className="font-mono text-foreground font-medium">{totalEndpoints}</span> endpoints
        </span>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span>Per page:</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="glass-input rounded-lg px-2 py-1 text-xs text-foreground focus:outline-none"
            >
              <option value="15" className="bg-surface text-foreground">15</option>
              <option value="25" className="bg-surface text-foreground">25</option>
              <option value="50" className="bg-surface text-foreground">50</option>
              <option value="100" className="bg-surface text-foreground">100</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || isLoading}
              className="glass-pill rounded-full p-1.5 text-foreground disabled:opacity-40 transition-all shadow-glass-subtle active:scale-[0.98]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-mono text-foreground font-medium">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || isLoading}
              className="glass-pill rounded-full p-1.5 text-foreground disabled:opacity-40 transition-all shadow-glass-subtle active:scale-[0.98]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* ENDPOINT DETAILS MODAL */}
      <EndpointDetailsModal
        endpointId={selectedEndpointId}
        isOpen={selectedEndpointId !== null}
        onClose={() => setSelectedEndpointId(null)}
        onEndpointUpdated={() => fetchInventory()}
      />

      {/* ENDPOINT ACTION DIALOG */}
      <EndpointActionDialog
        endpoint={actionEndpoint}
        actionType={actionType}
        isOpen={actionType !== null}
        onClose={() => {
          setActionType(null);
          setActionEndpoint(null);
        }}
        onSuccess={() => fetchInventory()}
      />
    </div>
  );
};
