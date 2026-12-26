import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SocTableSkeleton } from '../components/common/SocLoadingMotion';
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
} from '../components/icons';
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
import { AnimatedCounter, SocPageHeader } from '../components/common';
import { getAccessibleVariants, socSectionVariants, SPRINGS, useReducedMotionPreference } from '../lib/motion';
import { TableScrollContainer } from '../components/common/TableScrollContainer';
import { cn } from '../lib/utils';

export const IncidentsPage: React.FC = () => {
  const { authFetch } = useAuth();
  const { formatTimestamp } = usePlatformSettings();
  const { onIncidentNew, onIncidentStatus, onIncidentAssignment, onIncidentUpdated, isConnected } =
    useSocket();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();

  const sectionVariants = getAccessibleVariants(socSectionVariants, isReduced);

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
  const fetchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      fetchAbortRef.current?.abort();
    };
  }, []);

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
    fetchAbortRef.current?.abort();
    const controller = new AbortController();
    fetchAbortRef.current = controller;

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

      const res = await getIncidents(authFetch, params, controller.signal);
      if (controller.signal.aborted) return;
      setIncidents(res.incidents);
      setTotalIncidents(res.pagination.total);
      setTotalPages(res.pagination.total_pages);
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) return;
      setError(err.message || 'Failed to load security incidents');
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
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

      {/* Header */}
      <SocPageHeader
        eyebrow="Incident Response"
        title="Incident Management & Investigation"
        description="Declare, group, investigate, contain, and remediate multi-stage security incidents."
        withDivider
        statusBadge={
          <span
            className={cn(
              'whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg px-2.5 py-0.5 text-[11px] font-mono font-medium select-none',
              isConnected
                ? 'bg-[#171416]/10 dark:bg-[#FFF0DC]/12 text-[#171416] dark:text-[#FFF0DC]'
                : 'bg-[#790B13]/15 dark:bg-[#790B13]/45 text-[var(--red)]'
            )}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', isConnected ? 'bg-[#171416] dark:bg-[#FFF0DC]' : 'bg-[var(--red)]')} />
            <span>{isConnected ? 'Real-time SOC sync' : 'Polling sync'}</span>
          </span>
        }
        actions={
          <>
            <button
              type="button"
              onClick={async () => {
                await fetchIncidents();
                toast.info('Incidents queue refreshed');
              }}
              disabled={isLoading}
              className="h-9 px-3.5 rounded-lg glass-pill text-xs font-mono font-medium text-foreground inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              title="Refresh incidents"
            >
              <RefreshCw className={cn('h-3.5 w-3.5 text-muted-foreground shrink-0', isLoading && 'animate-spin')} strokeWidth={1.75} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="h-9 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold font-mono shadow-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
            >
              <PlusCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>Declare incident</span>
            </button>
          </>
        }
      />

      {/* Metrics Bar (Single coherent section) */}
      <motion.div
        initial={isReduced ? false : { opacity: 1, y: 6 }}
        animate="visible"
        variants={sectionVariants}
        custom={0.04}
        className="soc-card relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--line)] overflow-hidden"
      >
        <div className="p-4 sm:p-5 flex flex-col justify-between select-none">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground font-mono">
              <span className="h-1.5 w-1.5 rounded-full bg-[#790B13] ring-2 ring-[#FFF0DC] dark:ring-[rgba(121,11,19,0.40)]" aria-hidden="true" />
              Total incidents
            </span>
            <ShieldAlert className="h-[18px] w-[18px] text-[#790B13] dark:text-[#FFF0DC]/80" strokeWidth={1.75} />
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
            <span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground font-mono">
              <span className="h-1.5 w-1.5 rounded-full bg-[#790B13] ring-2 ring-[#FFF0DC] dark:ring-[rgba(121,11,19,0.45)]" aria-hidden="true" />
              Under investigation
            </span>
            <Clock className="h-[18px] w-[18px] text-[#790B13] dark:text-[#FFF0DC]/85" strokeWidth={1.75} />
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
            <CheckCircle2 className="h-[18px] w-[18px] text-[#171416] dark:text-[#FFF0DC]" strokeWidth={1.75} />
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
      </motion.div>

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
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#4A111A] dark:text-[#FFF0DC] pointer-events-none" />
          <input
            type="text"
            placeholder="Search by incident ID, title, description, hostname, or user..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="h-9 w-full rounded-lg glass-input pl-10 pr-8 text-xs text-[#171416] dark:text-[#FFF0DC] placeholder:text-[#4A111A] dark:placeholder:text-[#FFF0DC] font-mono"
          />
          {searchInput && (
            <button
              onClick={() => setSearchInput('')}
              className="absolute right-3 top-2.5 text-[#4A111A] dark:text-[#FFF0DC] hover:text-[#171416] dark:hover:text-[#FFF0DC]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Row 2: Severity, Priority, Status, Assignee Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#FFF0DC] dark:border-[#2B090E] text-xs">
          {/* Severity quick filters: Rounded Rectangular with Sliding Indicator */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium text-[#4A111A] dark:text-[#FFF0DC] font-mono mr-1">
              Severity:
            </span>
            <div
              role="tablist"
              aria-label="Filter incidents by severity"
              className="relative flex items-center p-1 rounded-xl border border-[var(--line)] bg-[var(--card-subtle)] select-none"
            >
              {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL'] as const).map((sev) => {
                const isSelected = selectedSeverity === sev;
                return (
                  <button
                    key={sev}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      setSelectedSeverity(sev);
                      setPage(1);
                    }}
                    className={cn(
                      'relative rounded-lg px-3 py-1 min-h-[28px] text-[11px] font-mono font-medium inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]',
                      isSelected
                        ? 'text-primary-foreground font-semibold'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId={isReduced ? undefined : 'incidents-severity-pill'}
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

          <div className="flex items-center gap-3 flex-wrap">
            {/* Priority Filter */}
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-[#4A111A] dark:text-[#FFF0DC] font-mono font-medium">Priority:</label>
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
              <label className="text-xs text-[#4A111A] dark:text-[#FFF0DC] font-mono font-medium">Status:</label>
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
              <label className="text-xs text-[#4A111A] dark:text-[#FFF0DC] font-mono font-medium">Assignee:</label>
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
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 text-xs text-[#790B13] dark:text-[#FFF0DC] hover:underline font-mono font-medium cursor-pointer whitespace-nowrap select-none leading-none active:scale-95 transition-all rounded px-2 py-1 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary"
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
        <div className="flex items-center justify-between border-b border-[#FFF0DC] dark:border-[#2B090E] bg-[#FFF0DC]/40 dark:bg-[#171416]/40 px-5 py-3 text-xs text-[#4A111A] dark:text-[#FFF0DC]">
          <div className="flex items-center gap-2">
            <span className="font-medium text-[#171416] dark:text-[#FFF0DC] font-mono">Total incidents:</span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[rgba(121,11,19,0.10)] dark:bg-[rgba(121,11,19,0.34)] font-mono font-semibold text-[#790B13] dark:text-[#FFF0DC] tabular-nums">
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
          <SocTableSkeleton rows={6} label="Loading incident telemetry…" />
        )}

        {/* Error */}
        {!isLoading && error && (
          <div className="p-12 text-center space-y-3">
            <AlertTriangle className="h-8 w-8 text-[#790B13] dark:text-[#FFF0DC] mx-auto" />
            <p className="text-sm font-semibold text-[#171416] dark:text-[#FFF0DC]">Error loading incidents</p>
            <p className="text-xs text-[#4A111A] dark:text-[#FFF0DC] font-mono max-w-md mx-auto">{error}</p>
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => fetchIncidents()}
              className="rounded-xl bg-[#790B13] dark:bg-[#790B13] px-4 py-2 text-xs font-medium text-[#FFF0DC] hover:opacity-90 shadow-sm cursor-pointer"
            >
              Retry
            </motion.button>
          </div>
        )}

        {/* Empty */}
        {!isLoading && !error && incidents.length === 0 && (
          <div className="p-16 text-center space-y-3">
            <CheckCircle2 className="h-8 w-8 text-[#171416] dark:text-[#FFF0DC] mx-auto" />
            <h3 className="text-sm font-semibold text-[#171416] dark:text-[#FFF0DC]">No incidents match criteria</h3>
            <p className="text-xs text-[#4A111A] dark:text-[#FFF0DC] max-w-md mx-auto font-mono">
              {hasActiveFilters
                ? 'No declared security incidents match your active filters. Try adjusting your parameters.'
                : 'All clear. No active security incidents are currently open in the SOC queue.'}
            </p>
            {hasActiveFilters ? (
              <motion.button
                whileTap={{ scale: 0.96 }}
                onClick={handleResetFilters}
                className="rounded-xl border border-[#FFF0DC] dark:border-[#2B090E] bg-[var(--card)] px-4 py-2 text-xs text-[#171416] dark:text-[#FFF0DC] hover:bg-[#FFF0DC] dark:hover:bg-[#171416] transition-colors cursor-pointer"
              >
                Clear all filters
              </motion.button>
            ) : (
              <motion.button
                whileTap={{ scale: 0.96 }}
                onClick={() => setShowCreateModal(true)}
                className="rounded-xl bg-[#790B13] dark:bg-[#790B13] px-4 py-2 text-xs font-medium text-[#FFF0DC] hover:opacity-90 shadow-sm cursor-pointer"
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
                <tr className="border-b border-[#FFF0DC] dark:border-[#2B090E] bg-[#FFF0DC]/60 dark:bg-[#171416]/60 text-xs font-semibold text-[#4A111A] dark:text-[#FFF0DC]">
                  <th
                    onClick={() => handleSort('priority')}
                    className="cursor-pointer px-5 py-3 hover:text-[#171416] dark:hover:text-[#FFF0DC] select-none"
                  >
                    <div className="flex items-center gap-1 font-mono">
                      <span>Priority</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('severity')}
                    className="cursor-pointer px-5 py-3 hover:text-[#171416] dark:hover:text-[#FFF0DC] select-none"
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
                    className="cursor-pointer px-5 py-3 hover:text-[#171416] dark:hover:text-[#FFF0DC] select-none"
                  >
                    <div className="flex items-center gap-1 font-mono">
                      <span>Status</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th className="px-5 py-3 font-mono">Assignee</th>
                  <th
                    onClick={() => handleSort('created_at')}
                    className="cursor-pointer px-5 py-3 hover:text-[#171416] dark:hover:text-[#FFF0DC] select-none"
                  >
                    <div className="flex items-center gap-1 font-mono">
                      <span>Declared</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th className="px-5 py-3 text-right font-mono">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FFF0DC] dark:divide-[#2B090E]">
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
                      tabIndex={0}
                      onClick={() => setSelectedIncidentId(inc.incident_id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedIncidentId(inc.incident_id);
                        }
                      }}
                      className="cursor-pointer transition-colors hover:bg-[#FFF0DC]/80 dark:hover:bg-[#171416]/70 group focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--fg)] focus-visible:outline-offset-[-2px]"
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
                        <div className="font-medium text-[#171416] dark:text-[#FFF0DC] group-hover:text-[#790B13] dark:group-hover:text-[#FFF0DC] transition-colors line-clamp-1">
                          {inc.title}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-xs text-[#4A111A] dark:text-[#FFF0DC]/75 font-mono">
                          <span className="text-[#790B13] dark:text-[#FFF0DC]/90 font-medium">{inc.incident_id}</span>
                          <span>&bull;</span>
                          <span>{inc.classification}</span>
                        </div>
                      </td>

                      {/* Linked Alerts */}
                      <td className="px-5 py-3.5 whitespace-nowrap font-mono text-xs">
                        <span className="inline-flex items-center gap-1 rounded-md bg-[rgba(74,17,26,0.06)] dark:bg-[rgba(121,11,19,0.26)] px-2.5 py-0.5 text-[#171416] dark:text-[#FFF0DC]">
                          <Layers className="h-3 w-3 text-[#790B13] dark:text-[#FFF0DC]/85" />
                          <span>{inc.alert_ids?.length ?? 0} alerts</span>
                        </span>
                      </td>

                      {/* Affected Assets */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-xs">
                        <div className="flex items-center gap-1.5 font-mono text-[#171416] dark:text-[#FFF0DC] font-medium">
                          <Server className="h-3 w-3 text-[#4A111A] dark:text-[#FFF0DC]" />
                          <span>
                            {endpoints.length > 0 ? endpoints[0].hostname : 'None'}
                            {endpoints.length > 1 && ` (+${endpoints.length - 1})`}
                          </span>
                        </div>
                        {users.length > 0 && (
                          <div className="flex items-center gap-1.5 text-[#4A111A] dark:text-[#FFF0DC] font-mono mt-0.5">
                            <UserIcon className="h-3 w-3 text-[#4A111A] dark:text-[#FFF0DC]" />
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
                          <span className="inline-flex items-center gap-1 rounded-sm bg-[#FFF0DC] dark:bg-[#171416] px-2.5 py-0.5 text-[#171416] dark:text-[#FFF0DC] border border-[#FFF0DC] dark:border-[#2B090E] font-medium">
                            <UserIcon className="h-3 w-3 text-[#790B13] dark:text-[#790B13]" />
                            {assigneeName}
                          </span>
                        ) : (
                          <span className="text-[#4A111A] dark:text-[#FFF0DC] italic font-normal">Unassigned</span>
                        )}
                      </td>

                      {/* Declared timestamp */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-[#4A111A] dark:text-[#FFF0DC] font-mono text-xs">
                        <span className="font-medium text-[#171416] dark:text-[#FFF0DC]" title={formatTimestamp(inc.created_at)}>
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
                    </tr>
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
