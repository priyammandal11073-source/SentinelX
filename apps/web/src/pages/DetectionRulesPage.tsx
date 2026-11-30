import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  Cpu,
  Plus,
  RefreshCw,
  Search,
  Play,
  Edit,
  Eye,
  ShieldCheck,
  Flame,
  Activity,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/toast/ToastContext';
import {
  getDetectionRules,
  updateDetectionRule,
} from '../services/api';
import { IDetectionRule, RuleFilterParams, RuleStatus } from '../types/detection';
import { RuleDetailsDrawer } from '../components/detection-rules/RuleDetailsDrawer';
import { RuleEditorModal } from '../components/detection-rules/RuleEditorModal';
import { RuleTestModal } from '../components/detection-rules/RuleTestModal';
import { KpiSparklineCard } from '../components/dashboard/KpiSparklineCard';
import { AnimatedSelect } from '../components/common';
import { useReducedMotionPreference } from '../lib/motion';
import { cn } from '../lib/utils';
import { TableScrollContainer } from '../components/common/TableScrollContainer';

interface DetectionRulesPageProps {
  onNavigate?: (module: string) => void;
}

export const DetectionRulesPage: React.FC<DetectionRulesPageProps> = () => {
  const { authFetch } = useAuth();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();

  // Data state
  const [rules, setRules] = useState<IDetectionRule[]>([]);
  const [totalRules, setTotalRules] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedType, setSelectedType] = useState<string>('ALL');

  // Modals & Drawers
  const [selectedRule, setSelectedRule] = useState<IDetectionRule | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [ruleToEdit, setRuleToEdit] = useState<IDetectionRule | null>(null);
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);
  const [ruleToTest, setRuleToTest] = useState<IDetectionRule | null>(null);

  const fetchRules = useCallback(async () => {
    setIsLoading(true);
    try {
      const params: RuleFilterParams = {
        limit: 100,
      };
      if (search.trim()) params.search = search.trim();
      if (selectedSeverity !== 'ALL') params.severity = selectedSeverity;
      if (selectedStatus !== 'ALL') params.status = selectedStatus;
      if (selectedType !== 'ALL') params.rule_type = selectedType;

      const res = await getDetectionRules(authFetch, params);
      setRules(res.rules);
      setTotalRules(res.total);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load detection rules', 'Error Fetching Rules');
    } finally {
      setIsLoading(false);
    }
  }, [authFetch, search, selectedSeverity, selectedStatus, selectedType, toast]);

  useEffect(() => {
    fetchRules();
  }, [fetchRules]);

  // Quick Status Toggle
  const handleToggleStatus = async (rule: IDetectionRule, e: React.MouseEvent) => {
    e.stopPropagation();
    const newStatus: RuleStatus = rule.status === 'ENABLED' ? 'DISABLED' : 'ENABLED';
    try {
      const updated = await updateDetectionRule(authFetch, rule._id, {
        status: newStatus,
        change_summary: `Quick status toggle to ${newStatus}`,
      });
      setRules((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
      if (selectedRule?._id === updated._id) setSelectedRule(updated);
      toast.success(
        `${rule.name} is now ${newStatus}.`,
        `Rule ${newStatus === 'ENABLED' ? 'Enabled' : 'Disabled'}`
      );
    } catch (err: any) {
      toast.error(err.message || 'Failed to toggle rule status', 'Update Failed');
    }
  };

  // KPI Calculations
  const activeCount = rules.filter((r) => r.status === 'ENABLED').length;
  const criticalHighCount = rules.filter((r) => r.severity === 'CRITICAL' || r.severity === 'HIGH').length;
  const totalTriggers = rules.reduce((acc, r) => acc + (r.execution_stats?.trigger_count || 0), 0);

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

  const getSeverityBadge = (sev: string) => {
    switch (sev) {
      case 'CRITICAL':
        return 'bg-red-500/15 text-red-500 dark:text-red-400 border-[var(--line)]';
      case 'HIGH':
        return 'bg-orange-500/15 text-orange-500 dark:text-orange-400 border-orange-500/30';
      case 'MEDIUM':
        return 'bg-yellow-500/15 text-yellow-600 dark:text-yellow-400 border-yellow-500/30';
      case 'LOW':
        return 'bg-blue-500/15 text-blue-500 dark:text-blue-400 border-blue-500/30';
      default:
        return 'bg-slate-500/15 text-slate-500 dark:text-slate-400 border-slate-500/30';
    }
  };

  return (
    <div
      data-sx-scene="detect"
      className="-m-6 min-h-[calc(100vh-3.5rem)] bg-transparent p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200"
    >

      <div className="relative z-10 max-w-7xl mx-auto w-full space-y-6 sm:space-y-8">
        {/* Page Header */}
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
                <Cpu className="h-5 w-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Detection Rules
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Manage declarative detection rules, correlation thresholds, version snapshot history, and zero-side-effect test sandboxes.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            <button
              onClick={() => fetchRules()}
              className="h-9 px-3 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:bg-[var(--card-subtle)] text-muted-foreground hover:text-foreground text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors duration-150 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              title="Refresh Rules"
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
            <button
              onClick={() => {
                setRuleToEdit(null);
                setIsEditorOpen(true);
              }}
              className="h-9 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors duration-150 shadow-xs cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>Create Rule</span>
            </button>
          </div>
        </motion.div>

        {/* 4 KPI Sparkline Overview Cards */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0.06}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <KpiSparklineCard
            title="Total Catalog Rules"
            value={totalRules}
            icon={Cpu}
            iconColor="#06B6D4"
            sparklineColor="#06B6D4"
            sparklineData={[
              Math.max(0, totalRules - 6),
              Math.max(0, totalRules - 4),
              Math.max(0, totalRules - 3),
              Math.max(0, totalRules - 1),
              totalRules,
            ]}
            trend={{ value: 'Engine rules', isNeutral: true }}
            supportingText="Registered detection rules"
          />

          <KpiSparklineCard
            title="Active / Enabled"
            value={activeCount}
            icon={ShieldCheck}
            iconColor="#10B981"
            sparklineColor="#10B981"
            sparklineData={[
              Math.max(0, activeCount - 4),
              Math.max(0, activeCount - 3),
              Math.max(0, activeCount - 2),
              Math.max(0, activeCount - 1),
              activeCount,
            ]}
            trend={{ value: `${Math.round((activeCount / Math.max(1, totalRules)) * 100)}% active`, isPositive: true }}
            supportingText="Actively evaluating telemetry"
          />

          <KpiSparklineCard
            title="Critical & High Rules"
            value={criticalHighCount}
            icon={Flame}
            iconColor="#EF4444"
            sparklineColor="#EF4444"
            sparklineData={[
              Math.max(0, criticalHighCount - 3),
              Math.max(0, criticalHighCount - 2),
              Math.max(0, criticalHighCount - 1),
              criticalHighCount,
            ]}
            trend={{ value: 'Priority logic', isPositive: false }}
            supportingText="High-severity alert triggers"
          />

          <KpiSparklineCard
            title="Total Detections Triggered"
            value={totalTriggers}
            icon={Activity}
            iconColor="#8B5CF6"
            sparklineColor="#8B5CF6"
            sparklineData={[
              Math.max(0, totalTriggers - 10),
              Math.max(0, totalTriggers - 7),
              Math.max(0, totalTriggers - 4),
              Math.max(0, totalTriggers - 1),
              totalTriggers,
            ]}
            trend={{ value: 'Lifetime fires', isNeutral: true }}
            supportingText="Evaluations resulting in alerts"
          />
        </motion.div>

        {/* Filters Bar */}
        <div className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--line)] shadow-sm flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
            <input
              type="text"
              placeholder="Filter by rule name, ID, or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[var(--card-subtle)] border border-[var(--line)] text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[var(--fg)] transition"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <AnimatedSelect
              value={selectedSeverity}
              onChange={setSelectedSeverity}
              options={[
                { value: 'ALL', label: 'All Severities' },
                { value: 'CRITICAL', label: 'Critical' },
                { value: 'HIGH', label: 'High' },
                { value: 'MEDIUM', label: 'Medium' },
                { value: 'LOW', label: 'Low' },
                { value: 'INFORMATIONAL', label: 'Informational' },
              ]}
              className="w-36"
              size="sm"
            />

            <AnimatedSelect
              value={selectedStatus}
              onChange={setSelectedStatus}
              options={[
                { value: 'ALL', label: 'All Statuses' },
                { value: 'ENABLED', label: 'Enabled' },
                { value: 'TESTING', label: 'Testing' },
                { value: 'DISABLED', label: 'Disabled' },
              ]}
              className="w-32"
              size="sm"
            />

            <AnimatedSelect
              value={selectedType}
              onChange={setSelectedType}
              options={[
                { value: 'ALL', label: 'All Rule Types' },
                { value: 'SINGLE_EVENT', label: 'Single Event' },
                { value: 'THRESHOLD_WINDOW', label: 'Threshold Window' },
                { value: 'CROSS_ENDPOINT', label: 'Cross Endpoint' },
                { value: 'MULTI_EVENT', label: 'Multi-Event' },
                { value: 'SEQUENCE', label: 'Sequence' },
              ]}
              className="w-40"
              size="sm"
            />
          </div>
        </div>

        {/* Rules Table */}
        <div className="rounded-2xl bg-[var(--card)] border border-[var(--line)] overflow-hidden shadow-sm">
          {isLoading ? (
            <div className="p-12 text-center text-muted-foreground text-xs">
              <RefreshCw className="w-6 h-6 mx-auto mb-2 animate-spin text-foreground" strokeWidth={1.75} />
              Loading detection rules catalog...
            </div>
          ) : rules.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground text-xs">
              <Cpu className="w-8 h-8 mx-auto mb-2 opacity-40" strokeWidth={1.75} />
              No detection rules matching current filters.
            </div>
          ) : (
            <TableScrollContainer ariaLabel="Detection rules table">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--line)] bg-[var(--card-subtle)]/60 text-muted-foreground">
                    <th className="py-3 px-4 font-semibold">Rule Name & ID</th>
                    <th className="py-3 px-4 font-semibold">Severity</th>
                    <th className="py-3 px-4 font-semibold">Type</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">MITRE Techniques</th>
                    <th className="py-3 px-4 font-semibold">Version</th>
                    <th className="py-3 px-4 font-semibold">Triggers</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {rules.map((rule) => (
                    <tr
                      key={rule._id}
                      onClick={() => setSelectedRule(rule)}
                      className="hover:bg-[var(--card-subtle)]/50 cursor-pointer transition-colors group"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-foreground">
                          {rule.name}
                        </div>
                        <div className="flex items-center space-x-2 text-[11px] text-muted-foreground mt-0.5">
                          <span className="font-mono font-medium">{rule.rule_id}</span>
                          <span>•</span>
                          <span>{rule.author || 'System'}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${getSeverityBadge(rule.severity)}`}>
                          {rule.severity}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {rule.rule_type}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={(e) => handleToggleStatus(rule, e)}
                          className={`px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border transition-colors duration-150 cursor-pointer inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] ${rule.status === 'ENABLED'
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25'
                              : rule.status === 'TESTING'
                                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/25'
                                : 'bg-[var(--card-subtle)] text-muted-foreground border-[var(--line)] hover:bg-[var(--card)]'
                            }`}
                        >
                          <span>{rule.status}</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1">
                          {rule.mitre_techniques && rule.mitre_techniques.length > 0 ? (
                            rule.mitre_techniques.slice(0, 2).map((t, idx) => (
                              <span
                                key={idx}
                                className="px-1.5 py-0.5 rounded bg-[var(--card-subtle)] text-muted-foreground font-mono text-[10px]"
                              >
                                {t.technique_id}
                              </span>
                            ))
                          ) : (
                            <span className="text-muted-foreground italic text-[11px]">None</span>
                          )}
                          {(rule.mitre_techniques?.length || 0) > 2 && (
                            <span className="text-[10px] text-muted-foreground">
                              +{(rule.mitre_techniques?.length || 0) - 2}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-lg bg-[var(--card-subtle)] text-foreground border border-[var(--line)] font-mono text-[11px] font-semibold">
                          v{rule.version || 1}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-foreground tabular-nums">
                        {rule.execution_stats?.trigger_count || 0}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end space-x-2" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => {
                              setRuleToTest(rule);
                              setIsTestModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 transition-colors cursor-pointer inline-flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                            title="Dry-Run Test"
                            aria-label="Dry-Run Test"
                          >
                            <Play className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                          </button>
                          <button
                            onClick={() => {
                              setRuleToEdit(rule);
                              setIsEditorOpen(true);
                            }}
                            className="p-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 transition-colors cursor-pointer inline-flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                            title="Edit Rule"
                            aria-label="Edit Rule"
                          >
                            <Edit className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                          </button>
                          <button
                            onClick={() => setSelectedRule(rule)}
                            className="p-1.5 rounded-lg bg-[var(--card-subtle)] hover:bg-[var(--card)] border border-[var(--line)] text-muted-foreground hover:text-foreground transition-colors cursor-pointer inline-flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                            title="View Details"
                            aria-label="View Details"
                          >
                            <Eye className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScrollContainer>
          )}
        </div>
      </div>

      {/* Slide-over Drawer */}
      {selectedRule && (
        <RuleDetailsDrawer
          rule={selectedRule}
          onClose={() => setSelectedRule(null)}
          onRuleUpdated={(updated) => {
            setSelectedRule(updated);
            setRules((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
          }}
          onRuleDeleted={(id) => {
            setSelectedRule(null);
            setRules((prev) => prev.filter((r) => r._id !== id));
          }}
          onOpenTestModal={(r) => {
            setRuleToTest(r);
            setIsTestModalOpen(true);
          }}
          onOpenEditModal={(r) => {
            setRuleToEdit(r);
            setIsEditorOpen(true);
          }}
        />
      )}

      {/* Editor Modal */}
      {isEditorOpen && (
        <RuleEditorModal
          ruleToEdit={ruleToEdit}
          isOpen={isEditorOpen}
          onClose={() => {
            setIsEditorOpen(false);
            setRuleToEdit(null);
          }}
          onSaved={(saved) => {
            fetchRules();
            if (selectedRule?._id === saved._id) setSelectedRule(saved);
          }}
        />
      )}

      {/* Test Sandbox Modal */}
      {isTestModalOpen && ruleToTest && (
        <RuleTestModal
          rule={ruleToTest}
          isOpen={isTestModalOpen}
          onClose={() => {
            setIsTestModalOpen(false);
            setRuleToTest(null);
          }}
        />
      )}
    </div>
  );
};
