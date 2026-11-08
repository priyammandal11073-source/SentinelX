import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  Search,
  RefreshCw,
  PlusCircle,
  Server,
  User as UserIcon,
  Layers,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  CheckCircle2,
  X,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import {
  IIncident,
  IncidentSeverity,
  IncidentPriority,
  IncidentStatus,
  IncidentFilterParams,
} from '../types/incident';
import { IAnalyst } from '../types/alert';
import { getIncidents, getAnalysts } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { IncidentSeverityBadge } from '../components/incidents/IncidentSeverityBadge';
import { IncidentStatusBadge } from '../components/incidents/IncidentStatusBadge';
import { IncidentPriorityBadge } from '../components/incidents/IncidentPriorityBadge';
import { IncidentDetailsModal } from '../components/incidents/IncidentDetailsModal';
import { CreateIncidentModal } from '../components/incidents/CreateIncidentModal';
import { cn } from '../lib/utils';

export const IncidentsPage: React.FC = () => {
  const { authFetch } = useAuth();
  const { onIncidentNew, onIncidentStatus, onIncidentAssignment, onIncidentUpdated, isConnected } =
    useSocket();

  // Listing state
  const [incidents, setIncidents] = useState<IIncident[]>([]);
  const [totalIncidents, setTotalIncidents] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(25);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [selectedSeverity, setSelectedSeverity] = useState<IncidentSeverity | 'ALL'>('ALL');
  const [selectedPriority, setSelectedPriority] = useState<IncidentPriority | 'ALL'>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<IncidentStatus | 'ALL'>('ALL');
  const [assignedTo, setAssignedTo] = useState<string>('ALL');

  // Sorting
  const [sortBy, setSortBy] = useState<'created_at' | 'severity' | 'priority' | 'status'>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Modals
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [analysts, setAnalysts] = useState<IAnalyst[]>([]);

  // Debounce search input
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(handler);
  }, [searchInput]);

  // Load analysts
  useEffect(() => {
    getAnalysts(authFetch)
      .then((res) => setAnalysts(res || []))
      .catch((err) => console.warn('Failed to load analysts:', err));
  }, [authFetch]);

  // Fetch incidents
  const fetchIncidents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params: IncidentFilterParams = {
        page,
        limit,
        sort_by: sortBy,
        sort_order: sortOrder,
      };

      if (debouncedSearch) params.search = debouncedSearch;
      if (selectedSeverity !== 'ALL') params.severity = selectedSeverity;
      if (selectedPriority !== 'ALL') params.priority = selectedPriority;
      if (selectedStatus !== 'ALL') params.status = selectedStatus;
      if (assignedTo !== 'ALL') params.assigned_to = assignedTo;

      const res = await getIncidents(authFetch, params);
      setIncidents(res.incidents);
      setTotalIncidents(res.pagination.total);
      setTotalPages(res.pagination.total_pages);
    } catch (err: any) {
      setError(err.message || 'Failed to load security incidents');
    } finally {
      setIsLoading(false);
    }
  }, [authFetch, page, limit, sortBy, sortOrder, debouncedSearch, selectedSeverity, selectedPriority, selectedStatus, assignedTo]);

  useEffect(() => {
    fetchIncidents();
  }, [fetchIncidents]);

  // Real-time socket handlers
  useEffect(() => {
    const unsubNew = onIncidentNew((newInc: IIncident) => {
      setIncidents((prev) => [newInc, ...prev.slice(0, limit - 1)]);
      setTotalIncidents((prev) => prev + 1);
    });

    const unsubStatus = onIncidentStatus((data: { incident_id: string; status: IncidentStatus }) => {
      setIncidents((prev) =>
        prev.map((inc) => (inc.incident_id === data.incident_id ? { ...inc, status: data.status } : inc))
      );
    });

    const unsubAssign = onIncidentAssignment((data: { incident_id: string; assigned_to: any }) => {
      setIncidents((prev) =>
        prev.map((inc) =>
          inc.incident_id === data.incident_id
            ? { ...inc, assigned_to: data.assigned_to }
            : inc
        )
      );
    });

    const unsubUpdated = onIncidentUpdated((updated: IIncident) => {
      setIncidents((prev) =>
        prev.map((inc) => (inc.incident_id === updated.incident_id ? updated : inc))
      );
    });

    return () => {
      unsubNew();
      unsubStatus();
      unsubAssign();
      unsubUpdated();
    };
  }, [onIncidentNew, onIncidentStatus, onIncidentAssignment, onIncidentUpdated, limit]);

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedSeverity('ALL');
    setSelectedPriority('ALL');
    setSelectedStatus('ALL');
    setAssignedTo('ALL');
    setPage(1);
  };

  const handleSort = (field: 'created_at' | 'severity' | 'priority' | 'status') => {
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
    selectedPriority !== 'ALL' ||
    selectedStatus !== 'ALL' ||
    assignedTo !== 'ALL';

  // Derived metrics
  const activeP1Count = incidents.filter(
    (i) => (i.priority === 'P1' || i.severity === 'CRITICAL') && i.status !== 'CLOSED' && i.status !== 'RESOLVED'
  ).length;
  const investigatingCount = incidents.filter((i) => i.status === 'INVESTIGATING').length;
  const containedCount = incidents.filter((i) => i.status === 'CONTAINED').length;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Incident Management &amp; Investigation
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
              {isConnected ? 'Real-time SOC Sync' : 'Polling Sync'}
            </span>
          </div>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1">
            Declare, group, investigate, contain, and remediate multi-stage security incidents.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchIncidents()}
            disabled={isLoading}
            className="glass-pill rounded-full flex items-center gap-1.5 px-3.5 py-1.5 text-xs text-slate-800 dark:text-white font-bold transition-all disabled:opacity-50 shadow-glass-subtle hover:border-glass-highlight active:scale-[0.98]"
            title="Refresh incidents"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-slate-600 dark:text-slate-300', isLoading && 'animate-spin')} />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="rounded-full flex items-center gap-1.5 border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 backdrop-blur-md px-4 py-1.5 text-xs font-bold text-rose-700 dark:text-rose-300 transition-all shadow-[0_0_12px_rgba(244,63,94,0.3)] active:scale-[0.98]"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Declare Incident</span>
          </button>
        </div>
      </div>

      {/* Metrics Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Total Incidents */}
        <div className="glass-regular glass-specular rounded-2xl p-4 shadow-glass-regular hover:shadow-glass-interactive transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Incidents
            </span>
            <div className="rounded-xl p-2 bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 shadow-[0_0_10px_rgba(59,130,246,0.2)]">
              <ShieldAlert className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-slate-900 dark:text-white">
              {totalIncidents}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 font-mono font-semibold">
            All-time SOC incidents declared
          </p>
        </div>

        {/* Metric 2: Active P1 / Critical */}
        <div className="glass-regular glass-specular rounded-2xl p-4 shadow-glass-regular hover:shadow-glass-interactive transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Critical &amp; P1 Incidents
            </span>
            <div className="rounded-xl p-2 bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.25)]">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-rose-600 dark:text-rose-400">
              {activeP1Count}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Active SLA</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 font-mono font-semibold">
            Mandatory response &lt; 15m
          </p>
        </div>

        {/* Metric 3: Active Forensics */}
        <div className="glass-subtle glass-specular rounded-2xl border border-glass-border p-4 shadow-glass-subtle hover:border-glass-border-highlight transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Under Investigation
            </span>
            <div className="rounded-xl p-2 bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.2)]">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-foreground">
              {investigatingCount}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground font-mono">
            Active forensic analysis underway
          </p>
        </div>

        {/* Metric 4: Contained */}
        <div className="glass-subtle glass-specular rounded-2xl border border-glass-border p-4 shadow-glass-subtle hover:border-glass-border-highlight transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Threats Contained
            </span>
            <div className="rounded-xl p-2 bg-purple-500/15 border border-purple-500/30 text-purple-600 dark:text-purple-400 shadow-[0_0_12px_rgba(168,85,247,0.2)]">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-foreground">
              {containedCount}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground font-mono">
            Isolated endpoints awaiting remediation
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="glass-regular glass-specular rounded-2xl border border-glass-border p-4 shadow-glass-regular space-y-3">
        {/* Row 1: Search */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by incident ID, title, description, affected hostname, user, or linked alert ID..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="glass-input w-full rounded-xl pl-9 pr-8 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 font-mono"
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

        {/* Row 2: Severity, Priority, Status, Assignee Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-glass-border text-xs">
          {/* Severity quick filters */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider mr-1">
              Severity:
            </span>
            <div className="glass-pill inline-flex items-center p-1 rounded-full">
              {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL'] as const).map((sev) => (
                <button
                  key={sev}
                  onClick={() => {
                    setSelectedSeverity(sev);
                    setPage(1);
                  }}
                  className={cn(
                    'rounded-full px-2.5 py-0.5 text-[11px] font-mono font-bold transition-all active:scale-[0.98]',
                    selectedSeverity === sev
                      ? 'bg-primary text-white font-bold shadow-md shadow-primary/30 border border-primary/60'
                      : 'text-muted-foreground hover:text-foreground hover:bg-glass-interactive'
                  )}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>

          {/* Priority Filter */}
          <div className="flex items-center gap-2">
            <label className="text-[11px] font-medium text-muted-foreground">Priority:</label>
            <select
              value={selectedPriority}
              onChange={(e) => {
                setSelectedPriority(e.target.value as any);
                setPage(1);
              }}
              className="glass-input rounded-xl px-2.5 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
            >
              <option value="ALL" className="bg-surface text-foreground">All Priorities</option>
              <option value="P1" className="bg-surface text-foreground">P1 - Critical</option>
              <option value="P2" className="bg-surface text-foreground">P2 - High</option>
              <option value="P3" className="bg-surface text-foreground">P3 - Moderate</option>
              <option value="P4" className="bg-surface text-foreground">P4 - Low</option>
            </select>
          </div>

          {/* Status Dropdown */}
          <div className="flex items-center gap-2">
            <label className="text-[11px] font-medium text-muted-foreground">Status:</label>
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value as any);
                setPage(1);
              }}
              className="glass-input rounded-xl px-2.5 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="ALL" className="bg-surface text-foreground">All Statuses</option>
              <option value="NEW" className="bg-surface text-foreground">New</option>
              <option value="OPEN" className="bg-surface text-foreground">Open</option>
              <option value="INVESTIGATING" className="bg-surface text-foreground">Investigating</option>
              <option value="CONTAINED" className="bg-surface text-foreground">Contained</option>
              <option value="RESOLVED" className="bg-surface text-foreground">Resolved</option>
              <option value="CLOSED" className="bg-surface text-foreground">Closed</option>
            </select>
          </div>

          {/* Assignee Filter */}
          <div className="flex items-center gap-2">
            <label className="text-[11px] font-medium text-muted-foreground">Assignee:</label>
            <select
              value={assignedTo}
              onChange={(e) => {
                setAssignedTo(e.target.value);
                setPage(1);
              }}
              className="glass-input rounded-xl px-2.5 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary max-w-[150px]"
            >
              <option value="ALL" className="bg-surface text-foreground">All Assignees</option>
              <option value="unassigned" className="bg-surface text-foreground">Unassigned (Queue)</option>
              {analysts.map((a) => (
                <option key={a._id} value={a._id} className="bg-surface text-foreground">
                  {a.username}
                </option>
              ))}
            </select>
          </div>

          {/* Reset Filters */}
          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground underline underline-offset-2 font-medium"
            >
              <X className="h-3 w-3" />
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Incidents Table */}
      <div className="glass-regular glass-specular rounded-2xl border border-glass-border shadow-glass-regular overflow-hidden">
        {/* Table Toolbar / Meta */}
        <div className="flex items-center justify-between border-b border-glass-border bg-glass-subtle/50 px-4 py-2.5 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="font-medium text-foreground">Total Incidents:</span>
            <span className="font-mono font-semibold">{totalIncidents}</span>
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
              <option value={10} className="bg-surface text-foreground">10</option>
              <option value={25} className="bg-surface text-foreground">25</option>
              <option value={50} className="bg-surface text-foreground">50</option>
              <option value={100} className="bg-surface text-foreground">100</option>
            </select>
          </div>
        </div>

        {/* Loading */}
        {isLoading && (
          <div className="p-8 text-center space-y-3">
            <RefreshCw className="h-6 w-6 text-primary animate-spin mx-auto" />
            <p className="text-xs text-muted-foreground font-mono">Loading incident telemetry...</p>
          </div>
        )}

        {/* Error */}
        {!isLoading && error && (
          <div className="p-8 text-center space-y-3">
            <AlertTriangle className="h-8 w-8 text-severity-high mx-auto" />
            <p className="text-sm font-semibold text-foreground">Error loading incidents</p>
            <p className="text-xs text-muted-foreground font-mono max-w-md mx-auto">{error}</p>
            <button
              onClick={() => fetchIncidents()}
              className="rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-white hover:bg-primary/90 shadow-sm"
            >
              Retry
            </button>
          </div>
        )}

        {/* Empty */}
        {!isLoading && !error && incidents.length === 0 && (
          <div className="p-12 text-center space-y-3">
            <CheckCircle2 className="h-10 w-10 text-status-online mx-auto" />
            <h3 className="text-sm font-semibold text-foreground">No incidents match criteria</h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              {hasActiveFilters
                ? 'No declared security incidents match your active filters. Try adjusting your parameters.'
                : 'All clear! No active security incidents are currently open in the SOC queue.'}
            </p>
            {hasActiveFilters ? (
              <button
                onClick={handleResetFilters}
                className="rounded-xl border border-glass-border bg-glass-subtle px-3 py-1.5 text-xs text-foreground hover:bg-glass-interactive transition-all"
              >
                Clear all filters
              </button>
            ) : (
              <button
                onClick={() => setShowCreateModal(true)}
                className="rounded-xl bg-severity-critical px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-severity-critical/90 shadow-sm"
              >
                Declare an Incident
              </button>
            )}
          </div>
        )}

        {/* Incidents Table Rows */}
        {!isLoading && !error && incidents.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="glass-table-header text-muted-foreground font-mono">
                  <th
                    onClick={() => handleSort('priority')}
                    className="cursor-pointer px-4 py-2.5 hover:text-foreground select-none"
                  >
                    <div className="flex items-center gap-1">
                      <span>Priority</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('severity')}
                    className="cursor-pointer px-4 py-2.5 hover:text-foreground select-none"
                  >
                    <div className="flex items-center gap-1">
                      <span>Severity</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th className="px-4 py-2.5">Incident ID / Title</th>
                  <th className="px-4 py-2.5">Linked Alerts</th>
                  <th className="px-4 py-2.5">Affected Assets</th>
                  <th
                    onClick={() => handleSort('status')}
                    className="cursor-pointer px-4 py-2.5 hover:text-foreground select-none"
                  >
                    <div className="flex items-center gap-1">
                      <span>Status</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th className="px-4 py-2.5">Assignee</th>
                  <th
                    onClick={() => handleSort('created_at')}
                    className="cursor-pointer px-4 py-2.5 hover:text-foreground select-none"
                  >
                    <div className="flex items-center gap-1">
                      <span>Declared</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-glass-border">
                {incidents.map((inc) => {
                  const assigneeName =
                    typeof inc.assigned_to === 'object' && inc.assigned_to
                      ? inc.assigned_to.username
                      : inc.assigned_to || null;

                  const endpoints = inc.affected_endpoints || [];
                  const users = inc.affected_users || [];

                  return (
                    <tr
                      key={inc.incident_id}
                      onClick={() => setSelectedIncidentId(inc.incident_id)}
                      className="glass-table-row cursor-pointer transition-colors group"
                    >
                      {/* Priority */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <IncidentPriorityBadge priority={inc.priority} />
                      </td>

                      {/* Severity */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <IncidentSeverityBadge severity={inc.severity} />
                      </td>

                      {/* ID & Title */}
                      <td className="px-4 py-3 max-w-sm">
                        <div className="font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                          {inc.title}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-muted-foreground font-mono">
                          <span className="text-primary font-medium">{inc.incident_id}</span>
                          <span>&bull;</span>
                          <span>{inc.classification}</span>
                        </div>
                      </td>

                      {/* Linked Alerts */}
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-glass-subtle px-2 py-0.5 text-foreground border border-glass-border">
                          <Layers className="h-3 w-3 text-primary" />
                          <span>{inc.alert_ids.length} alerts</span>
                        </span>
                      </td>

                      {/* Affected Assets */}
                      <td className="px-4 py-3 whitespace-nowrap text-[11px]">
                        <div className="flex items-center gap-1.5 font-mono text-foreground">
                          <Server className="h-3 w-3 text-muted-foreground" />
                          <span>
                            {endpoints.length > 0 ? endpoints[0].hostname : 'None'}
                            {endpoints.length > 1 && ` (+${endpoints.length - 1})`}
                          </span>
                        </div>
                        {users.length > 0 && (
                          <div className="flex items-center gap-1.5 text-muted-foreground font-mono mt-0.5">
                            <UserIcon className="h-3 w-3 text-muted-foreground" />
                            <span>
                              {users[0]}
                              {users.length > 1 && ` (+${users.length - 1})`}
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <IncidentStatusBadge status={inc.status} />
                      </td>

                      {/* Assignee */}
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">
                        {assigneeName ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-glass-subtle px-2 py-0.5 text-foreground border border-glass-border">
                            <UserIcon className="h-3 w-3 text-primary" />
                            {assigneeName}
                          </span>
                        ) : (
                          <span className="text-muted-foreground italic">Unassigned</span>
                        )}
                      </td>

                      {/* Declared timestamp */}
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground font-mono text-[11px]">
                        <span title={new Date(inc.created_at).toLocaleString()}>
                          {new Date(inc.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <div className="text-[10px] text-muted-foreground">
                          {new Date(inc.created_at).toLocaleDateString()}
                        </div>
                      </td>

                      {/* Action */}
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedIncidentId(inc.incident_id);
                          }}
                          className="glass-pill px-3 py-1 text-[11px] font-medium text-foreground hover:border-glass-highlight transition-all shadow-glass-subtle active:scale-[0.98]"
                        >
                          Investigate
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        {!isLoading && !error && totalIncidents > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-glass-border bg-glass-subtle/40 px-4 py-3 text-xs text-muted-foreground">
            <div>
              Showing <span className="font-mono text-foreground font-medium">{(page - 1) * limit + 1}</span> to{' '}
              <span className="font-mono text-foreground font-medium">{Math.min(page * limit, totalIncidents)}</span> of{' '}
              <span className="font-mono text-foreground font-medium">{totalIncidents}</span> incidents
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="glass-pill flex items-center gap-1 px-3 py-1 text-xs text-foreground disabled:opacity-40 transition-all shadow-glass-subtle active:scale-[0.98]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>

              <span className="px-2 font-mono text-xs text-foreground">
                Page {page} of {totalPages}
              </span>

              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="glass-pill flex items-center gap-1 px-3 py-1 text-xs text-foreground disabled:opacity-40 transition-all shadow-glass-subtle active:scale-[0.98]"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Investigation Workspace Modal */}
      {selectedIncidentId && (
        <IncidentDetailsModal
          incidentId={selectedIncidentId}
          onClose={() => setSelectedIncidentId(null)}
          onIncidentUpdated={(updated) => {
            setIncidents((prev) =>
              prev.map((i) => (i.incident_id === updated.incident_id ? updated : i))
            );
          }}
        />
      )}

      {/* Declare Incident Modal */}
      {showCreateModal && (
        <CreateIncidentModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={(newInc) => {
            setShowCreateModal(false);
            setIncidents((prev) => [newInc, ...prev]);
            setSelectedIncidentId(newInc.incident_id);
          }}
        />
      )}
    </div>
  );
};
