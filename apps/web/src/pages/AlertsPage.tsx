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
  SlidersHorizontal,
} from 'lucide-react';
import { IAlert, AlertSeverity, AlertStatus, IAnalyst, AlertFilterParams } from '../types/alert';
import { getAlerts, getAnalysts, updateAlertStatus } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { SeverityBadge } from '../components/alerts/SeverityBadge';
import { StatusBadge } from '../components/alerts/StatusBadge';
import { AlertDetailsModal } from '../components/alerts/AlertDetailsModal';
import { useToast } from '../components/toast/ToastContext';
import { AnimatedSelect } from '../components/common/AnimatedSelect';
import { AnimatedCounter } from '../components/common';
import { useReducedMotionPreference } from '../lib/motion';
import { SocAmbientBackdrop } from '../components/dashboard/SocAmbientBackdrop';
import { cn } from '../lib/utils';

export const AlertsPage: React.FC = () => {
  const { authFetch } = useAuth();
  const { onAlertNew, onAlertStatus, isConnected } = useSocket();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();

  // Scroll-linked reveal variants matching SOC dashboard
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

  // Alert listing state
  const [alerts, setAlerts] = useState<IAlert[]>([]);
  const [totalAlerts, setTotalAlerts] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(25);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Search
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [selectedSeverity, setSelectedSeverity] = useState<AlertSeverity | 'ALL'>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<AlertStatus | 'ALL'>('ALL');
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d' | 'ALL'>('ALL');
  const [assignedTo, setAssignedTo] = useState<string>('ALL');
  const [mitreFilter, setMitreFilter] = useState<string>('');
  const [mobileFilterOpen, setMobileFilterOpen] = useState<boolean>(false);

  // Sorting
  const [sortBy, setSortBy] = useState<'created_at' | 'severity' | 'status'>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Metadata
  const [analysts, setAnalysts] = useState<IAnalyst[]>([]);
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);
  const [newAlertNotificationCount, setNewAlertNotificationCount] = useState<number>(0);
  const [quickAcknowledgingId, setQuickAcknowledgingId] = useState<string | null>(null);
  const [recentNewAlertId, setRecentNewAlertId] = useState<string | null>(null);

  // Track parent scroll container (<main> in AppShell) for ambient parallax
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [scrollY, setScrollY] = useState<number>(0);

  useEffect(() => {
    const scrollContainer = document.querySelector('main') || window;
    const handleScroll = () => {
      let progress = 0;
      let yOffset = 0;
      if (scrollContainer instanceof HTMLElement) {
        const { scrollTop, scrollHeight, clientHeight } = scrollContainer;
        yOffset = scrollTop;
        const maxScroll = scrollHeight - clientHeight;
        if (maxScroll > 0) {
          progress = Math.min(1, Math.max(0, scrollTop / maxScroll));
        }
      } else {
        yOffset = window.scrollY;
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        if (maxScroll > 0) {
          progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
        }
      }
      setScrollProgress(progress);
      setScrollY(yOffset);
    };

    scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => scrollContainer.removeEventListener('scroll', handleScroll);
  }, []);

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
    <div className="m-0 md:-m-6 min-h-[calc(100vh-3.5rem)] bg-[#F7F6F2] dark:bg-[#08090D] p-3 sm:p-4 md:p-6 text-foreground relative flex flex-col space-y-4 sm:space-y-6 md:space-y-8 pb-24 md:pb-16 overflow-x-hidden transition-colors duration-200">
      {/* Real-time 3D Detection Core Ambient Backdrop */}
      <SocAmbientBackdrop scrollProgress={scrollProgress} scrollY={scrollY} />

      {/* Page Header */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0}
        className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4 pb-1"
      >
        <div className="space-y-1.5">
          {/* Eyebrow */}
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border border-red-500/20 bg-red-500/10 text-[11px] font-mono font-semibold tracking-wider text-[#E52D20] dark:text-[#F04444] uppercase shadow-xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E52D20] dark:bg-[#F04444] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#E52D20] dark:bg-[#F04444]" />
            </span>
            <span>DETECTION &amp; TRIAGE // ALERTS</span>
          </div>

          {/* Heading */}
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#181A20] dark:text-[#F4F5F8]">
            Detection Alerts{' '}
            <span className="text-[#E52D20] dark:text-[#F04444]">
              Management.
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-xs sm:text-sm text-[#4A5160] dark:text-[#D4DAE8] font-mono">
            Triaged security detections generated from normalized Common Event Schema (CES) endpoint telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-mono font-medium border select-none shadow-xs',
              isConnected
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'border-red-500/30 bg-red-500/10 text-[#E52D20] dark:text-[#F04444]'
            )}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-500')} />
            {isConnected ? 'Real-time sync' : 'Polling sync'}
          </span>

          <motion.button
            whileHover={isReduced ? {} : { scale: 1.04, y: -1 }}
            whileTap={isReduced ? {} : { scale: 0.95, y: 1 }}
            onClick={async () => {
              await fetchAlerts();
              toast.info('Alerts queue refreshed');
            }}
            disabled={isLoading}
            className="group h-8 flex items-center gap-1.5 px-3.5 rounded-xl border border-[#E4E2DC] dark:border-white/10 bg-white/80 dark:bg-zinc-900/80 hover:bg-white dark:hover:bg-zinc-800 text-xs font-mono font-medium text-[#181A20] dark:text-[#F4F5F8] transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
            title="Refresh alerts"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform duration-500 group-hover:rotate-180', isLoading && 'animate-spin')} />
            <span className="transition-transform duration-150 group-hover:translate-x-0.5">Refresh</span>
          </motion.button>
        </div>
      </motion.div>

      {/* Real-time Notification Banner for Incoming Alerts */}
      <AnimatePresence>
        {newAlertNotificationCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex items-center justify-between rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-foreground shadow-sm"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 text-[#E52D20] dark:text-[#F04444] shrink-0" />
              <span className="text-[#181A20] dark:text-[#F4F5F8] font-mono">
                <strong className="font-semibold text-[#E52D20] dark:text-[#F04444]">{newAlertNotificationCount}</strong> new detection alert
                {newAlertNotificationCount > 1 ? 's' : ''} received.
              </span>
            </div>
            <motion.button
              whileHover={isReduced ? {} : { scale: 1.04, y: -1 }}
              whileTap={isReduced ? {} : { scale: 0.95, y: 1 }}
              onClick={() => {
                setNewAlertNotificationCount(0);
                setPage(1);
                fetchAlerts();
              }}
              className="h-7 px-3.5 rounded-xl bg-[#E52D20] hover:bg-[#c92115] dark:bg-[#F04444] dark:hover:bg-[#d63b3b] text-white text-xs font-semibold transition-colors shadow-xs cursor-pointer"
            >
              View new alerts
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filter and Search Bar - Mobile View */}
      <div className="md:hidden space-y-3 relative z-20">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-[#A6AFBF] pointer-events-none" />
            <input
              type="text"
              placeholder="Search alerts..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-black/40 pl-9 pr-8 text-xs text-[#181A20] dark:text-[#F4F5F8] placeholder:text-[#A6AFBF] font-mono focus:outline-none focus:border-[#E52D20] dark:focus:border-[#F04444]"
            />
            {searchInput && (
              <button
                onClick={() => setSearchInput('')}
                className="absolute right-2.5 top-2.5 text-[#A6AFBF] hover:text-foreground p-1 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            onClick={() => setMobileFilterOpen(!mobileFilterOpen)}
            className={cn(
              'h-10 min-w-[44px] px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-mono font-medium transition-colors cursor-pointer select-none',
              mobileFilterOpen || hasActiveFilters
                ? 'border-[#E52D20] dark:border-[#F04444] bg-[#FFF0ED] dark:bg-[#F04444]/10 text-[#E52D20] dark:text-[#F04444]'
                : 'border-[#E4E2DC] dark:border-white/10 bg-white/80 dark:bg-zinc-900/80 text-[#181A20] dark:text-[#F4F5F8]'
            )}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Filter</span>
            {hasActiveFilters && (
              <span className="w-2 h-2 rounded-full bg-[#E52D20] dark:bg-[#F04444]" />
            )}
          </button>
        </div>

        {/* Collapsible Mobile Filter Sheet */}
        <AnimatePresence>
          {mobileFilterOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="soc-card p-4 space-y-3.5 overflow-hidden"
            >
              <div>
                <span className="text-[11px] font-mono text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider block mb-1.5 font-semibold">
                  Severity
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL'] as const).map((sev) => {
                    const isSel = selectedSeverity === sev;
                    return (
                      <button
                        key={sev}
                        onClick={() => {
                          setSelectedSeverity(sev);
                          setPage(1);
                        }}
                        className={cn(
                          'h-8 px-2.5 rounded-lg text-xs font-mono font-medium border transition-colors cursor-pointer',
                          isSel
                            ? 'border-[#E52D20] dark:border-[#F04444] bg-[#E52D20] dark:bg-[#F04444] text-white font-semibold'
                            : 'border-[#E4E2DC] dark:border-white/10 bg-white/80 dark:bg-zinc-900/80 text-[#4A5160] dark:text-[#D4DAE8]'
                        )}
                      >
                        {sev === 'ALL' ? 'All' : sev}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="text-[11px] font-mono text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider block mb-1.5 font-semibold">
                  Time Range
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(['24h', '7d', '30d', 'ALL'] as const).map((range) => {
                    const isSel = timeRange === range;
                    return (
                      <button
                        key={range}
                        onClick={() => {
                          setTimeRange(range);
                          setPage(1);
                        }}
                        className={cn(
                          'h-8 px-3 rounded-lg text-xs font-mono font-medium border transition-colors cursor-pointer',
                          isSel
                            ? 'border-[#E52D20] dark:border-[#F04444] bg-[#E52D20] dark:bg-[#F04444] text-white font-semibold'
                            : 'border-[#E4E2DC] dark:border-white/10 bg-white/80 dark:bg-zinc-900/80 text-[#4A5160] dark:text-[#D4DAE8]'
                        )}
                      >
                        {range === '24h' ? '24h' : range === '7d' ? '7d' : range === '30d' ? '30d' : 'All'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-[11px] font-mono text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider block mb-1 font-semibold">
                    Status
                  </label>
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
                <div>
                  <label className="text-[11px] font-mono text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider block mb-1 font-semibold">
                    Analyst
                  </label>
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
              </div>

              <div>
                <label className="text-[11px] font-mono text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider block mb-1 font-semibold">
                  MITRE Technique
                </label>
                <input
                  type="text"
                  placeholder="e.g. T1003.001"
                  value={mitreFilter}
                  onChange={(e) => {
                    setMitreFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-9 w-full rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-black/40 px-2.5 text-xs text-[#181A20] dark:text-[#F4F5F8] placeholder:text-[#A6AFBF] font-mono focus:outline-none focus:border-[#E52D20] dark:focus:border-[#F04444]"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#E4E2DC] dark:border-white/[0.06]">
                {hasActiveFilters ? (
                  <button
                    onClick={handleResetFilters}
                    className="text-xs text-[#E52D20] dark:text-[#F04444] font-mono font-medium hover:underline cursor-pointer"
                  >
                    Clear all filters
                  </button>
                ) : (
                  <div />
                )}
                <button
                  onClick={() => setMobileFilterOpen(false)}
                  className="h-8 px-4 rounded-lg bg-[#E52D20] dark:bg-[#F04444] text-white text-xs font-mono font-medium shadow-xs cursor-pointer"
                >
                  Done
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Filter and Search Bar - Desktop View */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0.06}
        className="hidden md:block soc-card relative z-20 p-5 space-y-4"
      >
        {/* Row 1: Search & Time Window */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Debounced Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#A6AFBF] pointer-events-none" />
            <input
              type="text"
              placeholder="Search by title, rule ID, hostname, username, or IP..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="h-9 w-full rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-black/40 pl-9 pr-8 text-xs text-[#181A20] dark:text-[#F4F5F8] placeholder:text-[#A6AFBF] font-mono focus:outline-none focus:border-[#E52D20] dark:focus:border-[#F04444] transition-colors"
            />
            {searchInput && (
              <button
                onClick={() => setSearchInput('')}
                className="absolute right-2.5 top-2.5 text-[#A6AFBF] hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Time Range Selector: Rounded Rectangular with Sliding Indicator */}
          <div className="relative flex items-center p-1 rounded-xl border border-[#E4E2DC] dark:border-white/10 bg-white/80 dark:bg-zinc-900/80 text-xs font-mono select-none shadow-xs">
            {(['24h', '7d', '30d', 'ALL'] as const).map((range) => {
              const isSelected = timeRange === range;
              return (
                <motion.button
                  key={range}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    setTimeRange(range);
                    setPage(1);
                  }}
                  className={cn(
                    'relative z-10 rounded-lg px-3 py-1 text-xs font-mono font-medium transition-colors duration-150 select-none cursor-pointer',
                    isSelected
                      ? 'text-[#E52D20] dark:text-white font-semibold'
                      : 'text-[#4A5160] dark:text-[#D4DAE8] hover:text-[#181A20] dark:hover:text-[#F4F5F8]'
                  )}
                >
                  {isSelected && (
                    <motion.div
                      layoutId="alerts-timerange-indicator"
                      className="absolute inset-0 rounded-lg bg-[#FFF0ED] dark:bg-[#F04444] border border-[#E52D20]/25 dark:border-transparent shadow-xs -z-10"
                      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                    />
                  )}
                  {range === '24h'
                    ? 'Last 24h'
                    : range === '7d'
                    ? '7 Days'
                    : range === '30d'
                    ? '30 Days'
                    : 'All time'}
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Row 2: Severity Tabs, Status, Assigned Analyst, MITRE Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E4E2DC]/80 dark:border-white/[0.06]">
          {/* Severity quick filters: Rounded Rectangular with Sliding Indicator */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-[#4A5160] dark:text-[#D4DAE8] mr-1 font-mono">
              Severity:
            </span>
            <div className="relative flex items-center p-1 rounded-xl border border-[#E4E2DC] dark:border-white/10 bg-white/80 dark:bg-zinc-900/80 select-none shadow-xs">
              {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL'] as const).map((sev) => {
                const isSelected = selectedSeverity === sev;
                return (
                  <motion.button
                    key={sev}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => {
                      setSelectedSeverity(sev);
                      setPage(1);
                    }}
                    className={cn(
                      'relative z-10 rounded-lg px-2.5 py-0.5 text-[11px] font-mono font-medium transition-colors duration-150 select-none cursor-pointer',
                      isSelected
                        ? 'text-[#E52D20] dark:text-white font-semibold'
                        : 'text-[#4A5160] dark:text-[#D4DAE8] hover:text-[#181A20] dark:hover:text-[#F4F5F8]'
                    )}
                  >
                    {isSelected && (
                      <motion.div
                        layoutId="alerts-severity-indicator"
                        className="absolute inset-0 rounded-lg bg-[#FFF0ED] dark:bg-[#F04444] border border-[#E52D20]/25 dark:border-transparent shadow-xs -z-10"
                        transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                      />
                    )}
                    {sev === 'ALL' ? 'All' : sev}
                  </motion.button>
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
                className="h-8 w-28 rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-black/40 px-2.5 text-xs text-[#181A20] dark:text-[#F4F5F8] placeholder:text-[#A6AFBF] font-mono focus:outline-none focus:border-[#E52D20] dark:focus:border-[#F04444]"
              />
            </div>

            {/* Reset Filters button */}
            {hasActiveFilters && (
              <button
                onClick={handleResetFilters}
                className="flex items-center gap-1 text-xs text-[#E52D20] dark:text-[#F04444] hover:underline font-mono font-medium cursor-pointer"
              >
                <X className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>
        </div>
      </motion.div>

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
          <div className="p-8 text-center space-y-3">
            <RefreshCw className="h-6 w-6 text-primary animate-spin mx-auto" />
            <p className="text-xs text-muted-foreground font-mono">
              Loading detection alerts from database...
            </p>
          </div>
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
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E4E2DC] dark:border-white/[0.06] bg-black/[0.02] dark:bg-white/[0.02] text-xs font-mono font-semibold text-[#4A5160] dark:text-[#A6AFBF]">
                  <th
                    onClick={() => handleSort('severity')}
                    className="cursor-pointer px-4 py-2.5 hover:text-[#181A20] dark:hover:text-[#F4F5F8] select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Severity</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th className="px-4 py-2.5">Alert Details / Rule</th>
                  <th className="px-4 py-2.5">Affected Asset</th>
                  <th className="px-4 py-2.5">MITRE ATT&CK</th>
                  <th
                    onClick={() => handleSort('status')}
                    className="cursor-pointer px-4 py-2.5 hover:text-[#181A20] dark:hover:text-[#F4F5F8] select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Status</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th className="px-4 py-2.5">Assignee</th>
                  <th
                    onClick={() => handleSort('created_at')}
                    className="cursor-pointer px-4 py-2.5 hover:text-[#181A20] dark:hover:text-[#F4F5F8] select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Triggered at</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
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
                      onClick={() => setSelectedAlertId(al.alert_id)}
                      className={cn(
                        'cursor-pointer group hover:bg-[#E52D20]/[0.02] dark:hover:bg-white/[0.03] transition-colors duration-fast',
                        al.alert_id === recentNewAlertId && 'animate-alert-highlight ring-1 ring-primary/40'
                      )}
                    >
                      {/* Severity */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <SeverityBadge severity={al.severity} />
                      </td>

                      {/* Title & Rule ID */}
                      <td className="px-4 py-3 max-w-sm">
                        <div className="font-semibold text-[#181A20] dark:text-[#F4F5F8] group-hover:text-[#E52D20] dark:group-hover:text-[#F04444] transition-colors line-clamp-1">
                          {al.title}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-xs text-[#4A5160] dark:text-[#D4DAE8] font-mono">
                          <span className="text-[#E52D20] dark:text-[#F04444] font-medium">{al.rule_id}</span>
                          <span>&bull;</span>
                          <span>Confidence: {al.confidence}%</span>
                        </div>
                      </td>

                      {/* Host & User */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-mono text-[#181A20] dark:text-[#F4F5F8] font-medium">
                          <Server className="h-3 w-3 text-[#A6AFBF]" />
                          <span>{hostname}</span>
                        </div>
                        {username && (
                          <div className="flex items-center gap-1.5 text-xs text-[#4A5160] dark:text-[#D4DAE8] font-mono mt-0.5">
                            <UserIcon className="h-3 w-3 text-[#A6AFBF]" />
                            <span>{username}</span>
                          </div>
                        )}
                      </td>

                      {/* MITRE Tags */}
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1 max-w-[180px]">
                          {mitreTags.length > 0 ? (
                            mitreTags.slice(0, 2).map((m, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center rounded-md bg-[#FFF0ED] dark:bg-white/[0.04] border border-[#E52D20]/20 dark:border-white/10 px-1.5 py-0.5 text-[11px] font-mono text-[#E52D20] dark:text-[#F04444] font-medium"
                                title={m.technique_name || m.tactic}
                              >
                                {m.technique_id}
                              </span>
                            ))
                          ) : (
                            <span className="text-[#A6AFBF] text-xs font-mono">&mdash;</span>
                          )}
                          {mitreTags.length > 2 && (
                            <span className="text-xs text-[#A6AFBF] font-mono">
                              +{mitreTags.length - 2}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={al.status} />
                      </td>

                      {/* Assignee */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        {assigneeName ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-white/80 dark:bg-white/[0.04] px-2.5 py-0.5 text-xs font-mono text-[#181A20] dark:text-[#F4F5F8] border border-[#E4E2DC] dark:border-white/10 font-medium">
                            <UserIcon className="h-3 w-3 text-[#E52D20] dark:text-[#F04444]" />
                            {assigneeName}
                          </span>
                        ) : (
                          <span className="text-xs text-[#A6AFBF] italic font-mono font-normal">Unassigned</span>
                        )}
                      </td>

                      {/* Timestamp */}
                      <td className="px-4 py-3 whitespace-nowrap text-[#4A5160] dark:text-[#D4DAE8] font-mono text-xs">
                        <span className="font-medium text-[#181A20] dark:text-[#F4F5F8] tabular-nums" title={new Date(al.created_at).toLocaleString()}>
                          {new Date(al.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                        <div className="text-[10px] text-[#A6AFBF] tabular-nums">
                          {new Date(al.created_at).toLocaleDateString()}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {al.status === 'NEW' && (
                            <motion.button
                              whileHover={isReduced ? {} : { scale: 1.04, y: -1 }}
                              whileTap={isReduced ? {} : { scale: 0.95, y: 1 }}
                              onClick={(e) => handleQuickAcknowledge(e, al)}
                              disabled={quickAcknowledgingId === al.alert_id}
                              className="h-7 px-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-mono font-medium transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                              title="Acknowledge alert"
                            >
                              {quickAcknowledgingId === al.alert_id ? (
                                <span className="inline-block h-2.5 w-2.5 animate-spin rounded-full border border-current border-t-transparent" />
                              ) : null}
                              <span>{quickAcknowledgingId === al.alert_id ? 'Acknowledging...' : 'Acknowledge'}</span>
                            </motion.button>
                          )}
                          <motion.button
                            whileHover={isReduced ? {} : { scale: 1.04, x: 2 }}
                            whileTap={isReduced ? {} : { scale: 0.95 }}
                            onClick={() => setSelectedAlertId(al.alert_id)}
                            className="h-7 px-3 rounded-xl border border-[#E4E2DC] dark:border-white/10 bg-white/80 dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.08] text-xs font-mono font-medium text-[#181A20] dark:text-[#F4F5F8] transition-colors shadow-xs cursor-pointer"
                          >
                            Investigate
                          </motion.button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List View */}
          <div className="md:hidden divide-y divide-[#E4E2DC] dark:divide-white/[0.06]">
            {alerts.map((al) => {
              const isNewRecent = al.alert_id === recentNewAlertId;
              const hostname = al.trigger_summary?.hostname || al.endpoint_details?.hostname || 'Unknown Host';
              const username = al.trigger_summary?.user_name || al.endpoint_details?.user_name || null;
              const mitreTags = al.mitre_mappings || [];
              const assigneeName = typeof al.assigned_to === 'object' && al.assigned_to ? al.assigned_to.username : al.assigned_to;

              return (
                <div
                  key={al.alert_id}
                  onClick={() => setSelectedAlertId(al.alert_id)}
                  className={cn(
                    'p-3.5 space-y-2.5 transition-colors cursor-pointer active:bg-black/[0.03] dark:active:bg-white/[0.03]',
                    isNewRecent && 'bg-red-500/[0.06] dark:bg-red-500/[0.12]'
                  )}
                >
                  {/* Row 1: Badges & Timestamp */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <SeverityBadge severity={al.severity} size="sm" />
                      <StatusBadge status={al.status} size="sm" />
                    </div>
                    <span className="text-[11px] font-mono text-[#646C7B] dark:text-[#A6AFBF] tabular-nums">
                      {new Date(al.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  {/* Row 2: Title & Alert ID */}
                  <div>
                    <h4 className="text-sm font-semibold text-[#181A20] dark:text-[#F4F5F8] line-clamp-2">
                      {al.title}
                    </h4>
                    <span className="text-[11px] font-mono text-muted-foreground">
                      {al.alert_id} &bull; {al.rule_id}
                    </span>
                  </div>

                  {/* Row 3: Host / User / Assignee / MITRE */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4A5160] dark:text-[#D4DAE8] font-mono">
                    <div className="flex items-center gap-1">
                      <Server className="h-3 w-3 text-[#A6AFBF]" />
                      <span>{hostname}</span>
                    </div>
                    {username && (
                      <div className="flex items-center gap-1">
                        <UserIcon className="h-3 w-3 text-[#A6AFBF]" />
                        <span>{username}</span>
                      </div>
                    )}
                    {assigneeName ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#E52D20] dark:text-[#F04444]">
                        <UserIcon className="h-2.5 w-2.5" />
                        {assigneeName}
                      </span>
                    ) : null}
                    {mitreTags.length > 0 && (
                      <span className="inline-flex items-center rounded bg-[#FFF0ED] dark:bg-white/[0.04] border border-[#E52D20]/20 dark:border-white/10 px-1.5 py-0.5 text-[10px] text-[#E52D20] dark:text-[#F04444] font-medium">
                        {mitreTags[0].technique_id}
                      </span>
                    )}
                  </div>

                  {/* Row 4: Action Buttons (Touch friendly min 44px) */}
                  <div className="flex items-center justify-end gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                    {al.status === 'NEW' && (
                      <motion.button
                        whileTap={{ scale: 0.95 }}
                        onClick={(e) => handleQuickAcknowledge(e, al)}
                        disabled={quickAcknowledgingId === al.alert_id}
                        className="min-h-[44px] px-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-mono font-medium transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        {quickAcknowledgingId === al.alert_id ? (
                          <span className="inline-block h-3 w-3 animate-spin rounded-full border border-current border-t-transparent" />
                        ) : null}
                        <span>{quickAcknowledgingId === al.alert_id ? 'Acknowledging...' : 'Acknowledge'}</span>
                      </motion.button>
                    )}
                    <motion.button
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setSelectedAlertId(al.alert_id)}
                      className="min-h-[44px] px-4 rounded-xl border border-[#E4E2DC] dark:border-white/10 bg-white/80 dark:bg-white/[0.04] text-xs font-mono font-medium text-[#181A20] dark:text-[#F4F5F8] inline-flex items-center justify-center cursor-pointer shadow-xs"
                    >
                      Investigate
                    </motion.button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
        )}

        {/* Pagination Controls */}
        {!isLoading && !error && totalAlerts > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#E4E2DC] dark:border-white/[0.06] bg-black/[0.01] dark:bg-white/[0.01] px-5 py-3 text-xs text-[#4A5160] dark:text-[#D4DAE8] font-mono">
            <div>
              Showing <span className="font-mono text-[#181A20] dark:text-[#F4F5F8] font-semibold tabular-nums">{(page - 1) * limit + 1}</span> to{' '}
              <span className="font-mono text-[#181A20] dark:text-[#F4F5F8] font-semibold tabular-nums">{Math.min(page * limit, totalAlerts)}</span> of{' '}
              <span className="font-mono text-[#181A20] dark:text-[#F4F5F8] font-semibold tabular-nums">{totalAlerts}</span> alerts
            </div>

            <div className="flex items-center gap-1.5">
              <motion.button
                whileHover={page <= 1 ? {} : { scale: 1.04, x: -2 }}
                whileTap={page <= 1 ? {} : { scale: 0.95 }}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="group h-10 sm:h-8 flex items-center gap-1 px-3.5 rounded-xl border border-[#E4E2DC] dark:border-white/10 bg-white/80 dark:bg-white/[0.04] text-xs font-mono font-medium text-[#181A20] dark:text-[#F4F5F8] disabled:opacity-30 hover:bg-white dark:hover:bg-white/[0.08] transition-colors cursor-pointer shadow-xs select-none"
              >
                <ChevronLeft className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5" />
                <span>Prev</span>
              </motion.button>

              <span className="px-2 font-mono text-xs text-[#181A20] dark:text-[#F4F5F8] font-semibold tabular-nums">
                Page {page} of {totalPages}
              </span>

              <motion.button
                whileHover={page >= totalPages ? {} : { scale: 1.04, x: 2 }}
                whileTap={page >= totalPages ? {} : { scale: 0.95 }}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="group h-10 sm:h-8 flex items-center gap-1 px-3.5 rounded-xl border border-[#E4E2DC] dark:border-white/10 bg-white/80 dark:bg-white/[0.04] text-xs font-mono font-medium text-[#181A20] dark:text-[#F4F5F8] disabled:opacity-30 hover:bg-white dark:hover:bg-white/[0.08] transition-colors cursor-pointer shadow-xs select-none"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
              </motion.button>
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
