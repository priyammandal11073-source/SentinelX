import React, { useState, useEffect, useCallback } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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
  Cpu,
} from 'lucide-react';
import { InvestigationWorkspaceModal } from '../components/forensics/InvestigationWorkspaceModal';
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
import { usePlatformSettings } from '../context/PlatformSettingsContext';
import { useSocket } from '../context/SocketContext';
import { IncidentSeverityBadge } from '../components/incidents/IncidentSeverityBadge';
import { IncidentStatusBadge } from '../components/incidents/IncidentStatusBadge';
import { IncidentPriorityBadge } from '../components/incidents/IncidentPriorityBadge';
import { IncidentDetailsModal } from '../components/incidents/IncidentDetailsModal';
import { CreateIncidentModal } from '../components/incidents/CreateIncidentModal';
import { useToast } from '../components/toast/ToastContext';
import { AnimatedSelect } from '../components/common/AnimatedSelect';
import { AnimatedCounter } from '../components/common';
import { useReducedMotionPreference } from '../lib/motion';
import { TableScrollContainer } from '../components/common/TableScrollContainer';
import { cn } from '../lib/utils';

export const IncidentsPage: React.FC = () => {
  const { authFetch } = useAuth();
  const { formatTimestamp } = usePlatformSettings();
  const { onIncidentNew, onIncidentStatus, onIncidentAssignment, onIncidentUpdated, isConnected } =
    useSocket();
  const { toast } = useToast();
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
  const [forensicsIncidentId, setForensicsIncidentId] = useState<string | null>(null);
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
      toast.error(`New Incident Declared: ${newInc.incident_id} - ${newInc.title}`);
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
    <div
      data-sx-scene="respond"
      className="-m-6 min-h-[calc(100vh-3.5rem)] bg-transparent p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200"
    >

      {/* Top Header */}
      {/* Header */}
      <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--line)] pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-mono font-medium text-muted-foreground">
              Incident Response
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
              {isConnected ? 'Real-time SOC sync' : 'Polling sync'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Incident Management &amp; Investigation
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 font-mono">
            Declare, group, investigate, contain, and remediate multi-stage security incidents.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={async () => {
              await fetchIncidents();
              toast.info('Incidents queue refreshed');
            }}
            disabled={isLoading}
            className="h-9 px-4 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-xs font-medium text-foreground inline-flex items-center justify-center gap-2 whitespace-nowrap select-none leading-none transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
            title="Refresh incidents"
          >
            <RefreshCw className={cn('h-4 w-4 text-muted-foreground shrink-0', isLoading && 'animate-spin')} strokeWidth={1.75} />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="h-9 px-5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold shadow-xs inline-flex items-center justify-center gap-2 whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
          >
            <PlusCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>Declare incident</span>
          </button>
        </div>
      </div>

      {/* Metrics Bar (Single coherent section) */}
      <div className="relative z-10 rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--line)] overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col justify-between select-none">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground font-mono">
              Total incidents
            </span>
            <ShieldAlert className="h-[18px] w-[18px] text-muted-foreground" strokeWidth={1.75} />
          </div>
          <div className="mt-2.5">
            <span className="text-3xl font-bold font-mono tracking-tight text-foreground tabular-nums">
              <AnimatedCounter value={totalIncidents} />
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground font-mono">
            All-time SOC incidents declared
          </p>
        </div>

        <div className="p-4 sm:p-5 flex flex-col justify-between select-none">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground font-mono">
              Critical &amp; P1 incidents
            </span>
            <AlertTriangle className="h-[18px] w-[18px] text-[var(--red)]" strokeWidth={1.75} />
          </div>
          <div className="mt-2.5">
            <span className="text-3xl font-bold font-mono tracking-tight text-[var(--red)] tabular-nums">
              <AnimatedCounter value={activeP1Count} />
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono">
            <span className="text-muted-foreground">Mandatory SLA &lt; 15m</span>
            <span className="text-[var(--red)] font-semibold">Active SLA</span>
          </div>
        </div>

        <div className="p-4 sm:p-5 flex flex-col justify-between select-none">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground font-mono">
              Under investigation
            </span>
            <Clock className="h-[18px] w-[18px] text-amber-600 dark:text-amber-400" strokeWidth={1.75} />
          </div>
          <div className="mt-2.5">
            <span className="text-3xl font-bold font-mono tracking-tight text-foreground tabular-nums">
              <AnimatedCounter value={investigatingCount} />
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground font-mono">
            Active forensic analysis underway
          </p>
        </div>

        <div className="p-4 sm:p-5 flex flex-col justify-between select-none">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground font-mono">
              Threats contained
            </span>
            <CheckCircle2 className="h-[18px] w-[18px] text-emerald-600 dark:text-emerald-400" strokeWidth={1.75} />
          </div>
          <div className="mt-2.5">
            <span className="text-3xl font-bold font-mono tracking-tight text-foreground tabular-nums">
              <AnimatedCounter value={containedCount} />
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground font-mono">
            Isolated endpoints awaiting remediation
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0.08}
        className="soc-card relative z-20 p-5 space-y-4"
      >
        {/* Row 1: Search */}
        <div className="relative">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#646C7B] dark:text-[#A6AFBF] pointer-events-none" />
          <input
            type="text"
            placeholder="Search by incident ID, title, description, hostname, or user..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="h-9 w-full rounded-lg glass-input pl-10 pr-8 text-xs text-[#20232B] dark:text-[#F4F5F8] placeholder:text-[#646C7B] dark:placeholder:text-[#A6AFBF] font-mono"
          />
          {searchInput && (
            <button
              onClick={() => setSearchInput('')}
              className="absolute right-3 top-2.5 text-[#646C7B] dark:text-[#A6AFBF] hover:text-[#20232B] dark:hover:text-[#F4F5F8]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Row 2: Severity, Priority, Status, Assignee Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E4E2DC] dark:border-[#292E3A] text-xs">
          {/* Severity quick filters: Rounded Rectangular with Sliding Indicator */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium text-[#4A5160] dark:text-[#A6AFBF] font-mono mr-1">
              Severity:
            </span>
            <div className="relative flex items-center p-1 rounded-xl border border-[var(--line)] bg-[var(--card-subtle)] select-none">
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
                      'relative rounded-lg px-3 py-1 text-[11px] font-mono font-medium inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]',
                      isSelected
                        ? 'bg-primary text-primary-foreground font-semibold'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {sev === 'ALL' ? 'All' : sev}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Priority Filter */}
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-[#4A5160] dark:text-[#A6AFBF] font-mono font-medium">Priority:</label>
              <AnimatedSelect
                value={selectedPriority}
                onChange={(val) => {
                  setSelectedPriority(val as any);
                  setPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'All priorities' },
                  { value: 'P1', label: 'P1 - Critical' },
                  { value: 'P2', label: 'P2 - High' },
                  { value: 'P3', label: 'P3 - Moderate' },
                  { value: 'P4', label: 'P4 - Low' },
                ]}
                aria-label="Filter incidents by priority"
              />
            </div>

            {/* Status Dropdown */}
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-[#4A5160] dark:text-[#A6AFBF] font-mono font-medium">Status:</label>
              <AnimatedSelect
                value={selectedStatus}
                onChange={(val) => {
                  setSelectedStatus(val as any);
                  setPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'All statuses' },
                  { value: 'NEW', label: 'New' },
                  { value: 'OPEN', label: 'Open' },
                  { value: 'INVESTIGATING', label: 'Investigating' },
                  { value: 'CONTAINED', label: 'Contained' },
                  { value: 'RESOLVED', label: 'Resolved' },
                  { value: 'CLOSED', label: 'Closed' },
                ]}
                aria-label="Filter incidents by status"
              />
            </div>

            {/* Assignee Filter */}
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-[#4A5160] dark:text-[#A6AFBF] font-mono font-medium">Assignee:</label>
              <AnimatedSelect
                value={assignedTo}
                onChange={(val) => {
                  setAssignedTo(val);
                  setPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'All assignees' },
                  { value: 'unassigned', label: 'Unassigned' },
                  ...analysts.map((a) => ({ value: a._id, label: a.username })),
                ]}
                aria-label="Filter incidents by assignee"
              />
            </div>

            {/* Reset Filters */}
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
      </motion.div>

      {/* Incidents Table */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0.12}
        className="soc-card relative z-10 p-0 overflow-hidden shadow-xs"
      >
        {/* Table Toolbar / Meta */}
        <div className="flex items-center justify-between border-b border-[#E4E2DC] dark:border-[#292E3A] bg-[#F0EFEA]/40 dark:bg-[#171B25]/40 px-5 py-3 text-xs text-[#4A5160] dark:text-[#A6AFBF]">
          <div className="flex items-center gap-2">
            <span className="font-medium text-[#20232B] dark:text-[#F4F5F8] font-mono">Total incidents:</span>
            <span className="font-mono font-medium text-[#C92115] dark:text-[#F04444]">
              <AnimatedCounter value={totalIncidents} />
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono">Rows per page:</span>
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
              aria-label="Incidents per page"
            />
          </div>
        </div>

        {/* Loading */}
        {isLoading && (
          <div className="p-12 text-center space-y-3">
            <RefreshCw className="h-6 w-6 text-[#E52D20] dark:text-[#F04444] animate-spin mx-auto" />
            <p className="text-xs text-[#646C7B] dark:text-[#A6AFBF] font-mono">Loading incident telemetry...</p>
          </div>
        )}

        {/* Error */}
        {!isLoading && error && (
          <div className="p-12 text-center space-y-3">
            <AlertTriangle className="h-8 w-8 text-[#FF762E] mx-auto" />
            <p className="text-sm font-semibold text-[#20232B] dark:text-[#F4F5F8]">Error loading incidents</p>
            <p className="text-xs text-[#646C7B] dark:text-[#A6AFBF] font-mono max-w-md mx-auto">{error}</p>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => fetchIncidents()}
              className="rounded-xl bg-[#D72517] dark:bg-[#DC2626] px-4 py-2 text-xs font-medium text-white hover:opacity-90 shadow-sm cursor-pointer"
            >
              Retry
            </motion.button>
          </div>
        )}

        {/* Empty */}
        {!isLoading && !error && incidents.length === 0 && (
          <div className="p-16 text-center space-y-3">
            <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" />
            <h3 className="text-sm font-semibold text-[#20232B] dark:text-[#F4F5F8]">No incidents match criteria</h3>
            <p className="text-xs text-[#4A5160] dark:text-[#A6AFBF] max-w-md mx-auto font-mono">
              {hasActiveFilters
                ? 'No declared security incidents match your active filters. Try adjusting your parameters.'
                : 'All clear. No active security incidents are currently open in the SOC queue.'}
            </p>
            {hasActiveFilters ? (
              <motion.button
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                onClick={handleResetFilters}
                className="rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-[var(--card)] px-4 py-2 text-xs text-[#20232B] dark:text-[#F4F5F8] hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] transition-colors cursor-pointer"
              >
                Clear all filters
              </motion.button>
            ) : (
              <motion.button
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => setShowCreateModal(true)}
                className="rounded-xl bg-[#D72517] dark:bg-[#DC2626] px-4 py-2 text-xs font-medium text-white hover:opacity-90 shadow-sm cursor-pointer"
              >
                Declare an incident
              </motion.button>
            )}
          </div>
        )}

        {/* Incidents Table Rows */}
        {!isLoading && !error && incidents.length > 0 && (
          <TableScrollContainer ariaLabel="Incidents data table">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E4E2DC] dark:border-[#292E3A] bg-[#F0EFEA]/60 dark:bg-[#171B25]/60 text-xs font-semibold text-[#4A5160] dark:text-[#D4DAE8]">
                  <th
                    onClick={() => handleSort('priority')}
                    className="cursor-pointer px-5 py-3 hover:text-[#20232B] dark:hover:text-[#F4F5F8] select-none"
                  >
                    <div className="flex items-center gap-1 font-mono">
                      <span>Priority</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('severity')}
                    className="cursor-pointer px-5 py-3 hover:text-[#20232B] dark:hover:text-[#F4F5F8] select-none"
                  >
                    <div className="flex items-center gap-1 font-mono">
                      <span>Severity</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th className="px-5 py-3 font-mono">Incident ID / Title</th>
                  <th className="px-5 py-3 font-mono">Linked Alerts</th>
                  <th className="px-5 py-3 font-mono">Affected Assets</th>
                  <th
                    onClick={() => handleSort('status')}
                    className="cursor-pointer px-5 py-3 hover:text-[#20232B] dark:hover:text-[#F4F5F8] select-none"
                  >
                    <div className="flex items-center gap-1 font-mono">
                      <span>Status</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th className="px-5 py-3 font-mono">Assignee</th>
                  <th
                    onClick={() => handleSort('created_at')}
                    className="cursor-pointer px-5 py-3 hover:text-[#20232B] dark:hover:text-[#F4F5F8] select-none"
                  >
                    <div className="flex items-center gap-1 font-mono">
                      <span>Declared</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th className="px-5 py-3 text-right font-mono">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E2DC] dark:divide-[#292E3A]">
                {incidents.map((inc) => {
                  const assigneeName =
                    typeof inc.assigned_to === 'object' && inc.assigned_to
                      ? inc.assigned_to.username
                      : inc.assigned_to || null;

                  const endpoints = inc.affected_endpoints || [];
                  const users = inc.affected_users || [];

                  return (
                    <motion.tr
                      key={inc.incident_id}
                      layout="position"
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      onClick={() => setSelectedIncidentId(inc.incident_id)}
                      className="cursor-pointer transition-colors hover:bg-[#F0EFEA]/80 dark:hover:bg-[#171B25]/70 group"
                    >
                      {/* Priority */}
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <IncidentPriorityBadge priority={inc.priority} />
                      </td>

                      {/* Severity */}
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <IncidentSeverityBadge severity={inc.severity} />
                      </td>

                      {/* ID & Title */}
                      <td className="px-5 py-3.5 max-w-sm">
                        <div className="font-medium text-[#20232B] dark:text-[#F4F5F8] group-hover:text-[#E52D20] dark:group-hover:text-[#F04444] transition-colors line-clamp-1">
                          {inc.title}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-xs text-[#646C7B] dark:text-[#A6AFBF] font-mono">
                          <span className="text-[#C92115] dark:text-[#F04444] font-medium">{inc.incident_id}</span>
                          <span>&bull;</span>
                          <span>{inc.classification}</span>
                        </div>
                      </td>

                      {/* Linked Alerts */}
                      <td className="px-5 py-3.5 whitespace-nowrap font-mono text-xs">
                        <span className="inline-flex items-center gap-1 rounded-sm bg-[#F0EFEA] dark:bg-[#171B25] px-2.5 py-0.5 text-[#20232B] dark:text-[#F4F5F8] border border-[#E4E2DC] dark:border-[#292E3A]">
                          <Layers className="h-3 w-3 text-[#E52D20] dark:text-[#F04444]" />
                          <span>{inc.alert_ids?.length ?? 0} alerts</span>
                        </span>
                      </td>

                      {/* Affected Assets */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-xs">
                        <div className="flex items-center gap-1.5 font-mono text-[#20232B] dark:text-[#F4F5F8] font-medium">
                          <Server className="h-3 w-3 text-[#646C7B] dark:text-[#A6AFBF]" />
                          <span>
                            {endpoints.length > 0 ? endpoints[0].hostname : 'None'}
                            {endpoints.length > 1 && ` (+${endpoints.length - 1})`}
                          </span>
                        </div>
                        {users.length > 0 && (
                          <div className="flex items-center gap-1.5 text-[#646C7B] dark:text-[#A6AFBF] font-mono mt-0.5">
                            <UserIcon className="h-3 w-3 text-[#646C7B] dark:text-[#A6AFBF]" />
                            <span>
                              {users[0]}
                              {users.length > 1 && ` (+${users.length - 1})`}
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <IncidentStatusBadge status={inc.status} />
                      </td>

                      {/* Assignee */}
                      <td className="px-5 py-3.5 whitespace-nowrap font-mono text-xs">
                        {assigneeName ? (
                          <span className="inline-flex items-center gap-1 rounded-sm bg-[#F0EFEA] dark:bg-[#171B25] px-2.5 py-0.5 text-[#20232B] dark:text-[#F4F5F8] border border-[#E4E2DC] dark:border-[#292E3A] font-medium">
                            <UserIcon className="h-3 w-3 text-[#E52D20] dark:text-[#F04444]" />
                            {assigneeName}
                          </span>
                        ) : (
                          <span className="text-[#646C7B] dark:text-[#A6AFBF] italic font-normal">Unassigned</span>
                        )}
                      </td>

                      {/* Declared timestamp */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-[#646C7B] dark:text-[#A6AFBF] font-mono text-xs">
                        <span className="font-medium text-[#20232B] dark:text-[#F4F5F8]" title={formatTimestamp(inc.created_at)}>
                          {formatTimestamp(inc.created_at)}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setForensicsIncidentId(inc.incident_id);
                            }}
                            className="h-7 px-2.5 rounded-lg border border-[var(--line)] bg-[var(--card-subtle)] hover:bg-[var(--card)] text-xs font-semibold text-foreground inline-flex items-center justify-center gap-1 whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                            title="Open Digital Forensics Workspace"
                          >
                            <Cpu className="h-3.5 w-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                            <span>Forensics</span>
                          </button>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedIncidentId(inc.incident_id);
                            }}
                            className="h-7 px-3 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-xs font-medium text-foreground inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                          >
                            <span>Details</span>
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
        {!isLoading && !error && totalIncidents > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[var(--line)] bg-[var(--card-subtle)]/40 px-5 py-3 text-xs text-muted-foreground">
            <div>
              Showing <span className="font-mono text-foreground font-medium tabular-nums">{(page - 1) * limit + 1}</span> to{' '}
              <span className="font-mono text-foreground font-medium tabular-nums">{Math.min(page * limit, totalIncidents)}</span> of{' '}
              <span className="font-mono text-foreground font-medium tabular-nums">{totalIncidents}</span> incidents
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="h-8 inline-flex items-center justify-center gap-1 px-3.5 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-xs font-medium text-foreground disabled:opacity-40 disabled:pointer-events-none transition-colors duration-150 cursor-pointer active:scale-[0.98] whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              >
                <ChevronLeft className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>Prev</span>
              </button>

              <span className="px-2 font-mono text-xs text-foreground font-medium tabular-nums">
                Page {page} of {totalPages}
              </span>

              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="h-8 inline-flex items-center justify-center gap-1 px-3.5 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-xs font-medium text-foreground disabled:opacity-40 disabled:pointer-events-none transition-colors duration-150 cursor-pointer active:scale-[0.98] whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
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
      </AnimatePresence>

      {/* Digital Forensics Workspace Modal */}
      <AnimatePresence>
        {forensicsIncidentId && (
          <InvestigationWorkspaceModal
            incidentId={forensicsIncidentId}
            onClose={() => setForensicsIncidentId(null)}
          />
        )}
      </AnimatePresence>

      {/* Declare Incident Modal */}
      <AnimatePresence>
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
      </AnimatePresence>
    </div>
  );
};
