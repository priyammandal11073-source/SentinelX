import React, { useState, useEffect, useCallback } from 'react';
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
import { cn } from '../lib/utils';

export const AlertsPage: React.FC = () => {
  const { authFetch } = useAuth();
  const { onAlertNew, onAlertStatus, isConnected } = useSocket();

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
      } else {
        setNewAlertNotificationCount((prev) => prev + 1);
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
    } catch (err: any) {
      alert(`Failed to acknowledge alert: ${err.message}`);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Detection Alerts Management
            </h1>
            <span
              className={cn(
                'inline-flex items-center gap-2 rounded-full px-2.5 py-0.5 text-[10px] font-mono font-bold border backdrop-blur-md shadow-sm transition-all',
                isConnected
                  ? 'border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-500/20 dark:text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.25)]'
                  : 'border-rose-600/30 bg-rose-500/10 text-rose-700 dark:border-rose-400/40 dark:bg-rose-500/20 dark:text-rose-300'
              )}
            >
              <span className="relative flex h-2 w-2 shrink-0">
                {isConnected && (
                  <span className="animate-radar absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-80" />
                )}
                <span className={cn('relative inline-flex rounded-full h-2 w-2', isConnected ? 'bg-emerald-500' : 'bg-rose-500')} />
              </span>
              {isConnected ? 'Real-time Socket Connected' : 'Polling Sync'}
            </span>
          </div>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1">
            Triaged security detections generated from normalized Common Event Schema (CES) endpoint telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchAlerts()}
            disabled={isLoading}
            className="glass-pill rounded-full flex items-center gap-1.5 px-3.5 py-1.5 text-xs text-slate-800 dark:text-white font-bold transition-all duration-150 shadow-glass-subtle hover:border-glass-highlight active:scale-[0.98] disabled:opacity-50"
            title="Refresh alerts"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-slate-600 dark:text-slate-300', isLoading && 'animate-spin')} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Real-time Notification Banner for Incoming Alerts */}
      {newAlertNotificationCount > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-blue-500/40 bg-blue-500/15 backdrop-blur-md px-4 py-2.5 text-xs text-slate-900 dark:text-white shadow-glass-glow-primary">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-blue-600 dark:text-blue-400 animate-bounce" />
            <span>
              <strong className="font-bold">{newAlertNotificationCount}</strong> new detection alert
              {newAlertNotificationCount > 1 ? 's' : ''} received.
            </span>
          </div>
          <button
            onClick={() => {
              setNewAlertNotificationCount(0);
              setPage(1);
              fetchAlerts();
            }}
            className="rounded-lg bg-blue-600 hover:bg-blue-500 border border-blue-400/40 px-3 py-1 text-[11px] font-bold text-white shadow-sm transition-all duration-150"
          >
            View New Alerts
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="glass-regular glass-specular rounded-2xl p-4 shadow-glass-regular space-y-3">
        {/* Row 1: Search & Time Window */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Debounced Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by title, rule ID, endpoint/hostname, username, or source IP..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="glass-input w-full rounded-xl pl-9 pr-8 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
            {searchInput && (
              <button
                onClick={() => setSearchInput('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Time Range Selector */}
          <div className="glass-container rounded-full flex items-center gap-1 p-1 text-xs">
            {(['24h', '7d', '30d', 'ALL'] as const).map((range) => (
              <button
                key={range}
                onClick={() => {
                  setTimeRange(range);
                  setPage(1);
                }}
                className={cn(
                  'rounded-full px-3 py-1 text-[11px] font-mono font-bold transition-all duration-150 active:scale-[0.98]',
                  timeRange === range
                    ? 'bg-blue-600 text-white font-bold shadow-md shadow-blue-500/30 border border-blue-500'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                )}
              >
                {range === '24h'
                  ? 'Last 24h'
                  : range === '7d'
                  ? '7 Days'
                  : range === '30d'
                  ? '30 Days'
                  : 'All Time'}
              </button>
            ))}
          </div>
        </div>

        {/* Row 2: Severity Tabs, Status, Assigned Analyst, MITRE Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-black/[0.06] dark:border-white/[0.06]">
          {/* Severity quick filters */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mr-1">
              Severity:
            </span>
            <div className="glass-container rounded-full flex items-center gap-1 p-1">
              {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL'] as const).map((sev) => (
                <button
                  key={sev}
                  onClick={() => {
                    setSelectedSeverity(sev);
                    setPage(1);
                  }}
                  className={cn(
                    'rounded-full px-2.5 py-0.5 text-[11px] font-mono font-bold transition-all duration-150 active:scale-[0.98]',
                    selectedSeverity === sev
                      ? 'bg-blue-600 text-white font-bold shadow-md shadow-blue-500/30 border border-blue-500'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                  )}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>

          {/* Status Dropdown */}
          <div className="flex items-center gap-2">
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Status:</label>
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value as any);
                setPage(1);
              }}
              className="glass-input rounded-xl px-2.5 py-1 text-xs text-slate-900 dark:text-white font-semibold focus:outline-none focus:ring-1 focus:ring-blue-500/40"
            >
              <option value="ALL">All Statuses</option>
              <option value="NEW">New</option>
              <option value="ACKNOWLEDGED">Acknowledged</option>
              <option value="UNDER_INVESTIGATION">Under Investigation</option>
              <option value="CONFIRMED_TRUE_POSITIVE">Confirmed True Positive</option>
              <option value="CLOSED_FALSE_POSITIVE">Closed (False Positive)</option>
              <option value="RESOLVED">Resolved</option>
              <option value="ESCALATED">Escalated</option>
            </select>
          </div>

          {/* Assigned Analyst Dropdown */}
          <div className="flex items-center gap-2">
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Analyst:</label>
            <select
              value={assignedTo}
              onChange={(e) => {
                setAssignedTo(e.target.value);
                setPage(1);
              }}
              className="glass-input rounded-xl px-2.5 py-1 text-xs text-slate-900 dark:text-white font-semibold focus:outline-none focus:ring-1 focus:ring-blue-500/40 max-w-[150px]"
            >
              <option value="ALL">All Assignees</option>
              <option value="unassigned">Unassigned</option>
              {analysts.map((an) => (
                <option key={an._id} value={an.username}>
                  {an.username}
                </option>
              ))}
            </select>
          </div>

          {/* MITRE Technique Filter */}
          <div className="flex items-center gap-2">
            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">MITRE:</label>
            <input
              type="text"
              placeholder="e.g. T1003.001"
              value={mitreFilter}
              onChange={(e) => {
                setMitreFilter(e.target.value);
                setPage(1);
              }}
              className="glass-input w-28 rounded-xl px-2.5 py-1 text-xs text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 font-mono font-semibold focus:outline-none focus:ring-1 focus:ring-blue-500/40"
            />
          </div>

          {/* Reset Filters button */}
          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className="flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 hover:underline font-bold"
            >
              <X className="h-3 w-3" />
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Alerts Table */}
      <div className="glass-regular glass-specular rounded-2xl shadow-glass-regular overflow-hidden">
        {/* Table Toolbar / Meta */}
        <div className="flex items-center justify-between border-b border-glass-border bg-glass-subtle/50 px-4 py-2.5 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="font-medium text-foreground">Total Detections:</span>
            <span className="font-mono font-semibold">{totalAlerts}</span>
          </div>

          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="glass-input rounded-lg px-2 py-0.5 text-xs text-foreground"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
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
              className="rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-white hover:bg-primary/90 transition-colors shadow-sm"
            >
              Retry
            </button>
          </div>
        )}

        {/* Empty state */}
        {!isLoading && !error && alerts.length === 0 && (
          <div className="p-12 text-center space-y-3">
            <CheckCircle2 className="h-10 w-10 text-status-online mx-auto" />
            <h3 className="text-sm font-semibold text-foreground">No alerts match criteria</h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              {hasActiveFilters
                ? 'No detection alerts match your active search terms or filters. Try adjusting or clearing your filters.'
                : 'All clear! No security detection alerts have been triggered by the detection engine.'}
            </p>
            {hasActiveFilters && (
              <button
                onClick={handleResetFilters}
                className="rounded border border-border bg-surface-elevated px-3 py-1.5 text-xs text-foreground hover:bg-muted transition-colors"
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
                <tr className="glass-table-header font-mono text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  <th
                    onClick={() => handleSort('severity')}
                    className="cursor-pointer px-4 py-3 hover:text-slate-900 dark:hover:text-white select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Severity</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th className="px-4 py-3">Alert Details / Rule</th>
                  <th className="px-4 py-3">Affected Asset</th>
                  <th className="px-4 py-3">MITRE ATT&CK</th>
                  <th
                    onClick={() => handleSort('status')}
                    className="cursor-pointer px-4 py-3 hover:text-slate-900 dark:hover:text-white select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Status</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th className="px-4 py-3">Assignee</th>
                  <th
                    onClick={() => handleSort('created_at')}
                    className="cursor-pointer px-4 py-3 hover:text-slate-900 dark:hover:text-white select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Triggered At</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
                {alerts.map((al) => {
                  const hostname = al.trigger_summary?.hostname || al.endpoint_details?.hostname || 'Unknown Host';
                  const username = al.trigger_summary?.user_name || al.endpoint_details?.user_name || null;
                  const mitreTags = al.mitre_mappings || [];
                  const assigneeName = typeof al.assigned_to === 'object' && al.assigned_to ? al.assigned_to.username : al.assigned_to;

                  return (
                    <tr
                      key={al.alert_id}
                      onClick={() => setSelectedAlertId(al.alert_id)}
                      className="glass-table-row cursor-pointer group hover:bg-blue-500/[0.04] dark:hover:bg-blue-500/[0.08] transition-colors"
                    >
                      {/* Severity */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <SeverityBadge severity={al.severity} />
                      </td>

                      {/* Title & Rule ID */}
                      <td className="px-4 py-3 max-w-sm">
                        <div className="font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-1">
                          {al.title}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          <span className="text-blue-600 dark:text-blue-400 font-bold">{al.rule_id}</span>
                          <span>&bull;</span>
                          <span className="font-semibold">Confidence: {al.confidence}%</span>
                        </div>
                      </td>

                      {/* Host & User */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-mono text-slate-900 dark:text-slate-100 font-bold">
                          <Server className="h-3 w-3 text-slate-500 dark:text-slate-400" />
                          <span>{hostname}</span>
                        </div>
                        {username && (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 font-mono font-semibold mt-0.5">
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
                                className="inline-flex items-center rounded-lg bg-blue-500/10 border border-blue-500/25 dark:border-blue-400/30 px-2 py-0.5 text-[10px] font-mono text-blue-700 dark:text-blue-300 font-bold"
                                title={m.technique_name || m.tactic}
                              >
                                {m.technique_id}
                              </span>
                            ))
                          ) : (
                            <span className="text-slate-400 dark:text-slate-600 text-[11px] font-mono">&mdash;</span>
                          )}
                          {mitreTags.length > 2 && (
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono font-bold">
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
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-black/[0.03] dark:bg-white/[0.04] px-2 py-0.5 text-[11px] font-mono text-slate-900 dark:text-slate-200 border border-black/[0.06] dark:border-white/[0.08] font-bold">
                            <UserIcon className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                            {assigneeName}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 italic font-medium">Unassigned</span>
                        )}
                      </td>

                      {/* Timestamp */}
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-400 font-mono text-[11px]">
                        <span className="font-semibold text-slate-800 dark:text-slate-200" title={new Date(al.created_at).toLocaleString()}>
                          {new Date(al.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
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
                              className="glass-pill border-emerald-500/30 bg-emerald-500/15 hover:bg-emerald-500/25 px-3 py-1 text-[11px] text-emerald-700 dark:text-emerald-300 font-bold transition-all shadow-sm active:scale-[0.98] disabled:opacity-50"
                              title="Acknowledge alert"
                            >
                              {quickAcknowledgingId === al.alert_id ? '...' : 'Acknowledge'}
                            </button>
                          )}
                          <button
                            onClick={() => setSelectedAlertId(al.alert_id)}
                            className="glass-pill px-3 py-1 text-[11px] text-slate-900 dark:text-white font-bold transition-all shadow-glass-subtle hover:border-blue-400/50 active:scale-[0.98]"
                          >
                            Investigate
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        {!isLoading && !error && totalAlerts > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-black/[0.08] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.02] px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
            <div>
              Showing <span className="font-mono text-slate-900 dark:text-white font-bold">{(page - 1) * limit + 1}</span> to{' '}
              <span className="font-mono text-slate-900 dark:text-white font-bold">{Math.min(page * limit, totalAlerts)}</span> of{' '}
              <span className="font-mono text-slate-900 dark:text-white font-bold">{totalAlerts}</span> alerts
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="glass-pill rounded-full flex items-center gap-1 px-3 py-1 text-xs text-slate-800 dark:text-white font-bold disabled:opacity-40 transition-all shadow-glass-subtle hover:border-glass-highlight active:scale-[0.98]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>

              <span className="px-2 font-mono text-xs text-slate-900 dark:text-white font-bold">
                Page {page} of {totalPages}
              </span>

              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="glass-pill rounded-full flex items-center gap-1 px-3 py-1 text-xs text-slate-800 dark:text-white font-bold disabled:opacity-40 transition-all shadow-glass-subtle hover:border-glass-highlight active:scale-[0.98]"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Investigation Workspace Modal */}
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
    </div>
  );
};
