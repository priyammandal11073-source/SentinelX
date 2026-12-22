import React, { useState } from 'react';
import { X, Settings2, Loader2, Plus, Check, AlertCircle } from '../icons';
import { LogSourceDetails, UpdateLogSourcePayload } from '../../types/logSource';
import { updateLogSource } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import { MotionModal } from '../common';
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

  return (
    <MotionModal
      isOpen={isOpen && Boolean(source)}
      onClose={onClose}
      maxWidthClassName="max-w-lg"
      ariaLabel="Edit Log Source Configuration"
      className="p-6 overflow-hidden font-mono"
    >
      {source && (
        <>
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-[#4A111A]/20 dark:border-[#4A111A]/45">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary border border-[var(--line)]">
                <Settings2 className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0B090A] dark:text-[#FFF0DC]">
                  Edit Log Source Configuration
                </h3>
                <span className="text-xs font-mono text-[#4A111A]/75 dark:text-[#FFF0DC]/70">
                  {source.source_id}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="h-8 w-8 min-h-[32px] min-w-[32px] rounded-lg inline-flex items-center justify-center text-[#4A111A]/75 hover:text-[#0B090A] dark:text-[#FFF0DC]/70 dark:hover:text-[#FFF0DC] hover:bg-[#4A111A]/10/60 dark:hover:bg-[#FFF0DC]/[0.06] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
              aria-label="Close modal"
            >
              <X className="h-4 w-4 shrink-0" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4 pt-4">
            {error && (
              <div className="p-3 rounded-xl border border-[var(--line)] bg-[#790B13] dark:bg-[#790B13]/10 text-[#790B13] dark:text-[#FFF0DC] text-xs flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Source Display Name */}
            <div>
              <label className="block text-xs font-semibold text-[#171416] dark:text-[#FFF0DC] mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Domain Controller Security Logs"
                className="h-9.5 w-full rounded-xl border border-[#4A111A]/80 dark:border-[#FFF0DC]/[0.09] bg-[#FFF0DC]/50 dark:bg-[#171416]/60 px-3 text-xs text-[#0B090A] dark:text-[#FFF0DC] placeholder:text-[#4A111A]/60 dark:placeholder:text-[#4A111A]/70 focus:outline-none focus:border-foreground/50 focus:ring-1 focus:ring-foreground/20 transition-all shadow-xs"
              />
            </div>

            {/* Channel & Provider */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#171416] dark:text-[#FFF0DC] mb-1.5">
                  Event Channel
                </label>
                <input
                  type="text"
                  required
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                  className="h-9.5 w-full rounded-xl border border-[#4A111A]/80 dark:border-[#FFF0DC]/[0.09] bg-[#FFF0DC]/50 dark:bg-[#171416]/60 px-3 text-xs font-mono text-[#0B090A] dark:text-[#FFF0DC] focus:outline-none focus:border-foreground/50 focus:ring-1 focus:ring-foreground/20 transition-all shadow-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#171416] dark:text-[#FFF0DC] mb-1.5">
                  Log Provider
                </label>
                <input
                  type="text"
                  required
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="h-9.5 w-full rounded-xl border border-[#4A111A]/80 dark:border-[#FFF0DC]/[0.09] bg-[#FFF0DC]/50 dark:bg-[#171416]/60 px-3 text-xs font-mono text-[#0B090A] dark:text-[#FFF0DC] focus:outline-none focus:border-foreground/50 focus:ring-1 focus:ring-foreground/20 transition-all shadow-xs"
                />
              </div>
            </div>

            {/* Ingestion Filter Event IDs */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#171416] dark:text-[#FFF0DC]">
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
                          ? 'border-[var(--glass-border-highlight)] bg-primary/10 text-primary dark:text-[#FFF0DC] font-semibold'
                          : 'border-[#4A111A]/25 dark:border-[#FFF0DC]/[0.08] bg-[#FFF0DC]/50 dark:bg-[#FFF0DC]/[0.02] text-[#4A111A]/80 dark:text-[#FFF0DC]/70 hover:text-[#0B090A] dark:hover:text-[#FFF0DC]'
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
                  className="h-8 flex-1 rounded-lg border border-[#4A111A]/80 dark:border-[#FFF0DC]/[0.09] bg-[#FFF0DC]/50 dark:bg-[#171416]/60 px-2.5 text-xs text-[#0B090A] dark:text-[#FFF0DC] placeholder:text-[#4A111A]/60 focus:outline-none focus:border-foreground/50 shadow-xs"
                />
                <button
                  type="button"
                  onClick={handleAddEventId}
                  className="h-8 px-3 rounded-lg border border-[#4A111A]/25 dark:border-[#FFF0DC]/10 text-xs font-medium text-[#171416] dark:text-[#FFF0DC] hover:bg-[#FFF0DC] dark:hover:bg-[#FFF0DC]/[0.06] inline-flex items-center justify-center gap-1 whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" />
                  <span>Add</span>
                </button>
              </div>

              {/* Current Active List */}
              <div className="flex flex-wrap gap-1.5 p-2 rounded-xl border border-[#4A111A]/25 dark:border-[#FFF0DC]/[0.08] bg-[#FFF0DC]/50 dark:bg-[#0B090A]/20 min-h-[36px]">
                {includedEventIds.map((id) => (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-[#FFF0DC] dark:bg-[#FFF0DC]/[0.07] border border-[#4A111A]/70 dark:border-[#FFF0DC]/10 text-[#0B090A] dark:text-[#FFF0DC]"
                  >
                    <span>{id}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveEventId(id)}
                      className="text-[#4A111A]/60 hover:text-[#790B13] cursor-pointer ml-0.5 p-0.5 rounded focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--fg)]"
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
                <label className="block text-[11px] font-medium text-[#4A111A]/80 dark:text-[#FFF0DC]/70 mb-1">
                  Batch Size Limit (1-100)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={maxBatchSize}
                  onChange={(e) => setMaxBatchSize(Number(e.target.value))}
                  className="h-9 w-full rounded-xl border border-[#4A111A]/80 dark:border-[#FFF0DC]/[0.09] bg-[#FFF0DC]/50 dark:bg-[#171416]/60 px-3 text-xs font-mono text-[#0B090A] dark:text-[#FFF0DC] focus:outline-none focus:border-foreground/50 shadow-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#4A111A]/80 dark:text-[#FFF0DC]/70 mb-1">
                  Flush Interval (Seconds)
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={flushInterval}
                  onChange={(e) => setFlushInterval(Number(e.target.value))}
                  className="h-9 w-full rounded-xl border border-[#4A111A]/80 dark:border-[#FFF0DC]/[0.09] bg-[#FFF0DC]/50 dark:bg-[#171416]/60 px-3 text-xs font-mono text-[#0B090A] dark:text-[#FFF0DC] focus:outline-none focus:border-foreground/50 shadow-xs"
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#4A111A]/20 dark:border-[#4A111A]/45">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-mono font-medium border border-[#4A111A]/20 dark:border-[#4A111A]/50 text-[#0B090A] dark:text-[#FFF0DC] hover:bg-[#FFF0DC] dark:hover:bg-[#171416] inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-mono font-semibold bg-[#790B13] hover:bg-[#790B13] dark:bg-[#790B13] dark:hover:bg-[#790B13] text-[#FFF0DC] whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-xs cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
        </>
      )}
    </MotionModal>
  );
};
