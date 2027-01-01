import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'motion/react';
import { SocTableSkeleton } from '../components/common/SocLoadingMotion';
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
  Loader2,
} from '../components/icons';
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
import { AnimatedSelect, SocPageHeader } from '../components/common';
import { getAccessibleVariants, socSectionVariants, useReducedMotionPreference } from '../lib/motion';
import { cn } from '../lib/utils';
import { TableScrollContainer } from '../components/common/TableScrollContainer';

interface DetectionRulesPageProps {
  onNavigate?: (module: string) => void;
}

export const DetectionRulesPage: React.FC<DetectionRulesPageProps> = () => {
  const { authFetch, user } = useAuth();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();
  const canManageRules = user?.role === 'ADMIN' || user?.role === 'SOC_MANAGER';

  // Data state
  const [rules, setRules] = useState<IDetectionRule[]>([]);
  const [totalRules, setTotalRules] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedType, setSelectedType] = useState<string>('ALL');

  // Modals & Drawers
  const [selectedRule, setSelectedRule] = useState<IDetectionRule | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [ruleToEdit, setRuleToEdit] = useState<IDetectionRule | null>(null);
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);
  const [ruleToTest, setRuleToTest] = useState<IDetectionRule | null>(null);
  const [togglingRuleId, setTogglingRuleId] = useState<string | null>(null);

  const fetchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    return () => {
      fetchAbortRef.current?.abort();
    };
  }, []);

  const fetchRules = useCallback(async () => {
    fetchAbortRef.current?.abort();
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    setIsLoading(true);
    try {
      const params: RuleFilterParams = {
        limit: 100,
      };
      if (debouncedSearch) params.search = debouncedSearch;
      if (selectedSeverity !== 'ALL') params.severity = selectedSeverity;
      if (selectedStatus !== 'ALL') params.status = selectedStatus;
      if (selectedType !== 'ALL') params.rule_type = selectedType;

      const res = await getDetectionRules(authFetch, params, controller.signal);
      if (controller.signal.aborted) return;
      setRules(res.rules);
      setTotalRules(res.total);
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) return;
      toast.error(err.message || 'Failed to load detection rules', 'Error Fetching Rules');
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, [authFetch, debouncedSearch, selectedSeverity, selectedStatus, selectedType, toast]);

  useEffect(() => {
    fetchRules();
  }, [fetchRules]);

  // Quick Status Toggle (guarded against rapid repeated clicks while pending)
  const handleToggleStatus = async (rule: IDetectionRule, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canManageRules || togglingRuleId === rule._id) return;
    const newStatus: RuleStatus = rule.status === 'ENABLED' ? 'DISABLED' : 'ENABLED';
    setTogglingRuleId(rule._id);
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
    } finally {
      setTogglingRuleId((prev) => (prev === rule._id ? null : prev));
    }
  };

  // KPI Calculations
  const activeCount = rules.filter((r) => r.status === 'ENABLED').length;
  const criticalHighCount = rules.filter((r) => r.severity === 'CRITICAL' || r.severity === 'HIGH').length;
  const totalTriggers = rules.reduce((acc, r) => acc + (r.execution_stats?.trigger_count || 0), 0);

  const sectionVariants = getAccessibleVariants(socSectionVariants, isReduced);

  const getSeverityBadge = (sev: string) => {
    switch (sev) {
      case 'CRITICAL':
        return 'bg-[#790B13]/15 dark:bg-[#F2455A]/20 text-[#790B13] dark:text-[#FF8A98] border-[#790B13]/30 dark:border-[#F2455A]/35';
      case 'HIGH':
        return 'bg-orange-700/12 dark:bg-orange-500/18 text-orange-800 dark:text-orange-300 border-orange-700/25 dark:border-orange-400/30';
      case 'MEDIUM':
        return 'bg-amber-700/12 dark:bg-[#F5B73B]/18 text-amber-800 dark:text-[#F5B73B] border-amber-700/25 dark:border-[#F5B73B]/30';
      case 'LOW':
        return 'bg-sky-700/12 dark:bg-sky-500/18 text-sky-800 dark:text-sky-300 border-sky-700/25 dark:border-sky-400/30';
      default:
        return 'bg-slate-700/10 dark:bg-slate-400/15 text-slate-700 dark:text-slate-300 border-slate-700/20 dark:border-slate-400/25';
    }
  };

  return (
    <div
      data-sx-scene="detect"
      className="-m-6 min-h-[calc(100vh-3.5rem)] bg-transparent p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200"
    >

      <div className="relative z-10 w-full space-y-6 sm:space-y-8">
        {/* Page Header */}
        <SocPageHeader
          eyebrow="Detection Engineering"
          title="Detection Rules"
          description="Manage declarative detection rules, correlation thresholds, version snapshot history, and zero-side-effect test sandboxes."
          withDivider
          actions={
            <>
              <button
                type="button"
                onClick={() => fetchRules()}
                className="sx-btn-secondary glass-pill"
                title="Refresh Rules"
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
              {canManageRules && (
                <button
                  type="button"
                  onClick={() => {
                    setRuleToEdit(null);
                    setIsEditorOpen(true);
                  }}
                  className="sx-btn-primary"
                >
                  <Plus className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span>Create Rule</span>
                </button>
              )}
            </>
          }
        />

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
            iconColor="var(--sx-blue)"
            sparklineColor="var(--sx-blue)"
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
            iconColor="var(--sx-green)"
            sparklineColor="var(--sx-green)"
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
            iconColor="var(--sx-red-text)"
            sparklineColor="var(--sx-red-text)"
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
            iconColor="var(--sx-amber)"
            sparklineColor="var(--sx-amber)"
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
            <SocTableSkeleton rows={6} label="Loading detection rules catalog…" />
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
                          disabled={!canManageRules || togglingRuleId === rule._id}
                          aria-busy={togglingRuleId === rule._id || undefined}
                          onClick={(e) => handleToggleStatus(rule, e)}
                          className={`px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border transition-colors duration-150 inline-flex items-center justify-center gap-1 whitespace-nowrap select-none leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] ${canManageRules && togglingRuleId !== rule._id ? 'cursor-pointer active:scale-[0.98]' : 'cursor-default opacity-80'} ${rule.status === 'ENABLED'
                              ? 'bg-[#171416]/10 dark:bg-[#FFF0DC]/12 text-[#171416] dark:text-[#FFF0DC] border-transparent hover:bg-[#171416] dark:bg-[#FFF0DC]/25'
                              : rule.status === 'TESTING'
                                ? 'bg-[#4A111A]/15 dark:bg-[#4A111A]/55 text-[#4A111A] dark:text-[#FFF0DC]/90 border-transparent hover:bg-[#4A111A]/25'
                                : 'bg-[var(--card-subtle)] text-muted-foreground border-[var(--line)] hover:bg-[var(--card)]'
                            }`}
                        >
                          {togglingRuleId === rule._id && (
                            <Loader2 className="h-3 w-3 animate-spin shrink-0" />
                          )}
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
                            className="p-1.5 rounded-lg bg-[#171416]/10 dark:bg-[#FFF0DC]/12 hover:bg-[#171416]/10 dark:bg-[#FFF0DC]/12 text-[#171416] dark:text-[#FFF0DC] transition-colors cursor-pointer inline-flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25"
                            title="Dry-Run Test"
                            aria-label="Dry-Run Test"
                          >
                            <Play className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                          </button>
                          {canManageRules && (
                            <button
                              onClick={() => {
                                setRuleToEdit(rule);
                                setIsEditorOpen(true);
                              }}
                              className="p-1.5 rounded-lg bg-[#2B090E]/10 dark:bg-[#2B090E]/80 hover:bg-[#2B090E]/10 dark:bg-[#2B090E]/80 text-[#4A111A] dark:text-[#FFF0DC]/85 transition-colors cursor-pointer inline-flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25"
                              title="Edit Rule"
                              aria-label="Edit Rule"
                            >
                              <Edit className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                            </button>
                          )}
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
      <RuleDetailsDrawer
        rule={selectedRule}
        canManage={canManageRules}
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

      {/* Editor Modal */}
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

      {/* Test Sandbox Modal */}
      <RuleTestModal
        rule={ruleToTest}
        isOpen={isTestModalOpen}
        onClose={() => {
          setIsTestModalOpen(false);
          setRuleToTest(null);
        }}
      />
    </div>
  );
};
