import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ShieldAlert,
  AlertTriangle,
  Workflow,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import { createPlaybook, updatePlaybook } from '../../services/api';
import {
  IResponsePlaybook,
  IPlaybookAction,
  PlaybookActionType,
  PlaybookCategory,
  PlaybookSeverity,
  PlaybookTriggerType,
  ALLOWLISTED_ACTION_TYPES,
  SENSITIVE_ACTION_TYPES,
} from '../../types/playbook';

interface CreateEditPlaybookModalProps {
  isOpen: boolean;
  onClose: () => void;
  playbookToEdit?: IResponsePlaybook | null;
  onPlaybookSaved: (playbook: IResponsePlaybook) => void;
}

const CATEGORIES: PlaybookCategory[] = [
  'CONTAINMENT',
  'INVESTIGATION',
  'REMEDIATION',
  'NOTIFICATION',
  'INCIDENT_TRIAGE',
  'CUSTOM',
];

const SEVERITIES: PlaybookSeverity[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFORMATIONAL'];

const TRIGGER_TYPES: PlaybookTriggerType[] = ['MANUAL', 'ALERT_TRIGGERED', 'INCIDENT_DECLARED'];

export const CreateEditPlaybookModal: React.FC<CreateEditPlaybookModalProps> = ({
  isOpen,
  onClose,
  playbookToEdit,
  onPlaybookSaved,
}) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();

  const isEditing = Boolean(playbookToEdit);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<PlaybookCategory>('INVESTIGATION');
  const [severity, setSeverity] = useState<PlaybookSeverity>('HIGH');
  const [triggerType, setTriggerType] = useState<PlaybookTriggerType>('MANUAL');
  const [enabled, setEnabled] = useState(true);
  const [changeSummary, setChangeSummary] = useState('');
  const [actions, setActions] = useState<IPlaybookAction[]>([]);
  const [selectedNewAction, setSelectedNewAction] = useState<PlaybookActionType>('MARK_ENDPOINT_INVESTIGATING');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (playbookToEdit) {
      setName(playbookToEdit.name);
      setDescription(playbookToEdit.description);
      setCategory(playbookToEdit.category);
      setSeverity(playbookToEdit.severity);
      setTriggerType(playbookToEdit.trigger_type || 'MANUAL');
      setEnabled(playbookToEdit.enabled);
      setActions(
        (playbookToEdit.actions || []).map((a, idx) => ({
          ...a,
          order: idx + 1,
          requires_approval: SENSITIVE_ACTION_TYPES.includes(a.action_type),
        }))
      );
      setChangeSummary('');
    } else {
      setName('');
      setDescription('');
      setCategory('INVESTIGATION');
      setSeverity('HIGH');
      setTriggerType('MANUAL');
      setEnabled(true);
      setActions([
        {
          action_id: 'act-1',
          order: 1,
          action_type: 'MARK_ENDPOINT_INVESTIGATING',
          name: 'Mark Endpoint as Investigating',
          requires_approval: false,
        },
        {
          action_id: 'act-2',
          order: 2,
          action_type: 'REQUEST_ENDPOINT_TELEMETRY',
          name: 'Request Urgent Telemetry Sync',
          requires_approval: false,
        },
      ]);
      setChangeSummary('');
    }
    setErrorMsg(null);
  }, [playbookToEdit, isOpen]);

  if (!isOpen) return null;

  const handleAddAction = () => {
    const isSensitive = SENSITIVE_ACTION_TYPES.includes(selectedNewAction);
    const newAction: IPlaybookAction = {
      action_id: `act-${Date.now()}-${actions.length + 1}`,
      order: actions.length + 1,
      action_type: selectedNewAction,
      name: selectedNewAction.replace(/_/g, ' '),
      requires_approval: isSensitive,
    };
    setActions([...actions, newAction]);
  };

  const handleRemoveAction = (index: number) => {
    const updated = actions
      .filter((_, idx) => idx !== index)
      .map((a, idx) => ({ ...a, order: idx + 1 }));
    setActions(updated);
  };

  const handleMoveAction = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= actions.length) return;
    const copy = [...actions];
    const temp = copy[index];
    copy[index] = copy[targetIndex];
    copy[targetIndex] = temp;
    setActions(copy.map((a, idx) => ({ ...a, order: idx + 1 })));
  };

  const hasSensitiveAction = actions.some((a) =>
    SENSITIVE_ACTION_TYPES.includes(a.action_type)
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Playbook name is required.');
      return;
    }
    if (!description.trim()) {
      setErrorMsg('Description is required.');
      return;
    }
    if (actions.length === 0) {
      setErrorMsg('Playbook must contain at least one action step.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    const payload = {
      name: name.trim(),
      description: description.trim(),
      category,
      severity,
      trigger_type: triggerType,
      enabled,
      actions: actions.map((a, idx) => ({
        ...a,
        order: idx + 1,
        requires_approval: SENSITIVE_ACTION_TYPES.includes(a.action_type),
      })),
      ...(isEditing && changeSummary.trim() ? { change_summary: changeSummary.trim() } : {}),
    };

    try {
      let saved: IResponsePlaybook;
      if (isEditing && playbookToEdit) {
        saved = await updatePlaybook(authFetch, playbookToEdit.playbook_id, payload);
        toast.success(`Playbook ${saved.name} updated to v${saved.version}.`);
      } else {
        saved = await createPlaybook(authFetch, payload);
        toast.success(`Playbook ${saved.name} created successfully.`);
      }
      onPlaybookSaved(saved);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save playbook');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.18 }}
          className="relative w-full max-w-3xl max-h-[90vh] bg-card text-foreground border border-border rounded-xl shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30 shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10 text-primary border border-primary/20">
                <Workflow className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold tracking-tight text-foreground">
                  {isEditing ? `Edit Playbook: ${playbookToEdit?.name}` : 'Create Security Response Playbook'}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {isEditing
                    ? `Modifying playbook ${playbookToEdit?.playbook_id} • Current version: v${playbookToEdit?.version}`
                    : 'Design deterministic, allowlisted automated response sequences'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1">
            {errorMsg && (
              <div className="p-3 text-xs bg-red-500/10 border border-red-500/20 rounded-lg text-red-500 dark:text-red-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* General Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2 space-y-1">
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Playbook Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Contain Compromised Endpoint & Revoke Agent"
                  className="w-full h-9 px-3 bg-background border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Description *
                </label>
                <textarea
                  required
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Summarize the objective and triage conditions of this response sequence..."
                  className="w-full p-2.5 bg-background border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PlaybookCategory)}
                  className="w-full h-9 px-3 bg-background border border-border rounded-lg text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Severity Target
                </label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as PlaybookSeverity)}
                  className="w-full h-9 px-3 bg-background border border-border rounded-lg text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {SEVERITIES.map((sev) => (
                    <option key={sev} value={sev}>
                      {sev}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Trigger Mode
                </label>
                <select
                  value={triggerType}
                  onChange={(e) => setTriggerType(e.target.value as PlaybookTriggerType)}
                  className="w-full h-9 px-3 bg-background border border-border rounded-lg text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {TRIGGER_TYPES.map((trig) => (
                    <option key={trig} value={trig}>
                      {trig}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-3 pt-6">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => setEnabled(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600"></div>
                  <span className="ml-2.5 text-xs text-foreground font-semibold">
                    Playbook Enabled
                  </span>
                </label>
              </div>
            </div>

            {/* Version Changelog Input for edits */}
            {isEditing && (
              <div className="space-y-1">
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Version Change Summary (Optional)
                </label>
                <input
                  type="text"
                  value={changeSummary}
                  onChange={(e) => setChangeSummary(e.target.value)}
                  placeholder="e.g. Added credential revocation step"
                  className="w-full h-9 px-3 bg-background border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            )}

            {/* Action Sequence Builder */}
            <div className="space-y-3 pt-2 border-t border-border">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Ordered Action Sequence
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    Only allowlisted deterministic response actions are accepted. Arbitrary shell commands are blocked.
                  </p>
                </div>
                {hasSensitiveAction && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-500 dark:text-amber-400 border border-amber-500/20 flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" />
                    Contains Sensitive Action
                  </span>
                )}
              </div>

              {/* Action List */}
              <div className="space-y-2">
                {actions.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground border border-dashed border-border rounded-lg">
                    No actions configured yet. Add an action below.
                  </div>
                ) : (
                  actions.map((act, idx) => {
                    const isSensitive = SENSITIVE_ACTION_TYPES.includes(act.action_type);
                    const isIsolate = act.action_type === 'ISOLATE_ENDPOINT';
                    return (
                      <div
                        key={act.action_id || idx}
                        className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${
                          isSensitive
                            ? 'bg-amber-500/5 border-amber-500/30'
                            : 'bg-muted/30 border-border'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded-full bg-muted border border-border flex items-center justify-center font-mono text-xs text-foreground font-bold shrink-0">
                            {idx + 1}
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-foreground">
                                {act.action_type}
                              </span>
                              {isSensitive && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 font-semibold">
                                  Requires Approval
                                </span>
                              )}
                              {isIsolate && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-red-500/15 text-red-500 dark:text-red-300 border border-red-500/30 font-semibold">
                                  Agent Unsupported
                                </span>
                              )}
                            </div>
                            {isIsolate ? (
                              <p className="text-[11px] text-red-500 dark:text-red-400 mt-0.5">
                                Current endpoint agents lack packet filter drivers; execution will honestly report UNSUPPORTED with manual containment guidelines.
                              </p>
                            ) : (
                              <p className="text-[11px] text-muted-foreground mt-0.5 font-medium">
                                {act.name || act.action_type.replace(/_/g, ' ')}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveAction(idx, 'up')}
                            className="p-1 rounded text-muted-foreground hover:text-foreground disabled:opacity-20 transition-colors"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === actions.length - 1}
                            onClick={() => handleMoveAction(idx, 'down')}
                            className="p-1 rounded text-muted-foreground hover:text-foreground disabled:opacity-20 transition-colors"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveAction(idx)}
                            className="p-1 rounded text-red-500 hover:text-red-600 hover:bg-red-500/10 transition-colors ml-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Add Action Bar */}
              <div className="flex items-center gap-2 pt-2">
                <select
                  value={selectedNewAction}
                  onChange={(e) => setSelectedNewAction(e.target.value as PlaybookActionType)}
                  className="flex-1 h-9 px-3 bg-background border border-border rounded-lg text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {ALLOWLISTED_ACTION_TYPES.map((act) => (
                    <option key={act} value={act}>
                      {act} {SENSITIVE_ACTION_TYPES.includes(act) ? '(Sensitive - Approval Required)' : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddAction}
                  className="h-9 px-3.5 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors shadow-sm active:scale-[0.98]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Action</span>
                </button>
              </div>
            </div>

            {/* Footer / Buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-4 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-9 px-4 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg flex items-center gap-2 transition-all shadow-sm disabled:opacity-50 active:scale-[0.98]"
              >
                {isSubmitting ? (
                  <span>Saving...</span>
                ) : (
                  <span>{isEditing ? 'Update Playbook' : 'Create Playbook'}</span>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
