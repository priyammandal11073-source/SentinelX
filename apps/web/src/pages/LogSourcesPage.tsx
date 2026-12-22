import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import { SocTableSkeleton } from '../components/common/SocLoadingMotion';
import {
  Radio,
  Search,
  RefreshCw,
  Plus,
  Laptop,
  Terminal,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Power,
  Trash2,
  MoreVertical,
  Clock,
  Eye,
} from '../components/icons';
import {
  ILogSource,
  LogSourceMetrics,
  LogSourceDetails,
} from '../types/logSource';
import {
  getLogSources,
  toggleLogSourceStatus,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/toast/ToastContext';
import { AnimatedSelect, SelectOption } from '../components/common/AnimatedSelect';
import { AnimatedCounter, SocPageHeader } from '../components/common';
import { LogSourceStatusBadge } from '../components/log-sources/LogSourceStatusBadge';
import { LogSourceDetailsDrawer } from '../components/log-sources/LogSourceDetailsDrawer';
import { TableScrollContainer } from '../components/common/TableScrollContainer';
import { EditLogSourceModal } from '../components/log-sources/EditLogSourceModal';
import { AddSourceWizardModal } from '../components/log-sources/AddSourceWizardModal';
import { DeleteSourceModal } from '../components/log-sources/DeleteSourceModal';
import { getAccessibleVariants, socSectionVariants, useReducedMotionPreference } from '../lib/motion';
import { cn } from '../lib/utils';

interface LogSourcesPageProps {
  onNavigate?: (module: string, params?: Record<string, any>) => void;
}

export const LogSourcesPage: React.FC<LogSourcesPageProps> = ({ onNavigate }) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();

  const sectionVariants = getAccessibleVariants(socSectionVariants, isReduced);

  // Inventory & Pagination State
  const [sources, setSources] = useState<ILogSource[]>([]);
  const [totalSources, setTotalSources] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [page, setPage] = useState<number>(1);
  const [limit] = useState<number>(20);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Metrics State
  const [metrics, setMetrics] = useState<LogSourceMetrics>({
    total_sources: 0,
    active_sources: 0,
    warning_sources: 0,
    inactive_sources: 0,
    error_sources: 0,
    events_ingested_24h: 0,
    avg_eps: 0,
  });

  // Filters State
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedOS, setSelectedOS] = useState<string>('ALL');
  const [selectedActivity, setSelectedActivity] = useState<string>('ALL');

  // Sorting
  const [sortBy, setSortBy] = useState<string>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Modals & Drawers State
  const [activeDrawerSourceId, setActiveDrawerSourceId] = useState<string | null>(null);
  const [editingSource, setEditingSource] = useState<LogSourceDetails | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [isAddWizardOpen, setIsAddWizardOpen] = useState<boolean>(false);
  const [deletingSource, setDeletingSource] = useState<ILogSource | LogSourceDetails | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);

  // Row Action Menu Dropdown State
  const [actionMenuOpenId, setActionMenuOpenId] = useState<string | null>(null);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Close row action menu on outside click or escape
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.source-action-menu-container')) {
        setActionMenuOpenId(null);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActionMenuOpenId(null);
    };
    window.addEventListener('click', handleOutsideClick);
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('click', handleOutsideClick);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  // Fetch Sources Function
  const fetchSources = useCallback(
    async (showSilentRefresh = false) => {
      try {
        if (!showSilentRefresh) setIsLoading(true);
        else setIsRefreshing(true);
        setError(null);

        const res = await getLogSources(authFetch, {
          page,
          limit,
          search: debouncedSearch,
          status: selectedStatus,
          os_type: selectedOS,
          activity: selectedActivity,
          sort_by: sortBy,
          sort_order: sortOrder,
        });

        setSources(res.sources);
        setTotalSources(res.pagination.total);
        setTotalPages(res.pagination.total_pages);
        setMetrics((prev) => ({
          ...prev,
          ...(res.metrics || {}),
          total_sources: Number(res.metrics?.total_sources ?? res.sources?.length ?? 0),
          active_sources: Number(res.metrics?.active_sources ?? 0),
          warning_sources: Number(res.metrics?.warning_sources ?? 0),
          inactive_sources: Number(res.metrics?.inactive_sources ?? 0),
          error_sources: Number(res.metrics?.error_sources ?? 0),
          events_ingested_24h: Number(res.metrics?.events_ingested_24h ?? 0),
          avg_eps: Number(res.metrics?.avg_eps ?? 0),
        }));
      } catch (err: any) {
        setError(err.message || 'Failed to fetch log source inventory');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [
      authFetch,
      page,
      limit,
      debouncedSearch,
      selectedStatus,
      selectedOS,
      selectedActivity,
      sortBy,
      sortOrder,
    ]
  );

  useEffect(() => {
    fetchSources();
  }, [fetchSources]);

  // Toggle log source active/disabled
  const handleToggleSource = async (source: ILogSource, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const nextStatus = !source.is_enabled;
      await toggleLogSourceStatus(authFetch, source.source_id, nextStatus);
      toast.success(
        `${source.name} is now ${nextStatus ? 'enabled' : 'disabled'}.`,
        nextStatus ? 'Feed Activated' : 'Feed Deactivated'
      );
      fetchSources(true);
    } catch (err: any) {
      toast.error(
        err.message || 'Failed to toggle log source status',
        'Action Failed'
      );
    }
  };

  // Format relative timestamp
  const formatRelativeTime = (dateStr: string | null) => {
    if (!dateStr) return 'No events';
    const date = new Date(dateStr);
    const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);

    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  };

  // Filter Select Options
  const statusOptions: SelectOption[] = [
    { value: 'ALL', label: 'All statuses' },
    { value: 'ACTIVE', label: 'Active feeds' },
    { value: 'WARNING', label: 'Warnings / Degraded' },
    { value: 'INACTIVE', label: 'Inactive / Disabled' },
    { value: 'ERROR', label: 'Error' },
  ];

  const osOptions: SelectOption[] = [
    { value: 'ALL', label: 'All platforms' },
    { value: 'windows', label: 'Windows Event Logs' },
    { value: 'linux', label: 'Linux Auditd / Syslog' },
  ];

  const activityOptions: SelectOption[] = [
    { value: 'ALL', label: 'All activity' },
    { value: 'ACTIVE', label: 'Active (< 1 hour)' },
    { value: 'STALE', label: 'Stale (> 24 hours)' },
    { value: 'NO_EVENTS', label: 'No ingested events' },
  ];

  const sortOptions: SelectOption[] = [
    { value: 'created_at', label: 'Registration date' },
    { value: 'name', label: 'Source name' },
    { value: 'hostname', label: 'Endpoint hostname' },
    { value: 'status', label: 'Connection status' },
    { value: 'volume', label: 'Event volume' },
    { value: 'last_event', label: 'Last event ingested' },
  ];

  const hasActiveFilters =
    debouncedSearch || selectedStatus !== 'ALL' || selectedOS !== 'ALL' || selectedActivity !== 'ALL';

  return (
    <div
      data-sx-scene="investigate"
      className="-m-6 min-h-[calc(100vh-3.5rem)] bg-transparent p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200"
    >

      {/* 1. OPERATIONAL HEADER */}
      <SocPageHeader
        eyebrow="Telemetry Ingestion / Sources"
        title="Log Sources Workspace"
        description="Monitor telemetry streams, ingestion rates, and collection channels across enterprise endpoints."
        withDivider
        statusBadge={
          <span className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg px-2.5 py-0.5 text-[11px] font-mono font-medium bg-[#171416]/10 dark:bg-[#FFF0DC]/12 text-[#171416] dark:text-[#FFF0DC] select-none">
            <span className="h-1.5 w-1.5 rounded-full bg-[#171416] dark:bg-[#FFF0DC] shrink-0" />
            <span>Pipeline Ingestion Active</span>
          </span>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => fetchSources(true)}
              disabled={isRefreshing}
              className="h-9 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-lg glass-pill text-xs font-mono font-medium text-foreground transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              title="Refresh inventory"
            >
              <RefreshCw className={cn('h-3.5 w-3.5 text-muted-foreground shrink-0', isRefreshing && 'animate-spin')} strokeWidth={1.75} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => setIsAddWizardOpen(true)}
              className="h-9 inline-flex items-center justify-center gap-1.5 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold font-mono transition-colors duration-150 shadow-xs cursor-pointer whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>Add Log Source</span>
            </button>
          </>
        }
      />

      {/* 2. OPERATIONAL SUMMARY METRICS BAR (Single Surface) */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0.04}
        className="soc-card relative z-10 grid grid-cols-2 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-[var(--line)] overflow-hidden"
      >
        <div className="p-4 flex flex-col justify-between select-none">
          <span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground uppercase tracking-wider font-mono">
            <span className="h-1.5 w-1.5 rounded-full bg-[#790B13] ring-2 ring-[#FFF0DC] dark:ring-[rgba(121,11,19,0.42)]" aria-hidden="true" />
            Total sources
          </span>
          <div className="text-2xl font-bold font-mono text-foreground mt-2 tabular-nums">
            <AnimatedCounter value={metrics.total_sources} flashOnChange />
          </div>
          <div className="text-[11px] text-muted-foreground font-mono mt-1">
            {metrics.active_sources} active • {metrics.inactive_sources} inactive
          </div>
        </div>

        <div className="p-4 flex flex-col justify-between select-none">
          <span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground uppercase tracking-wider font-mono">
            <span className="h-1.5 w-1.5 rounded-full bg-[#171416] dark:bg-[#FFF0DC]" aria-hidden="true" />
            Active feeds
          </span>
          <div className="text-2xl font-bold font-mono text-[#171416] dark:text-[#FFF0DC] mt-2 tabular-nums">
            <AnimatedCounter value={metrics.active_sources} flashOnChange />
          </div>
          <div className="text-[11px] text-muted-foreground font-mono mt-1">
            Streaming without dropped batches
          </div>
        </div>

        <div className="p-4 flex flex-col justify-between select-none">
          <span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground uppercase tracking-wider font-mono">
            <span className="h-1.5 w-1.5 rounded-full bg-[#790B13]/70 dark:bg-[rgba(121,11,19,0.75)]" aria-hidden="true" />
            System warnings
          </span>
          <div className="text-2xl font-bold font-mono text-[#4A111A] dark:text-[#FFF0DC]/90 mt-2 tabular-nums">
            <AnimatedCounter value={metrics.warning_sources} flashOnChange />
          </div>
          <div className="text-[11px] text-muted-foreground font-mono mt-1">
            Delayed heartbeats or buffer spooling
          </div>
        </div>

        <div className="p-4 flex flex-col justify-between select-none">
          <span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground uppercase tracking-wider font-mono">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4A111A]/45 dark:bg-[#FFF0DC]/30" aria-hidden="true" />
            Inactive feeds
          </span>
          <div className="text-2xl font-bold font-mono text-muted-foreground mt-2 tabular-nums">
            <AnimatedCounter value={metrics.inactive_sources} flashOnChange />
          </div>
          <div className="text-[11px] text-muted-foreground font-mono mt-1">
            Disabled by analyst or offline
          </div>
        </div>

        <div className="p-4 flex flex-col justify-between select-none">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground uppercase tracking-wider font-mono">
              <span className="h-1.5 w-1.5 rounded-full bg-[#790B13] dark:bg-[rgba(121,11,19,0.85)]" aria-hidden="true" />
              24h Ingestion
            </span>
            <span className="text-[11px] font-mono font-semibold text-foreground tabular-nums">
              {metrics.avg_eps} EPS
            </span>
          </div>
          <div className="text-2xl font-bold font-mono text-foreground mt-2 tabular-nums">
            <AnimatedCounter value={metrics.events_ingested_24h} flashOnChange />
          </div>
          <div className="text-[11px] text-muted-foreground font-mono mt-1 truncate">
            Normalized CES telemetry
          </div>
        </div>
      </motion.div>

      {/* 3. SEARCH & FILTER TOOLBAR */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0.08}
        className="soc-card relative z-20 flex flex-wrap items-center justify-between gap-3 p-4"
      >
        <div className="flex flex-wrap items-center gap-3 flex-1">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-3.5 top-2.5 h-3.5 w-3.5 text-[#4A111A] dark:text-[#FFF0DC] pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by source name, channel, hostname, ID..."
              className="h-9 w-full rounded-xl border border-[var(--line)] bg-[var(--field)] pl-10 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[var(--line-strong)] font-mono transition-colors"
            />
          </div>

          {/* Filter Dropdowns */}
          <div className="flex flex-wrap items-center gap-2">
            <AnimatedSelect
              value={selectedStatus}
              onChange={(val) => {
                setSelectedStatus(val);
                setPage(1);
              }}
              options={statusOptions}
              aria-label="Filter by status"
            />

            <AnimatedSelect
              value={selectedOS}
              onChange={(val) => {
                setSelectedOS(val);
                setPage(1);
              }}
              options={osOptions}
              aria-label="Filter by platform"
            />

            <AnimatedSelect
              value={selectedActivity}
              onChange={(val) => {
                setSelectedActivity(val);
                setPage(1);
              }}
              options={activityOptions}
              aria-label="Filter by activity"
            />

            <AnimatedSelect
              value={sortBy}
              onChange={(val) => setSortBy(val)}
              options={sortOptions}
              aria-label="Sort by"
            />

            {/* Sort Order Toggle */}
            <button
              type="button"
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
              className="h-9 w-9 rounded-lg inline-flex items-center justify-center border border-[#FFF0DC] dark:border-[#2B090E] bg-[#FFF0DC]/60 dark:bg-[#171416]/50 text-[#4A111A] dark:text-[#FFF0DC] hover:bg-[#FFF0DC] dark:hover:bg-[#171416] active:scale-95 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              title={`Sort ${sortOrder === 'asc' ? 'Descending' : 'Ascending'}`}
              aria-label="Toggle sort order"
            >
              <ArrowUpDown className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        </div>

        {/* Reset Filters Link */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => {
              setSearchInput('');
              setSelectedStatus('ALL');
              setSelectedOS('ALL');
              setSelectedActivity('ALL');
              setPage(1);
            }}
            className="text-xs text-[#790B13] dark:text-[#FFF0DC] hover:underline font-mono font-medium cursor-pointer inline-flex items-center whitespace-nowrap select-none leading-none active:scale-95 transition-all rounded p-0.5 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
          >
            Reset filters
          </button>
        )}
      </motion.div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="soc-card relative z-10 bg-[rgba(121,11,19,0.12)] dark:bg-[rgba(121,11,19,0.34)] p-4 text-xs text-[#790B13] dark:text-[#FFF0DC] font-medium font-mono flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => fetchSources()}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#790B13] hover:bg-[#790B13] text-[#FFF0DC] cursor-pointer inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
          >
            Retry
          </button>
        </div>
      )}

      {/* 4. SOURCE INVENTORY TABLE */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0.12}
        className="soc-card relative z-10 p-0 overflow-hidden shadow-xs"
      >
        {isLoading ? (
          <SocTableSkeleton rows={6} label="Loading log source inventory…" />
        ) : sources.length === 0 ? (
          <div className="p-16 text-center space-y-3 font-mono">
            <div className="flex h-12 w-12 mx-auto items-center justify-center rounded-2xl bg-[#FFF0DC]/50 dark:bg-[#FFF0DC]/[0.04] text-[#4A111A] dark:text-[#FFF0DC]">
              <Radio className="h-6 w-6 shrink-0" />
            </div>
            <h3 className="text-sm font-bold text-[#0B090A] dark:text-[#FFF0DC]">
              No Log Sources Found
            </h3>
            <p className="text-xs text-[#4A111A] dark:text-[#FFF0DC] max-w-sm mx-auto">
              {hasActiveFilters
                ? 'No log sources matched your filter criteria. Try adjusting your search parameters.'
                : 'No log sources are currently configured. Register your first source to start ingesting telemetry.'}
            </p>
            <button
              type="button"
              onClick={() => setIsAddWizardOpen(true)}
              className="mt-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#790B13] hover:bg-[#790B13] dark:bg-[#790B13] dark:hover:bg-[#790B13] text-[#FFF0DC] active:scale-[0.975] transition-all cursor-pointer whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Register New Source</span>
            </button>
          </div>
        ) : (
          <TableScrollContainer ariaLabel="Log sources table">
            <table className="w-full text-left text-xs border-collapse font-mono">
              <thead>
                <tr className="border-b border-[var(--line)] bg-[var(--card-subtle)] text-[11px] font-semibold text-muted-foreground uppercase tracking-wider font-mono">
                  <th className="py-3 px-4">Source & Channel</th>
                  <th className="py-3 px-4">Host & Platform</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">24h Ingestion</th>
                  <th className="py-3 px-4">Last Event</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FFF0DC]/60 dark:divide-[#171416]/60">
                {sources.map((src) => {
                  return (
                    <tr
                      key={src.id}
                      onClick={() => setActiveDrawerSourceId(src.source_id)}
                      className="group hover:bg-[#FFF0DC] dark:hover:bg-[#171416] border-b border-[#FFF0DC]/60 dark:border-[#4A111A]/45/60 transition-colors cursor-pointer"
                    >
                      {/* 1. Source Name & Channel */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary border border-[var(--line)]">
                            <Radio className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-[#0B090A] dark:text-[#FFF0DC] truncate max-w-[220px]">
                              {src.name}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-[#4A111A] dark:text-[#FFF0DC] font-mono mt-0.5 truncate">
                              <span>{src.channel}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 2. Host & Platform */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          {src.os_type === 'windows' ? (
                            <Laptop className="h-4 w-4 text-[#4A111A] dark:text-[#FFF0DC]/85 shrink-0" />
                          ) : (
                            <Terminal className="h-4 w-4 text-[#4A111A] dark:text-[#FFF0DC]/90 shrink-0" />
                          )}
                          <div>
                            <div className="font-semibold text-[#171416] dark:text-[#FFF0DC] truncate max-w-[160px]">
                              {src.hostname}
                            </div>
                            <span className="text-[10px] text-[#4A111A] dark:text-[#FFF0DC] capitalize">
                              {src.os_type}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* 3. Status Badge */}
                      <td className="py-3.5 px-4">
                        <LogSourceStatusBadge status={src.status} />
                      </td>

                      {/* 4. Event Volume */}
                      <td className="py-3.5 px-4">
                        <div>
                          <span className="font-bold text-[#0B090A] dark:text-[#FFF0DC] font-mono">
                            {src.event_count_24h.toLocaleString()}
                          </span>
                          <span className="text-[11px] text-[#4A111A] dark:text-[#FFF0DC] block">
                            {src.event_count_total.toLocaleString()} total
                          </span>
                        </div>
                      </td>

                      {/* 5. Last Event Received */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 text-[#4A111A] dark:text-[#FFF0DC]">
                          <Clock className="h-3.5 w-3.5 text-[#4A111A] dark:text-[#FFF0DC] shrink-0" />
                          <span
                            title={src.last_event_at ? new Date(src.last_event_at).toLocaleString() : undefined}
                          >
                            {formatRelativeTime(src.last_event_at)}
                          </span>
                        </div>
                      </td>

                      {/* 6. Action Controls */}
                      <td
                        className="py-3.5 px-4 text-right relative source-action-menu-container"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1">
                          {/* Quick Inspect Button */}
                          <button
                            type="button"
                            onClick={() => setActiveDrawerSourceId(src.source_id)}
                            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#4A111A] dark:text-[#FFF0DC] hover:text-[#0B090A] dark:hover:text-[#FFF0DC] hover:bg-[#FFF0DC]/60 dark:hover:bg-[#FFF0DC]/[0.08] active:scale-95 transition-all cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                            title="Inspect Details"
                            aria-label="Inspect Details"
                          >
                            <Eye className="h-3.5 w-3.5 shrink-0" />
                          </button>

                          {/* Quick Status Toggle */}
                          <button
                            type="button"
                            onClick={(e) => handleToggleSource(src, e)}
                            className={cn(
                              'h-8 w-8 rounded-lg flex items-center justify-center active:scale-95 transition-all cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-primary',
                              src.is_enabled
                                ? 'text-[#4A111A] dark:text-[#FFF0DC] hover:text-[#0B090A] dark:hover:text-[#FFF0DC] hover:bg-[#FFF0DC]/60 dark:hover:bg-[#FFF0DC]/[0.08]'
                                : 'text-[#171416] dark:text-[#FFF0DC] hover:bg-[#171416]/10 dark:bg-[#FFF0DC]/12'
                            )}
                            title={src.is_enabled ? 'Disable Source' : 'Enable Source'}
                            aria-label={src.is_enabled ? 'Disable Source' : 'Enable Source'}
                          >
                            <Power className="h-3.5 w-3.5 shrink-0" />
                          </button>

                          {/* Overflow Menu */}
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() =>
                                setActionMenuOpenId(actionMenuOpenId === src.id ? null : src.id)
                              }
                              className="h-8 w-8 rounded-lg flex items-center justify-center text-[#4A111A] dark:text-[#FFF0DC] hover:text-[#0B090A] dark:hover:text-[#FFF0DC] hover:bg-[#FFF0DC]/60 dark:hover:bg-[#FFF0DC]/[0.08] active:scale-95 transition-all cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                              title="More Options"
                              aria-label="More Options"
                            >
                              <MoreVertical className="h-3.5 w-3.5 shrink-0" />
                            </button>

                            {/* Dropdown Menu */}
                            {actionMenuOpenId === src.id && (
                              <div className="absolute right-0 top-full mt-1 w-44 rounded-xl border border-[var(--line-strong)] bg-[var(--card)] backdrop-blur-xl shadow-xl py-1 z-30 text-xs font-mono">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionMenuOpenId(null);
                                    setActiveDrawerSourceId(src.source_id);
                                  }}
                                  className="w-full text-left px-3 py-2 flex items-center gap-2 hover:bg-[var(--card-subtle)] text-foreground active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                >
                                  <Eye className="h-3.5 w-3.5 shrink-0" />
                                  <span>View details</span>
                                </button>

                                {onNavigate && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActionMenuOpenId(null);
                                      onNavigate('events', { search: src.channel });
                                    }}
                                    className="w-full text-left px-3 py-2 flex items-center gap-2 hover:bg-[#FFF0DC] dark:hover:bg-[#4A111A] text-[#171416] dark:text-[#FFF0DC] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                    <span>Query events</span>
                                  </button>
                                )}

                                <div className="h-px bg-[#FFF0DC] dark:bg-[#2B090E] my-1" />

                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionMenuOpenId(null);
                                    setDeletingSource(src);
                                    setIsDeleteModalOpen(true);
                                  }}
                                  className="w-full text-left px-3 py-2 flex items-center gap-2 hover:bg-[#790B13] dark:hover:bg-[#790B13]/10 text-[#790B13] dark:text-[#FFF0DC] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                                >
                                  <Trash2 className="h-3.5 w-3.5 shrink-0" />
                                  <span>Remove source</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableScrollContainer>
        )}

        {/* Pagination Footer */}
        {!isLoading && sources.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-[#FFF0DC] dark:border-[#4A111A]/45 bg-[#FFF0DC]/50 dark:bg-[#171416]/50 text-xs text-[#4A111A] dark:text-[#FFF0DC] font-mono">
            <div>
              Showing <span className="font-semibold text-[#0B090A] dark:text-[#FFF0DC]">{(page - 1) * limit + 1}</span> to{' '}
              <span className="font-semibold text-[#0B090A] dark:text-[#FFF0DC]">
                {Math.min(page * limit, totalSources)}
              </span>{' '}
              of <span className="font-semibold text-[#0B090A] dark:text-[#FFF0DC]">{totalSources}</span> log sources
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 w-8 rounded-lg flex items-center justify-center border border-[#FFF0DC] dark:border-[#2B090E] bg-[#FFF0DC]/60 dark:bg-[#171416]/50 text-[#0B090A] dark:text-[#FFF0DC] hover:bg-[#FFF0DC] dark:hover:bg-[#171416] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer active:scale-95 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                title="Previous page"
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4 shrink-0" />
              </button>

              <span className="px-2 text-xs font-medium text-[#0B090A] dark:text-[#FFF0DC]">
                Page {page} of {totalPages}
              </span>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-8 w-8 rounded-lg flex items-center justify-center border border-[#FFF0DC] dark:border-[#2B090E] bg-[#FFF0DC]/60 dark:bg-[#171416]/50 text-[#0B090A] dark:text-[#FFF0DC] hover:bg-[#FFF0DC] dark:hover:bg-[#171416] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer active:scale-95 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                title="Next page"
                aria-label="Next page"
              >
                <ChevronRight className="h-4 w-4 shrink-0" />
              </button>
            </div>
          </div>
        )}
      </motion.div>

      {/* 5. MODALS & DRAWERS */}

      {/* Details Slide-Over Drawer */}
      <LogSourceDetailsDrawer
        sourceId={activeDrawerSourceId}
        onClose={() => setActiveDrawerSourceId(null)}
        onEdit={(src) => {
          setEditingSource(src);
          setIsEditModalOpen(true);
        }}
        onDelete={(src) => {
          setDeletingSource(src);
          setIsDeleteModalOpen(true);
        }}
        onNavigateToEvents={
          onNavigate
            ? (_id, channel) => {
              setActiveDrawerSourceId(null);
              onNavigate('events', { search: channel });
            }
            : undefined
        }
        onSourceUpdated={() => fetchSources(true)}
      />

      {/* Edit Configuration Modal */}
      <EditLogSourceModal
        source={editingSource}
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setEditingSource(null);
        }}
        onSaved={() => {
          fetchSources(true);
        }}
      />

      {/* Add Source Wizard Modal */}
      <AddSourceWizardModal
        isOpen={isAddWizardOpen}
        onClose={() => setIsAddWizardOpen(false)}
        onSuccess={() => {
          fetchSources(true);
        }}
      />

      {/* Delete Source Modal */}
      <DeleteSourceModal
        source={deletingSource}
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setDeletingSource(null);
        }}
        onDeleted={() => {
          setActiveDrawerSourceId(null);
          fetchSources(true);
        }}
      />
    </div>
  );
};
