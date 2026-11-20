import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  Crosshair,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Eye,
  Bookmark,
  X,
  Save,
  Server,
  User,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/toast/ToastContext';
import { executeThreatHunt, createSavedHuntQuery } from '../services/api';
import {
  ISecurityEvent,
  IStructuredHuntQuery,
} from '../types/detection';
import { VisualQueryBuilder } from '../components/hunting/VisualQueryBuilder';
import { SavedQueriesDrawer } from '../components/hunting/SavedQueriesDrawer';
import { EventDetailsDrawer } from '../components/hunting/EventDetailsDrawer';
import { SocAmbientBackdrop } from '../components/dashboard/SocAmbientBackdrop';
import { KpiSparklineCard } from '../components/dashboard/KpiSparklineCard';
import { useReducedMotionPreference } from '../lib/motion';
import { cn } from '../lib/utils';
import { TableScrollContainer } from '../components/common/TableScrollContainer';

interface EventsPageProps {
  onNavigate?: (module: string) => void;
}

export const EventsPage: React.FC<EventsPageProps> = () => {
  const { authFetch } = useAuth();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();

  // Scroll tracking for ambient backdrop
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
        if (maxScroll > 0) progress = Math.min(1, Math.max(0, scrollTop / maxScroll));
      } else {
        const docElem = document.documentElement;
        yOffset = window.scrollY;
        const maxScroll = docElem.scrollHeight - window.innerHeight;
        if (maxScroll > 0) progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      }
      setScrollProgress(progress);
      setScrollY(yOffset);
    };

    scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => scrollContainer.removeEventListener('scroll', handleScroll);
  }, []);

  // Structured Query State
  const [query, setQuery] = useState<IStructuredHuntQuery>({
    group_operator: 'AND',
    conditions: [
      {
        field: 'process.name',
        operator: 'contains',
        value: '',
      },
    ],
    time_range: '24h',
  });

  // Query Execution State
  const [events, setEvents] = useState<ISecurityEvent[]>([]);
  const [totalEvents, setTotalEvents] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [limit] = useState(25);
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionTimeMs, setExecutionTimeMs] = useState<number | null>(null);

  // Drawers & Modals
  const [selectedEvent, setSelectedEvent] = useState<ISecurityEvent | null>(null);
  const [isSavedQueriesOpen, setIsSavedQueriesOpen] = useState(false);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);

  // Save Modal Form State
  const [saveQueryName, setSaveQueryName] = useState('');
  const [saveQueryDesc, setSaveQueryDesc] = useState('');
  const [saveQueryTags, setSaveQueryTags] = useState('threat-hunting, process-investigation');
  const [saveQueryShared, setSaveQueryShared] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const runHunt = useCallback(
    async (targetPage = 1) => {
      setIsExecuting(true);
      const startTime = performance.now();
      try {
        const res = await executeThreatHunt(authFetch, query, {
          page: targetPage,
          limit,
          sort_by: '@timestamp',
          sort_order: 'desc',
        });
        setEvents(res.events);
        setTotalEvents(res.total);
        setPage(res.page);
        setTotalPages(res.total_pages);
        setExecutionTimeMs(Math.round(performance.now() - startTime));
      } catch (err: any) {
        toast.error(err.message || 'Failed to query security events', 'Hunt Execution Failed');
      } finally {
        setIsExecuting(false);
      }
    },
    [authFetch, query, limit, toast]
  );

  useEffect(() => {
    runHunt(1);
  }, []);

  const handlePivotField = (field: string, value: string) => {
    const updatedConditions = [
      ...query.conditions.filter((c) => c.value !== ''),
      { field, operator: 'eq' as const, value },
    ];
    const newQuery: IStructuredHuntQuery = {
      ...query,
      conditions: updatedConditions,
    };
    setQuery(newQuery);
    setSelectedEvent(null);
    toast.info(`Added condition ${field} = "${value}". Rerunning hunt...`, 'Hunt Filter Refined');
  };

  const handleSaveQuerySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveQueryName.trim()) {
      toast.error('Query name is required.', 'Validation');
      return;
    }

    setIsSaving(true);
    try {
      await createSavedHuntQuery(authFetch, {
        name: saveQueryName.trim(),
        description: saveQueryDesc.trim(),
        query,
        is_shared: saveQueryShared,
        tags: saveQueryTags.split(',').map((t) => t.trim()).filter(Boolean),
      });
      toast.success(`Hunt query "${saveQueryName}" saved to library.`, 'Query Saved');
      setIsSaveModalOpen(false);
      setSaveQueryName('');
      setSaveQueryDesc('');
    } catch (err: any) {
      toast.error(err.message || 'Failed to save hunt query', 'Save Failed');
    } finally {
      setIsSaving(false);
    }
  };

  // Metrics
  const uniqueHosts = new Set(events.map((e) => e.host?.hostname).filter(Boolean)).size;
  const uniqueUsers = new Set(events.map((e) => e.user?.name).filter(Boolean)).size;

  // Scroll reveal animation variants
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

  return (
    <div className="-m-6 min-h-[calc(100vh-3.5rem)] bg-[#F7F6F2] dark:bg-[#08090D] p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200">
      {/* Real-time 3D Detection Core Ambient Backdrop */}
      <SocAmbientBackdrop scrollProgress={scrollProgress} scrollY={scrollY} />

      <div className="relative z-10 max-w-7xl mx-auto w-full space-y-6 sm:space-y-8">
        {/* Header */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10 text-primary">
                <Crosshair className="h-5 w-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Threat Hunting Workspace
              </h1>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
                Stage 14
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Construct structured multi-field hunt queries across normalized Common Event Schema (CES) endpoint telemetry.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            <motion.button
              whileHover={isReduced ? {} : { scale: 1.03, y: -1 }}
              whileTap={isReduced ? {} : { scale: 0.96, y: 1 }}
              onClick={() => runHunt(page)}
              className="group h-9 px-3 rounded-lg border border-border bg-card/80 hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
              title="Refresh results"
            >
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180",
                  isExecuting && "animate-spin"
                )}
              />
              <span className="hidden sm:inline">Refresh</span>
            </motion.button>
          </div>
        </motion.div>

        {/* Visual Query Builder */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0.06}
        >
          <VisualQueryBuilder
            query={query}
            onChange={setQuery}
            onExecute={() => runHunt(1)}
            onOpenSaveModal={() => setIsSaveModalOpen(true)}
            onOpenSavedQueries={() => setIsSavedQueriesOpen(true)}
            isExecuting={isExecuting}
          />
        </motion.div>

        {/* 4 Execution Summary KPI Sparkline Cards */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0.12}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <KpiSparklineCard
            title="Matched Security Events"
            value={totalEvents}
            icon={Crosshair}
            iconColor="#06B6D4"
            sparklineColor="#06B6D4"
            sparklineData={[
              Math.max(0, totalEvents - 12),
              Math.max(0, totalEvents - 8),
              Math.max(0, totalEvents - 5),
              Math.max(0, totalEvents - 2),
              totalEvents,
            ]}
            trend={{ value: 'CES Telemetry', isNeutral: true }}
            supportingText="Satisfying query criteria"
          />

          <KpiSparklineCard
            title="Affected Endpoints"
            value={uniqueHosts}
            icon={Server}
            iconColor="#10B981"
            sparklineColor="#10B981"
            sparklineData={[
              Math.max(0, uniqueHosts - 3),
              Math.max(0, uniqueHosts - 2),
              Math.max(0, uniqueHosts - 1),
              uniqueHosts,
            ]}
            trend={{ value: `${uniqueHosts} distinct`, isPositive: true }}
            supportingText="Unique hosts impacted"
          />

          <KpiSparklineCard
            title="Targeted User Accounts"
            value={uniqueUsers}
            icon={User}
            iconColor="#F59E0B"
            sparklineColor="#F59E0B"
            sparklineData={[
              Math.max(0, uniqueUsers - 2),
              Math.max(0, uniqueUsers - 1),
              uniqueUsers,
            ]}
            trend={{ value: 'Identities observed', isNeutral: true }}
            supportingText="Distinct account contexts"
          />

          <KpiSparklineCard
            title="Query Latency"
            value={executionTimeMs || 0}
            valueSuffix=" ms"
            icon={Zap}
            iconColor="#8B5CF6"
            sparklineColor="#8B5CF6"
            sparklineData={[
              Math.max(0, (executionTimeMs || 50) - 20),
              Math.max(0, (executionTimeMs || 50) - 10),
              executionTimeMs || 50,
            ]}
            trend={{ value: '< 100ms Target', isPositive: (executionTimeMs || 0) < 100 }}
            supportingText="Bounded MongoDB pipeline"
          />
        </motion.div>

        {/* Results Table */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0.18}
          className="rounded-2xl bg-card border border-border overflow-hidden shadow-sm backdrop-blur-md"
        >
          {isExecuting ? (
            <div className="p-12 text-center text-muted-foreground text-xs">
              <RefreshCw className="w-6 h-6 mx-auto mb-2 animate-spin text-primary" />
              Searching normalized event index...
            </div>
          ) : events.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground text-xs">
              <Crosshair className="w-8 h-8 mx-auto mb-2 opacity-40" />
              No security events matching this hunt query. Refine conditions or widen time window.
            </div>
          ) : (
            <>
              <TableScrollContainer ariaLabel="Security events table">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                      <th className="py-3 px-4 font-semibold">Timestamp</th>
                      <th className="py-3 px-4 font-semibold">Action / Code</th>
                      <th className="py-3 px-4 font-semibold">Endpoint</th>
                      <th className="py-3 px-4 font-semibold">User Account</th>
                      <th className="py-3 px-4 font-semibold">Process / Activity Details</th>
                      <th className="py-3 px-4 font-semibold text-right">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {events.map((ev, idx) => (
                      <motion.tr
                        key={ev._id || idx}
                        layout="position"
                        initial={{ opacity: 0, y: 3 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        onClick={() => setSelectedEvent(ev)}
                        className="hover:bg-[#E52D20]/[0.02] dark:hover:bg-white/[0.03] cursor-pointer transition-colors group"
                      >
                        <td className="py-3 px-4 font-mono text-[11px] text-muted-foreground">
                          {new Date(ev['@timestamp']).toLocaleString()}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 font-mono text-[11px] font-semibold">
                            {ev.event?.action || ev.event?.code || 'event'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-foreground font-mono group-hover:text-primary transition-colors">
                            {ev.host?.hostname || 'Unknown'}
                          </div>
                          <div className="text-[11px] text-muted-foreground font-mono">
                            {ev.host?.ip || ''}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-foreground font-mono font-medium">
                            {ev.user?.name || 'SYSTEM'}
                          </div>
                          <div className="text-[10px] text-muted-foreground font-mono">
                            {ev.user?.domain || 'LOCAL'}
                          </div>
                        </td>
                        <td className="py-3 px-4 max-w-md">
                          <div className="text-foreground font-mono text-xs truncate">
                            {ev.process?.command_line || ev.process?.name || ev.message || 'No process detail'}
                          </div>
                          {ev.process?.path && (
                            <div className="text-[10px] text-muted-foreground font-mono truncate">
                              {ev.process.path}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <motion.button
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.95 }}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedEvent(ev);
                            }}
                            className="p-1.5 rounded-lg bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground transition cursor-pointer"
                            title="Inspect CES JSON"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </motion.button>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </TableScrollContainer>

              {/* Pagination Footer */}
              <div className="p-4 border-t border-border bg-muted/20 flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  Showing page <strong className="text-foreground">{page}</strong> of <strong className="text-foreground">{totalPages}</strong> ({totalEvents} total)
                </span>
                <div className="flex items-center space-x-2">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => runHunt(Math.max(1, page - 1))}
                    disabled={page <= 1 || isExecuting}
                    className="p-1.5 rounded-lg border border-border bg-card hover:bg-muted text-foreground disabled:opacity-30 transition cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => runHunt(Math.min(totalPages, page + 1))}
                    disabled={page >= totalPages || isExecuting}
                    className="p-1.5 rounded-lg border border-border bg-card hover:bg-muted text-foreground disabled:opacity-30 transition cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </motion.button>
                </div>
              </div>
            </>
          )}
        </motion.div>
      </div>

      {/* Event Details Drawer */}
      {selectedEvent && (
        <EventDetailsDrawer
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onPivotField={handlePivotField}
        />
      )}

      {/* Saved Queries Drawer */}
      {isSavedQueriesOpen && (
        <SavedQueriesDrawer
          isOpen={isSavedQueriesOpen}
          onClose={() => setIsSavedQueriesOpen(false)}
          onSelectQuery={(savedQuery, name) => {
            setQuery(savedQuery);
            toast.info(`Loaded "${name}" into workspace. Running search...`, 'Hunt Query Loaded');
            setTimeout(() => runHunt(1), 50);
          }}
        />
      )}

      {/* Save Query Modal */}
      {isSaveModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-card border border-border rounded-2xl shadow-2xl p-6 space-y-4 text-foreground">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center space-x-2">
                <Bookmark className="w-5 h-5 text-amber-500" />
                <h3 className="text-base font-bold text-foreground">Save Threat Hunt Query</h3>
              </div>
              <button
                onClick={() => setIsSaveModalOpen(false)}
                className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveQuerySubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground mb-1">Query Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. LSASS Process Access Sequence"
                  value={saveQueryName}
                  onChange={(e) => setSaveQueryName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-muted/50 border border-border text-xs text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted-foreground mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Notes on the purpose or attacker technique hunted..."
                  value={saveQueryDesc}
                  onChange={(e) => setSaveQueryDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-muted/50 border border-border text-xs text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted-foreground mb-1">Tags (Comma-separated)</label>
                <input
                  type="text"
                  placeholder="process, credential-access, mimikatz"
                  value={saveQueryTags}
                  onChange={(e) => setSaveQueryTags(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-muted/50 border border-border text-xs text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="sharedQuery"
                  checked={saveQueryShared}
                  onChange={(e) => setSaveQueryShared(e.target.checked)}
                  className="rounded border-border text-primary focus:ring-0"
                />
                <label htmlFor="sharedQuery" className="text-xs text-foreground">
                  Share this query with other SOC analysts
                </label>
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsSaveModalOpen(false)}
                  className="px-3 py-1.5 rounded-xl border border-border bg-card text-foreground text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center space-x-1.5 px-4 py-1.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold transition disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Saving...' : 'Save Query'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
