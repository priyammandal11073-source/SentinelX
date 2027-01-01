import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  Plus,
  Play,
  Edit2,
  Trash2,
  ShieldAlert,
  CheckCircle2,
  RefreshCw,
  Workflow,
  Layers,
} from '../icons';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import {
  getPlaybooks,
  togglePlaybookEnabled,
  deletePlaybook,
} from '../../services/api';
import {
  IResponsePlaybook,
  PlaybookCategory,
  PlaybookSeverity,
  PlaybookFilterParams,
} from '../../types/playbook';
import { AnimatedSelect, ConfirmActionModal } from '../common';

interface PlaybookInventoryTabProps {
  onTriggerPlaybook: (playbook: IResponsePlaybook) => void;
  onEditPlaybook: (playbook: IResponsePlaybook) => void;
  onCreatePlaybook: () => void;
  refreshKey?: number;
}

export const PlaybookInventoryTab: React.FC<PlaybookInventoryTabProps> = ({
  onTriggerPlaybook,
  onEditPlaybook,
  onCreatePlaybook,
  refreshKey,
}) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();

  const [playbooks, setPlaybooks] = useState<IResponsePlaybook[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');

  const fetchPlaybooksList = useCallback(async () => {
    setIsLoading(true);
    try {
      const params: PlaybookFilterParams = {};
      if (categoryFilter !== 'ALL') {
        params.category = categoryFilter as PlaybookCategory;
      }
      if (severityFilter !== 'ALL') {
        params.severity = severityFilter as PlaybookSeverity;
      }
      const res = await getPlaybooks(authFetch, params);
      setPlaybooks(res.playbooks || []);
    } catch (err: any) {
      console.warn('Failed to load playbooks:', err);
    } finally {
      setIsLoading(false);
    }
  }, [authFetch, categoryFilter, severityFilter]);

  useEffect(() => {
    fetchPlaybooksList();
  }, [fetchPlaybooksList, refreshKey]);

  const handleToggleEnabled = async (pb: IResponsePlaybook, currentEnabled: boolean) => {
    try {
      const updated = await togglePlaybookEnabled(authFetch, pb.playbook_id, !currentEnabled);
      setPlaybooks((prev) =>
        prev.map((item) => (item.playbook_id === pb.playbook_id ? updated : item))
      );
      toast.info(`Playbook "${pb.name}" ${!currentEnabled ? 'enabled' : 'disabled'}.`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to toggle playbook status');
    }
  };

  const [pendingDeletePlaybook, setPendingDeletePlaybook] = useState<IResponsePlaybook | null>(null);
  const [isDeletingPlaybook, setIsDeletingPlaybook] = useState(false);

  const handleDelete = (pb: IResponsePlaybook) => {
    setPendingDeletePlaybook(pb);
  };

  const executeDeletePlaybook = async () => {
    if (!pendingDeletePlaybook) return;
    setIsDeletingPlaybook(true);
    try {
      await deletePlaybook(authFetch, pendingDeletePlaybook.playbook_id);
      setPlaybooks((prev) => prev.filter((item) => item.playbook_id !== pendingDeletePlaybook.playbook_id));
      toast.success(`Playbook "${pendingDeletePlaybook.name}" deleted.`);
      setPendingDeletePlaybook(null);
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete playbook');
    } finally {
      setIsDeletingPlaybook(false);
    }
  };

  const getSeverityBadgeClass = (sev: string) => {
    switch (sev) {
      case 'CRITICAL':
        return 'bg-[#790B13]/15 text-[#790B13] dark:bg-[#F2455A]/20 dark:text-[#FF8A98] border-[#790B13]/30 dark:border-[#F2455A]/35';
      case 'HIGH':
        return 'bg-orange-700/12 text-orange-800 dark:bg-orange-500/18 dark:text-orange-300 border-orange-700/25 dark:border-orange-400/30';
      case 'MEDIUM':
        return 'bg-amber-700/12 text-amber-800 dark:bg-[#F5B73B]/18 dark:text-[#F5B73B] border-amber-700/25 dark:border-[#F5B73B]/30';
      case 'LOW':
        return 'bg-sky-700/12 text-sky-800 dark:bg-sky-500/18 dark:text-sky-300 border-sky-700/25 dark:border-sky-400/30';
      default:
        return 'bg-slate-700/10 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300 border-slate-700/20 dark:border-slate-400/25';
    }
  };

  const filtered = playbooks.filter((pb) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      pb.name.toLowerCase().includes(term) ||
      pb.playbook_id.toLowerCase().includes(term) ||
      pb.description.toLowerCase().includes(term) ||
      pb.category.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-4">
      {/* Control / Filter Bar */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 bg-card p-3 rounded-xl border border-border shadow-sm">
        <div className="relative flex-1 w-full md:max-w-md">
          <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search playbooks by title, ID, or action..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-9 pl-9 pr-3 bg-background border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Category Filter */}
          <AnimatedSelect
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={[
              { value: 'ALL', label: 'All Categories' },
              { value: 'CONTAINMENT', label: 'Containment' },
              { value: 'INVESTIGATION', label: 'Investigation' },
              { value: 'REMEDIATION', label: 'Remediation' },
              { value: 'NOTIFICATION', label: 'Notification' },
              { value: 'INCIDENT_TRIAGE', label: 'Incident Triage' },
              { value: 'CUSTOM', label: 'Custom' },
            ]}
            className="w-40"
            size="md"
          />

          {/* Severity Filter */}
          <AnimatedSelect
            value={severityFilter}
            onChange={setSeverityFilter}
            options={[
              { value: 'ALL', label: 'All Severities' },
              { value: 'CRITICAL', label: 'Critical' },
              { value: 'HIGH', label: 'High' },
              { value: 'MEDIUM', label: 'Medium' },
              { value: 'LOW', label: 'Low' },
              { value: 'INFORMATIONAL', label: 'Informational' },
            ]}
            className="w-36"
            size="md"
          />

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={fetchPlaybooksList}
            disabled={isLoading}
            className="group relative overflow-hidden h-9 px-2.5 bg-card hover:bg-muted text-muted-foreground hover:text-foreground rounded-lg border border-border transition-colors shadow-sm cursor-pointer"
            title="Refresh playbooks"
          >
            <RefreshCw className={`h-3.5 w-3.5 relative z-10 ${isLoading ? 'animate-spin' : ''}`} />
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.975 }}
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            onClick={onCreatePlaybook}
            className="group relative overflow-hidden h-9 px-3.5 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer leading-none select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
          >
            <Plus className="h-3.5 w-3.5 shrink-0 relative z-10 transition-transform duration-200 group-hover:rotate-90 group-hover:scale-110" />
            <span className="relative z-10">New Playbook</span>
          </motion.button>
        </div>
      </div>

      {/* Grid of Playbooks */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center rounded-xl border border-border bg-card shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary border border-[var(--line)] mx-auto flex items-center justify-center mb-3">
            <Workflow className="w-6 h-6" />
          </div>
          <h4 className="text-sm font-bold text-foreground mb-1">No Response Playbooks Found</h4>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto mb-4">
            Create allowlisted automated response playbooks for containment, endpoint investigation, and SOC triage.
          </p>
          <button
            onClick={onCreatePlaybook}
            className="h-9 px-4 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold rounded-lg inline-flex items-center gap-1.5 shadow-sm active:scale-[0.98]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create First Playbook</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((pb) => {
            const hasSensitiveAction = pb.is_sensitive || pb.actions?.some((a) => a.requires_approval);
            const isEnabled = pb.enabled !== false;

            return (
              <motion.div
                key={pb.playbook_id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className={`p-4 rounded-xl border flex flex-col justify-between transition-all bg-card shadow-sm hover:shadow-md ${isEnabled
                  ? 'border-border hover:border-[var(--glass-border-highlight)]'
                  : 'border-border/60 opacity-65'
                  }`}
              >
                {/* Card Top */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded border border-[var(--line)]">
                          {pb.playbook_id}
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                          v{pb.version}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-foreground tracking-tight">{pb.name}</h3>
                    </div>

                    {/* Enabled Toggle Switch */}
                    <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                      <input
                        type="checkbox"
                        checked={isEnabled}
                        onChange={() => handleToggleEnabled(pb, isEnabled)}
                        className="sr-only peer"
                      />
                      <div className="sx-toggle-track w-8 h-4 bg-muted peer-focus:outline-none rounded-md peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#FFF0DC] after:rounded-sm after:h-3 after:w-3 after:transition-transform after:duration-150 after:ease-[cubic-bezier(0.23,1,0.32,1)] peer-checked:bg-[#4A111A]"></div>
                    </label>
                  </div>

                  <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                    {pb.description}
                  </p>

                  {/* Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border font-semibold">
                      {pb.category}
                    </span>
                    <span
                      className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border font-semibold ${getSeverityBadgeClass(
                        pb.severity
                      )}`}
                    >
                      {pb.severity}
                    </span>
                    {hasSensitiveAction ? (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-700/12 text-amber-800 dark:bg-[#F5B73B]/15 dark:text-[#F5B73B] border border-amber-700/25 dark:border-[#F5B73B]/30 flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3" />
                        Requires Approval
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-700/12 text-emerald-800 dark:bg-[#2BD48D]/15 dark:text-[#2BD48D] border border-emerald-700/25 dark:border-[#2BD48D]/30 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Autonomous Safe
                      </span>
                    )}
                  </div>

                  {/* Actions Timeline Preview */}
                  <div className="pt-2 border-t border-border space-y-1.5">
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#790B13] ring-2 ring-[#FFF0DC] dark:ring-[rgba(121,11,19,0.40)]" aria-hidden="true" />
                      <Layers className="w-3 h-3 text-[#790B13] dark:text-[#FFF0DC]/80" /> Sequence ({pb.actions?.length || 0} Steps)
                    </span>
                    <div className="space-y-1">
                      {pb.actions?.slice(0, 3).map((act, idx) => (
                        <div
                          key={act.action_id || idx}
                          className="flex items-center justify-between text-[11px] py-1 px-2 rounded bg-muted/40 border border-border/60"
                        >
                          <div className="flex items-center gap-1.5 font-mono text-foreground">
                            <span className="text-muted-foreground text-[10px]">{idx + 1}.</span>
                            <span className="truncate max-w-[160px]">{act.action_type}</span>
                          </div>
                          {act.requires_approval && (
                            <span className="text-[9px] text-[#4A111A] dark:text-[#FFF0DC] font-semibold">
                              Approval
                            </span>
                          )}
                        </div>
                      ))}
                      {(pb.actions?.length || 0) > 3 && (
                        <span className="text-[10px] text-muted-foreground pl-1 block">
                          +{pb.actions.length - 3} more actions...
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Card Bottom / Actions */}
                <div className="flex items-center justify-between pt-4 mt-4 border-t border-border">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onEditPlaybook(pb)}
                      className="p-1.5 text-muted-foreground hover:text-foreground rounded hover:bg-muted transition-colors"
                      title="Edit playbook"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(pb)}
                      className="p-1.5 text-muted-foreground hover:text-[#790B13] rounded hover:bg-[#790B13]/10 transition-colors"
                      title="Delete playbook"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.015 }}
                    whileTap={{ scale: 0.975 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                    disabled={!isEnabled}
                    onClick={() => onTriggerPlaybook(pb)}
                    className="group relative overflow-hidden h-8 px-3 text-xs font-semibold rounded-lg bg-[#4A111A] hover:bg-[#4A111A] text-[#FFF0DC] disabled:opacity-30 disabled:pointer-events-none inline-flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer leading-none select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A111A]/25"
                  >
                    <Play className="w-3 h-3 shrink-0 fill-current relative z-10 transition-transform duration-200 group-hover:scale-110" />
                    <span className="relative z-10">Run Playbook</span>
                  </motion.button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <ConfirmActionModal
        isOpen={Boolean(pendingDeletePlaybook)}
        title="Delete response playbook"
        description={`Permanently delete playbook "${pendingDeletePlaybook?.name || ''}"?`}
        confirmLabel="Delete Playbook"
        variant="danger"
        isLoading={isDeletingPlaybook}
        onConfirm={executeDeletePlaybook}
        onCancel={() => setPendingDeletePlaybook(null)}
      />
    </div>
  );
};
