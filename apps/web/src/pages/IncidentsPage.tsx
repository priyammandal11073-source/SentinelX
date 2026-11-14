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
  SlidersHorizontal,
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
import { useToast } from '../components/toast/ToastContext';
import { AnimatedSelect } from '../components/common/AnimatedSelect';
import { AnimatedCounter } from '../components/common';
import { useReducedMotionPreference } from '../lib/motion';
import { SocAmbientBackdrop } from '../components/dashboard/SocAmbientBackdrop';
import { cn } from '../lib/utils';

export const IncidentsPage: React.FC = () => {
  const { authFetch } = useAuth();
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
  const [mobileFilterOpen, setMobileFilterOpen] = useState<boolean>(false);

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
    <div className="m-0 md:-m-6 min-h-[calc(100vh-3.5rem)] bg-[#F7F6F2] dark:bg-[#08090D] p-3 sm:p-4 md:p-6 text-foreground relative flex flex-col space-y-4 sm:space-y-6 md:space-y-8 pb-24 md:pb-16 overflow-x-hidden transition-colors duration-200">
      <SocAmbientBackdrop scrollProgress={scrollProgress} scrollY={scrollY} />

      {/* Top Header */}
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
              DETECTION & TRIAGE // INCIDENTS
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
              {isConnected ? 'Real-time SOC sync' : 'Polling sync'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#20232B] dark:text-[#F4F5F8]">
            Incident Management <span className="text-[#646C7B] dark:text-[#A6AFBF] font-normal">&amp; Investigation.</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#4A5160] dark:text-[#D4DAE8] mt-1 font-mono">
            Declare, group, investigate, contain, and remediate multi-stage security incidents.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <motion.button
            whileHover={isReduced ? {} : { scale: 1.04, y: -1 }}
            whileTap={isReduced ? {} : { scale: 0.95, y: 1 }}
            onClick={async () => {
              await fetchIncidents();
              toast.info('Incidents queue refreshed');
            }}
            disabled={isLoading}
            className="group h-9 px-4 rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 backdrop-blur-md hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] text-xs font-medium text-[#20232B] dark:text-[#F4F5F8] transition-colors disabled:opacity-50 flex items-center gap-2 shadow-xs cursor-pointer"
            title="Refresh incidents"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-[#646C7B] dark:text-[#A6AFBF] transition-transform duration-500 group-hover:rotate-180', isLoading && 'animate-spin')} />
            <span className="transition-transform duration-150 group-hover:translate-x-0.5">Refresh</span>
          </motion.button>

          <motion.button
            whileHover={isReduced ? {} : { scale: 1.04, y: -1 }}
            whileTap={isReduced ? {} : { scale: 0.95, y: 1 }}
            onClick={() => setShowCreateModal(true)}
            className="group h-9 px-4 rounded-xl bg-[#E52D20] hover:bg-[#d4271a] dark:bg-[#F04444] dark:hover:bg-[#e03838] text-white text-xs font-medium shadow-md shadow-[#E52D20]/20 dark:shadow-[#F04444]/25 transition-colors flex items-center gap-2 cursor-pointer"
          >
            <PlusCircle className="h-4 w-4 transition-transform duration-200 group-hover:rotate-90 group-hover:scale-110" />
            <span className="transition-transform duration-150 group-hover:translate-x-0.5">Declare incident</span>
          </motion.button>
        </div>
      </motion.div>

      {/* Metrics Cards Grid with Staggered Entrance & Interactive Hover */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0.04}
        className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4"
      >
        {/* Metric 1: Total Incidents */}
        <motion.div
          variants={cardItemVariants}
          custom={0}
          whileHover={isReduced ? {} : { y: -3 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="soc-card relative p-5 flex flex-col justify-between overflow-hidden group select-none"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider font-mono">
              Total incidents
            </span>
            <div className="rounded-lg p-2 bg-[#F0EFEA] dark:bg-[#171B25] text-[#646C7B] dark:text-[#A6AFBF] border border-[#E4E2DC] dark:border-[#292E3A] group-hover:scale-105 transition-transform">
              <ShieldAlert className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="text-3xl font-bold font-mono tracking-tight text-[#20232B] dark:text-[#F4F5F8]">
              <AnimatedCounter value={totalIncidents} />
            </span>
            {/* Inline Micro Sparkline */}
            <div className="w-16 h-6 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
              <svg viewBox="0 0 64 24" className="w-full h-full overflow-visible">
                <motion.path
                  d="M 2,18 L 14,14 L 26,16 L 38,10 L 50,12 L 62,4"
                  fill="none"
                  stroke="#646C7B"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={isReduced ? { pathLength: 1 } : { pathLength: 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                />
              </svg>
            </div>
          </div>
          <p className="mt-1 text-[11px] text-[#646C7B] dark:text-[#A6AFBF] font-mono">
            All-time SOC incidents declared
          </p>
        </motion.div>

        {/* Metric 2: Active P1 / Critical */}
        <motion.div
          variants={cardItemVariants}
          custom={1}
          whileHover={isReduced ? {} : { y: -3 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="soc-card relative p-5 flex flex-col justify-between overflow-hidden group select-none hover:border-[#E52D20]/40 dark:hover:border-[#F04444]/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider font-mono">
              Critical &amp; P1 incidents
            </span>
            <div className="rounded-lg p-2 bg-red-500/10 text-[#E52D20] dark:text-[#F04444] border border-[#E52D20]/20 dark:border-[#F04444]/30 group-hover:scale-105 transition-transform">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="text-3xl font-bold font-mono tracking-tight text-[#E52D20] dark:text-[#FF4545]">
              <AnimatedCounter value={activeP1Count} />
            </span>
            {/* Inline Micro Sparkline */}
            <div className="w-16 h-6 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
              <svg viewBox="0 0 64 24" className="w-full h-full overflow-visible">
                <motion.path
                  d="M 2,20 L 14,16 L 26,18 L 38,8 L 50,14 L 62,2"
                  fill="none"
                  stroke="#FF4545"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={isReduced ? { pathLength: 1 } : { pathLength: 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
                />
              </svg>
            </div>
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#646C7B] dark:text-[#A6AFBF]">Mandatory SLA &lt; 15m</span>
            <span className="text-[#E52D20] dark:text-[#F04444] font-semibold">Active SLA</span>
          </div>
        </motion.div>

        {/* Metric 3: Active Forensics */}
        <motion.div
          variants={cardItemVariants}
          custom={2}
          whileHover={isReduced ? {} : { y: -3 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="soc-card relative p-5 flex flex-col justify-between overflow-hidden group select-none hover:border-amber-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider font-mono">
              Under investigation
            </span>
            <div className="rounded-lg p-2 bg-amber-500/10 text-amber-600 dark:text-[#F5B83D] border border-amber-500/20 group-hover:scale-105 transition-transform">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="text-3xl font-bold font-mono tracking-tight text-[#20232B] dark:text-[#F4F5F8]">
              <AnimatedCounter value={investigatingCount} />
            </span>
            {/* Inline Micro Sparkline */}
            <div className="w-16 h-6 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
              <svg viewBox="0 0 64 24" className="w-full h-full overflow-visible">
                <motion.path
                  d="M 2,16 L 14,12 L 26,14 L 38,6 L 50,10 L 62,4"
                  fill="none"
                  stroke="#F5B83D"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={isReduced ? { pathLength: 1 } : { pathLength: 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
                />
              </svg>
            </div>
          </div>
          <p className="mt-1 text-[11px] text-[#646C7B] dark:text-[#A6AFBF] font-mono">
            Active forensic analysis underway
          </p>
        </motion.div>

        {/* Metric 4: Contained */}
        <motion.div
          variants={cardItemVariants}
          custom={3}
          whileHover={isReduced ? {} : { y: -3 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="soc-card relative p-5 flex flex-col justify-between overflow-hidden group select-none hover:border-emerald-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider font-mono">
              Threats contained
            </span>
            <div className="rounded-lg p-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 group-hover:scale-105 transition-transform">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="text-3xl font-bold font-mono tracking-tight text-[#20232B] dark:text-[#F4F5F8]">
              <AnimatedCounter value={containedCount} />
            </span>
            {/* Inline Micro Sparkline */}
            <div className="w-16 h-6 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
              <svg viewBox="0 0 64 24" className="w-full h-full overflow-visible">
                <motion.path
                  d="M 2,12 L 14,8 L 26,10 L 38,14 L 50,6 L 62,2"
                  fill="none"
                  stroke="#27C58B"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={isReduced ? { pathLength: 1 } : { pathLength: 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
                />
              </svg>
            </div>
          </div>
          <p className="mt-1 text-[11px] text-[#646C7B] dark:text-[#A6AFBF] font-mono">
            Isolated endpoints awaiting remediation
          </p>
        </motion.div>
      </motion.div>

      {/* Mobile Filter Bar */}
      <div className="md:hidden space-y-3 relative z-20">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-[#646C7B] dark:text-[#A6AFBF] pointer-events-none" />
            <input
              type="text"
              placeholder="Search incidents..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/60 dark:bg-[#08090D]/50 pl-9 pr-8 text-xs text-[#20232B] dark:text-[#F4F5F8] placeholder:text-[#646C7B] dark:placeholder:text-[#A6AFBF] focus:outline-none focus:border-[#E52D20] dark:focus:border-[#F04444] font-mono"
            />
            {searchInput && (
              <button
                onClick={() => setSearchInput('')}
                className="absolute right-2.5 top-2.5 text-[#646C7B] dark:text-[#A6AFBF] p-1 cursor-pointer"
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
                : 'border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 text-[#20232B] dark:text-[#F4F5F8]'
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
                            : 'border-[#E4E2DC] dark:border-[#292E3A] bg-white/70 dark:bg-[#08090D]/70 text-[#4A5160] dark:text-[#A6AFBF]'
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
                  Priority
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(['ALL', 'P1', 'P2', 'P3', 'P4'] as const).map((prio) => {
                    const isSel = selectedPriority === prio;
                    return (
                      <button
                        key={prio}
                        onClick={() => {
                          setSelectedPriority(prio as any);
                          setPage(1);
                        }}
                        className={cn(
                          'h-8 px-3 rounded-lg text-xs font-mono font-medium border transition-colors cursor-pointer',
                          isSel
                            ? 'border-[#E52D20] dark:border-[#F04444] bg-[#E52D20] dark:bg-[#F04444] text-white font-semibold'
                            : 'border-[#E4E2DC] dark:border-[#292E3A] bg-white/70 dark:bg-[#08090D]/70 text-[#4A5160] dark:text-[#A6AFBF]'
                        )}
                      >
                        {prio === 'ALL' ? 'All' : prio}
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
                      { value: 'OPEN', label: 'Open' },
                      { value: 'INVESTIGATING', label: 'Investigating' },
                      { value: 'CONTAINED', label: 'Contained' },
                      { value: 'RESOLVED', label: 'Resolved' },
                      { value: 'CLOSED', label: 'Closed' },
                    ]}
                    aria-label="Filter incidents by status"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-mono text-[#4A5160] dark:text-[#A6AFBF] uppercase tracking-wider block mb-1 font-semibold">
                    Assignee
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
                      ...analysts.map((a) => ({ value: a._id, label: a.username })),
                    ]}
                    aria-label="Filter incidents by assignee"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#E4E2DC] dark:border-[#292E3A]">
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

      {/* Filter and Search Bar - Desktop */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0.08}
        className="hidden md:block soc-card relative z-20 p-5 space-y-4"
      >
        {/* Row 1: Search */}
        <div className="relative">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#646C7B] dark:text-[#A6AFBF] pointer-events-none" />
          <input
            type="text"
            placeholder="Search by incident ID, title, description, hostname, or user..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="h-9 w-full rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/60 dark:bg-[#08090D]/50 pl-10 pr-8 text-xs text-[#20232B] dark:text-[#F4F5F8] placeholder:text-[#646C7B] dark:placeholder:text-[#A6AFBF] focus:outline-none focus:border-[#E52D20] dark:focus:border-[#F04444] font-mono transition-colors"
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
            <div className="relative flex items-center p-1 rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/70 dark:bg-[#08090D]/70 select-none shadow-xs">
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
                      'relative z-10 rounded-lg px-3 py-1 text-[11px] font-mono font-medium transition-colors duration-150 select-none cursor-pointer',
                      isSelected
                        ? 'text-white font-semibold'
                        : 'text-[#4A5160] dark:text-[#A6AFBF] hover:text-[#20232B] dark:hover:text-[#F4F5F8]'
                    )}
                  >
                    {isSelected && (
                      <motion.div
                        layoutId="incidents-sev-indicator"
                        className="absolute inset-0 z-[-1] rounded-lg bg-[#E52D20] dark:bg-[#F04444] shadow-xs"
                        transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                      />
                    )}
                    {sev === 'ALL' ? 'All' : sev}
                  </motion.button>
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
                className="flex items-center gap-1 text-xs text-[#E52D20] dark:text-[#F04444] hover:underline font-mono font-medium"
              >
                <X className="h-3 w-3" />
                Reset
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
            <span className="font-mono font-medium text-[#E52D20] dark:text-[#F04444]">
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
              className="rounded-xl bg-[#E52D20] dark:bg-[#F04444] px-4 py-2 text-xs font-medium text-white hover:opacity-90 shadow-sm cursor-pointer"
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
                className="rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 px-4 py-2 text-xs text-[#20232B] dark:text-[#F4F5F8] hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] transition-colors cursor-pointer"
              >
                Clear all filters
              </motion.button>
            ) : (
              <motion.button
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => setShowCreateModal(true)}
                className="rounded-xl bg-[#E52D20] dark:bg-[#F04444] px-4 py-2 text-xs font-medium text-white hover:opacity-90 shadow-sm cursor-pointer"
              >
                Declare an incident
              </motion.button>
            )}
          </div>
        )}

        {/* Incidents Table Rows */}
        {!isLoading && !error && incidents.length > 0 && (
          <>
            <div className="hidden md:block overflow-x-auto">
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
                          <span className="text-[#E52D20] dark:text-[#F04444] font-medium">{inc.incident_id}</span>
                          <span>&bull;</span>
                          <span>{inc.classification}</span>
                        </div>
                      </td>

                      {/* Linked Alerts */}
                      <td className="px-5 py-3.5 whitespace-nowrap font-mono text-xs">
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#F0EFEA] dark:bg-[#171B25] px-2.5 py-0.5 text-[#20232B] dark:text-[#F4F5F8] border border-[#E4E2DC] dark:border-[#292E3A]">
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
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#F0EFEA] dark:bg-[#171B25] px-2.5 py-0.5 text-[#20232B] dark:text-[#F4F5F8] border border-[#E4E2DC] dark:border-[#292E3A] font-medium">
                            <UserIcon className="h-3 w-3 text-[#E52D20] dark:text-[#F04444]" />
                            {assigneeName}
                          </span>
                        ) : (
                          <span className="text-[#646C7B] dark:text-[#A6AFBF] italic font-normal">Unassigned</span>
                        )}
                      </td>

                      {/* Declared timestamp */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-[#646C7B] dark:text-[#A6AFBF] font-mono text-xs">
                        <span className="font-medium text-[#20232B] dark:text-[#F4F5F8]" title={new Date(inc.created_at).toLocaleString()}>
                          {new Date(inc.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <div className="text-[10px] text-[#646C7B] dark:text-[#A6AFBF]">
                          {new Date(inc.created_at).toLocaleDateString()}
                        </div>
                      </td>

                      {/* Action */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <motion.button
                          whileHover={isReduced ? {} : { scale: 1.04, x: 2 }}
                          whileTap={isReduced ? {} : { scale: 0.95 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedIncidentId(inc.incident_id);
                          }}
                          className="h-7 px-3 rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] text-xs font-medium text-[#20232B] dark:text-[#F4F5F8] transition-colors shadow-xs cursor-pointer"
                        >
                          Investigate
                        </motion.button>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Incident Cards List */}
          <div className="md:hidden divide-y divide-[#E4E2DC] dark:divide-[#292E3A]">
            {incidents.map((inc) => {
              const assigneeName =
                typeof inc.assigned_to === 'object' && inc.assigned_to
                  ? inc.assigned_to.username
                  : inc.assigned_to || null;
              const endpoints = inc.affected_endpoints || [];
              const users = inc.affected_users || [];

              return (
                <div
                  key={inc.incident_id}
                  onClick={() => setSelectedIncidentId(inc.incident_id)}
                  className="p-3.5 space-y-2.5 transition-colors cursor-pointer active:bg-black/[0.03] dark:active:bg-white/[0.03]"
                >
                  {/* Row 1: Badges & Timestamp */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <IncidentPriorityBadge priority={inc.priority} />
                      <IncidentSeverityBadge severity={inc.severity} />
                      <IncidentStatusBadge status={inc.status} />
                    </div>
                    <span className="text-[11px] font-mono text-[#646C7B] dark:text-[#A6AFBF] tabular-nums">
                      {new Date(inc.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  {/* Row 2: Incident ID & Title */}
                  <div>
                    <h4 className="text-sm font-semibold text-[#20232B] dark:text-[#F4F5F8] line-clamp-2">
                      {inc.title}
                    </h4>
                    <span className="text-[11px] font-mono text-muted-foreground">
                      {inc.incident_id} &bull; {inc.classification}
                    </span>
                  </div>

                  {/* Row 3: Affected Assets & Linked Alerts & Assignee */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4A5160] dark:text-[#A6AFBF] font-mono">
                    <span className="inline-flex items-center gap-1 text-[11px] rounded bg-[#F0EFEA] dark:bg-[#171B25] px-1.5 py-0.5 border border-[#E4E2DC] dark:border-[#292E3A] text-[#20232B] dark:text-[#F4F5F8]">
                      <Layers className="h-3 w-3 text-[#E52D20] dark:text-[#F04444]" />
                      {inc.alert_ids?.length ?? 0} alerts
                    </span>
                    <div className="flex items-center gap-1">
                      <Server className="h-3 w-3 text-[#646C7B] dark:text-[#A6AFBF]" />
                      <span>{endpoints.length > 0 ? endpoints[0].hostname : 'No host'}</span>
                    </div>
                    {users.length > 0 && (
                      <div className="flex items-center gap-1">
                        <UserIcon className="h-3 w-3 text-[#646C7B] dark:text-[#A6AFBF]" />
                        <span>{users[0]}</span>
                      </div>
                    )}
                    {assigneeName ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#E52D20] dark:text-[#F04444] font-medium">
                        <UserIcon className="h-2.5 w-2.5" />
                        {assigneeName}
                      </span>
                    ) : null}
                  </div>

                  {/* Row 4: Action Button */}
                  <div className="flex items-center justify-end gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                    <motion.button
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setSelectedIncidentId(inc.incident_id)}
                      className="min-h-[44px] px-4 rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] text-xs font-mono font-medium text-[#20232B] dark:text-[#F4F5F8] inline-flex items-center justify-center cursor-pointer shadow-xs"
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
        {!isLoading && !error && totalIncidents > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#E4E2DC] dark:border-[#292E3A] bg-[#F0EFEA]/40 dark:bg-[#171B25]/40 px-5 py-3 text-xs text-[#4A5160] dark:text-[#A6AFBF]">
            <div>
              Showing <span className="font-mono text-[#20232B] dark:text-[#F4F5F8] font-medium">{(page - 1) * limit + 1}</span> to{' '}
              <span className="font-mono text-[#20232B] dark:text-[#F4F5F8] font-medium">{Math.min(page * limit, totalIncidents)}</span> of{' '}
              <span className="font-mono text-[#20232B] dark:text-[#F4F5F8] font-medium">{totalIncidents}</span> incidents
            </div>

            <div className="flex items-center gap-2">
              <motion.button
                whileHover={page <= 1 ? {} : { scale: 1.04, x: -2 }}
                whileTap={page <= 1 ? {} : { scale: 0.95 }}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="group h-10 sm:h-8 flex items-center gap-1 px-3.5 rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] text-xs font-medium text-[#20232B] dark:text-[#F4F5F8] disabled:opacity-40 transition-colors shadow-xs cursor-pointer select-none"
              >
                <ChevronLeft className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5" />
                <span>Prev</span>
              </motion.button>

              <span className="px-2 font-mono text-xs text-[#20232B] dark:text-[#F4F5F8] font-medium">
                Page {page} of {totalPages}
              </span>

              <motion.button
                whileHover={page >= totalPages ? {} : { scale: 1.04, x: 2 }}
                whileTap={page >= totalPages ? {} : { scale: 0.95 }}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="group h-10 sm:h-8 flex items-center gap-1 px-3.5 rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/80 dark:bg-[#11141C]/80 hover:bg-[#F0EFEA] dark:hover:bg-[#171B25] text-xs font-medium text-[#20232B] dark:text-[#F4F5F8] disabled:opacity-40 transition-colors shadow-xs cursor-pointer select-none"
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
