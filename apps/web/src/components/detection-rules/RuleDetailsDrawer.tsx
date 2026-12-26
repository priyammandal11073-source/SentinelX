import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X,
  Shield,
  History,
  Play,
  RotateCcw,
  AlertTriangle,
  Code2,
  Trash2,
  Edit,
} from '../icons';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import { restoreRuleVersion, deleteDetectionRule } from '../../services/api';
import { IDetectionRule, IRuleVersionSnapshot } from '../../types/detection';
import { MotionDrawer, ConfirmActionModal } from '../common';
import {
  SPRINGS,
  tabPanelVariants,
  getAccessibleVariants,
  useReducedMotionPreference,
} from '../../lib/motion';

interface RuleDetailsDrawerProps {
  rule: IDetectionRule | null;
  canManage?: boolean;
  onClose: () => void;
  onRuleUpdated: (updatedRule: IDetectionRule) => void;
  onRuleDeleted: (ruleId: string) => void;
  onOpenTestModal: (rule: IDetectionRule) => void;
  onOpenEditModal: (rule: IDetectionRule) => void;
}

export const RuleDetailsDrawer: React.FC<RuleDetailsDrawerProps> = ({
  rule,
  canManage = false,
  onClose,
  onRuleUpdated,
  onRuleDeleted,
  onOpenTestModal,
  onOpenEditModal,
}) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();
  const [activeTab, setActiveTab] = useState<'overview' | 'conditions' | 'versions' | 'stats'>('overview');
  const [isRestoring, setIsRestoring] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [pendingRestoreSnapshot, setPendingRestoreSnapshot] = useState<IRuleVersionSnapshot | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const handleRestoreVersion = (snapshot: IRuleVersionSnapshot) => {
    if (!rule) return;
    setPendingRestoreSnapshot(snapshot);
  };

  const executeRestoreVersion = async () => {
    if (!rule || !pendingRestoreSnapshot) return;
    setIsRestoring(true);
    try {
      const restored = await restoreRuleVersion(authFetch, rule._id, pendingRestoreSnapshot.version);
      toast.success(
        `Successfully restored rule to version ${pendingRestoreSnapshot.version}. Now running as v${restored.version}.`,
        'Rule Version Restored'
      );
      setPendingRestoreSnapshot(null);
      onRuleUpdated(restored);
    } catch (err: any) {
      toast.error(err.message || 'Failed to restore rule version', 'Restore Failed');
    } finally {
      setIsRestoring(false);
    }
  };

  const handleDeleteRule = () => {
    if (!rule) return;
    setConfirmDeleteOpen(true);
  };

  const executeDeleteRule = async () => {
    if (!rule) return;
    setIsDeleting(true);
    try {
      await deleteDetectionRule(authFetch, rule._id);
      toast.success(
        `Detection rule ${rule.rule_id} has been permanently deleted.`,
        'Rule Deleted'
      );
      setConfirmDeleteOpen(false);
      onRuleDeleted(rule._id);
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete detection rule', 'Delete Failed');
    } finally {
      setIsDeleting(false);
    }
  };

  const getSeverityColor = (sev: string) => {
    switch (sev) {
      case 'CRITICAL':
        return 'bg-[#790B13]/15 text-[#790B13] dark:text-[#FFF0DC] border-[var(--line)]';
      case 'HIGH':
        return 'bg-[#790B13]/15 text-[#790B13] dark:text-[#FFF0DC] border-[#790B13]/30';
      case 'MEDIUM':
        return 'bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC] border-[#4A111A]/30';
      case 'LOW':
        return 'bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC] border-[#4A111A]/30';
      default:
        return 'bg-[#4A111A]/15 text-[#4A111A]/80 dark:text-[#FFF0DC]/70 border-[#4A111A]/30';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ENABLED':
        return 'bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC] border-[#4A111A]/30';
      case 'TESTING':
        return 'bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC] border-[#4A111A]/30';
      default:
        return 'bg-muted text-muted-foreground border-border';
    }
  };

  return (
    <MotionDrawer
      isOpen={Boolean(rule)}
      onClose={onClose}
      maxWidthClassName="max-w-2xl"
      ariaLabel={rule ? `Rule Details: ${rule.name}` : 'Detection Rule Details'}
      className="text-foreground"
    >
      {rule && (
        <>
        {/* Drawer Header */}
        <div className="p-6 border-b border-border bg-muted/40 flex items-start justify-between">
          <div>
            <div className="flex items-center space-x-2 mb-2">
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground font-medium border border-border">
                {rule.rule_id}
              </span>
              <span className={`text-xs px-2 py-0.5 rounded border font-semibold ${getSeverityColor(rule.severity)}`}>
                {rule.severity}
              </span>
              <span className={`text-xs px-2 py-0.5 rounded border font-semibold ${getStatusColor(rule.status)}`}>
                {rule.status}
              </span>
              <span className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary border border-[var(--line)] font-medium">
                v{rule.version || 1}
              </span>
            </div>
            <h2 className="text-lg font-bold text-foreground tracking-tight">{rule.name}</h2>
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{rule.description || 'No description provided.'}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5 shrink-0" />
          </button>
        </div>

        {/* Quick Action Toolbar */}
        <div className="px-6 py-3 border-b border-border bg-muted/20 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => onOpenTestModal(rule)}
              className="inline-flex items-center justify-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#4A111A]/10 hover:bg-[#4A111A]/20 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30 text-xs font-semibold whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25"
            >
              <Play className="w-3.5 h-3.5 shrink-0" />
              <span>Dry-Run Test</span>
            </button>
            {canManage && (
              <button
                onClick={() => onOpenEditModal(rule)}
                className="inline-flex items-center justify-center space-x-1.5 px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-muted text-foreground text-xs font-semibold whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              >
                <Edit className="w-3.5 h-3.5 shrink-0" />
                <span>Edit Rule</span>
              </button>
            )}
          </div>
          {canManage && (
            <button
              onClick={handleDeleteRule}
              disabled={isDeleting}
              className="inline-flex items-center justify-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#790B13]/10 hover:bg-[#790B13]/20 text-[#790B13] border border-[var(--line)] text-xs font-semibold whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all disabled:opacity-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>Delete</span>
            </button>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-border bg-muted/20 px-6 gap-1">
          {[
            { id: 'overview' as const, label: 'Overview' },
            { id: 'conditions' as const, label: 'Detection Logic' },
            { id: 'versions' as const, label: `Version History (${rule.version_history?.length || 0})` },
            { id: 'stats' as const, label: 'Execution Stats' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative py-2.5 px-3.5 text-xs font-medium inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  isActive
                    ? 'text-primary font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <span>{tab.label}</span>
                {isActive && (
                  <motion.div
                    layoutId={isReduced ? undefined : 'rule-drawer-tab-indicator'}
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                    transition={SPRINGS.tab}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              variants={getAccessibleVariants(tabPanelVariants, isReduced)}
              initial="initial"
              animate="animate"
              exit="exit"
            >
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Properties Grid */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-card border border-border shadow-sm">
                  <span className="text-xs text-muted-foreground block mb-1">Rule Type</span>
                  <span className="text-sm font-semibold text-foreground font-mono">
                    {rule.rule_type}
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-card border border-border shadow-sm">
                  <span className="text-xs text-muted-foreground block mb-1">Detection Confidence</span>
                  <div className="flex items-center space-x-2">
                    <div className="flex-1 bg-muted rounded-md h-2 overflow-hidden">
                      <div
                        className="bg-primary h-full rounded-md"
                        style={{ width: `${rule.confidence || 80}%` }}
                      />
                    </div>
                    <span className="text-sm font-semibold text-primary font-mono">
                      {rule.confidence || 80}%
                    </span>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-card border border-border shadow-sm">
                  <span className="text-xs text-muted-foreground block mb-1">Suppression Window</span>
                  <span className="text-sm font-semibold text-foreground">
                    {rule.suppression_window_sec || 300} seconds
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-card border border-border shadow-sm">
                  <span className="text-xs text-muted-foreground block mb-1">Author</span>
                  <span className="text-sm font-semibold text-foreground">{rule.author || 'System'}</span>
                </div>
              </div>

              {/* MITRE ATT&CK Mappings */}
              <div>
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center space-x-1.5">
                  <Shield className="w-4 h-4 text-primary" />
                  <span>MITRE ATT&CK Alignment</span>
                </h3>
                {rule.mitre_techniques && rule.mitre_techniques.length > 0 ? (
                  <div className="grid grid-cols-1 gap-2">
                    {rule.mitre_techniques.map((tech, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg bg-card border border-border flex items-center justify-between shadow-sm"
                      >
                        <div className="flex items-center space-x-2">
                          <span className="px-2 py-0.5 rounded bg-primary/10 border border-[var(--line)] text-primary font-mono text-xs font-semibold">
                            {tech.technique_id}
                          </span>
                          <span className="text-sm font-medium text-foreground">
                            {tech.technique_name}
                          </span>
                        </div>
                        <span className="text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                          {tech.tactic}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground italic">No MITRE techniques mapped.</p>
                )}
              </div>

              {/* Timestamps */}
              <div className="border-t border-border pt-4 flex items-center justify-between text-xs text-muted-foreground">
                <span>Created: {new Date(rule.created_at).toLocaleString()}</span>
                <span>Last Updated: {new Date(rule.updated_at).toLocaleString()}</span>
              </div>
            </div>
          )}

          {activeTab === 'conditions' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center space-x-1.5">
                  <Code2 className="w-4 h-4 text-primary" />
                  <span>Query Conditions (CES Schema)</span>
                </h3>
                <div className="p-4 rounded-xl bg-muted/40 border border-border font-mono text-xs text-[#4A111A] dark:text-[#FFF0DC] overflow-x-auto max-h-72">
                  <pre>{JSON.stringify(rule.detection_logic?.query_conditions || {}, null, 2)}</pre>
                </div>
              </div>

              {rule.detection_logic?.exceptions && rule.detection_logic.exceptions.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-[#4A111A] uppercase tracking-wider mb-2 flex items-center space-x-1.5">
                    <AlertTriangle className="w-4 h-4 text-[#4A111A]" />
                    <span>Rule Exceptions / Exclusions ({rule.detection_logic.exceptions.length})</span>
                  </h3>
                  <div className="p-4 rounded-xl bg-muted/40 border border-[#4A111A]/30 font-mono text-xs text-[#4A111A] overflow-x-auto max-h-48">
                    <pre>{JSON.stringify(rule.detection_logic.exceptions, null, 2)}</pre>
                  </div>
                </div>
              )}

              {rule.rule_type === 'THRESHOLD_WINDOW' && (
                <div className="p-4 rounded-xl bg-card border border-border text-xs space-y-2 shadow-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Threshold Count:</span>
                    <span className="font-semibold text-foreground">{rule.detection_logic?.threshold_count || 5} events</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Time Window:</span>
                    <span className="font-semibold text-foreground">{rule.detection_logic?.window_seconds || 60} seconds</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Group By Fields:</span>
                    <span className="font-mono text-primary">
                      {rule.detection_logic?.group_by_fields?.join(', ') || 'user.name, host.hostname'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'versions' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  Total snapshots recorded: {rule.version_history?.length || 0}
                </span>
                <span className="text-xs font-semibold text-primary">
                  Current: v{rule.version || 1}
                </span>
              </div>

              {(!rule.version_history || rule.version_history.length === 0) ? (
                <div className="text-center py-8 text-muted-foreground text-xs">
                  <History className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  No prior version snapshots recorded yet. Snapshots are created automatically when rules are modified.
                </div>
              ) : (
                <div className="space-y-3">
                  {[...rule.version_history].reverse().map((snap, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-card border border-border space-y-3 hover:border-[var(--glass-border-highlight)] transition shadow-sm"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className="px-2 py-0.5 rounded bg-muted text-primary font-mono text-xs font-bold border border-border">
                            v{snap.version}
                          </span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold ${getSeverityColor(snap.severity)}`}>
                            {snap.severity}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            by <span className="text-foreground font-medium">{snap.updated_by || 'admin'}</span>
                          </span>
                        </div>
                        {canManage && (
                          <button
                            onClick={() => handleRestoreVersion(snap)}
                            disabled={isRestoring}
                            className="inline-flex items-center justify-center space-x-1 px-2.5 py-1 rounded-md bg-muted hover:bg-primary/20 hover:text-primary text-foreground text-xs font-semibold border border-border whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            title="Restore this version"
                          >
                            <RotateCcw className="w-3 h-3 shrink-0" />
                            <span>Restore v{snap.version}</span>
                          </button>
                        )}
                      </div>

                      <div className="text-xs text-foreground">
                        {snap.change_summary || 'No change summary noted.'}
                      </div>

                      <div className="text-[11px] text-muted-foreground">
                        {new Date(snap.updated_at).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'stats' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-card border border-border shadow-sm">
                  <span className="text-xs text-muted-foreground block mb-1">Total Trigger Count</span>
                  <span className="text-2xl font-bold text-foreground font-mono">
                    {rule.execution_stats?.trigger_count || 0}
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-card border border-border shadow-sm">
                  <span className="text-xs text-muted-foreground block mb-1">Last Evaluated</span>
                  <span className="text-xs font-medium text-foreground">
                    {rule.execution_stats?.last_evaluated_at
                      ? new Date(rule.execution_stats.last_evaluated_at).toLocaleString()
                      : 'Not yet recorded'}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-card border border-border shadow-sm">
                <span className="text-xs text-muted-foreground block mb-1">Last Triggered At</span>
                <span className="text-sm font-semibold text-foreground">
                  {rule.execution_stats?.last_triggered_at
                    ? new Date(rule.execution_stats.last_triggered_at).toLocaleString()
                    : 'Never triggered'}
                </span>
              </div>
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        </div>
        </>
      )}

      <ConfirmActionModal
        isOpen={Boolean(pendingRestoreSnapshot)}
        title={`Restore rule version ${pendingRestoreSnapshot?.version ?? ''}`}
        description="This overwrites the active rule logic with the selected snapshot and records a new version."
        confirmLabel="Restore Version"
        variant="warning"
        isLoading={isRestoring}
        onConfirm={executeRestoreVersion}
        onCancel={() => setPendingRestoreSnapshot(null)}
      />

      <ConfirmActionModal
        isOpen={confirmDeleteOpen}
        title="Delete detection rule"
        description={`Permanently delete rule "${rule?.name || ''}" (${rule?.rule_id || ''})? This action cannot be undone.`}
        confirmLabel="Delete Rule"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={executeDeleteRule}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </MotionDrawer>
  );
};
