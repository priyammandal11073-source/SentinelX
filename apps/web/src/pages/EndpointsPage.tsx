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
  Radio,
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Server className="h-6 w-6 text-primary" />
            Endpoint Management & Asset Inventory
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Monitor native endpoint telemetry, track agent connectivity, and enforce administrative controls.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-mono border ${
              isConnected
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                : 'border-zinc-500/30 bg-zinc-500/10 text-zinc-400'
            }`}
          >
            <Radio className={cn('h-3 w-3', isConnected && 'animate-pulse')} />
            <span>{isConnected ? 'Telemetry Stream Active' : 'Offline'}</span>
          </div>

          <button
            onClick={() => fetchInventory()}
            className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* METRIC SUMMARY CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="rounded-lg border border-border bg-surface p-4">
          <span className="text-xs font-medium text-muted-foreground">Total Endpoints</span>
          <div className="text-2xl font-bold font-mono text-foreground mt-1">{metrics.total}</div>
        </div>
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4">
          <span className="text-xs font-medium text-emerald-400">Online</span>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">{metrics.online}</div>
        </div>
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4">
          <span className="text-xs font-medium text-amber-400">Degraded</span>
          <div className="text-2xl font-bold font-mono text-amber-400 mt-1">{metrics.degraded}</div>
        </div>
        <div className="rounded-lg border border-zinc-500/30 bg-zinc-500/5 p-4">
          <span className="text-xs font-medium text-zinc-400">Offline</span>
          <div className="text-2xl font-bold font-mono text-zinc-400 mt-1">{metrics.offline}</div>
        </div>
        <div className="rounded-lg border border-orange-500/30 bg-orange-500/5 p-4">
          <span className="text-xs font-medium text-orange-400">Disabled</span>
          <div className="text-2xl font-bold font-mono text-orange-400 mt-1">{metrics.disabled}</div>
        </div>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by hostname, endpoint ID..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full rounded border border-border bg-card pl-8 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedOS}
              onChange={(e) => {
                setSelectedOS(e.target.value as any);
                setPage(1);
              }}
              className="rounded border border-border bg-card px-2.5 py-1.5 text-xs text-foreground focus:border-primary focus:outline-none"
            >
              <option value="ALL">All OS Families</option>
              <option value="windows">Windows</option>
              <option value="linux">Linux</option>
              <option value="darwin">macOS (Darwin)</option>
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value as any);
                setPage(1);
              }}
              className="rounded border border-border bg-card px-2.5 py-1.5 text-xs text-foreground focus:border-primary focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="ONLINE">Online</option>
              <option value="DEGRADED">Degraded</option>
              <option value="OFFLINE">Offline</option>
              <option value="DISABLED">Disabled</option>
              <option value="REVOKED">Revoked</option>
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
            className="text-xs text-primary hover:underline"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="rounded border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* ENDPOINT INVENTORY TABLE */}
      <div className="rounded-lg border border-border bg-surface overflow-hidden shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-muted/40 font-mono text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">
                <button
                  onClick={() => handleSort('hostname')}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  <span>Hostname / ID</span>
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-3 font-medium">OS & Platform</th>
              <th className="px-4 py-3 font-medium">Network Interface</th>
              <th className="px-4 py-3 font-medium">Agent Version</th>
              <th className="px-4 py-3 font-medium">
                <button
                  onClick={() => handleSort('status')}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  <span>Status</span>
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-3 font-medium">CPU / RAM</th>
              <th className="px-4 py-3 font-medium text-center">Alerts</th>
              <th className="px-4 py-3 font-medium">
                <button
                  onClick={() => handleSort('last_seen_at')}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  <span>Last Seen</span>
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="text-center py-12 text-muted-foreground">
                  <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-muted-foreground" />
                  Loading endpoint assets...
                </td>
              </tr>
            ) : endpoints.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center py-12 text-muted-foreground">
                  <Server className="h-8 w-8 mx-auto mb-2 text-muted-foreground opacity-40" />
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
                    className="hover:bg-muted/20 transition cursor-pointer"
                    onClick={() => setSelectedEndpointId(ep.endpoint_id)}
                  >
                    <td className="px-4 py-3">
                      <span className="font-semibold text-foreground block">{ep.hostname}</span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {ep.endpoint_id}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="capitalize font-medium text-foreground block">
                        {ep.os_family}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {ep.os_details?.platform || 'Unknown'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      <span className="text-foreground block">{ipStr}</span>
                      <span className="text-muted-foreground">
                        {primaryIface?.mac_address || 'No MAC'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">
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
                                ? 'text-rose-400 font-semibold'
                                : 'text-foreground'
                            }
                          >
                            CPU: {(ep.active_agent.health.cpu_usage_pct ?? 0).toFixed(0)}%
                          </span>
                          <span className="text-muted-foreground block">
                            RAM: {(ep.active_agent.health.ram_usage_mb ?? 0).toFixed(0)} MB
                          </span>
                        </>
                      ) : (
                        <span className="text-muted-foreground">Unavailable</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-mono font-medium ${
                          (ep.alert_count ?? 0) > 0
                            ? 'bg-rose-500/15 border border-rose-500/30 text-rose-300'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {ep.alert_count ?? 0}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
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
                          className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition"
                          title="Endpoint actions"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>

                        {actionMenuOpenId === ep.endpoint_id && (
                          <div className="absolute right-0 mt-1 w-44 rounded-md border border-border bg-card p-1 shadow-xl z-20 animate-in fade-in zoom-in-95">
                            <button
                              onClick={() => {
                                setSelectedEndpointId(ep.endpoint_id);
                                setActionMenuOpenId(null);
                              }}
                              className="w-full text-left rounded px-2.5 py-1.5 text-xs text-foreground hover:bg-muted transition flex items-center gap-2"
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
                                  className="w-full text-left rounded px-2.5 py-1.5 text-xs text-foreground hover:bg-muted transition flex items-center gap-2"
                                >
                                  <Power className="h-3.5 w-3.5 text-amber-400" />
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
                                      className="w-full text-left rounded px-2.5 py-1.5 text-xs text-foreground hover:bg-muted transition flex items-center gap-2"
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
                                      className="w-full text-left rounded px-2.5 py-1.5 text-xs text-rose-400 hover:bg-rose-500/10 transition flex items-center gap-2"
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
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground pt-1">
        <span>
          Showing {endpoints.length} of {totalEndpoints} endpoints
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
              className="rounded border border-border bg-surface px-2 py-1 text-xs text-foreground focus:border-primary focus:outline-none"
            >
              <option value="15">15</option>
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || isLoading}
              className="rounded border border-border p-1 text-foreground hover:bg-muted disabled:opacity-40 transition"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-mono text-foreground font-medium">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || isLoading}
              className="rounded border border-border p-1 text-foreground hover:bg-muted disabled:opacity-40 transition"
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
