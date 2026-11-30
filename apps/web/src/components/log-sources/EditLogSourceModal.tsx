import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Settings2, Loader2, Plus, Check, AlertCircle } from 'lucide-react';
import { LogSourceDetails, UpdateLogSourcePayload } from '../../types/logSource';
import { updateLogSource } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import { useReducedMotionPreference } from '../../lib/motion';
import { cn } from '../../lib/utils';

interface EditLogSourceModalProps {
  source: LogSourceDetails | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved: (updated: LogSourceDetails) => void;
}

const COMMON_TAGS: Array<{ id: number; label: string }> = [
  { id: 4624, label: '4624: Logon' },
  { id: 4625, label: '4625: Failed Logon' },
  { id: 4688, label: '4688: Process Create' },
  { id: 4672, label: '4672: Privileges' },
  { id: 7045, label: '7045: Service Install' },
  { id: 1, label: '1: Sysmon Process' },
  { id: 3, label: '3: Sysmon Network' },
  { id: 11, label: '11: Sysmon File' },
];

export const EditLogSourceModal: React.FC<EditLogSourceModalProps> = ({
  source,
  isOpen,
  onClose,
  onSaved,
}) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();
  const isReduced = useReducedMotionPreference();

  const [name, setName] = useState<string>(source?.name || '');
  const [description, setDescription] = useState<string>(source?.description || '');
  const [provider, setProvider] = useState<string>(source?.provider || '');
  const [channel, setChannel] = useState<string>(source?.channel || '');
  const [includedEventIds, setIncludedEventIds] = useState<number[]>(
    source?.filter_rules?.included_event_ids || [4624, 4625, 4688, 4672, 7045]
  );
  const [newEventIdInput, setNewEventIdInput] = useState<string>('');
  const [maxBatchSize, setMaxBatchSize] = useState<number>(
    source?.filter_rules?.max_batch_size || 50
  );
  const [flushInterval, setFlushInterval] = useState<number>(
    source?.filter_rules?.flush_interval_sec || 5
  );
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Sync state when source prop changes
  React.useEffect(() => {
    if (source) {
      setName(source.name || '');
      setDescription(source.description || '');
      setProvider(source.provider || '');
      setChannel(source.channel || '');
      setIncludedEventIds(source.filter_rules?.included_event_ids || [4624, 4625, 4688, 4672, 7045]);
      setMaxBatchSize(source.filter_rules?.max_batch_size || 50);
      setFlushInterval(source.filter_rules?.flush_interval_sec || 5);
      setError(null);
    }
  }, [source]);

  const handleAddEventId = () => {
    const parsed = parseInt(newEventIdInput.trim(), 10);
    if (!isNaN(parsed) && parsed > 0 && !includedEventIds.includes(parsed)) {
      setIncludedEventIds([...includedEventIds, parsed]);
      setNewEventIdInput('');
    }
  };

  const handleToggleEventTag = (id: number) => {
    if (includedEventIds.includes(id)) {
      setIncludedEventIds(includedEventIds.filter((x) => x !== id));
    } else {
      setIncludedEventIds([...includedEventIds, id]);
    }
  };

  const handleRemoveEventId = (id: number) => {
    setIncludedEventIds(includedEventIds.filter((x) => x !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!source) return;

    try {
      setIsSubmitting(true);
      setError(null);

      const payload: UpdateLogSourcePayload = {
        name: name.trim(),
        description: description.trim(),
        provider: provider.trim(),
        channel: channel.trim(),
        filter_rules: {
          included_event_ids: includedEventIds,
          max_batch_size: maxBatchSize,
          flush_interval_sec: flushInterval,
        },
      };

      const updated = await updateLogSource(authFetch, source.source_id, payload);
      toast.success(
        `Updated parameters for log source ${updated.source_id}.`,
        'Configuration Saved'
      );
      onSaved(updated);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to update log source configuration');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || !source) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/60 cursor-pointer"
        />

        {/* Modal Surface */}
        <motion.div
          initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className="relative z-10 w-full max-w-lg rounded-2xl border border-[#E4E2DC] dark:border-[#1E222B] bg-white dark:bg-[#0D1017] p-6 shadow-2xl overflow-hidden font-mono"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-[#E4E2DC] dark:border-[#1E222B]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary border border-[var(--line)]">
                <Settings2 className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#181A20] dark:text-[#F4F5F8]">
                  Edit Log Source Configuration
                </h3>
                <span className="text-xs font-mono text-[#646C7B] dark:text-[#A6AFBF]">
                  {source.source_id}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="h-8 w-8 min-h-[32px] min-w-[32px] rounded-lg inline-flex items-center justify-center text-[#646C7B] hover:text-[#181A20] dark:text-[#A6AFBF] dark:hover:text-white hover:bg-[#E4E2DC]/60 dark:hover:bg-white/[0.06] active:scale-[0.94] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              aria-label="Close modal"
            >
              <X className="h-4 w-4 shrink-0" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4 pt-4">
            {error && (
              <div className="p-3 rounded-xl border border-[var(--line)] bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Source Display Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#D4DAE8] mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Domain Controller Security Logs"
                className="h-9.5 w-full rounded-xl border border-slate-300/80 dark:border-white/[0.09] bg-white/50 dark:bg-[#11141C]/60 px-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#646C7B] focus:outline-none focus:border-foreground/50 focus:ring-1 focus:ring-foreground/20 transition-all shadow-xs"
              />
            </div>

            {/* Channel & Provider */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#D4DAE8] mb-1.5">
                  Event Channel
                </label>
                <input
                  type="text"
                  required
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                  className="h-9.5 w-full rounded-xl border border-slate-300/80 dark:border-white/[0.09] bg-white/50 dark:bg-[#11141C]/60 px-3 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-foreground/50 focus:ring-1 focus:ring-foreground/20 transition-all shadow-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#D4DAE8] mb-1.5">
                  Log Provider
                </label>
                <input
                  type="text"
                  required
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="h-9.5 w-full rounded-xl border border-slate-300/80 dark:border-white/[0.09] bg-white/50 dark:bg-[#11141C]/60 px-3 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-foreground/50 focus:ring-1 focus:ring-foreground/20 transition-all shadow-xs"
                />
              </div>
            </div>

            {/* Ingestion Filter Event IDs */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#D4DAE8]">
                Included Event IDs
              </label>

              {/* Quick Select Preset Tags */}
              <div className="flex flex-wrap gap-1.5">
                {COMMON_TAGS.map((tag) => {
                  const isSelected = includedEventIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => handleToggleEventTag(tag.id)}
                      className={cn(
                        'px-2 py-0.5 rounded-md text-[11px] font-mono border inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]',
                        isSelected
                          ? 'border-[var(--glass-border-highlight)] bg-primary/10 text-primary dark:text-white font-semibold'
                          : 'border-slate-200 dark:border-white/[0.08] bg-slate-100/50 dark:bg-white/[0.02] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      )}
                    >
                      {isSelected ? <Check className="h-3 w-3 mr-1 shrink-0" /> : <Plus className="h-3 w-3 mr-1 shrink-0" />}
                      {tag.label}
                    </button>
                  );
                })}
              </div>

              {/* Add Custom ID */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="number"
                  value={newEventIdInput}
                  onChange={(e) => setNewEventIdInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddEventId();
                    }
                  }}
                  placeholder="Add custom Event ID (e.g. 4104)..."
                  className="h-8 flex-1 rounded-lg border border-slate-300/80 dark:border-white/[0.09] bg-white/50 dark:bg-[#11141C]/60 px-2.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-foreground/50 shadow-xs"
                />
                <button
                  type="button"
                  onClick={handleAddEventId}
                  className="h-8 px-3 rounded-lg border border-slate-300 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] inline-flex items-center justify-center gap-1 whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" />
                  <span>Add</span>
                </button>
              </div>

              {/* Current Active List */}
              <div className="flex flex-wrap gap-1.5 p-2 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-black/20 min-h-[36px]">
                {includedEventIds.map((id) => (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-white dark:bg-white/[0.07] border border-slate-300/70 dark:border-white/10 text-slate-900 dark:text-white"
                  >
                    <span>{id}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveEventId(id)}
                      className="text-slate-400 hover:text-rose-500 cursor-pointer ml-0.5 p-0.5 rounded active:scale-[0.94] transition-all focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--fg)]"
                      aria-label={`Remove event id ${id}`}
                    >
                      <X className="h-3 w-3 shrink-0" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Batch & Flush Cadence */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-[#A6AFBF] mb-1">
                  Batch Size Limit (1-100)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={maxBatchSize}
                  onChange={(e) => setMaxBatchSize(Number(e.target.value))}
                  className="h-9 w-full rounded-xl border border-slate-300/80 dark:border-white/[0.09] bg-white/50 dark:bg-[#11141C]/60 px-3 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-foreground/50 shadow-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-[#A6AFBF] mb-1">
                  Flush Interval (Seconds)
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={flushInterval}
                  onChange={(e) => setFlushInterval(Number(e.target.value))}
                  className="h-9 w-full rounded-xl border border-slate-300/80 dark:border-white/[0.09] bg-white/50 dark:bg-[#11141C]/60 px-3 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-foreground/50 shadow-xs"
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#E4E2DC] dark:border-[#1E222B]">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-mono font-medium border border-[#E4E2DC] dark:border-[#292E3A] text-[#181A20] dark:text-[#D4DAE8] hover:bg-[#F2EFE9] dark:hover:bg-[#1E222B] inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-mono font-semibold bg-[#E52D20] hover:bg-[#c92115] dark:bg-[#F04444] dark:hover:bg-[#d63b3b] text-white whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-xs cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
