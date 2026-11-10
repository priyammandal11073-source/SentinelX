import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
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
import { useToast } from '../components/toast/ToastContext';
import { AnimatedSelect, SelectOption } from '../components/common/AnimatedSelect';
import { AnimatedCounter } from '../components/common';
import { dropdownVariants, useReducedMotionPreference, getAccessibleVariants } from '../lib/motion';
import { cn } from '../lib/utils';

export const EndpointsPage: React.FC = () => {
  const { authFetch, user } = useAuth();
  const { onEndpointStatus, onEndpointTelemetry, isConnected } = useSocket();
  const { toast } = useToast();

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
  const isReduced = useReducedMotionPreference();
  const accessibleDropdown = getAccessibleVariants(dropdownVariants, isReduced);

  const OS_OPTIONS: SelectOption[] = [
    { value: 'ALL', label: 'All OS families' },
    { value: 'windows', label: 'Windows' },
    { value: 'linux', label: 'Linux' },
    { value: 'darwin', label: 'macOS (Darwin)' },
  ];

  const STATUS_OPTIONS: SelectOption[] = [
    { value: 'ALL', label: 'All statuses' },
    { value: 'ONLINE', label: 'Online' },
    { value: 'DEGRADED', label: 'Degraded' },
    { value: 'OFFLINE', label: 'Offline' },
    { value: 'DISABLED', label: 'Disabled' },
    { value: 'REVOKED', label: 'Revoked' },
  ];

  // Dismiss row action menu on click outside
  useEffect(() => {
    if (!actionMenuOpenId) return;
    const handleDocClick = () => setActionMenuOpenId(null);
    document.addEventListener('click', handleDocClick);
    return () => document.removeEventListener('click', handleDocClick);
  }, [actionMenuOpenId]);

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

      if (data.status === 'OFFLINE') {
        toast.warning(`Endpoint ${data.endpoint_id} went offline`);
      } else if (data.status === 'ONLINE') {
        toast.success(`Endpoint ${data.endpoint_id} reconnected`);
      }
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

      if (data.status === 'OFFLINE') {
        toast.warning(`Endpoint ${data.endpoint_id} went offline`);
      } else if (data.status === 'ONLINE') {
        toast.success(`Endpoint ${data.endpoint_id} reconnected`);
      }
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
    <div className="flex-1 space-y-6">
      {/* PAGE HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2.5">
            <Server className="h-5 w-5 text-primary" />
            Endpoint Management &amp; Asset Inventory
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Monitor native endpoint telemetry, track agent connectivity, and enforce administrative controls.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-mono font-medium border select-none',
              isConnected
                ? 'border-status-online/30 bg-status-online/15 text-status-online'
                : 'border-severity-critical/30 bg-severity-critical/15 text-severity-critical'
            )}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', isConnected ? 'bg-status-online' : 'bg-severity-critical')} />
            <span>{isConnected ? 'Telemetry active' : 'Offline'}</span>
          </div>

          <button
            onClick={async () => {
              await fetchInventory();
              toast.info('Endpoint inventory refreshed');
            }}
            disabled={isLoading}
            className="h-8 flex items-center gap-1.5 px-3 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-xs font-medium text-foreground transition-colors duration-fast disabled:opacity-50 active:scale-[0.98]"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform duration-500', isLoading && 'animate-spin')} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* METRIC SUMMARY CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="rounded-xl border border-glass-border glass-regular glass-specular p-4 shadow-glass-subtle hover:border-glass-border-highlight hover:-translate-y-0.5 transition-[transform,border-color] duration-fast">
          <span className="text-xs font-medium text-muted-foreground">Total endpoints</span>
          <div className="text-2xl font-bold font-mono text-foreground mt-1">
            <AnimatedCounter value={metrics.total} flashOnChange />
          </div>
        </div>
        <div className="rounded-xl border border-glass-border glass-regular glass-specular p-4 shadow-glass-subtle hover:border-glass-border-highlight hover:-translate-y-0.5 transition-[transform,border-color] duration-fast">
          <span className="text-xs font-medium text-muted-foreground">Online</span>
          <div className="text-2xl font-bold font-mono text-status-online mt-1">
            <AnimatedCounter value={metrics.online} flashOnChange />
          </div>
        </div>
        <div className="rounded-xl border border-glass-border glass-regular glass-specular p-4 shadow-glass-subtle hover:border-glass-border-highlight hover:-translate-y-0.5 transition-[transform,border-color] duration-fast">
          <span className="text-xs font-medium text-muted-foreground">Degraded</span>
          <div className="text-2xl font-bold font-mono text-severity-medium mt-1">
            <AnimatedCounter value={metrics.degraded} flashOnChange />
          </div>
        </div>
        <div className="rounded-xl border border-glass-border glass-regular glass-specular p-4 shadow-glass-subtle hover:border-glass-border-highlight hover:-translate-y-0.5 transition-[transform,border-color] duration-fast">
          <span className="text-xs font-medium text-muted-foreground">Offline</span>
          <div className="text-2xl font-bold font-mono text-muted-foreground mt-1">
            <AnimatedCounter value={metrics.offline} flashOnChange />
          </div>
        </div>
        <div className="rounded-xl border border-glass-border glass-regular glass-specular p-4 shadow-glass-subtle hover:border-glass-border-highlight hover:-translate-y-0.5 transition-[transform,border-color] duration-fast">
          <span className="text-xs font-medium text-muted-foreground">Disabled</span>
          <div className="text-2xl font-bold font-mono text-severity-low mt-1">
            <AnimatedCounter value={metrics.disabled} flashOnChange />
          </div>
        </div>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-glass-border glass-regular glass-specular p-3 shadow-glass-subtle">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              placeholder="Search by hostname, endpoint ID..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="h-8 w-full rounded-lg border border-border bg-surface-elevated pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary font-mono transition-colors"
            />
          </div>

          <div className="flex items-center gap-2">
            <AnimatedSelect
              value={selectedOS}
              onChange={(val) => {
                setSelectedOS(val as any);
                setPage(1);
              }}
              options={OS_OPTIONS}
              aria-label="Filter by OS family"
            />

            <AnimatedSelect
              value={selectedStatus}
              onChange={(val) => {
                setSelectedStatus(val as any);
                setPage(1);
              }}
              options={STATUS_OPTIONS}
              aria-label="Filter by status"
            />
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
            Reset filters
          </button>
        )}
      </div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="rounded-xl border border-severity-critical/30 bg-severity-critical/10 p-3 text-xs text-severity-critical font-medium">
          {error}
        </div>
      )}

      {/* ENDPOINT INVENTORY TABLE */}
      <div className="rounded-xl border border-glass-border glass-regular glass-specular shadow-glass-subtle overflow-hidden">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-border bg-surface-elevated/20 text-xs font-semibold text-muted-foreground">
              <th className="px-4 py-2.5">
                <button
                  onClick={() => handleSort('hostname')}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  <span>Hostname / ID</span>
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-2.5">OS &amp; Platform</th>
              <th className="px-4 py-2.5">Network Interface</th>
              <th className="px-4 py-2.5">Agent Version</th>
              <th className="px-4 py-2.5">
                <button
                  onClick={() => handleSort('status')}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  <span>Status</span>
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-2.5">CPU / RAM</th>
              <th className="px-4 py-2.5 text-center">Alerts</th>
              <th className="px-4 py-2.5">
                <button
                  onClick={() => handleSort('last_seen_at')}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  <span>Last seen</span>
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="text-center py-12 text-muted-foreground font-mono">
                  <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-primary" />
                  Loading endpoint assets...
                </td>
              </tr>
            ) : endpoints.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center py-12 text-muted-foreground">
                  <Server className="h-8 w-8 mx-auto mb-2 text-muted-foreground opacity-50" />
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
                  <motion.tr
                    key={ep._id || ep.endpoint_id}
                    layout="position"
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="cursor-pointer hover:bg-surface-elevated transition-colors duration-fast"
                    onClick={() => setSelectedEndpointId(ep.endpoint_id)}
                  >
                    <td className="px-4 py-3">
                      <span className="font-medium text-foreground block">{ep.hostname}</span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {ep.endpoint_id}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="capitalize font-medium text-foreground block">
                        {ep.os_family}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {ep.os_details?.platform || 'Unknown'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <span className="text-foreground font-medium block">{ipStr}</span>
                      <span className="text-muted-foreground">
                        {primaryIface?.mac_address || 'No MAC'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-foreground font-medium">
                      {ep.active_agent ? `v${ep.active_agent.version}` : 'No Agent'}
                    </td>
                    <td className="px-4 py-3">
                      <EndpointStatusBadge status={ep.computed_status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {ep.active_agent?.health ? (
                        <>
                          <span
                            className={
                              (ep.active_agent.health.cpu_usage_pct ?? 0) > 80
                                ? 'text-severity-critical font-medium'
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
                        className={cn(
                          'inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-mono font-medium border select-none',
                          (ep.alert_count ?? 0) > 0
                            ? 'border-severity-critical/30 bg-severity-critical/15 text-severity-critical'
                            : 'border-border bg-surface-elevated text-muted-foreground'
                        )}
                      >
                        {ep.alert_count ?? 0}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground whitespace-nowrap">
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
                          className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface-elevated hover:text-foreground transition-colors"
                          title="Endpoint actions"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>

                        <AnimatePresence>
                          {actionMenuOpenId === ep.endpoint_id && (
                            <motion.div
                              variants={accessibleDropdown}
                              initial="initial"
                              animate="animate"
                              exit="exit"
                              style={{ transformOrigin: 'top right' }}
                              className="absolute right-0 mt-1 w-48 rounded-xl border border-glass-border-highlight glass-prominent shadow-2xl glass-specular p-1 z-30"
                            >
                              <button
                                onClick={() => {
                                  setSelectedEndpointId(ep.endpoint_id);
                                  setActionMenuOpenId(null);
                                }}
                                className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs text-foreground hover:bg-surface-elevated transition-colors flex items-center gap-2 active:scale-[0.98]"
                              >
                                <Server className="h-3.5 w-3.5 text-primary" />
                                <span>View details</span>
                              </button>

                              {canManageEndpoints && (
                                <>
                                  <button
                                    onClick={() => {
                                      setActionEndpoint(ep);
                                      setActionType('TOGGLE_STATUS');
                                      setActionMenuOpenId(null);
                                    }}
                                    className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs text-foreground hover:bg-surface-elevated transition-colors flex items-center gap-2 active:scale-[0.98]"
                                  >
                                    <Power className="h-3.5 w-3.5 text-severity-medium" />
                                    <span>{ep.is_disabled ? 'Enable ingestion' : 'Disable ingestion'}</span>
                                  </button>

                                  {ep.active_agent && ep.active_agent.status !== 'REVOKED' && (
                                    <>
                                      <button
                                        onClick={() => {
                                          setActionEndpoint(ep);
                                          setActionType('ROTATE_KEY');
                                          setActionMenuOpenId(null);
                                        }}
                                        className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs text-foreground hover:bg-surface-elevated transition-colors flex items-center gap-2 active:scale-[0.98]"
                                      >
                                        <KeyRound className="h-3.5 w-3.5 text-primary" />
                                        <span>Rotate API key</span>
                                      </button>

                                      <button
                                        onClick={() => {
                                          setActionEndpoint(ep);
                                          setActionType('REVOKE');
                                          setActionMenuOpenId(null);
                                        }}
                                        className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-medium text-severity-critical hover:bg-severity-critical/15 transition-colors flex items-center gap-2 active:scale-[0.98]"
                                      >
                                        <ShieldBan className="h-3.5 w-3.5" />
                                        <span>Revoke agent</span>
                                      </button>
                                    </>
                                  )}
                                </>
                              )}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </td>
                  </motion.tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* PAGINATION BAR */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground pt-1 border-t border-border">
        <span>
          Showing <span className="font-mono text-foreground font-medium">{endpoints.length}</span> of <span className="font-mono text-foreground font-medium">{totalEndpoints}</span> endpoints
        </span>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span>Per page:</span>
            <AnimatedSelect
              value={String(limit)}
              onChange={(val) => {
                setLimit(Number(val));
                setPage(1);
              }}
              options={[
                { value: '15', label: '15' },
                { value: '25', label: '25' },
                { value: '50', label: '50' },
                { value: '100', label: '100' },
              ]}
              menuClassName="min-w-[80px]"
              aria-label="Endpoints per page"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || isLoading}
              className="h-8 flex items-center gap-1 px-3 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-xs font-medium text-foreground disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Prev</span>
            </button>
            <span className="font-mono text-foreground font-medium px-1">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || isLoading}
              className="h-8 flex items-center gap-1 px-3 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-xs font-medium text-foreground disabled:opacity-40 transition-colors"
            >
              <span>Next</span>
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
