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
import { useSocket } from '../context/SocketContext';
import { SeverityBadge } from '../components/alerts/SeverityBadge';
import { StatusBadge } from '../components/alerts/StatusBadge';
import { AlertDetailsModal } from '../components/alerts/AlertDetailsModal';
import { useToast } from '../components/toast/ToastContext';
import { AnimatedSelect } from '../components/common/AnimatedSelect';
import { cn } from '../lib/utils';

export const AlertsPage: React.FC = () => {
  const { authFetch } = useAuth();
  const { onAlertNew, onAlertStatus, isConnected } = useSocket();
  const { toast } = useToast();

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
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              Detection Alerts Management
            </h1>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-mono font-medium border select-none',
                isConnected
                  ? 'border-status-online/30 bg-status-online/15 text-status-online'
                  : 'border-severity-critical/30 bg-severity-critical/15 text-severity-critical'
              )}
            >
              <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', isConnected ? 'bg-status-online' : 'bg-severity-critical')} />
              {isConnected ? 'Real-time sync' : 'Polling sync'}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Triaged security detections generated from normalized Common Event Schema (CES) endpoint telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={async () => {
              await fetchAlerts();
              toast.info('Alerts queue refreshed');
            }}
            disabled={isLoading}
            className="h-8 flex items-center gap-1.5 px-3 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-xs font-medium text-foreground transition-colors duration-fast disabled:opacity-50 active:scale-[0.98]"
            title="Refresh alerts"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform duration-500', isLoading && 'animate-spin')} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Real-time Notification Banner for Incoming Alerts */}
      {newAlertNotificationCount > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/10 px-4 py-2.5 text-xs text-foreground shadow-sm">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-primary shrink-0" />
            <span>
              <strong className="font-semibold">{newAlertNotificationCount}</strong> new detection alert
              {newAlertNotificationCount > 1 ? 's' : ''} received.
            </span>
          </div>
          <button
            onClick={() => {
              setNewAlertNotificationCount(0);
              setPage(1);
              fetchAlerts();
            }}
            className="h-7 px-2.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium transition-colors duration-fast"
          >
            View new alerts
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="rounded-xl border border-glass-border glass-regular glass-specular p-4 shadow-glass-subtle space-y-3">
        {/* Row 1: Search & Time Window */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Debounced Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              placeholder="Search by title, rule ID, hostname, username, or IP..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-surface-elevated pl-9 pr-8 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
            />
            {searchInput && (
              <button
                onClick={() => setSearchInput('')}
                className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Time Range Selector */}
          <div className="relative flex items-center p-1 rounded-lg border border-border bg-surface-elevated text-xs select-none">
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
                    'relative z-10 rounded-md px-2.5 py-1 text-xs font-mono font-medium transition-colors duration-fast select-none',
                    isSelected
                      ? 'text-primary-foreground font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {isSelected && (
                    <motion.div
                      layoutId="alerts-time-pill"
                      className="absolute inset-0 z-[-1] rounded-md bg-primary shadow-sm"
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
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 2: Severity Tabs, Status, Assigned Analyst, MITRE Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
          {/* Severity quick filters */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-medium text-muted-foreground mr-1">
              Severity:
            </span>
            <div className="relative flex items-center p-0.5 rounded-lg border border-border bg-surface-elevated select-none">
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
                      'relative z-10 rounded-md px-2 py-0.5 text-[11px] font-mono font-medium transition-colors duration-fast select-none',
                      isSelected
                        ? 'text-primary-foreground font-semibold'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {isSelected && (
                      <motion.div
                        layoutId="alerts-sev-pill"
                        className="absolute inset-0 z-[-1] rounded-md bg-primary shadow-sm"
                        transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                      />
                    )}
                    {sev === 'ALL' ? 'All' : sev}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dropdown Filters Group */}
          <div className="flex items-center gap-3 flex-wrap">
            {/* Status Dropdown */}
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-muted-foreground font-medium">Status:</label>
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
              <label className="text-xs text-muted-foreground font-medium">Analyst:</label>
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
              <label className="text-xs text-muted-foreground font-medium">MITRE:</label>
              <input
                type="text"
                placeholder="e.g. T1003.001"
                value={mitreFilter}
                onChange={(e) => {
                  setMitreFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 w-28 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs text-foreground placeholder:text-muted-foreground font-mono focus:outline-none focus:border-primary"
              >
              </input>
            </div>

            {/* Reset Filters button */}
            {hasActiveFilters && (
              <button
                onClick={handleResetFilters}
                className="flex items-center gap-1 text-xs text-primary hover:underline font-medium"
              >
                <X className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Alerts Table */}
      <div className="rounded-xl border border-glass-border glass-regular glass-specular shadow-glass-subtle overflow-hidden">
        {/* Table Toolbar / Meta */}
        <div className="flex items-center justify-between border-b border-border bg-surface-elevated/40 px-4 py-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="font-medium text-foreground">Total detections:</span>
            <span className="font-mono font-medium tabular-nums">{totalAlerts}</span>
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
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-surface-elevated/20 text-xs font-semibold text-muted-foreground">
                  <th
                    onClick={() => handleSort('severity')}
                    className="cursor-pointer px-4 py-2.5 hover:text-foreground select-none"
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
                    className="cursor-pointer px-4 py-2.5 hover:text-foreground select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Status</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th className="px-4 py-2.5">Assignee</th>
                  <th
                    onClick={() => handleSort('created_at')}
                    className="cursor-pointer px-4 py-2.5 hover:text-foreground select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Triggered at</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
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
                        'cursor-pointer group hover:bg-surface-elevated transition-colors duration-fast',
                        al.alert_id === recentNewAlertId && 'animate-alert-highlight ring-1 ring-primary/40'
                      )}
                    >
                      {/* Severity */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <SeverityBadge severity={al.severity} />
                      </td>

                      {/* Title & Rule ID */}
                      <td className="px-4 py-3 max-w-sm">
                        <div className="font-medium text-foreground group-hover:text-primary transition-colors line-clamp-1">
                          {al.title}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground font-mono">
                          <span className="text-primary font-medium">{al.rule_id}</span>
                          <span>&bull;</span>
                          <span>Confidence: {al.confidence}%</span>
                        </div>
                      </td>

                      {/* Host & User */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-mono text-foreground font-medium">
                          <Server className="h-3 w-3 text-muted-foreground" />
                          <span>{hostname}</span>
                        </div>
                        {username && (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono mt-0.5">
                            <UserIcon className="h-3 w-3" />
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
                                className="inline-flex items-center rounded-md bg-surface-elevated border border-border px-1.5 py-0.5 text-[11px] font-mono text-primary font-medium"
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
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={al.status} />
                      </td>

                      {/* Assignee */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        {assigneeName ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-elevated px-2 py-0.5 text-xs font-mono text-foreground border border-border font-medium">
                            <UserIcon className="h-3 w-3 text-primary" />
                            {assigneeName}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground italic font-normal">Unassigned</span>
                        )}
                      </td>

                      {/* Timestamp */}
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground font-mono text-xs">
                        <span className="font-medium text-foreground tabular-nums" title={new Date(al.created_at).toLocaleString()}>
                          {new Date(al.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                        <div className="text-[10px] text-muted-foreground tabular-nums">
                          {new Date(al.created_at).toLocaleDateString()}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {al.status === 'NEW' && (
                            <button
                              onClick={(e) => handleQuickAcknowledge(e, al)}
                              disabled={quickAcknowledgingId === al.alert_id}
                              className="h-7 px-2.5 rounded-lg border border-status-online/30 bg-status-online/15 hover:bg-status-online/25 text-status-online text-xs font-medium transition-colors duration-fast disabled:opacity-50 inline-flex items-center gap-1.5"
                              title="Acknowledge alert"
                            >
                              {quickAcknowledgingId === al.alert_id ? (
                                <span className="inline-block h-2.5 w-2.5 animate-spin rounded-full border border-current border-t-transparent" />
                              ) : null}
                              <span>{quickAcknowledgingId === al.alert_id ? 'Acknowledging...' : 'Acknowledge'}</span>
                            </button>
                          )}
                          <button
                            onClick={() => setSelectedAlertId(al.alert_id)}
                            className="h-7 px-2.5 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-xs font-medium text-foreground transition-colors duration-fast"
                          >
                            Investigate
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        {!isLoading && !error && totalAlerts > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-border bg-surface-elevated/30 px-4 py-3 text-xs text-muted-foreground">
            <div>
              Showing <span className="font-mono text-foreground font-medium tabular-nums">{(page - 1) * limit + 1}</span> to{' '}
              <span className="font-mono text-foreground font-medium tabular-nums">{Math.min(page * limit, totalAlerts)}</span> of{' '}
              <span className="font-mono text-foreground font-medium tabular-nums">{totalAlerts}</span> alerts
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="h-8 flex items-center gap-1 px-3 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-xs font-medium text-foreground disabled:opacity-40 transition-colors"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>

              <span className="px-2 font-mono text-xs text-foreground font-medium tabular-nums">
                Page {page} of {totalPages}
              </span>

              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="h-8 flex items-center gap-1 px-3 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-xs font-medium text-foreground disabled:opacity-40 transition-colors"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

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
