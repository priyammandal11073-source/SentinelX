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
import { SocAmbientBackdrop } from '../components/dashboard/SocAmbientBackdrop';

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
  const [actionMenuCoords, setActionMenuCoords] = useState<{ top: number; right: number; openUpward: boolean }>({
    top: 0,
    right: 0,
    openUpward: false,
  });

  const canManageEndpoints = user?.role === 'ADMIN' || user?.role === 'SOC_MANAGER';
  const isReduced = useReducedMotionPreference();

  // Scroll tracking for parallax ambient background
  const [scrollProgress, setScrollProgress] = useState(0);
  const [scrollY, setScrollY] = useState(0);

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

  const cardItemVariants = {
    hidden: isReduced
      ? { opacity: 1, y: 0, scale: 1 }
      : { opacity: 0, y: 20, scale: 0.98 },
    visible: (idx: number) => ({
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1], delay: idx * 0.05 },
    }),
  };

  useEffect(() => {
    const mainEl = document.querySelector('main');
    if (!mainEl) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = mainEl;
      const total = scrollHeight - clientHeight;
      const progress = total > 0 ? scrollTop / total : 0;
      setScrollProgress(progress);
      setScrollY(scrollTop);
    };

    mainEl.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => mainEl.removeEventListener('scroll', handleScroll);
  }, []);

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
    <div className="m-0 md:-m-6 min-h-[calc(100vh-3.5rem)] bg-[#F7F6F2] dark:bg-[#08090D] p-3 sm:p-4 md:p-6 text-foreground relative flex flex-col space-y-4 sm:space-y-6 md:space-y-8 pb-24 md:pb-16 overflow-x-hidden transition-colors duration-200">
      <SocAmbientBackdrop scrollProgress={scrollProgress} scrollY={scrollY} />

      {/* PAGE HEADER */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0}
        className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E4E2DC] dark:border-[#292E3A] pb-6"
      >
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-mono tracking-widest uppercase bg-[#FFF0ED] dark:bg-[#F04444]/10 text-[#E52D20] dark:text-[#F04444] border border-[#E52D20]/20 dark:border-[#F04444]/30 font-semibold shadow-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E52D20] dark:bg-[#F04444] animate-pulse" />
              OPERATIONS // ENDPOINTS
            </span>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[11px] font-mono font-medium border select-none shadow-xs',
                isConnected
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'border-[#E52D20]/30 bg-[#E52D20]/10 text-[#E52D20] dark:text-[#F04444]'
              )}
            >
              <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', isConnected ? 'bg-emerald-500' : 'bg-[#E52D20]')} />
              <span>{isConnected ? 'Telemetry active' : 'Offline'}</span>
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#20232B] dark:text-[#F4F5F8]">
            Endpoint Management <span className="text-[#646C7B] dark:text-[#A6AFBF] font-normal">&amp; Asset Inventory.</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#4A5160] dark:text-[#D4DAE8] mt-1 font-mono">
            Monitor native endpoint telemetry, track agent connectivity, and enforce administrative controls.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <motion.button
            whileHover={isReduced ? {} : { scale: 1.04, y: -1 }}
            whileTap={isReduced ? {} : { scale: 0.95, y: 1 }}
            onClick={async () => {
              await fetchInventory();
              toast.info('Endpoint inventory refreshed');
            }}
            disabled={isLoading}
            className="group h-9 px-4 rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 backdrop-blur-md hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] text-xs font-medium text-[#20232B] dark:text-[#F4F5F8] transition-colors disabled:opacity-50 flex items-center gap-2 shadow-xs cursor-pointer"
            title="Refresh inventory"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-[#646C7B] dark:text-[#A6AFBF] transition-transform duration-500 group-hover:rotate-180', isLoading && 'animate-spin')} />
            <span className="transition-transform duration-150 group-hover:translate-x-0.5">Refresh</span>
          </motion.button>
        </div>
      </motion.div>

      {/* METRIC SUMMARY CARDS WITH STAGGER & HOVER MOTION */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0.04}
        className="relative z-10 grid grid-cols-2 md:grid-cols-5 gap-3"
      >
        <motion.div
          variants={cardItemVariants}
          custom={0}
          whileHover={isReduced ? {} : { y: -3 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="soc-card relative p-4 flex flex-col justify-between overflow-hidden group select-none"
        >
          <span className="text-xs font-medium text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider font-mono">Total endpoints</span>
          <div className="text-2xl font-bold font-mono text-[#20232B] dark:text-[#F4F5F8] mt-2">
            <AnimatedCounter value={metrics.total} flashOnChange />
          </div>
        </motion.div>
        <motion.div
          variants={cardItemVariants}
          custom={1}
          whileHover={isReduced ? {} : { y: -3 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="soc-card relative p-4 flex flex-col justify-between overflow-hidden group select-none hover:border-emerald-500/40"
        >
          <span className="text-xs font-medium text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider font-mono">Online</span>
          <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-2">
            <AnimatedCounter value={metrics.online} flashOnChange />
          </div>
        </motion.div>
        <motion.div
          variants={cardItemVariants}
          custom={2}
          whileHover={isReduced ? {} : { y: -3 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="soc-card relative p-4 flex flex-col justify-between overflow-hidden group select-none hover:border-amber-500/40"
        >
          <span className="text-xs font-medium text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider font-mono">Degraded</span>
          <div className="text-2xl font-bold font-mono text-amber-600 dark:text-[#F5B83D] mt-2">
            <AnimatedCounter value={metrics.degraded} flashOnChange />
          </div>
        </motion.div>
        <motion.div
          variants={cardItemVariants}
          custom={3}
          whileHover={isReduced ? {} : { y: -3 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="soc-card relative p-4 flex flex-col justify-between overflow-hidden group select-none"
        >
          <span className="text-xs font-medium text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider font-mono">Offline</span>
          <div className="text-2xl font-bold font-mono text-[#646C7B] dark:text-[#A6AFBF] mt-2">
            <AnimatedCounter value={metrics.offline} flashOnChange />
          </div>
        </motion.div>
        <motion.div
          variants={cardItemVariants}
          custom={4}
          whileHover={isReduced ? {} : { y: -3 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="soc-card relative p-4 flex flex-col justify-between overflow-hidden group select-none"
        >
          <span className="text-xs font-medium text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider font-mono">Disabled</span>
          <div className="text-2xl font-bold font-mono text-[#4A5160] dark:text-[#D4DAE8] mt-2">
            <AnimatedCounter value={metrics.disabled} flashOnChange />
          </div>
        </motion.div>
      </motion.div>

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
              className="h-9 w-full rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/60 dark:bg-[#08090D]/50 pl-10 pr-3 text-xs text-[#20232B] dark:text-[#F4F5F8] placeholder:text-[#646C7B] dark:placeholder:text-[#A6AFBF] focus:outline-none focus:border-[#E52D20] dark:focus:border-[#F04444] font-mono transition-colors"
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
            className="text-xs text-[#E52D20] dark:text-[#F04444] hover:underline font-mono font-medium"
          >
            Reset filters
          </button>
        )}
      </motion.div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="soc-card relative z-10 border-red-500/30 bg-red-500/10 p-4 text-xs text-[#E52D20] dark:text-[#FF4545] font-medium font-mono">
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
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#E4E2DC] dark:border-[#292E3A] bg-[#F0EFEA]/60 dark:bg-[#171B25]/60 text-xs font-semibold text-[#4A5160] dark:text-[#D4DAE8]">
              <th className="px-5 py-3 font-mono">
                <button
                  onClick={() => handleSort('hostname')}
                  className="inline-flex items-center gap-1 hover:text-[#20232B] dark:hover:text-[#F4F5F8]"
                >
                  <span>Hostname / ID</span>
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-5 py-3 font-mono">OS &amp; Platform</th>
              <th className="px-5 py-3 font-mono">Network Interface</th>
              <th className="px-5 py-3 font-mono">Agent Version</th>
              <th className="px-5 py-3 font-mono">
                <button
                  onClick={() => handleSort('status')}
                  className="inline-flex items-center gap-1 hover:text-[#20232B] dark:hover:text-[#F4F5F8]"
                >
                  <span>Status</span>
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-5 py-3 font-mono">CPU / RAM</th>
              <th className="px-5 py-3 font-mono text-center">Alerts</th>
              <th className="px-5 py-3 font-mono">
                <button
                  onClick={() => handleSort('last_seen_at')}
                  className="inline-flex items-center gap-1 hover:text-[#20232B] dark:hover:text-[#F4F5F8]"
                >
                  <span>Last seen</span>
                  <ArrowUpDown className="h-3 w-3" />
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
                                ? 'text-[#E52D20] dark:text-[#FF4545] font-medium'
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
                            ? 'border-red-500/30 bg-red-500/10 text-[#E52D20] dark:text-[#FF4545]'
                            : 'border-[#E4E2DC] dark:border-[#292E3A] bg-[#F0EFEA] dark:bg-[#171B25] text-[#646C7B] dark:text-[#A6AFBF]'
                        )}
                      >
                        {ep.alert_count ?? 0}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#646C7B] dark:text-[#A6AFBF] whitespace-nowrap">
                      {ep.last_seen_at ? new Date(ep.last_seen_at).toLocaleString() : 'Unknown'}
                    </td>
                    <td
                      className="px-5 py-3.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="relative inline-block text-left">
                        <motion.button
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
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
                          className="rounded-lg p-1.5 text-[#646C7B] dark:text-[#A6AFBF] hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] hover:text-[#20232B] dark:hover:text-[#F4F5F8] transition-colors cursor-pointer"
                          title="Endpoint actions"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </motion.button>

                        {typeof document !== 'undefined' &&
                          createPortal(
                            <AnimatePresence>
                              {actionMenuOpenId === ep.endpoint_id && (
                                <motion.div
                                  initial={
                                    isReduced
                                      ? { opacity: 0 }
                                      : {
                                          opacity: 0,
                                          scale: 0.95,
                                          y: actionMenuCoords.openUpward ? 6 : -6,
                                        }
                                  }
                                  animate={{ opacity: 1, scale: 1, y: 0 }}
                                  exit={
                                    isReduced
                                      ? { opacity: 0 }
                                      : {
                                          opacity: 0,
                                          scale: 0.95,
                                          y: actionMenuCoords.openUpward ? 4 : -4,
                                        }
                                  }
                                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                                  style={{
                                    position: 'fixed',
                                    top: actionMenuCoords.top,
                                    right: actionMenuCoords.right,
                                    transformOrigin: actionMenuCoords.openUpward ? 'bottom right' : 'top right',
                                    transform: actionMenuCoords.openUpward ? 'translateY(-100%)' : undefined,
                                  }}
                                  className="w-48 rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/95 dark:bg-[#11141C]/95 backdrop-blur-2xl shadow-[0_12px_40px_rgba(0,0,0,0.18)] dark:shadow-[0_16px_50px_rgba(0,0,0,0.7)] p-1.5 z-[99999]"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    onClick={() => {
                                      setSelectedEndpointId(ep.endpoint_id);
                                      setActionMenuOpenId(null);
                                    }}
                                    className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs text-[#20232B] dark:text-[#F4F5F8] hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] transition-colors flex items-center gap-2 active:scale-[0.98] font-mono"
                                  >
                                    <Server className="h-3.5 w-3.5 text-[#E52D20] dark:text-[#F04444]" />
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
                                        className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs text-[#20232B] dark:text-[#F4F5F8] hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] transition-colors flex items-center gap-2 active:scale-[0.98] font-mono"
                                      >
                                        <Power className="h-3.5 w-3.5 text-amber-500" />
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
                                            className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs text-[#20232B] dark:text-[#F4F5F8] hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] transition-colors flex items-center gap-2 active:scale-[0.98] font-mono"
                                          >
                                            <KeyRound className="h-3.5 w-3.5 text-[#E52D20] dark:text-[#F04444]" />
                                            <span>Rotate API key</span>
                                          </button>

                                          <button
                                            onClick={() => {
                                              setActionEndpoint(ep);
                                              setActionType('REVOKE');
                                              setActionMenuOpenId(null);
                                            }}
                                            className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#E52D20] dark:text-[#FF4545] hover:bg-red-500/10 transition-colors flex items-center gap-2 active:scale-[0.98] font-mono"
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
      </div>

      {/* Mobile Endpoint Cards List */}
      <div className="md:hidden divide-y divide-[#E4E2DC] dark:divide-[#292E3A]">
        {isLoading ? (
          <div className="py-12 text-center text-[#646C7B] dark:text-[#A6AFBF] font-mono">
            <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-[#E52D20] dark:text-[#F04444]" />
            Loading endpoint assets...
          </div>
        ) : endpoints.length === 0 ? (
          <div className="py-12 text-center text-[#646C7B] dark:text-[#A6AFBF] font-mono">
            <Server className="h-8 w-8 mx-auto mb-2 text-[#646C7B] dark:text-[#A6AFBF] opacity-50" />
            No endpoints found matching filters.
          </div>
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
              <div
                key={ep._id || ep.endpoint_id}
                onClick={() => setSelectedEndpointId(ep.endpoint_id)}
                className="p-3.5 space-y-2.5 transition-colors cursor-pointer active:bg-black/[0.03] dark:active:bg-white/[0.03]"
              >
                {/* Row 1: Status & Hostname & OS */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <EndpointStatusBadge status={ep.computed_status} />
                    <span className="font-semibold text-sm text-[#20232B] dark:text-[#F4F5F8]">
                      {ep.hostname}
                    </span>
                  </div>
                  <span className="capitalize text-[11px] font-mono font-medium px-2 py-0.5 rounded-md border border-[#E4E2DC] dark:border-[#292E3A] bg-[#F0EFEA] dark:bg-[#171B25] text-[#20232B] dark:text-[#F4F5F8]">
                    {ep.os_family}
                  </span>
                </div>

                {/* Row 2: IP, Endpoint ID, Agent version */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#646C7B] dark:text-[#A6AFBF] font-mono">
                  <span className="text-[#20232B] dark:text-[#F4F5F8] font-medium">{ipStr}</span>
                  <span>&bull;</span>
                  <span>{ep.endpoint_id}</span>
                  <span>&bull;</span>
                  <span>{ep.active_agent ? `v${ep.active_agent.version}` : 'No Agent'}</span>
                </div>

                {/* Row 3: CPU/RAM & Alerts */}
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <div className="flex items-center gap-3 text-[#646C7B] dark:text-[#A6AFBF]">
                    {ep.active_agent?.health ? (
                      <>
                        <span>CPU: {(ep.active_agent.health.cpu_usage_pct ?? 0).toFixed(0)}%</span>
                        <span>RAM: {(ep.active_agent.health.ram_usage_mb ?? 0).toFixed(0)}MB</span>
                      </>
                    ) : (
                      <span>Metrics N/A</span>
                    )}
                  </div>
                  <span
                    className={cn(
                      'inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-mono font-medium border select-none',
                      (ep.alert_count ?? 0) > 0
                        ? 'border-red-500/30 bg-red-500/10 text-[#E52D20] dark:text-[#FF4545]'
                        : 'border-[#E4E2DC] dark:border-[#292E3A] bg-[#F0EFEA] dark:bg-[#171B25] text-[#646C7B] dark:text-[#A6AFBF]'
                    )}
                  >
                    {ep.alert_count ?? 0} alerts
                  </span>
                </div>

                {/* Row 4: Last seen & Actions */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E4E2DC]/60 dark:border-[#292E3A]/60" onClick={(e) => e.stopPropagation()}>
                  <span className="text-[11px] font-mono text-[#646C7B] dark:text-[#A6AFBF]">
                    {ep.last_seen_at ? new Date(ep.last_seen_at).toLocaleDateString() : 'Unknown'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setSelectedEndpointId(ep.endpoint_id)}
                      className="min-h-[44px] px-3.5 rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 text-xs font-mono font-medium text-[#20232B] dark:text-[#F4F5F8] inline-flex items-center justify-center cursor-pointer shadow-xs"
                    >
                      Details
                    </button>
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
                      className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 flex items-center justify-center text-[#646C7B] dark:text-[#A6AFBF] hover:text-[#20232B] dark:hover:text-[#F4F5F8] cursor-pointer shadow-xs"
                      title="More actions"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
      </motion.div>

      {/* PAGINATION BAR */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0.16}
        className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#E4E2DC] dark:border-[#292E3A] pt-4 text-xs text-[#4A5160] dark:text-[#A6AFBF]"
      >
        <div>
          Showing <span className="font-mono text-[#20232B] dark:text-[#F4F5F8] font-medium">{endpoints.length}</span> of <span className="font-mono text-[#20232B] dark:text-[#F4F5F8] font-medium">{totalEndpoints}</span> endpoints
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
            <motion.button
              whileHover={page <= 1 ? {} : { scale: 1.04, x: -2 }}
              whileTap={page <= 1 ? {} : { scale: 0.95 }}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || isLoading}
              className="group h-10 sm:h-8 flex items-center gap-1 px-3.5 rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] text-xs font-medium text-[#20232B] dark:text-[#F4F5F8] disabled:opacity-40 transition-colors shadow-xs cursor-pointer select-none"
            >
              <ChevronLeft className="h-4 w-4 transition-transform duration-150 group-hover:-translate-x-0.5" />
              <span>Prev</span>
            </motion.button>
            <span className="font-mono text-[#20232B] dark:text-[#F4F5F8] font-medium px-1">
              Page {page} of {totalPages}
            </span>
            <motion.button
              whileHover={page >= totalPages ? {} : { scale: 1.04, x: 2 }}
              whileTap={page >= totalPages ? {} : { scale: 0.95 }}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || isLoading}
              className="group h-10 sm:h-8 flex items-center gap-1 px-3.5 rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] text-xs font-medium text-[#20232B] dark:text-[#F4F5F8] disabled:opacity-40 transition-colors shadow-xs cursor-pointer select-none"
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
            </motion.button>
          </div>
        </div>
      </motion.div>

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
