import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Shield,
  Search,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  Sliders,
  Crosshair,
  Layers,
  CheckCircle2,
  X,
} from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/toast/ToastContext';
import { getMitreOverview } from '../services/api';
import { MitreCoverageOverview, MitreTechniqueOverview } from '../types/detection';
import { KpiSparklineCard } from '../components/dashboard/KpiSparklineCard';
import { SocPageHeader } from '../components/common';
import { SocCardGridSkeleton } from '../components/common/SocLoadingMotion';
import { getAccessibleVariants, socSectionVariants, SPRINGS, useReducedMotionPreference, modalBackdropVariants, modalDialogVariants } from '../lib/motion';
import { cn } from '../lib/utils';

interface MitreAttackPageProps {
  onNavigate?: (module: string) => void;
}

export const MitreAttackPage: React.FC<MitreAttackPageProps> = ({ onNavigate }) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();

  const [overview, setOverview] = useState<MitreCoverageOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'COVERED' | 'ALERTS_ACTIVE' | 'UNCOVERED'>('ALL');
  const [selectedTechnique, setSelectedTechnique] = useState<MitreTechniqueOverview | null>(null);

  const fetchOverview = async () => {
    setIsLoading(true);
    try {
      const data = await getMitreOverview(authFetch);
      setOverview(data);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load offline ATT&CK matrix', 'MITRE ATT&CK Matrix Error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  useEffect(() => {
    if (!selectedTechnique) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedTechnique(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedTechnique]);

  const filteredTechniques = (overview?.techniques || []).filter((tech) => {
    const matchesSearch =
      tech.id.toLowerCase().includes(search.toLowerCase()) ||
      tech.name.toLowerCase().includes(search.toLowerCase()) ||
      tech.tactic_name.toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'COVERED') {
      return (
        tech.coverage_status === 'COVERED' ||
        tech.coverage_status === 'ALERTS_ACTIVE' ||
        tech.detection_rules.length > 0
      );
    }
    return tech.coverage_status === statusFilter;
  });

  const sectionVariants = getAccessibleVariants(socSectionVariants, isReduced);

  return (
    <div
      data-sx-scene="detect"
      className="-m-6 min-h-[calc(100vh-3.5rem)] bg-transparent p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200"
    >

      <div className="relative z-10 w-full space-y-6 sm:space-y-8">
        {/* Header */}
        <SocPageHeader
          eyebrow="Adversary Techniques"
          title="MITRE ATT&CK Matrix"
          description="Bundled 100% offline enterprise matrix cross-referenced with local detection rules and live alerts."
          withDivider
          actions={
            <button
              type="button"
              onClick={fetchOverview}
              className="h-9 px-3.5 rounded-lg glass-pill text-foreground text-xs font-mono font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              title="Refresh Matrix"
            >
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5 text-muted-foreground shrink-0",
                  isLoading && "animate-spin"
                )}
                strokeWidth={1.75}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          }
        />

        {/* 4 Summary KPI Sparkline Cards */}
        {overview && (
          <motion.div
            initial={isReduced ? false : { opacity: 1, y: 6 }}
            animate="visible"
            variants={sectionVariants}
            custom={0.06}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            <KpiSparklineCard
              title="Matrix Coverage Rate"
              value={overview.coverage_percent}
              valueSuffix="%"
              icon={Shield}
              iconColor="#2B090E"
              sparklineColor="#2B090E"
              sparklineData={[
                Math.max(0, overview.coverage_percent - 10),
                Math.max(0, overview.coverage_percent - 6),
                Math.max(0, overview.coverage_percent - 3),
                overview.coverage_percent,
              ]}
              trend={{ value: `${overview.covered_techniques}/${overview.total_techniques}`, isPositive: overview.coverage_percent >= 50 }}
              supportingText="Active rules"
            />

            <KpiSparklineCard
              title="Techniques Tracked"
              value={overview.total_techniques}
              icon={Layers}
              iconColor="#171416"
              sparklineColor="#171416"
              sparklineData={[
                overview.total_techniques - 2,
                overview.total_techniques - 1,
                overview.total_techniques,
              ]}
              trend={{ value: '12 tactics', isNeutral: true }}
              supportingText="Enterprise scope"
            />

            <KpiSparklineCard
              title="Covered by Rules"
              value={overview.covered_techniques}
              icon={CheckCircle2}
              iconColor="#171416"
              sparklineColor="#171416"
              sparklineData={[
                Math.max(0, overview.covered_techniques - 4),
                Math.max(0, overview.covered_techniques - 2),
                overview.covered_techniques,
              ]}
              trend={{ value: 'Mapped', isPositive: true }}
              supportingText="Correlation rules"
            />

            <KpiSparklineCard
              title="Active Threat Alerts"
              value={overview.active_alert_techniques}
              icon={AlertTriangle}
              iconColor="#790B13"
              sparklineColor="#790B13"
              sparklineData={[
                Math.max(0, overview.active_alert_techniques - 1),
                overview.active_alert_techniques,
              ]}
              trend={{ value: 'Live hits', isPositive: false }}
              supportingText="Triggered"
            />
          </motion.div>
        )}

        {/* Filters Bar */}
        <div className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--line)] shadow-sm flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
            <input
              type="text"
              placeholder="Search by technique ID (e.g. T1059), name, or tactic..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[var(--card-subtle)] border border-[var(--line)] text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[var(--fg)] transition"
            />
          </div>

          <div
            role="tablist"
            aria-label="Filter MITRE techniques by coverage status"
            className="relative flex items-center p-1 rounded-xl border border-[var(--line)] bg-[var(--card-subtle)] select-none flex-wrap gap-1"
          >
            {(['ALL', 'ALERTS_ACTIVE', 'COVERED', 'UNCOVERED'] as const).map((status) => {
              const isSelected = statusFilter === status;
              const label =
                status === 'ALL'
                  ? 'All'
                  : status === 'ALERTS_ACTIVE'
                    ? 'Active Alerts'
                    : status === 'COVERED'
                      ? 'Covered'
                      : 'Uncovered';

              return (
                <button
                  key={status}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setStatusFilter(status)}
                  className={cn(
                    "relative rounded-lg px-3 py-1.5 text-xs font-mono font-medium inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]",
                    isSelected
                      ? "text-primary-foreground font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {isSelected && (
                    <motion.span
                      layoutId={isReduced ? undefined : 'mitre-status-pill'}
                      transition={SPRINGS.tab}
                      className="absolute inset-0 rounded-lg bg-primary z-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Matrix Grid */}
        <div>
          {isLoading ? (
            <SocCardGridSkeleton cards={6} label="Compiling ATT&CK enterprise coverage matrix…" />
          ) : filteredTechniques.length === 0 ? (
            <div className="soc-card rounded-2xl border border-[var(--line)] p-10 text-center space-y-3">
              <Search className="w-8 h-8 text-muted-foreground/60 mx-auto" strokeWidth={1.5} />
              <h3 className="text-sm font-semibold text-foreground">No matching MITRE techniques</h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                No techniques matched your current search or coverage filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('ALL');
                }}
                className="h-8 px-3.5 rounded-lg border border-[var(--line)] bg-[var(--card-subtle)] hover:bg-[var(--card-elevated)] text-xs font-mono font-medium text-foreground transition-colors cursor-pointer"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
              {filteredTechniques.map((tech) => {
                const isAlertActive = tech.coverage_status === 'ALERTS_ACTIVE';
                const isCovered = tech.coverage_status === 'COVERED';
                const primaryRule = tech.detection_rules[0];
                const extraRulesCount = Math.max(0, tech.detection_rules.length - 1);

                return (
                  <button
                    type="button"
                    key={tech.id}
                    onClick={() => setSelectedTechnique(tech)}
                    className={cn(
                      'soc-card relative w-full h-[204px] flex flex-col justify-between text-left !p-5 overflow-hidden cursor-pointer group',
                      'transition-[background-color,border-color,box-shadow] duration-150 hover:bg-[var(--card-elevated)]',
                      'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13] dark:focus-visible:ring-[#FFF0DC]',
                      isAlertActive && 'border-[#790B13]/35 dark:border-[#790B13]/60'
                    )}
                  >
                    {/* Signature Top Architectural Accent Rail (Burgundy in Light, Warm Ivory in Dark) */}
                    <span
                      aria-hidden="true"
                      className={cn(
                        'pointer-events-none absolute top-0 left-4 right-10 h-[1.5px] rounded-full bg-gradient-to-r to-transparent',
                        isAlertActive
                          ? 'from-[#790B13] via-[rgba(121,11,19,0.45)] dark:from-[#FFF0DC] dark:via-[#FFF0DC]/45'
                          : isCovered
                            ? 'from-[#790B13]/60 via-[rgba(121,11,19,0.20)] dark:from-[#FFF0DC]/60 dark:via-[#FFF0DC]/20'
                            : 'from-[#4A111A]/20 dark:from-[#FFF0DC]/20'
                      )}
                    />

                    {/* Zone 1: ID + Tactic + Status Pill */}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[11px] px-2 py-0.5 rounded-[6px] bg-[#4A111A]/[0.06] dark:bg-[#FFF0DC]/[0.08] text-foreground font-semibold border border-[var(--line)] shrink-0 tabular-nums">
                            {tech.id}
                          </span>
                          <span className="text-[11px] text-muted-foreground font-medium truncate">
                            {tech.tactic_name}
                          </span>
                        </div>

                        {isAlertActive ? (
                          <span className="px-2 py-0.5 rounded-[6px] font-mono bg-[#790B13] text-[#FFF0DC] text-[10px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 tabular-nums">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>{tech.alerts_count} {tech.alerts_count === 1 ? 'Alert' : 'Alerts'}</span>
                          </span>
                        ) : isCovered ? (
                          <span className="px-2 py-0.5 rounded-[6px] font-mono bg-[#790B13]/12 dark:bg-[#FFF0DC]/12 border border-[var(--line)] text-[#790B13] dark:text-[#FFF0DC] text-[10px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 tabular-nums">
                            <CheckCircle className="w-3 h-3 shrink-0" />
                            <span>{tech.detection_rules.length} {tech.detection_rules.length === 1 ? 'Rule' : 'Rules'}</span>
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-[6px] font-mono bg-[#4A111A]/[0.06] dark:bg-[#FFF0DC]/[0.06] border border-[var(--line)] text-muted-foreground text-[10px] font-medium whitespace-nowrap shrink-0">
                            Uncovered
                          </span>
                        )}
                      </div>

                      {/* Zone 2: Title & 2-Line Description */}
                      <h3 className="text-[14px] font-semibold tracking-tight text-foreground mb-1.5 line-clamp-1 group-hover:text-[#790B13] dark:group-hover:text-[#FFF0DC] transition-colors">
                        {tech.name}
                      </h3>
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                        {tech.description}
                      </p>
                    </div>

                    {/* Zone 3: Fixed-Baseline Footer (identical on every card) */}
                    <div className="mt-auto pt-3 border-t border-[var(--line)] flex items-center justify-between gap-2 min-h-[34px]">
                      {primaryRule ? (
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          <span
                            className="px-2 py-0.5 rounded-[6px] bg-[#4A111A]/[0.06] dark:bg-[#FFF0DC]/[0.07] text-foreground/85 font-mono text-[10px] truncate max-w-full"
                            title={primaryRule.name}
                          >
                            {primaryRule.name}
                          </span>
                          {extraRulesCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-[6px] bg-[#4A111A]/[0.08] dark:bg-[#FFF0DC]/[0.10] text-muted-foreground font-mono text-[10px] font-semibold shrink-0 tabular-nums">
                              +{extraRulesCount}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] font-mono text-muted-foreground/75 truncate">
                          No detection rules mapped
                        </span>
                      )}
                      <span className="text-[10.5px] font-mono font-medium text-[#790B13] dark:text-[#FFF0DC]/80 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        Inspect
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Technique Inspection Modal (Portaled to document.body above sidebar & sticky header) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {selectedTechnique && (
              <motion.div
                key="technique-modal-backdrop"
                variants={modalBackdropVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="fixed inset-0 z-[120] overflow-y-auto bg-[#0B090A]/70 flex items-center justify-center p-4"
                onClick={() => setSelectedTechnique(null)}
              >
                <motion.div
                  key="technique-modal-dialog"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="mitre-technique-modal-title"
                  variants={modalDialogVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#FFF0DC] dark:bg-[#171416] border border-[#4A111A]/15 dark:border-[#FFF0DC]/12 rounded-2xl shadow-2xl p-6 space-y-5 text-[#171416] dark:text-[#FFF0DC] relative"
                >
                  <div className="flex items-start justify-between border-b border-[#4A111A]/12 dark:border-[#FFF0DC]/10 pb-4">
                    <div>
                      <div className="flex items-center space-x-2 mb-1.5">
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#790B13]/12 dark:bg-[#FFF0DC]/12 text-[#790B13] dark:text-[#FFF0DC] border border-[#790B13]/20 dark:border-[#FFF0DC]/15 font-bold">
                          {selectedTechnique.id}
                        </span>
                        <span className="text-xs text-[#4A111A]/75 dark:text-[#FFF0DC]/65">{selectedTechnique.tactic_name}</span>
                      </div>
                      <h2 id="mitre-technique-modal-title" className="text-lg font-bold text-[#0B090A] dark:text-[#FFF0DC]">
                        {selectedTechnique.name}
                      </h2>
                    </div>
                <motion.button
                  whileHover={isReduced ? {} : { scale: 1.05 }}
                  whileTap={isReduced ? {} : { scale: 0.94 }}
                  onClick={() => setSelectedTechnique(null)}
                  className="p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center text-[#4A111A]/70 hover:text-[#0B090A] hover:bg-[#4A111A]/[0.08] dark:text-[#FFF0DC]/65 dark:hover:text-[#FFF0DC] dark:hover:bg-[#FFF0DC]/[0.08] rounded-lg transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  aria-label="Close modal"
                >
                  <X className="h-4 w-4" />
                </motion.button>
              </div>

              <div>
                <span className="text-xs font-semibold text-[#4A111A]/75 dark:text-[#FFF0DC]/65 uppercase tracking-wider block mb-1.5">
                  Adversary Behavior Description
                </span>
                <p className="text-xs text-[#171416] dark:text-[#FFF0DC]/90 leading-relaxed bg-[#4A111A]/[0.05] dark:bg-[#0B090A]/65 p-3.5 rounded-xl border border-[#4A111A]/10 dark:border-[#FFF0DC]/10">
                  {selectedTechnique.description}
                </p>
              </div>

              <div>
                <span className="text-xs font-semibold text-[#4A111A]/75 dark:text-[#FFF0DC]/65 uppercase tracking-wider block mb-2">
                  Active SentinelX Detection Rules ({selectedTechnique.detection_rules.length})
                </span>
                {selectedTechnique.detection_rules.length > 0 ? (
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {selectedTechnique.detection_rules.map((rule, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-[#4A111A]/[0.05] dark:bg-[#0B090A]/65 border border-[#4A111A]/10 dark:border-[#FFF0DC]/10 flex items-center justify-between text-xs"
                      >
                        <span className="font-medium text-[#0B090A] dark:text-[#FFF0DC]">{rule.name}</span>
                        <span className="font-mono text-[#4A111A]/75 dark:text-[#FFF0DC]/65 text-[11px]">{rule.rule_id}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#4A111A]/75 dark:text-[#FFF0DC]/65 italic">
                    No active detection rules currently cover this technique. Consider creating a rule in the Detection Rules workspace.
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-[#4A111A]/12 dark:border-[#FFF0DC]/10 flex items-center justify-end space-x-3">
                {onNavigate && (
                  <>
                    <button
                      onClick={() => {
                        setSelectedTechnique(null);
                        onNavigate('events');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none px-3.5 py-2 rounded-lg border border-[#4A111A]/20 dark:border-[#FFF0DC]/18 bg-[#FFF0DC] dark:bg-[#0B090A] hover:bg-[#4A111A]/[0.06] dark:hover:bg-[#FFF0DC]/[0.08] text-[#171416] dark:text-[#FFF0DC] text-xs font-semibold transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                    >
                      <Crosshair className="w-3.5 h-3.5 opacity-75 shrink-0" strokeWidth={1.75} />
                      <span>Hunt in Events</span>
                    </button>
                    <button
                      onClick={() => {
                        setSelectedTechnique(null);
                        onNavigate('detection-rules');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none px-3.5 py-2 rounded-lg bg-[#790B13] hover:bg-[#5E080E] text-[#FFF0DC] dark:bg-[#FFF0DC] dark:hover:bg-[#FFF0DC]/90 dark:text-[#0B090A] text-xs font-bold transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                    >
                      <Sliders className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                      <span>View Detection Rules</span>
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
