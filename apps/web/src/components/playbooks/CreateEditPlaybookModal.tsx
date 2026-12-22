import React, { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { EASING, DURATION, useReducedMotionPreference } from '../../lib/motion';
import {
  X,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ShieldAlert,
  AlertTriangle,
  Workflow,
} from '../icons';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import { createPlaybook, updatePlaybook } from '../../services/api';
import { MotionSwitch, AnimatedSelect, MotionModal } from '../common';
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

interface PlaybookActionWithKey extends IPlaybookAction {
  _uiKey: string;
}

const makeUiKey = () => `ui-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export const CreateEditPlaybookModal: React.FC<CreateEditPlaybookModalProps> = ({
  isOpen,
  onClose,
  playbookToEdit,
  onPlaybookSaved,
}) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();

  const isEditing = Boolean(playbookToEdit);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<PlaybookCategory>('INVESTIGATION');
  const [severity, setSeverity] = useState<PlaybookSeverity>('HIGH');
  const [triggerType, setTriggerType] = useState<PlaybookTriggerType>('MANUAL');
  const [enabled, setEnabled] = useState(true);
  const [changeSummary, setChangeSummary] = useState('');
  const [actions, setActions] = useState<PlaybookActionWithKey[]>([]);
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
          _uiKey: a.action_id ? `${a.action_id}-${idx}` : makeUiKey(),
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
          _uiKey: 'default-act-1',
        },
        {
          action_id: 'act-2',
          order: 2,
          action_type: 'REQUEST_ENDPOINT_TELEMETRY',
          name: 'Request Urgent Telemetry Sync',
          requires_approval: false,
          _uiKey: 'default-act-2',
        },
      ]);
      setChangeSummary('');
    }
    setErrorMsg(null);
  }, [playbookToEdit, isOpen]);

  const handleAddAction = () => {
    const isSensitive = SENSITIVE_ACTION_TYPES.includes(selectedNewAction);
    const id = `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newAction: PlaybookActionWithKey = {
      action_id: id,
      order: actions.length + 1,
      action_type: selectedNewAction,
      name: selectedNewAction.replace(/_/g, ' '),
      requires_approval: isSensitive,
      _uiKey: id,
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
      actions: actions.map(({ _uiKey, ...a }, idx) => ({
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
    <MotionModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClassName="max-w-3xl"
      ariaLabel={isEditing ? `Edit Playbook: ${playbookToEdit?.name}` : 'Create Security Response Playbook'}
      className="max-h-[90vh] flex flex-col overflow-hidden text-foreground"
    >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30 shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10 text-primary border border-[var(--line)]">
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
              className="p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              aria-label="Close modal"
            >
              <X className="w-5 h-5 shrink-0" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1">
            {errorMsg && (
              <div className="p-3 text-xs bg-[#790B13]/10 border border-[var(--line)] rounded-lg text-[#790B13] dark:text-[#FFF0DC] flex items-center gap-2">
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
                <AnimatedSelect
                  value={category}
                  onChange={(val) => setCategory(val as PlaybookCategory)}
                  options={CATEGORIES.map((cat) => ({ value: cat, label: cat }))}
                  size="md"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Severity Target
                </label>
                <AnimatedSelect
                  value={severity}
                  onChange={(val) => setSeverity(val as PlaybookSeverity)}
                  options={SEVERITIES.map((sev) => ({ value: sev, label: sev }))}
                  size="md"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Trigger Mode
                </label>
                <AnimatedSelect
                  value={triggerType}
                  onChange={(val) => setTriggerType(val as PlaybookTriggerType)}
                  options={TRIGGER_TYPES.map((trig) => ({ value: trig, label: trig }))}
                  size="md"
                />
              </div>

              <div className="flex items-center gap-2.5 pt-6">
                <MotionSwitch
                  checked={enabled}
                  onChange={setEnabled}
                  variant="emerald"
                  size="sm"
                  ariaLabel="Playbook Enabled"
                />
                <span className="text-xs text-foreground font-semibold">
                  Playbook Enabled
                </span>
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
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#4A111A]/10 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/20 flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" />
                    Contains Sensitive Action
                  </span>
                )}
              </div>

              {/* Action List */}
              <div className="space-y-2">
                {actions.length === 0 && (
                  <div className="p-4 text-center text-xs text-muted-foreground border border-dashed border-border rounded-lg">
                    No actions configured yet. Add an action below.
                  </div>
                )}
                <AnimatePresence initial={false}>
                  {actions.map((act, idx) => {
                    const isSensitive = SENSITIVE_ACTION_TYPES.includes(act.action_type);
                    const isIsolate = act.action_type === 'ISOLATE_ENDPOINT';
                    return (
                      <motion.div
                        key={act._uiKey}
                        layout={isReduced ? false : 'position'}
                        initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: -4 }}
                        transition={{ duration: DURATION.standard, ease: EASING.inOut }}
                        className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${isSensitive
                          ? 'bg-[#4A111A]/5 border-[#4A111A]/30'
                          : 'bg-muted/30 border-border'
                          }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded-md bg-muted border border-border flex items-center justify-center font-mono text-xs text-foreground font-bold shrink-0">
                            {idx + 1}
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-foreground">
                                {act.action_type}
                              </span>
                              {isSensitive && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30 font-semibold">
                                  Requires Approval
                                </span>
                              )}
                              {isIsolate && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#790B13]/15 text-[#790B13] dark:text-[#FFF0DC] border border-[var(--line)] font-semibold">
                                  Agent Unsupported
                                </span>
                              )}
                            </div>
                            {isIsolate ? (
                              <p className="text-[11px] text-[#790B13] dark:text-[#FFF0DC] mt-0.5">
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
                            className="p-1 rounded text-muted-foreground hover:text-foreground disabled:opacity-20 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            aria-label="Move action up"
                          >
                            <ArrowUp className="w-3.5 h-3.5 shrink-0" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === actions.length - 1}
                            onClick={() => handleMoveAction(idx, 'down')}
                            className="p-1 rounded text-muted-foreground hover:text-foreground disabled:opacity-20 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            aria-label="Move action down"
                          >
                            <ArrowDown className="w-3.5 h-3.5 shrink-0" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveAction(idx)}
                            className="p-1 rounded text-[#790B13] hover:text-[#790B13] hover:bg-[#790B13]/10 ml-1 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                            aria-label="Remove action"
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>

              {/* Add Action Bar */}
              <div className="flex items-center gap-2 pt-2">
                <div className="flex-1">
                  <AnimatedSelect
                    value={selectedNewAction}
                    onChange={(val) => setSelectedNewAction(val as PlaybookActionType)}
                    options={ALLOWLISTED_ACTION_TYPES.map((act) => ({
                      value: act,
                      label: `${act} ${SENSITIVE_ACTION_TYPES.includes(act) ? '(Sensitive - Approval Required)' : ''}`,
                    }))}
                    size="md"
                  />
                </div>
                <motion.button
                  whileTap={{ scale: 0.975 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  type="button"
                  onClick={handleAddAction}
                  className="group relative overflow-hidden h-9 px-3.5 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors shadow-sm cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Plus className="w-3.5 h-3.5 relative z-10 shrink-0" />
                  <span className="relative z-10">Add Action</span>
                </motion.button>
              </div>
            </div>

            {/* Footer / Buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
              <motion.button
                whileTap={{ scale: 0.975 }}
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                type="button"
                onClick={onClose}
                className="group relative overflow-hidden h-9 px-4 text-xs font-semibold text-muted-foreground hover:text-foreground inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors cursor-pointer rounded-lg border border-border bg-card hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="relative z-10">Cancel</span>
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.975 }}
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                type="submit"
                disabled={isSubmitting}
                className="group relative overflow-hidden h-9 px-4 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg inline-flex items-center justify-center gap-2 whitespace-nowrap select-none leading-none transition-all shadow-sm disabled:opacity-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="relative z-10">
                  {isSubmitting ? 'Saving...' : isEditing ? 'Update Playbook' : 'Create Playbook'}
                </span>
              </motion.button>
            </div>
          </form>
    </MotionModal>
  );
};
