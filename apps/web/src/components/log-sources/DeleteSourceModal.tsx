import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import { ILogSource, LogSourceDetails } from '../../types/logSource';
import { deleteLogSource } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import { useReducedMotionPreference } from '../../lib/motion';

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
  const isReduced = useReducedMotionPreference();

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
          className="relative z-10 w-full max-w-md rounded-2xl border border-[var(--line)] bg-white dark:bg-[#0D1017] p-6 shadow-2xl overflow-hidden font-mono"
        >
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-[var(--line)]">
              <AlertTriangle className="h-5 w-5" />
            </div>

            <div className="flex-1">
              <h3 className="text-base font-bold text-[#181A20] dark:text-[#F4F5F8]">
                Remove Log Source
              </h3>
              <p className="text-xs text-[#4A5160] dark:text-[#A6AFBF] mt-1.5 leading-relaxed">
                Are you sure you want to remove <span className="font-semibold text-[#181A20] dark:text-white">{source.name}</span> (<span className="font-mono text-[11px]">{source.channel}</span>)?
              </p>
              <div className="mt-2 text-[11px] text-amber-700 dark:text-[#F5B83D] bg-amber-500/10 p-2.5 rounded-lg border border-amber-500/20">
                Warning: SentinelX will stop ingesting events from this channel. Previously ingested historical events will remain in the database.
              </div>
            </div>
          </div>

          {error && (
            <div className="mt-4 p-2.5 rounded-lg border border-[var(--line)] bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 text-xs">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-5 mt-5 border-t border-[#E4E2DC] dark:border-[#1E222B]">
            <button
              type="button"
              disabled={isDeleting}
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-mono font-medium border border-[#E4E2DC] dark:border-[#292E3A] text-[#181A20] dark:text-[#D4DAE8] hover:bg-[#F2EFE9] dark:hover:bg-[#1E222B] inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={isDeleting}
              onClick={handleDelete}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-mono font-semibold bg-[#E52D20] hover:bg-[#c92115] dark:bg-[#F04444] dark:hover:bg-[#d63b3b] text-white whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-xs cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-destructive"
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
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
