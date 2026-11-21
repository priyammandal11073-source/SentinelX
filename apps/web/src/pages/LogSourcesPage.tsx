import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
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
} from 'lucide-react';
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
import { AnimatedCounter } from '../components/common';
import { SocAmbientBackdrop } from '../components/dashboard/SocAmbientBackdrop';
import { LogSourceStatusBadge } from '../components/log-sources/LogSourceStatusBadge';
import { LogSourceDetailsDrawer } from '../components/log-sources/LogSourceDetailsDrawer';
import { TableScrollContainer } from '../components/common/TableScrollContainer';
import { EditLogSourceModal } from '../components/log-sources/EditLogSourceModal';
import { AddSourceWizardModal } from '../components/log-sources/AddSourceWizardModal';
import { DeleteSourceModal } from '../components/log-sources/DeleteSourceModal';
import { useReducedMotionPreference } from '../lib/motion';
import { cn } from '../lib/utils';

interface LogSourcesPageProps {
  onNavigate?: (module: string, params?: Record<string, any>) => void;
}

export const LogSourcesPage: React.FC<LogSourcesPageProps> = ({ onNavigate }) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();

  // Scroll-linked viewport reveal variants matching SentinelX SOC flagship pages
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
        setMetrics(res.metrics);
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
    <div className="-m-6 min-h-[calc(100vh-3.5rem)] bg-[#F7F6F2] dark:bg-[#08090D] p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200 select-none">
      <SocAmbientBackdrop />

      {/* 1. OPERATIONAL HEADER */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0}
        className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="space-y-1.5">
          {/* Eyebrow Breadcrumb Tag */}
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase font-mono border border-primary/30 bg-primary/10 text-primary">
              <Radio className="h-3 w-3" />
              Telemetry Ingestion
            </span>
            <span className="text-xs text-[#646C7B] dark:text-[#A6AFBF] font-mono">/</span>
            <span className="text-xs text-[#646C7B] dark:text-[#A6AFBF] font-mono">Sources</span>
          </div>

          {/* Heading */}
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#181A20] dark:text-[#F4F5F8]">
            Log Sources{' '}
            <span className="text-[#E52D20] dark:text-[#F04444]">
              Workspace.
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-xs sm:text-sm text-[#4A5160] dark:text-[#D4DAE8] font-mono">
            Monitor telemetry streams, ingestion rates, and collection channels across enterprise endpoints.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5">
          {/* Pipeline Ingestion Status Pill */}
          <span className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-mono font-medium border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 select-none shadow-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Pipeline Ingestion Active
          </span>

          {/* Refresh Button */}
          <motion.button
            whileHover={isReduced ? {} : { scale: 1.04, y: -1 }}
            whileTap={isReduced ? {} : { scale: 0.95, y: 1 }}
            type="button"
            onClick={() => fetchSources(true)}
            disabled={isRefreshing}
            className="group relative overflow-hidden h-8 flex items-center gap-1.5 px-3.5 rounded-xl border border-[#E4E2DC] dark:border-white/10 bg-white/80 dark:bg-zinc-900/80 hover:bg-white dark:hover:bg-zinc-800 text-xs font-mono font-medium text-[#181A20] dark:text-[#F4F5F8] transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
            title="Refresh inventory"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform duration-500 group-hover:rotate-180', isRefreshing && 'animate-spin')} />
            <span>Refresh</span>
          </motion.button>

          {/* Add Log Source Button */}
          <motion.button
            whileHover={isReduced ? {} : { scale: 1.04, y: -1 }}
            whileTap={isReduced ? {} : { scale: 0.95, y: 1 }}
            type="button"
            onClick={() => setIsAddWizardOpen(true)}
            className="group relative overflow-hidden h-8 flex items-center gap-1.5 px-4 rounded-xl bg-[#D72517] hover:bg-[#c92115] dark:bg-[#DC2626] dark:hover:bg-[#b91c1c] text-white text-xs font-semibold font-mono transition-colors shadow-xs cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Log Source</span>
          </motion.button>
        </div>
      </motion.div>

      {/* 2. OPERATIONAL SUMMARY METRICS (5-COLUMN UNIFORM GRID) */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0.04}
        className="relative z-10 grid grid-cols-2 md:grid-cols-5 gap-3"
      >
        {/* Metric 1: Total Log Sources */}
        <motion.div
          variants={cardItemVariants}
          custom={0}
          whileHover={isReduced ? {} : { y: -3 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="soc-card relative p-4 flex flex-col justify-between overflow-hidden group select-none"
        >
          <span className="text-xs font-medium text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider font-mono">
            Total sources
          </span>
          <div className="text-2xl font-bold font-mono text-[#20232B] dark:text-[#F4F5F8] mt-2">
            <AnimatedCounter value={metrics.total_sources} flashOnChange />
          </div>
          <div className="text-[11px] text-[#646C7B] dark:text-[#A6AFBF] font-mono mt-1">
            {metrics.active_sources} active • {metrics.inactive_sources} inactive
          </div>
        </motion.div>

        {/* Metric 2: Active Feeds */}
        <motion.div
          variants={cardItemVariants}
          custom={1}
          whileHover={isReduced ? {} : { y: -3 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="soc-card relative p-4 flex flex-col justify-between overflow-hidden group select-none hover:border-emerald-500/40"
        >
          <span className="text-xs font-medium text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider font-mono">
            Active feeds
          </span>
          <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-2">
            <AnimatedCounter value={metrics.active_sources} flashOnChange />
          </div>
          <div className="text-[11px] text-[#646C7B] dark:text-[#A6AFBF] font-mono mt-1">
            Streaming without dropped batches
          </div>
        </motion.div>

        {/* Metric 3: Degraded / Warnings */}
        <motion.div
          variants={cardItemVariants}
          custom={2}
          whileHover={isReduced ? {} : { y: -3 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="soc-card relative p-4 flex flex-col justify-between overflow-hidden group select-none hover:border-amber-500/40"
        >
          <span className="text-xs font-medium text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider font-mono">
            System warnings
          </span>
          <div className="text-2xl font-bold font-mono text-amber-600 dark:text-[#F5B83D] mt-2">
            <AnimatedCounter value={metrics.warning_sources} flashOnChange />
          </div>
          <div className="text-[11px] text-[#646C7B] dark:text-[#A6AFBF] font-mono mt-1">
            Delayed heartbeats or buffer spooling
          </div>
        </motion.div>

        {/* Metric 4: Inactive / Disabled */}
        <motion.div
          variants={cardItemVariants}
          custom={3}
          whileHover={isReduced ? {} : { y: -3 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="soc-card relative p-4 flex flex-col justify-between overflow-hidden group select-none"
        >
          <span className="text-xs font-medium text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider font-mono">
            Inactive feeds
          </span>
          <div className="text-2xl font-bold font-mono text-[#646C7B] dark:text-[#A6AFBF] mt-2">
            <AnimatedCounter value={metrics.inactive_sources} flashOnChange />
          </div>
          <div className="text-[11px] text-[#646C7B] dark:text-[#A6AFBF] font-mono mt-1">
            Disabled by analyst or offline
          </div>
        </motion.div>

        {/* Metric 5: 24h Ingestion Volume & EPS */}
        <motion.div
          variants={cardItemVariants}
          custom={4}
          whileHover={isReduced ? {} : { y: -3 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="soc-card relative p-4 flex flex-col justify-between overflow-hidden group select-none"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider font-mono">
              24h Ingestion
            </span>
            <span className="text-[11px] font-mono font-semibold text-[#C92115] dark:text-[#F04444]">
              {metrics.avg_eps} EPS
            </span>
          </div>
          <div className="text-2xl font-bold font-mono text-[#20232B] dark:text-[#F4F5F8] mt-2">
            <AnimatedCounter value={metrics.events_ingested_24h} flashOnChange />
          </div>
          <div className="text-[11px] text-[#646C7B] dark:text-[#A6AFBF] font-mono mt-1 truncate">
            Normalized CES telemetry
          </div>
        </motion.div>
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
            <Search className="absolute left-3.5 top-2.5 h-3.5 w-3.5 text-[#646C7B] dark:text-[#A6AFBF] pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by source name, channel, hostname, ID..."
              className="h-9 w-full rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/60 dark:bg-[#08090D]/50 pl-10 pr-3 text-xs text-[#20232B] dark:text-[#F4F5F8] placeholder:text-[#646C7B] dark:placeholder:text-[#A6AFBF] focus:outline-none focus:border-[#E52D20] dark:focus:border-[#F04444] font-mono transition-colors"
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
              className="h-9 w-9 rounded-xl flex items-center justify-center border border-[#E4E2DC] dark:border-[#292E3A] bg-white/60 dark:bg-[#08090D]/50 text-[#4A5160] dark:text-[#A6AFBF] hover:bg-[#F2EFE9] dark:hover:bg-[#1E222B] transition-colors cursor-pointer"
              title={`Sort ${sortOrder === 'asc' ? 'Descending' : 'Ascending'}`}
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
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
            className="text-xs text-[#C92115] dark:text-[#F04444] hover:underline font-mono font-medium cursor-pointer"
          >
            Reset filters
          </button>
        )}
      </motion.div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="soc-card relative z-10 border-red-500/30 bg-red-500/10 p-4 text-xs text-[#C92115] dark:text-[#FF4545] font-medium font-mono flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => fetchSources()}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#D72517] hover:bg-[#c92115] text-white cursor-pointer transition-colors"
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
          <div className="p-12 text-center space-y-3 font-mono">
            <RefreshCw className="h-6 w-6 animate-spin text-[#E52D20] dark:text-[#F04444] mx-auto" />
            <p className="text-xs text-[#646C7B] dark:text-[#A6AFBF]">Loading log source inventory...</p>
          </div>
        ) : sources.length === 0 ? (
          <div className="p-16 text-center space-y-3 font-mono">
            <div className="flex h-12 w-12 mx-auto items-center justify-center rounded-2xl bg-[#E4E2DC]/50 dark:bg-white/[0.04] text-[#646C7B] dark:text-[#A6AFBF]">
              <Radio className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-[#181A20] dark:text-[#F4F5F8]">
              No Log Sources Found
            </h3>
            <p className="text-xs text-[#646C7B] dark:text-[#A6AFBF] max-w-sm mx-auto">
              {hasActiveFilters
                ? 'No log sources matched your filter criteria. Try adjusting your search parameters.'
                : 'No log sources are currently configured. Register your first source to start ingesting telemetry.'}
            </p>
            <button
              type="button"
              onClick={() => setIsAddWizardOpen(true)}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#D72517] hover:bg-[#c92115] dark:bg-[#DC2626] dark:hover:bg-[#b91c1c] text-white transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Register New Source</span>
            </button>
          </div>
        ) : (
          <TableScrollContainer ariaLabel="Log sources table">
            <table className="w-full text-left text-xs border-collapse font-mono">
              <thead>
                <tr className="border-b border-[#E4E2DC] dark:border-[#1E222B] bg-[#F7F5EE] dark:bg-[#12151D] text-[11px] font-semibold text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider font-mono">
                  <th className="py-3 px-4">Source & Channel</th>
                  <th className="py-3 px-4">Host & Platform</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">24h Ingestion</th>
                  <th className="py-3 px-4">Last Event</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E2DC]/60 dark:divide-[#1E222B]/60">
                {sources.map((src) => {
                  return (
                    <tr
                      key={src.id}
                      onClick={() => setActiveDrawerSourceId(src.source_id)}
                      className="group hover:bg-[#F2EFE9] dark:hover:bg-[#151923] border-b border-[#E4E2DC]/60 dark:border-[#1E222B]/60 transition-colors cursor-pointer"
                    >
                      {/* 1. Source Name & Channel */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary border border-primary/20">
                            <Radio className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-[#181A20] dark:text-[#F4F5F8] truncate max-w-[220px]">
                              {src.name}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-[#646C7B] dark:text-[#A6AFBF] font-mono mt-0.5 truncate">
                              <span>{src.channel}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 2. Host & Platform */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          {src.os_type === 'windows' ? (
                            <Laptop className="h-4 w-4 text-blue-500 shrink-0" />
                          ) : (
                            <Terminal className="h-4 w-4 text-amber-500 shrink-0" />
                          )}
                          <div>
                            <div className="font-semibold text-[#20232B] dark:text-[#D4DAE8] truncate max-w-[160px]">
                              {src.hostname}
                            </div>
                            <span className="text-[10px] text-[#646C7B] dark:text-[#A6AFBF] capitalize">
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
                          <span className="font-bold text-[#181A20] dark:text-[#F4F5F8] font-mono">
                            {src.event_count_24h.toLocaleString()}
                          </span>
                          <span className="text-[11px] text-[#646C7B] dark:text-[#A6AFBF] block">
                            {src.event_count_total.toLocaleString()} total
                          </span>
                        </div>
                      </td>

                      {/* 5. Last Event Received */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 text-[#4A5160] dark:text-[#D4DAE8]">
                          <Clock className="h-3.5 w-3.5 text-[#646C7B] dark:text-[#A6AFBF] shrink-0" />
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
                            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#646C7B] dark:text-[#A6AFBF] hover:text-[#181A20] dark:hover:text-white hover:bg-[#E4E2DC]/60 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
                            title="Inspect Details"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>

                          {/* Quick Status Toggle */}
                          <button
                            type="button"
                            onClick={(e) => handleToggleSource(src, e)}
                            className={cn(
                              'h-8 w-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer',
                              src.is_enabled
                                ? 'text-[#646C7B] dark:text-[#A6AFBF] hover:text-[#181A20] dark:hover:text-white hover:bg-[#E4E2DC]/60 dark:hover:bg-white/[0.08]'
                                : 'text-emerald-500 hover:bg-emerald-500/10'
                            )}
                            title={src.is_enabled ? 'Disable Source' : 'Enable Source'}
                          >
                            <Power className="h-3.5 w-3.5" />
                          </button>

                          {/* Overflow Menu */}
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() =>
                                setActionMenuOpenId(actionMenuOpenId === src.id ? null : src.id)
                              }
                              className="h-8 w-8 rounded-lg flex items-center justify-center text-[#646C7B] dark:text-[#A6AFBF] hover:text-[#181A20] dark:hover:text-white hover:bg-[#E4E2DC]/60 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
                              title="More Options"
                            >
                              <MoreVertical className="h-3.5 w-3.5" />
                            </button>

                            {/* Dropdown Menu */}
                            {actionMenuOpenId === src.id && (
                              <div className="absolute right-0 top-full mt-1 w-44 rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white dark:bg-[#12151D] shadow-xl py-1 z-30 text-xs font-mono">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionMenuOpenId(null);
                                    setActiveDrawerSourceId(src.source_id);
                                  }}
                                  className="w-full text-left px-3 py-2 flex items-center gap-2 hover:bg-[#F2EFE9] dark:hover:bg-[#1A1F2B] text-[#20232B] dark:text-[#D4DAE8] cursor-pointer"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  <span>View details</span>
                                </button>

                                {onNavigate && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActionMenuOpenId(null);
                                      onNavigate('events', { search: src.channel });
                                    }}
                                    className="w-full text-left px-3 py-2 flex items-center gap-2 hover:bg-[#F2EFE9] dark:hover:bg-[#1A1F2B] text-[#20232B] dark:text-[#D4DAE8] cursor-pointer"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    <span>Query events</span>
                                  </button>
                                )}

                                <div className="h-px bg-[#E4E2DC] dark:bg-[#292E3A] my-1" />

                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionMenuOpenId(null);
                                    setDeletingSource(src);
                                    setIsDeleteModalOpen(true);
                                  }}
                                  className="w-full text-left px-3 py-2 flex items-center gap-2 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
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
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-[#E4E2DC] dark:border-[#1E222B] bg-[#F7F5EE]/50 dark:bg-[#12151D]/50 text-xs text-[#646C7B] dark:text-[#A6AFBF] font-mono">
            <div>
              Showing <span className="font-semibold text-[#181A20] dark:text-[#F4F5F8]">{(page - 1) * limit + 1}</span> to{' '}
              <span className="font-semibold text-[#181A20] dark:text-[#F4F5F8]">
                {Math.min(page * limit, totalSources)}
              </span>{' '}
              of <span className="font-semibold text-[#181A20] dark:text-[#F4F5F8]">{totalSources}</span> log sources
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 w-8 rounded-lg flex items-center justify-center border border-[#E4E2DC] dark:border-[#292E3A] bg-white/60 dark:bg-[#08090D]/50 text-[#181A20] dark:text-[#F4F5F8] hover:bg-[#F2EFE9] dark:hover:bg-[#1E222B] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                title="Previous page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <span className="px-2 text-xs font-medium text-[#181A20] dark:text-[#F4F5F8]">
                Page {page} of {totalPages}
              </span>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-8 w-8 rounded-lg flex items-center justify-center border border-[#E4E2DC] dark:border-[#292E3A] bg-white/60 dark:bg-[#08090D]/50 text-[#181A20] dark:text-[#F4F5F8] hover:bg-[#F2EFE9] dark:hover:bg-[#1E222B] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                title="Next page"
              >
                <ChevronRight className="h-4 w-4" />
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
