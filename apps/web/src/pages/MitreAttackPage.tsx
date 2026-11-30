import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/toast/ToastContext';
import { getMitreOverview } from '../services/api';
import { MitreCoverageOverview, MitreTechniqueOverview } from '../types/detection';
import { KpiSparklineCard } from '../components/dashboard/KpiSparklineCard';
import { useReducedMotionPreference, modalBackdropVariants, modalDialogVariants } from '../lib/motion';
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

  const filteredTechniques = (overview?.techniques || []).filter((tech) => {
    const matchesSearch =
      tech.id.toLowerCase().includes(search.toLowerCase()) ||
      tech.name.toLowerCase().includes(search.toLowerCase()) ||
      tech.tactic_name.toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;
    if (statusFilter === 'ALL') return true;
    return tech.coverage_status === statusFilter;
  });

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
    <div
      data-sx-scene="detect"
      className="-m-6 min-h-[calc(100vh-3.5rem)] bg-transparent p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200"
    >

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
                <Shield className="h-5 w-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                MITRE ATT&CK Matrix
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Bundled 100% offline enterprise matrix cross-referenced with local detection rules and live alerts.
            </p>
          </div>

          <button
            onClick={fetchOverview}
            className="h-9 px-3 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-muted-foreground hover:text-foreground text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors duration-150 self-start sm:self-auto cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
            title="Refresh Matrix"
          >
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5 shrink-0",
                isLoading && "animate-spin"
              )}
              strokeWidth={1.75}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </motion.div>

        {/* 4 Summary KPI Sparkline Cards */}
        {overview && (
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.05 }}
            variants={sectionVariants}
            custom={0.06}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            <KpiSparklineCard
              title="Matrix Coverage Rate"
              value={overview.coverage_percent}
              valueSuffix="%"
              icon={Shield}
              iconColor="#06B6D4"
              sparklineColor="#06B6D4"
              sparklineData={[
                Math.max(0, overview.coverage_percent - 10),
                Math.max(0, overview.coverage_percent - 6),
                Math.max(0, overview.coverage_percent - 3),
                overview.coverage_percent,
              ]}
              trend={{ value: `${overview.covered_techniques}/${overview.total_techniques} covered`, isPositive: overview.coverage_percent >= 50 }}
              supportingText="Covered by active rules"
            />

            <KpiSparklineCard
              title="Techniques Tracked"
              value={overview.total_techniques}
              icon={Layers}
              iconColor="#10B981"
              sparklineColor="#10B981"
              sparklineData={[
                overview.total_techniques - 2,
                overview.total_techniques - 1,
                overview.total_techniques,
              ]}
              trend={{ value: 'Across 12 tactics', isNeutral: true }}
              supportingText="Enterprise matrix scope"
            />

            <KpiSparklineCard
              title="Covered by Rules"
              value={overview.covered_techniques}
              icon={CheckCircle2}
              iconColor="#10B981"
              sparklineColor="#10B981"
              sparklineData={[
                Math.max(0, overview.covered_techniques - 4),
                Math.max(0, overview.covered_techniques - 2),
                overview.covered_techniques,
              ]}
              trend={{ value: 'Mapped detections', isPositive: true }}
              supportingText="Active correlation rules"
            />

            <KpiSparklineCard
              title="Active Threat Alerts"
              value={overview.active_alert_techniques}
              icon={AlertTriangle}
              iconColor="#EF4444"
              sparklineColor="#EF4444"
              sparklineData={[
                Math.max(0, overview.active_alert_techniques - 1),
                overview.active_alert_techniques,
              ]}
              trend={{ value: 'Live alert hits', isPositive: false }}
              supportingText="Techniques triggered"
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

          <div className="relative flex items-center p-1 rounded-xl border border-[var(--line)] bg-[var(--card-subtle)] select-none flex-wrap gap-1">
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
                  onClick={() => setStatusFilter(status)}
                  className={cn(
                    "relative rounded-lg px-3 py-1.5 text-xs font-mono font-medium inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]",
                    isSelected
                      ? status === 'ALERTS_ACTIVE'
                        ? "bg-[var(--red)] text-white font-semibold"
                        : status === 'COVERED'
                          ? "bg-emerald-600 text-white font-semibold"
                          : "bg-primary text-primary-foreground font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Matrix Grid */}
        <div>
          {isLoading ? (
            <div className="p-16 text-center text-muted-foreground text-xs">
              <RefreshCw className="w-6 h-6 mx-auto mb-2 animate-spin text-foreground" strokeWidth={1.75} />
              Compiling ATT&CK enterprise coverage matrix...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTechniques.map((tech) => (
                <div
                  key={tech.id}
                  onClick={() => setSelectedTechnique(tech)}
                  className={`p-5 rounded-2xl border transition-colors duration-150 cursor-pointer shadow-sm group ${tech.coverage_status === 'ALERTS_ACTIVE'
                      ? 'bg-[var(--card)] border-red-500/35 hover:bg-[var(--card-subtle)]/50'
                      : tech.coverage_status === 'COVERED'
                        ? 'bg-[var(--card)] border-[var(--line)] hover:bg-[var(--card-subtle)]/50'
                        : 'bg-[var(--card)]/80 border-[var(--line)] hover:bg-[var(--card-subtle)]/40'
                    }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center space-x-2">
                      <span className="font-mono text-xs px-2 py-0.5 rounded-lg bg-[var(--card-subtle)] text-foreground font-semibold border border-[var(--line)]">
                        {tech.id}
                      </span>
                      <span className="text-[11px] text-muted-foreground font-medium">
                        {tech.tactic_name}
                      </span>
                    </div>

                    {tech.coverage_status === 'ALERTS_ACTIVE' ? (
                      <span className="px-2 py-0.5 rounded-md font-mono bg-red-500/20 border border-[var(--line)] text-red-700 dark:text-red-400 text-[10px] font-bold flex items-center space-x-1 shadow-xs">
                        <AlertTriangle className="w-3 h-3" />
                        <span>{tech.alerts_count} Alerts</span>
                      </span>
                    ) : tech.coverage_status === 'COVERED' ? (
                      <span className="px-2 py-0.5 rounded-md font-mono bg-primary/10 border border-[var(--line)] text-primary text-[10px] font-bold flex items-center space-x-1 shadow-xs">
                        <CheckCircle className="w-3 h-3" />
                        <span>{tech.detection_rules.length} Rules</span>
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md font-mono bg-muted text-muted-foreground text-[10px] font-medium">
                        Uncovered
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-bold text-foreground mb-1.5 group-hover:text-primary transition-colors">{tech.name}</h3>
                  <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
                    {tech.description}
                  </p>

                  {tech.detection_rules.length > 0 && (
                    <div className="pt-2 border-t border-border/60 space-y-1">
                      <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
                        Associated Rules:
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {tech.detection_rules.map((rule, idx) => (
                          <span
                            key={idx}
                            className="px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono text-[10px]"
                          >
                            {rule.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Technique Inspection Modal */}
      <AnimatePresence>
        {selectedTechnique && (
          <motion.div
            key="technique-modal-backdrop"
            variants={modalBackdropVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="fixed inset-0 z-50 overflow-y-auto bg-black/70 flex items-center justify-center p-4"
            onClick={() => setSelectedTechnique(null)}
          >
            <motion.div
              key="technique-modal-dialog"
              variants={modalDialogVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-card border border-border rounded-2xl shadow-2xl p-6 space-y-5 text-foreground relative"
            >
              <div className="flex items-start justify-between border-b border-border pb-4">
                <div>
                  <div className="flex items-center space-x-2 mb-1.5">
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-primary/10 text-primary border border-[var(--line)] font-bold">
                      {selectedTechnique.id}
                    </span>
                    <span className="text-xs text-muted-foreground">{selectedTechnique.tactic_name}</span>
                  </div>
                  <h2 className="text-lg font-bold text-foreground">{selectedTechnique.name}</h2>
                </div>
                <motion.button
                  whileHover={isReduced ? {} : { scale: 1.05 }}
                  whileTap={isReduced ? {} : { scale: 0.94 }}
                  onClick={() => setSelectedTechnique(null)}
                  className="p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center text-muted-foreground hover:text-foreground rounded-lg transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  aria-label="Close modal"
                >
                  <X className="h-4 w-4" />
                </motion.button>
              </div>

              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                  Adversary Behavior Description
                </span>
                <p className="text-xs text-foreground/90 leading-relaxed bg-muted/40 p-3 rounded-xl border border-border">
                  {selectedTechnique.description}
                </p>
              </div>

              <div>
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-2">
                  Active SentinelX Detection Rules ({selectedTechnique.detection_rules.length})
                </span>
                {selectedTechnique.detection_rules.length > 0 ? (
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {selectedTechnique.detection_rules.map((rule, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-muted/40 border border-border flex items-center justify-between text-xs"
                      >
                        <span className="font-medium text-foreground">{rule.name}</span>
                        <span className="font-mono text-muted-foreground text-[11px]">{rule.rule_id}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic">
                    No active detection rules currently cover this technique. Consider creating a rule in the Detection Rules workspace.
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-[var(--line)] flex items-center justify-end space-x-3">
                {onNavigate && (
                  <>
                    <button
                      onClick={() => {
                        setSelectedTechnique(null);
                        onNavigate('events');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none px-3.5 py-2 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-foreground text-xs font-semibold transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                    >
                      <Crosshair className="w-3.5 h-3.5 text-muted-foreground shrink-0" strokeWidth={1.75} />
                      <span>Hunt in Events</span>
                    </button>
                    <button
                      onClick={() => {
                        setSelectedTechnique(null);
                        onNavigate('detection-rules');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none px-3.5 py-2 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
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
      </AnimatePresence>
    </div>
  );
};
