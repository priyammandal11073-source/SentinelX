import React, { useState, useEffect, useCallback } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Search,
  RefreshCw,
  User as UserIcon,
  Server,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  CheckCircle2,
  X,
} from 'lucide-react';
import { IAlert, AlertSeverity, AlertStatus, IAnalyst, AlertFilterParams } from '../types/alert';
import { getAlerts, getAnalysts, updateAlertStatus } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { usePlatformSettings } from '../context/PlatformSettingsContext';
import { useSocket } from '../context/SocketContext';
import { SeverityBadge } from '../components/alerts/SeverityBadge';
import { StatusBadge } from '../components/alerts/StatusBadge';
import { AlertDetailsModal } from '../components/alerts/AlertDetailsModal';
import { useToast } from '../components/toast/ToastContext';
import { AnimatedSelect } from '../components/common/AnimatedSelect';
import { AnimatedCounter, SocPageHeader } from '../components/common';
import { SocTableSkeleton } from '../components/common/SocLoadingMotion';
import { getAccessibleVariants, socSectionVariants, SPRINGS, useReducedMotionPreference } from '../lib/motion';
import { TableScrollContainer } from '../components/common/TableScrollContainer';
import { cn } from '../lib/utils';

export const AlertsPage: React.FC = () => {
  const { authFetch } = useAuth();
  const { formatTimestamp } = usePlatformSettings();
  const { onAlertNew, onAlertStatus, isConnected } = useSocket();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();

  const sectionVariants = getAccessibleVariants(socSectionVariants, isReduced);

  // Alert listing state
  const [alerts, setAlerts] = useState<IAlert[]>([]);
  const [totalAlerts, setTotalAlerts] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(25);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Search (initialize from ?search= when jumping from Command Palette)
  const initialSearch =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('search') || ''
      : '';
  const [searchInput, setSearchInput] = useState<string>(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState<string>(initialSearch);
  const [selectedSeverity, setSelectedSeverity] = useState<AlertSeverity | 'ALL'>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<AlertStatus | 'ALL'>('ALL');
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d' | 'ALL'>('ALL');
  const [assignedTo, setAssignedTo] = useState<string>('ALL');
  const [mitreFilter, setMitreFilter] = useState<string>('');

  // Sorting
  const [sortBy, setSortBy] = useState<'created_at' | 'severity' | 'status'>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Metadata
  const [analysts, setAnalysts] = useState<IAnalyst[]>([]);
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);
  const [newAlertNotificationCount, setNewAlertNotificationCount] = useState<number>(0);
  const [quickAcknowledgingId, setQuickAcknowledgingId] = useState<string | null>(null);
  const [recentNewAlertId, setRecentNewAlertId] = useState<string | null>(null);

  // Debounce search input
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1); // reset to page 1 on search change
    }, 350);
    return () => clearTimeout(handler);
  }, [searchInput]);

  // Load analysts list once
  useEffect(() => {
    let isMounted = true;
    getAnalysts(authFetch)
      .then((res) => {
        if (isMounted) setAnalysts(res || []);
      })
      .catch((err) => {
        console.warn('Failed to load analysts:', err);
      });
    return () => {
      isMounted = false;
    };
  }, [authFetch]);

  // Compute date range timestamps
  const getDateRange = useCallback((): { startDate?: string; endDate?: string } => {
    if (timeRange === 'ALL') return {};
    const now = new Date();
    const end = now.toISOString();
    let start: Date;
    if (timeRange === '24h') {
      start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    } else if (timeRange === '7d') {
      start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else {
      start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }
    return { startDate: start.toISOString(), endDate: end };
  }, [timeRange]);

  // Fetch alerts from backend API
  const fetchAlerts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const dates = getDateRange();
      const params: AlertFilterParams = {
        page,
        limit,
        sort_by: sortBy,
        sort_order: sortOrder,
      };

      if (debouncedSearch) params.search = debouncedSearch;
      if (selectedSeverity !== 'ALL') params.severity = selectedSeverity;
      if (selectedStatus !== 'ALL') params.status = selectedStatus;
      if (assignedTo !== 'ALL') params.assigned_to = assignedTo;
      if (mitreFilter.trim()) params.mitre_technique = mitreFilter.trim();
      if (dates.startDate) params.from = dates.startDate;
      if (dates.endDate) params.to = dates.endDate;

      const res = await getAlerts(authFetch, params);
      setAlerts(res.alerts);
      setTotalAlerts(res.total);
      setTotalPages(res.total_pages);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch detection alerts from server');
    } finally {
      setIsLoading(false);
    }
  }, [
    authFetch,
    page,
    limit,
    sortBy,
    sortOrder,
    debouncedSearch,
    selectedSeverity,
    selectedStatus,
    assignedTo,
    mitreFilter,
    getDateRange,
  ]);

  // Trigger fetch when parameters change
  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  // Socket.IO real-time event listeners
  useEffect(() => {
    const unsubNew = onAlertNew((newAlert: IAlert) => {
      // Check if we are on page 1 with no restrictive search
      if (page === 1 && !debouncedSearch && selectedSeverity === 'ALL' && selectedStatus === 'ALL') {
        setAlerts((prev) => [newAlert, ...prev.slice(0, limit - 1)]);
        setTotalAlerts((prev) => prev + 1);
        setRecentNewAlertId(newAlert.alert_id);
        setTimeout(() => {
          setRecentNewAlertId((curr) => (curr === newAlert.alert_id ? null : curr));
        }, 1400);
      } else {
        setNewAlertNotificationCount((prev) => prev + 1);
      }

      if (newAlert.severity === 'CRITICAL') {
        toast.error(`Critical Alert Detected: ${newAlert.title}`);
      }
    });

    const unsubStatus = onAlertStatus((data: { alert_id: string; status: AlertStatus; updated_at?: string }) => {
      setAlerts((prev) =>
        prev.map((a) => (a.alert_id === data.alert_id ? { ...a, status: data.status, updated_at: data.updated_at || a.updated_at } : a))
      );
    });

    return () => {
      unsubNew();
      unsubStatus();
    };
  }, [onAlertNew, onAlertStatus, page, limit, debouncedSearch, selectedSeverity, selectedStatus]);

  // Quick acknowledge action from row
  const handleQuickAcknowledge = async (e: React.MouseEvent, alertItem: IAlert) => {
    e.stopPropagation();
    try {
      setQuickAcknowledgingId(alertItem.alert_id);
      const updatedAlert = await updateAlertStatus(authFetch, alertItem.alert_id, 'ACKNOWLEDGED', 'Quick acknowledged from alerts table');
      setAlerts((prev) =>
        prev.map((a) => (a.alert_id === alertItem.alert_id ? updatedAlert : a))
      );
      toast.success(`Alert ${alertItem.alert_id} acknowledged`);
    } catch (err: any) {
      toast.error(`Failed to acknowledge alert: ${err.message}`);
    } finally {
      setQuickAcknowledgingId(null);
    }
  };

  // Reset all filters
  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedSeverity('ALL');
    setSelectedStatus('ALL');
    setTimeRange('ALL');
    setAssignedTo('ALL');
    setMitreFilter('');
    setPage(1);
  };

  // Toggle sort
  const handleSort = (field: 'created_at' | 'severity' | 'status') => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
    setPage(1);
  };

  const hasActiveFilters =
    debouncedSearch ||
    selectedSeverity !== 'ALL' ||
    selectedStatus !== 'ALL' ||
    timeRange !== 'ALL' ||
    assignedTo !== 'ALL' ||
    mitreFilter.trim();

  return (
    <div
      data-sx-scene="monitor"
      className="-m-6 min-h-[calc(100vh-3.5rem)] bg-transparent p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200"
    >

      {/* Page Header */}
      <SocPageHeader
        eyebrow="Detection & Triage"
        title="Alerts Management"
        description="Triaged security detections generated from normalized Common Event Schema (CES) endpoint telemetry."
        withDivider
        statusBadge={
          <span
            className={cn(
              'whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg px-2.5 py-0.5 text-[11px] font-mono font-medium select-none',
              isConnected
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                : 'bg-red-500/10 text-[var(--red)]'
            )}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', isConnected ? 'bg-emerald-500' : 'bg-[var(--red)]')} />
            <span>{isConnected ? 'Real-time sync' : 'Polling sync'}</span>
          </span>
        }
        actions={
          <button
            type="button"
            onClick={async () => {
              await fetchAlerts();
              toast.info('Alerts queue refreshed');
            }}
            disabled={isLoading}
            className="h-9 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-lg glass-pill text-xs font-mono font-medium text-foreground transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
            title="Refresh alerts"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-muted-foreground shrink-0', isLoading && 'animate-spin')} strokeWidth={1.75} />
            <span>Refresh</span>
          </button>
        }
      />

      {/* Real-time Notification Banner for Incoming Alerts */}
      <AnimatePresence>
        {newAlertNotificationCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3 text-xs text-foreground shadow-sm"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 text-[var(--red)] shrink-0" strokeWidth={1.75} />
              <span className="text-foreground font-mono">
                <strong className="font-semibold text-[var(--red)]">{newAlertNotificationCount}</strong> new detection alert
                {newAlertNotificationCount > 1 ? 's' : ''} received.
              </span>
            </div>
            <button
              onClick={() => {
                setNewAlertNotificationCount(0);
                setPage(1);
                fetchAlerts();
              }}
              className="h-7 px-3.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
            >
              <span>View new alerts</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filter and Search Bar */}
      <div className="soc-card relative z-20 p-5 space-y-4">
        {/* Row 1: Search & Time Window */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Debounced Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" strokeWidth={1.75} />
            <input
              type="text"
              placeholder="Search by title, rule ID, hostname, username, or IP..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="h-9 w-full rounded-lg border border-[var(--line)] bg-[var(--card-subtle)] pl-9 pr-8 text-xs text-foreground placeholder:text-muted-foreground font-mono focus:outline-none focus:border-[var(--fg)] transition-colors"
            />
            {searchInput && (
              <button
                onClick={() => setSearchInput('')}
                className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            )}
          </div>

          {/* Time Range Selector */}
          <div className="relative flex items-center p-1 rounded-xl bg-[var(--card-subtle)] border border-[var(--line)] text-xs font-mono select-none">
            {(['24h', '7d', '30d', 'ALL'] as const).map((range) => {
              const isSelected = timeRange === range;
              return (
                <button
                  key={range}
                  onClick={() => {
                    setTimeRange(range);
                    setPage(1);
                  }}
                  className={cn(
                    'relative rounded-lg px-3 py-1 min-h-[28px] text-xs font-mono font-medium inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]',
                    isSelected
                      ? 'text-primary-foreground font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {isSelected && (
                    <motion.span
                      layoutId={isReduced ? undefined : 'alerts-time-range-pill'}
                      transition={SPRINGS.tab}
                      className="absolute inset-0 rounded-lg bg-primary z-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">
                    {range === '24h'
                      ? 'Last 24h'
                      : range === '7d'
                        ? '7 Days'
                        : range === '30d'
                          ? '30 Days'
                          : 'All time'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 2: Severity Tabs, Status, Assigned Analyst, MITRE Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--line)]">
          {/* Severity quick filters */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-muted-foreground mr-1 font-mono">
              Severity:
            </span>
            <div className="relative flex items-center p-1 rounded-xl bg-[var(--card-subtle)] border border-[var(--line)] select-none">
              {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL'] as const).map((sev) => {
                const isSelected = selectedSeverity === sev;
                return (
                  <button
                    key={sev}
                    onClick={() => {
                      setSelectedSeverity(sev);
                      setPage(1);
                    }}
                    className={cn(
                      'relative rounded-lg px-2.5 py-1 min-h-[26px] inline-flex items-center justify-center whitespace-nowrap select-none leading-none text-[11px] font-mono font-medium transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]',
                      isSelected
                        ? 'text-primary-foreground font-semibold'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId={isReduced ? undefined : 'alerts-severity-pill'}
                        transition={SPRINGS.tab}
                        className="absolute inset-0 rounded-lg bg-primary z-0"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{sev === 'ALL' ? 'All' : sev}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dropdown Filters Group */}
          <div className="flex items-center gap-3 flex-wrap">
            {/* Status Dropdown */}
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-[#4A5160] dark:text-[#D4DAE8] font-mono font-medium">Status:</label>
              <AnimatedSelect
                value={selectedStatus}
                onChange={(val) => {
                  setSelectedStatus(val as any);
                  setPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'All statuses' },
                  { value: 'NEW', label: 'New' },
                  { value: 'ACKNOWLEDGED', label: 'Acknowledged' },
                  { value: 'UNDER_INVESTIGATION', label: 'Under investigation' },
                  { value: 'CONFIRMED_TRUE_POSITIVE', label: 'Confirmed true positive' },
                  { value: 'CLOSED_FALSE_POSITIVE', label: 'Closed (false positive)' },
                  { value: 'RESOLVED', label: 'Resolved' },
                  { value: 'ESCALATED', label: 'Escalated' },
                ]}
                aria-label="Filter alerts by status"
              />
            </div>

            {/* Assigned Analyst Dropdown */}
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-[#4A5160] dark:text-[#D4DAE8] font-mono font-medium">Analyst:</label>
              <AnimatedSelect
                value={assignedTo}
                onChange={(val) => {
                  setAssignedTo(val);
                  setPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'All assignees' },
                  { value: 'unassigned', label: 'Unassigned' },
                  ...analysts.map((an) => ({ value: an.username, label: an.username })),
                ]}
                aria-label="Filter alerts by analyst"
              />
            </div>

            {/* MITRE Technique Filter */}
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-[#4A5160] dark:text-[#D4DAE8] font-mono font-medium">MITRE:</label>
              <input
                type="text"
                placeholder="e.g. T1003.001"
                value={mitreFilter}
                onChange={(e) => {
                  setMitreFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 w-28 rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-black/40 px-2.5 text-xs text-[#181A20] dark:text-[#F4F5F8] placeholder:text-[#A6AFBF] font-mono focus:outline-none focus:border-foreground/50"
              />
            </div>

            {/* Reset Filters button */}
            {hasActiveFilters && (
              <button
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 text-xs text-[#C92115] dark:text-[#F04444] hover:underline font-mono font-medium cursor-pointer whitespace-nowrap select-none leading-none active:scale-95 transition-all rounded p-0.5 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
              >
                <X className="h-3 w-3 shrink-0" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Alerts Table */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0.12}
        className="soc-card relative z-10 p-0 overflow-hidden shadow-xs"
      >
        {/* Table Toolbar / Meta */}
        <div className="flex items-center justify-between border-b border-[#E4E2DC] dark:border-white/[0.06] bg-black/[0.02] dark:bg-white/[0.02] px-5 py-3 text-xs text-[#4A5160] dark:text-[#D4DAE8] font-mono">
          <div className="flex items-center gap-2">
            <span className="font-medium text-foreground">Total detections:</span>
            <span className="font-mono font-medium tabular-nums">
              <AnimatedCounter value={totalAlerts} />
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <AnimatedSelect
              value={String(limit)}
              onChange={(val) => {
                setLimit(Number(val));
                setPage(1);
              }}
              options={[
                { value: '10', label: '10' },
                { value: '25', label: '25' },
                { value: '50', label: '50' },
                { value: '100', label: '100' },
              ]}
              menuClassName="min-w-[80px]"
              aria-label="Rows per page"
            />
          </div>
        </div>

        {/* Loading state skeleton */}
        {isLoading && (
          <SocTableSkeleton rows={6} label="Loading detection alerts from database…" />
        )}

        {/* Error state */}
        {!isLoading && error && (
          <div className="p-8 text-center space-y-3">
            <AlertTriangle className="h-8 w-8 text-severity-high mx-auto" />
            <p className="text-sm font-semibold text-foreground">Error loading alerts</p>
            <p className="text-xs text-muted-foreground font-mono max-w-md mx-auto">{error}</p>
            <button
              onClick={() => fetchAlerts()}
              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm"
            >
              Retry
            </button>
          </div>
        )}

        {/* Empty state */}
        {!isLoading && !error && alerts.length === 0 && (
          <div className="p-12 text-center space-y-3">
            <CheckCircle2 className="h-8 w-8 text-status-online mx-auto" />
            <h3 className="text-sm font-semibold text-foreground">No alerts match criteria</h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              {hasActiveFilters
                ? 'No detection alerts match your active search terms or filters. Try adjusting or clearing your filters.'
                : 'All clear. No security detection alerts have been triggered by the detection engine.'}
            </p>
            {hasActiveFilters && (
              <button
                onClick={handleResetFilters}
                className="rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs text-foreground hover:bg-surface transition-colors"
              >
                Clear all filters
              </button>
            )}
          </div>
        )}

        {/* Alert Table Rows */}
        {!isLoading && !error && alerts.length > 0 && (
          <TableScrollContainer ariaLabel="Alerts data table">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--line)] bg-[var(--card-subtle)] text-xs font-mono font-semibold text-muted-foreground">
                  <th
                    onClick={() => handleSort('severity')}
                    className="cursor-pointer px-3 py-2.5 hover:text-[var(--fg)] select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Severity</span>
                      <ArrowUpDown className="h-3 w-3" strokeWidth={1.75} />
                    </div>
                  </th>
                  <th className="px-3 py-2.5">Alert Details / Rule</th>
                  <th className="px-3 py-2.5">Affected Asset</th>
                  <th className="px-3 py-2.5">MITRE ATT&CK</th>
                  <th
                    onClick={() => handleSort('status')}
                    className="cursor-pointer px-3 py-2.5 hover:text-[var(--fg)] select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Status</span>
                      <ArrowUpDown className="h-3 w-3" strokeWidth={1.75} />
                    </div>
                  </th>
                  <th className="px-3 py-2.5">Assignee</th>
                  <th
                    onClick={() => handleSort('created_at')}
                    className="cursor-pointer px-3 py-2.5 hover:text-[var(--fg)] select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Triggered at</span>
                      <ArrowUpDown className="h-3 w-3" strokeWidth={1.75} />
                    </div>
                  </th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E2DC]/60 dark:divide-white/[0.04]">
                {alerts.map((al) => {
                  const hostname = al.trigger_summary?.hostname || al.endpoint_details?.hostname || 'Unknown Host';
                  const username = al.trigger_summary?.user_name || al.endpoint_details?.user_name || null;
                  const mitreTags = al.mitre_mappings || [];
                  const assigneeName = typeof al.assigned_to === 'object' && al.assigned_to ? al.assigned_to.username : al.assigned_to;

                  return (
                    <motion.tr
                      key={al.alert_id}
                      layout="position"
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      tabIndex={0}
                      onClick={() => setSelectedAlertId(al.alert_id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedAlertId(al.alert_id);
                        }
                      }}
                      className={cn(
                        'cursor-pointer group hover:bg-[#E52D20]/[0.02] dark:hover:bg-white/[0.03] transition-colors duration-fast focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--fg)] focus-visible:outline-offset-[-2px]',
                        al.alert_id === recentNewAlertId && 'animate-alert-highlight ring-1 ring-primary/40'
                      )}
                    >
                      {/* Severity */}
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <SeverityBadge severity={al.severity} />
                      </td>

                      {/* Title & Rule ID */}
                      <td className="px-3 py-2.5 max-w-[240px]">
                        <div className="font-semibold text-[var(--fg)] group-hover:text-[var(--red)] transition-colors line-clamp-1">
                          {al.title}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground font-mono">
                          <span className="text-[var(--red)] font-medium">{al.rule_id}</span>
                          <span>&bull;</span>
                          <span>Confidence: {al.confidence}%</span>
                        </div>
                      </td>

                      {/* Host & User */}
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-mono text-[var(--fg)] font-medium">
                          <Server className="h-3.5 w-3.5 text-muted-foreground shrink-0" strokeWidth={1.75} />
                          <span>{hostname}</span>
                        </div>
                        {username && (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono mt-0.5">
                            <UserIcon className="h-3.5 w-3.5 text-muted-foreground shrink-0" strokeWidth={1.75} />
                            <span>{username}</span>
                          </div>
                        )}
                      </td>

                      {/* MITRE Tags */}
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap gap-1 max-w-[150px]">
                          {mitreTags.length > 0 ? (
                            mitreTags.slice(0, 2).map((m, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center rounded-md bg-[var(--card-subtle)] border border-[var(--line)] px-1.5 py-0.5 text-[11px] font-mono text-[var(--red)] font-medium"
                                title={m.technique_name || m.tactic}
                              >
                                {m.technique_id}
                              </span>
                            ))
                          ) : (
                            <span className="text-muted-foreground text-xs font-mono">&mdash;</span>
                          )}
                          {mitreTags.length > 2 && (
                            <span className="text-xs text-muted-foreground font-mono">
                              +{mitreTags.length - 2}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <StatusBadge status={al.status} />
                      </td>

                      {/* Assignee */}
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {assigneeName ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--card-subtle)] px-2.5 py-0.5 text-xs font-mono text-[var(--fg)] border border-[var(--line)] font-medium">
                            <UserIcon className="h-3.5 w-3.5 text-[var(--red)]" strokeWidth={1.75} />
                            {assigneeName}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground italic font-mono font-normal">Unassigned</span>
                        )}
                      </td>

                      {/* Timestamp */}
                      <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground font-mono text-xs">
                        <span className="font-medium text-[var(--fg)] tabular-nums" title={formatTimestamp(al.created_at)}>
                          {formatTimestamp(al.created_at)}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-3 py-2.5 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {al.status === 'NEW' && (
                            <button
                              onClick={(e) => handleQuickAcknowledge(e, al)}
                              disabled={quickAcknowledgingId === al.alert_id}
                              className="h-7 px-3 rounded-lg border border-emerald-500/25 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-mono font-medium transition-colors duration-150 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                              title="Acknowledge alert"
                            >
                              {quickAcknowledgingId === al.alert_id ? (
                                <span className="inline-block h-2.5 w-2.5 animate-spin rounded-full border border-current border-t-transparent shrink-0" />
                              ) : null}
                              <span>{quickAcknowledgingId === al.alert_id ? 'Acknowledging...' : 'Acknowledge'}</span>
                            </button>
                          )}
                          <button
                            onClick={() => setSelectedAlertId(al.alert_id)}
                            className="h-7 px-3 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-xs font-mono font-medium text-foreground inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                          >
                            <span>Investigate</span>
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </TableScrollContainer>
        )}

        {/* Pagination Controls */}
        {!isLoading && !error && totalAlerts > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[var(--line)] bg-[var(--card-subtle)]/40 px-5 py-3 text-xs text-muted-foreground font-mono">
            <div>
              Showing <span className="font-mono text-foreground font-semibold tabular-nums">{(page - 1) * limit + 1}</span> to{' '}
              <span className="font-mono text-foreground font-semibold tabular-nums">{Math.min(page * limit, totalAlerts)}</span> of{' '}
              <span className="font-mono text-foreground font-semibold tabular-nums">{totalAlerts}</span> alerts
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="h-8 inline-flex items-center justify-center gap-1 px-3.5 rounded-lg border border-[var(--line)] bg-[var(--card)] text-xs font-mono font-medium text-foreground disabled:opacity-30 disabled:pointer-events-none hover:bg-[var(--card-subtle)] transition-colors duration-150 cursor-pointer active:scale-[0.98] whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              >
                <ChevronLeft className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>Prev</span>
              </button>

              <span className="px-2 font-mono text-xs text-foreground font-semibold tabular-nums">
                Page {page} of {totalPages}
              </span>

              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="h-8 inline-flex items-center justify-center gap-1 px-3.5 rounded-lg border border-[var(--line)] bg-[var(--card)] text-xs font-mono font-medium text-foreground disabled:opacity-30 disabled:pointer-events-none hover:bg-[var(--card-subtle)] transition-colors duration-150 cursor-pointer active:scale-[0.98] whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              >
                <span>Next</span>
                <ChevronRight className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        )}
      </motion.div>

      {/* Investigation Workspace Modal */}
      <AnimatePresence>
        {selectedAlertId && (
          <AlertDetailsModal
            alertId={selectedAlertId}
            onClose={() => setSelectedAlertId(null)}
            onAlertUpdated={(updated) => {
              setAlerts((prev) =>
                prev.map((a) => (a.alert_id === updated.alert_id ? updated : a))
              );
            }}
            onSelectAlert={(nextId) => setSelectedAlertId(nextId)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
