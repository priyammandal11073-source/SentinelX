import React, { useState } from 'react';
import { AlertTriangle, Loader2, Trash2 } from '../icons';
import { ILogSource, LogSourceDetails } from '../../types/logSource';
import { deleteLogSource } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import { MotionModal } from '../common';

interface DeleteSourceModalProps {
  source: ILogSource | LogSourceDetails | null;
  isOpen: boolean;
  onClose: () => void;
  onDeleted: (sourceId: string) => void;
}

export const DeleteSourceModal: React.FC<DeleteSourceModalProps> = ({
  source,
  isOpen,
  onClose,
  onDeleted,
}) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();

  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!source) return;

    try {
      setIsDeleting(true);
      setError(null);
      await deleteLogSource(authFetch, source.source_id);
      toast.success(
        `Removed ${source.name} from monitoring inventory.`,
        'Log Source Removed'
      );
      onDeleted(source.source_id);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to remove log source');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <MotionModal
      isOpen={isOpen && Boolean(source)}
      onClose={onClose}
      maxWidthClassName="max-w-md"
      ariaLabel="Remove Log Source"
      className="p-6 overflow-hidden font-mono"
    >
      {source && (
        <>
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#790B13]/10 text-[#790B13] dark:text-[#FFF0DC] border border-[var(--line)]">
              <AlertTriangle className="h-5 w-5" />
            </div>

            <div className="flex-1">
              <h3 className="text-base font-bold text-[#0B090A] dark:text-[#FFF0DC]">
                Remove Log Source
              </h3>
              <p className="text-xs text-[#4A111A] dark:text-[#FFF0DC]/70 mt-1.5 leading-relaxed">
                Are you sure you want to remove <span className="font-semibold text-[#0B090A] dark:text-[#FFF0DC]">{source.name}</span> (<span className="font-mono text-[11px]">{source.channel}</span>)?
              </p>
              <div className="mt-2 text-[11px] text-[#4A111A] dark:text-[#FFF0DC] bg-[#4A111A]/10 p-2.5 rounded-lg border border-[#4A111A]/20">
                Warning: SentinelX will stop ingesting events from this channel. Previously ingested historical events will remain in the database.
              </div>
            </div>
          </div>

          {error && (
            <div className="mt-4 p-2.5 rounded-lg border border-[var(--line)] bg-[#790B13] dark:bg-[#790B13]/10 text-[#790B13] dark:text-[#FFF0DC] text-xs">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-5 mt-5 border-t border-[#4A111A]/20 dark:border-[#4A111A]/45">
            <button
              type="button"
              disabled={isDeleting}
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-mono font-medium border border-[#4A111A]/20 dark:border-[#4A111A]/50 text-[#0B090A] dark:text-[#FFF0DC] hover:bg-[#FFF0DC] dark:hover:bg-[#171416] inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={isDeleting}
              onClick={handleDelete}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-mono font-semibold bg-[#790B13] hover:bg-[#790B13] dark:bg-[#790B13] dark:hover:bg-[#790B13] text-[#FFF0DC] whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-xs cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-destructive"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                  <span>Removing...</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Confirm Removal</span>
                </>
              )}
            </button>
          </div>
        </>
      )}
    </MotionModal>
  );
};
