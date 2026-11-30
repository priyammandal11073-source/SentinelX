import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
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
import { usePlatformSettings } from '../context/PlatformSettingsContext';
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
import { useReducedMotionPreference } from '../lib/motion';
import { cn } from '../lib/utils';
import { TableScrollContainer } from '../components/common/TableScrollContainer';

export const EndpointsPage: React.FC = () => {
  const { authFetch, user } = useAuth();
  const { formatTimestamp } = usePlatformSettings();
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
  const [actionMenuCoords, setActionMenuCoords] = useState<{ top: number; right: number; openUpward: boolean }>({
    top: 0,
    right: 0,
    openUpward: false,
  });

  const canManageEndpoints = user?.role === 'ADMIN' || user?.role === 'SOC_MANAGER';
  const isReduced = useReducedMotionPreference();

  // Viewport reveal animation variants for smooth scroll-aware transitions
  const sectionVariants = {
    hidden: isReduced
      ? { opacity: 1, y: 0, scale: 1 }
      : { opacity: 0, y: 24, scale: 0.985 },
    visible: (customDelay: number = 0) => ({
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: 0.48, ease: [0.16, 1, 0.3, 1], delay: customDelay },
    }),
  };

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

  // Dismiss row action menu on click outside, scroll, resize
  useEffect(() => {
    if (!actionMenuOpenId) return;
    const handleDocClick = () => setActionMenuOpenId(null);
    const handleScrollOrResize = () => setActionMenuOpenId(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActionMenuOpenId(null);
    };

    document.addEventListener('click', handleDocClick);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('click', handleDocClick);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      document.removeEventListener('keydown', handleKeyDown);
    };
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
    <div
      data-sx-scene="investigate"
      className="-m-6 min-h-[calc(100vh-3.5rem)] bg-transparent p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200"
    >

      {/* PAGE HEADER */}
      <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--line)] pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-mono font-medium text-muted-foreground">
              Fleet Operations
            </span>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-[11px] font-mono font-medium border select-none',
                isConnected
                  ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'border-red-500/25 bg-red-500/10 text-[var(--red)]'
              )}
            >
              <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', isConnected ? 'bg-emerald-500' : 'bg-[var(--red)]')} />
              <span>{isConnected ? 'Telemetry active' : 'Offline'}</span>
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Endpoint Inventory &amp; Fleet Telemetry
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 font-mono">
            Monitor native endpoint telemetry, track agent connectivity, and enforce administrative controls.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={async () => {
              await fetchInventory();
              toast.info('Endpoint inventory refreshed');
            }}
            disabled={isLoading}
            className="h-9 px-4 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-xs font-medium text-foreground inline-flex items-center justify-center gap-2 whitespace-nowrap select-none leading-none transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
            title="Refresh inventory"
          >
            <RefreshCw className={cn('h-4 w-4 text-muted-foreground shrink-0', isLoading && 'animate-spin')} strokeWidth={1.75} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* METRIC SUMMARY BAR (Single Surface) */}
      <div className="relative z-10 rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm grid grid-cols-2 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-[var(--line)] overflow-hidden">
        <div className="p-4 flex flex-col justify-between select-none">
          <span className="text-xs font-medium text-muted-foreground font-mono">Total endpoints</span>
          <div className="text-2xl font-bold font-mono text-foreground mt-1.5 tabular-nums">
            <AnimatedCounter value={metrics.total} flashOnChange />
          </div>
        </div>
        <div className="p-4 flex flex-col justify-between select-none">
          <span className="text-xs font-medium text-muted-foreground font-mono">Online</span>
          <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1.5 tabular-nums">
            <AnimatedCounter value={metrics.online} flashOnChange />
          </div>
        </div>
        <div className="p-4 flex flex-col justify-between select-none">
          <span className="text-xs font-medium text-muted-foreground font-mono">Degraded</span>
          <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-1.5 tabular-nums">
            <AnimatedCounter value={metrics.degraded} flashOnChange />
          </div>
        </div>
        <div className="p-4 flex flex-col justify-between select-none">
          <span className="text-xs font-medium text-muted-foreground font-mono">Offline</span>
          <div className="text-2xl font-bold font-mono text-muted-foreground mt-1.5 tabular-nums">
            <AnimatedCounter value={metrics.offline} flashOnChange />
          </div>
        </div>
        <div className="p-4 flex flex-col justify-between select-none">
          <span className="text-xs font-medium text-muted-foreground font-mono">Disabled</span>
          <div className="text-2xl font-bold font-mono text-muted-foreground mt-1.5 tabular-nums">
            <AnimatedCounter value={metrics.disabled} flashOnChange />
          </div>
        </div>
      </div>

      {/* FILTER & SEARCH BAR */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0.08}
        className="soc-card relative z-20 flex flex-wrap items-center justify-between gap-3 p-4"
      >
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-3.5 top-2.5 h-3.5 w-3.5 text-[#646C7B] dark:text-[#A6AFBF] pointer-events-none" />
            <input
              type="text"
              placeholder="Search by hostname, endpoint ID..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="h-9 w-full rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/60 dark:bg-[#08090D]/50 pl-10 pr-3 text-xs text-[#20232B] dark:text-[#F4F5F8] placeholder:text-[#646C7B] dark:placeholder:text-[#A6AFBF] focus:outline-none focus:border-foreground/50 font-mono transition-colors"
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
            className="inline-flex items-center text-xs text-[#C92115] dark:text-[#F04444] hover:underline font-mono font-medium whitespace-nowrap select-none leading-none active:scale-95 transition-all rounded p-0.5 focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--fg)]"
          >
            Reset filters
          </button>
        )}
      </motion.div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="soc-card relative z-10 border-[var(--line)] bg-red-500/10 p-4 text-xs text-[#C92115] dark:text-[#FF4545] font-medium font-mono">
          {error}
        </div>
      )}

      {/* ENDPOINT INVENTORY TABLE */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0.12}
        className="soc-card relative z-10 p-0 overflow-hidden shadow-xs"
      >
        <TableScrollContainer ariaLabel="Endpoint inventory table">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E4E2DC] dark:border-[#292E3A] bg-[#F0EFEA]/60 dark:bg-[#171B25]/60 text-xs font-semibold text-[#4A5160] dark:text-[#D4DAE8]">
                <th className="px-5 py-3 font-mono">
                  <button
                    onClick={() => handleSort('hostname')}
                    className="inline-flex items-center gap-1 min-h-[24px] py-1 hover:text-[#20232B] dark:hover:text-[#F4F5F8] cursor-pointer whitespace-nowrap select-none leading-none active:scale-[0.98] transition-all rounded focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                  >
                    <span>Hostname / ID</span>
                    <ArrowUpDown className="h-3 w-3 shrink-0" />
                  </button>
                </th>
                <th className="px-5 py-3 font-mono">OS &amp; Platform</th>
                <th className="px-5 py-3 font-mono">Network Interface</th>
                <th className="px-5 py-3 font-mono">Agent Version</th>
                <th className="px-5 py-3 font-mono">
                  <button
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center gap-1 min-h-[24px] py-1 hover:text-[#20232B] dark:hover:text-[#F4F5F8] cursor-pointer whitespace-nowrap select-none leading-none active:scale-[0.98] transition-all rounded focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                  >
                    <span>Status</span>
                    <ArrowUpDown className="h-3 w-3 shrink-0" />
                  </button>
                </th>
                <th className="px-5 py-3 font-mono">CPU / RAM</th>
                <th className="px-5 py-3 font-mono text-center">Alerts</th>
                <th className="px-5 py-3 font-mono">
                  <button
                    onClick={() => handleSort('last_seen_at')}
                    className="inline-flex items-center gap-1 min-h-[24px] py-1 hover:text-[#20232B] dark:hover:text-[#F4F5F8] cursor-pointer whitespace-nowrap select-none leading-none active:scale-[0.98] transition-all rounded focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                  >
                    <span>Last seen</span>
                    <ArrowUpDown className="h-3 w-3 shrink-0" />
                  </button>
                </th>
                <th className="px-5 py-3 font-mono text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E2DC] dark:divide-[#292E3A]">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="text-center py-16 text-[#646C7B] dark:text-[#A6AFBF] font-mono">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-[#E52D20] dark:text-[#F04444]" />
                    Loading endpoint assets...
                  </td>
                </tr>
              ) : endpoints.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-16 text-[#646C7B] dark:text-[#A6AFBF] font-mono">
                    <Server className="h-8 w-8 mx-auto mb-2 text-[#646C7B] dark:text-[#A6AFBF] opacity-50" />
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
                      className="cursor-pointer hover:bg-[#F0EFEA]/80 dark:hover:bg-[#171B25]/70 transition-colors duration-fast"
                      onClick={() => setSelectedEndpointId(ep.endpoint_id)}
                    >
                      <td className="px-5 py-3.5">
                        <span className="font-medium text-[#20232B] dark:text-[#F4F5F8] block">{ep.hostname}</span>
                        <span className="font-mono text-xs text-[#646C7B] dark:text-[#A6AFBF]">
                          {ep.endpoint_id}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="capitalize font-medium text-[#20232B] dark:text-[#F4F5F8] block font-mono">
                          {ep.os_family}
                        </span>
                        <span className="text-xs text-[#646C7B] dark:text-[#A6AFBF] font-mono">
                          {ep.os_details?.platform || 'Unknown'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs">
                        <span className="text-[#20232B] dark:text-[#F4F5F8] font-medium block">{ipStr}</span>
                        <span className="text-[#646C7B] dark:text-[#A6AFBF]">
                          {primaryIface?.mac_address || 'No MAC'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#20232B] dark:text-[#F4F5F8] font-medium">
                        {ep.active_agent ? `v${ep.active_agent.version}` : 'No Agent'}
                      </td>
                      <td className="px-5 py-3.5">
                        <EndpointStatusBadge status={ep.computed_status} />
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs">
                        {ep.active_agent?.health ? (
                          <>
                            <span
                              className={
                                (ep.active_agent.health.cpu_usage_pct ?? 0) > 80
                                  ? 'text-[#C92115] dark:text-[#FF4545] font-medium'
                                  : 'text-[#20232B] dark:text-[#F4F5F8]'
                              }
                            >
                              CPU: {(ep.active_agent.health.cpu_usage_pct ?? 0).toFixed(0)}%
                            </span>
                            <span className="text-[#646C7B] dark:text-[#A6AFBF] block">
                              RAM: {(ep.active_agent.health.ram_usage_mb ?? 0).toFixed(0)} MB
                            </span>
                          </>
                        ) : (
                          <span className="text-[#646C7B] dark:text-[#A6AFBF]">Unavailable</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-mono font-medium border select-none',
                            (ep.alert_count ?? 0) > 0
                              ? 'border-[var(--line)] bg-red-500/10 text-[var(--red)]'
                              : 'border-[var(--line)] bg-[var(--card-subtle)] text-muted-foreground'
                          )}
                        >
                          {ep.alert_count ?? 0}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#646C7B] dark:text-[#A6AFBF] whitespace-nowrap">
                        {ep.last_seen_at ? formatTimestamp(ep.last_seen_at) : 'Unknown'}
                      </td>
                      <td
                        className="px-5 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="relative inline-block text-left">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (actionMenuOpenId === ep.endpoint_id) {
                                setActionMenuOpenId(null);
                              } else {
                                const rect = e.currentTarget.getBoundingClientRect();
                                const spaceBelow = window.innerHeight - rect.bottom;
                                const menuHeight = canManageEndpoints ? 160 : 50;
                                const openUpward = spaceBelow < menuHeight && rect.top > menuHeight;
                                setActionMenuCoords({
                                  top: openUpward ? rect.top - 6 : rect.bottom + 6,
                                  right: window.innerWidth - rect.right,
                                  openUpward,
                                });
                                setActionMenuOpenId(ep.endpoint_id);
                              }
                            }}
                            className="rounded-lg p-1.5 text-muted-foreground hover:bg-[var(--card-subtle)] hover:text-foreground inline-flex items-center justify-center transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                            title="Endpoint actions"
                            aria-label="Endpoint actions"
                          >
                            <MoreVertical className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                          </button>

                          {typeof document !== 'undefined' &&
                            createPortal(
                              <AnimatePresence>
                                {actionMenuOpenId === ep.endpoint_id && (
                                  <motion.div
                                    initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: actionMenuCoords.openUpward ? 4 : -4 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: actionMenuCoords.openUpward ? 4 : -4 }}
                                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                                    style={{
                                      position: 'fixed',
                                      top: actionMenuCoords.top,
                                      right: actionMenuCoords.right,
                                      transformOrigin: actionMenuCoords.openUpward ? 'bottom right' : 'top right',
                                      transform: actionMenuCoords.openUpward ? 'translateY(-100%)' : undefined,
                                    }}
                                    className="w-48 rounded-xl border border-[var(--line)] bg-[var(--card)] shadow-lg p-1.5 z-[99999]"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      onClick={() => {
                                        setSelectedEndpointId(ep.endpoint_id);
                                        setActionMenuOpenId(null);
                                      }}
                                      className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs text-foreground hover:bg-[var(--card-subtle)] transition-colors flex items-center gap-2 font-mono whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                                    >
                                      <Server className="h-4 w-4 text-muted-foreground shrink-0" strokeWidth={1.75} />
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
                                          className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs text-[#20232B] dark:text-[#F4F5F8] hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] transition-colors flex items-center gap-2 active:scale-[0.98] font-mono whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                        >
                                          <Power className="h-3.5 w-3.5 text-amber-500 shrink-0" />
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
                                              className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs text-[#20232B] dark:text-[#F4F5F8] hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] transition-colors flex items-center gap-2 active:scale-[0.98] font-mono whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                            >
                                              <KeyRound className="h-3.5 w-3.5 text-[#E52D20] dark:text-[#F04444] shrink-0" />
                                              <span>Rotate API key</span>
                                            </button>

                                            <button
                                              onClick={() => {
                                                setActionEndpoint(ep);
                                                setActionType('REVOKE');
                                                setActionMenuOpenId(null);
                                              }}
                                              className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#C92115] dark:text-[#FF4545] hover:bg-red-500/10 transition-colors flex items-center gap-2 active:scale-[0.98] font-mono whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                                            >
                                              <ShieldBan className="h-3.5 w-3.5 shrink-0" />
                                              <span>Revoke agent</span>
                                            </button>
                                          </>
                                        )}
                                      </>
                                    )}
                                  </motion.div>
                                )}
                              </AnimatePresence>,
                              document.body
                            )}
                        </div>
                      </td>
                    </motion.tr>
                  );
                })
              )}
            </tbody>
          </table>
        </TableScrollContainer>
      </motion.div>

      {/* PAGINATION BAR */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[var(--line)] pt-4 text-xs text-muted-foreground">
        <div>
          Showing <span className="font-mono text-foreground font-medium tabular-nums">{endpoints.length}</span> of <span className="font-mono text-foreground font-medium tabular-nums">{totalEndpoints}</span> endpoints
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="font-mono">Per page:</span>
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
              className="h-8 inline-flex items-center justify-center gap-1 px-3.5 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-xs font-medium text-foreground disabled:opacity-40 disabled:pointer-events-none transition-colors duration-150 cursor-pointer active:scale-[0.98] whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>Prev</span>
            </button>
            <span className="font-mono text-foreground font-medium px-1 tabular-nums">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || isLoading}
              className="h-8 inline-flex items-center justify-center gap-1 px-3.5 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-xs font-medium text-foreground disabled:opacity-40 disabled:pointer-events-none transition-colors duration-150 cursor-pointer active:scale-[0.98] whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4 shrink-0" strokeWidth={1.75} />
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
