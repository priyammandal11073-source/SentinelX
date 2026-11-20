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
import { SocAmbientBackdrop } from '../components/dashboard/SocAmbientBackdrop';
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

  // Scroll tracking for SocAmbientBackdrop 60fps parallax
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
        return 'bg-red-500/15 text-red-500 dark:text-red-400 border-red-500/30';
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
    <div className="-m-6 min-h-[calc(100vh-3.5rem)] bg-[#F7F6F2] dark:bg-[#08090D] p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200">
      {/* Real-time 3D Detection Core Ambient Backdrop */}
      <SocAmbientBackdrop scrollProgress={scrollProgress} scrollY={scrollY} />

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
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
                Stage 14
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Manage declarative detection rules, correlation thresholds, version snapshot history, and zero-side-effect test sandboxes.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            <motion.button
              whileHover={isReduced ? {} : { scale: 1.03, y: -1 }}
              whileTap={isReduced ? {} : { scale: 0.96, y: 1 }}
              onClick={() => fetchRules()}
              className="group relative overflow-hidden h-9 px-3 rounded-lg border border-border bg-card/80 hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
              title="Refresh Rules"
            >
              <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-500 group-hover:rotate-180",
                  isLoading && "animate-spin"
                )}
              />
              <span className="hidden sm:inline">Refresh</span>
            </motion.button>
            <motion.button
              whileHover={isReduced ? {} : { scale: 1.03, y: -1 }}
              whileTap={isReduced ? {} : { scale: 0.96, y: 1 }}
              onClick={() => {
                setRuleToEdit(null);
                setIsEditorOpen(true);
              }}
              className="group relative overflow-hidden h-9 px-3.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
            >
              <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
              <Plus className="h-3.5 w-3.5 transition-transform duration-200 group-hover:rotate-90 group-hover:scale-110" />
              <span>Create Rule</span>
            </motion.button>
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
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0.12}
          className="p-4 rounded-2xl bg-card border border-border shadow-sm backdrop-blur-md flex flex-wrap items-center gap-3"
        >
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Filter by rule name, ID, or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-muted/50 border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition"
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
        </motion.div>

        {/* Rules Table */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.05 }}
          variants={sectionVariants}
          custom={0.18}
          className="rounded-2xl bg-card border border-border overflow-hidden shadow-sm backdrop-blur-md"
        >
          {isLoading ? (
            <div className="p-12 text-center text-muted-foreground text-xs">
              <RefreshCw className="w-6 h-6 mx-auto mb-2 animate-spin text-primary" />
              Loading detection rules catalog...
            </div>
          ) : rules.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground text-xs">
              <Cpu className="w-8 h-8 mx-auto mb-2 opacity-40" />
              No detection rules matching current filters.
            </div>
          ) : (
            <TableScrollContainer ariaLabel="Detection rules table">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-muted-foreground">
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
                <tbody className="divide-y divide-border/60">
                  {rules.map((rule) => (
                    <motion.tr
                      key={rule._id}
                      layout="position"
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      onClick={() => setSelectedRule(rule)}
                      className="hover:bg-[#E52D20]/[0.02] dark:hover:bg-white/[0.03] cursor-pointer transition-colors group"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-foreground group-hover:text-primary transition-colors">
                          {rule.name}
                        </div>
                        <div className="flex items-center space-x-2 text-[11px] text-muted-foreground mt-0.5">
                          <span className="font-mono text-primary font-medium">{rule.rule_id}</span>
                          <span>•</span>
                          <span>{rule.author || 'System'}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${getSeverityBadge(rule.severity)}`}>
                          {rule.severity}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {rule.rule_type}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          type="button"
                          onClick={(e) => handleToggleStatus(rule, e)}
                          className={`group relative overflow-hidden px-2.5 py-0.5 rounded text-[11px] font-semibold border transition cursor-pointer ${
                            rule.status === 'ENABLED'
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25'
                              : rule.status === 'TESTING'
                              ? 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30 hover:bg-purple-500/25'
                              : 'bg-muted text-muted-foreground border-border hover:bg-muted/80'
                          }`}
                        >
                          <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700 pointer-events-none" />
                          <span className="relative z-10">{rule.status}</span>
                        </motion.button>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1">
                          {rule.mitre_techniques && rule.mitre_techniques.length > 0 ? (
                            rule.mitre_techniques.slice(0, 2).map((t, idx) => (
                              <span
                                key={idx}
                                className="px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono text-[10px]"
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
                        <span className="px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 font-mono text-[11px] font-semibold">
                          v{rule.version || 1}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-foreground">
                        {rule.execution_stats?.trigger_count || 0}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end space-x-2" onClick={(e) => e.stopPropagation()}>
                          <motion.button
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => {
                              setRuleToTest(rule);
                              setIsTestModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 transition cursor-pointer"
                            title="Dry-Run Test"
                          >
                            <Play className="w-3.5 h-3.5" />
                          </motion.button>
                          <motion.button
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => {
                              setRuleToEdit(rule);
                              setIsEditorOpen(true);
                            }}
                            className="p-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 transition cursor-pointer"
                            title="Edit Rule"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </motion.button>
                          <motion.button
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => setSelectedRule(rule)}
                            className="p-1.5 rounded-lg bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground transition cursor-pointer"
                            title="View Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </motion.button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </TableScrollContainer>
          )}
        </motion.div>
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
