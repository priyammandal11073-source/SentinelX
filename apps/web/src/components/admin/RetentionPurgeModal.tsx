import React, { useState } from 'react';
import { motion } from 'motion/react';
import { X, Trash2, AlertTriangle, ShieldCheck, Database, Calendar } from 'lucide-react';
import { RetentionSummaryData } from '../../types/admin';

interface RetentionPurgeModalProps {
  isOpen: boolean;
  onClose: () => void;
  summary: RetentionSummaryData | null;
  onConfirmLivePurge: () => Promise<void>;
  isLoading: boolean;
}

export const RetentionPurgeModal: React.FC<RetentionPurgeModalProps> = ({
  isOpen,
  onClose,
  summary,
  onConfirmLivePurge,
  isLoading,
}) => {
  const [confirmationCode, setConfirmationCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !summary) return null;

  const totalEligible = Object.values(summary.targets).reduce((acc, t) => acc + t.eligible, 0);

  const handleExecute = async () => {
    if (confirmationCode.trim() !== 'CONFIRM_PURGE') {
      setError('You must type CONFIRM_PURGE exactly to proceed with live data deletion.');
      return;
    }
    setError(null);
    try {
      await onConfirmLivePurge();
      setConfirmationCode('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Retention purge failed');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 animate-in fade-in duration-200">
      <div className="bg-card border border-border w-full max-w-lg rounded-xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/40">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-destructive/10 text-destructive">
              <Trash2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">Execute Data Retention Purge</h2>
              <p className="text-xs text-muted-foreground">Permanent cleanup of aged security telemetry</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted active:scale-[0.94] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="Close modal"
          >
            <X className="h-5 w-5 shrink-0" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs font-medium">
              {error}
            </div>
          )}

          {/* Evidence Preservation Guarantee Callout */}
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-start gap-2.5">
            <ShieldCheck className="h-5 w-5 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Automated Forensic & Incident Preservation:</span>
              <p className="mt-0.5 text-[11px] opacity-90">
                {summary.preserved_records_count} active security event(s) and forensic evidence artifact(s)
                are linked to open incidents and have been strictly excluded from deletion.
              </p>
            </div>
          </div>

          {/* Breakdown Table */}
          <div className="rounded-lg border border-border bg-background overflow-hidden">
            <div className="p-3 bg-muted/30 border-b border-border text-xs font-bold text-foreground flex items-center gap-1.5">
              <Database className="h-4 w-4 text-primary" />
              <span>Dry-Run Analysis Breakdown</span>
            </div>
            <div className="divide-y divide-border text-xs">
              {Object.entries(summary.targets).map(([key, data]) => (
                <div key={key} className="p-3 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-foreground capitalize">
                      {key.replace('_', ' ')}
                    </div>
                    <div className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                      <Calendar className="h-3 w-3" /> Cutoff: {new Date(data.cutoff).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-foreground text-sm">
                      {data.eligible.toLocaleString()}
                    </span>
                    <span className="text-[10px] text-muted-foreground ml-1">records eligible</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Confirmation Warning */}
          <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <strong>Destructive Action:</strong> Proceeding will permanently delete {totalEligible.toLocaleString()} records
              from MongoDB. To authorize, type <span className="font-mono font-bold">CONFIRM_PURGE</span> below.
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">
              Type &quot;CONFIRM_PURGE&quot; to authorize:
            </label>
            <input
              type="text"
              value={confirmationCode}
              onChange={(e) => setConfirmationCode(e.target.value)}
              placeholder="CONFIRM_PURGE"
              className="w-full h-9 px-3 rounded-lg border border-border bg-background text-foreground text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-destructive"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <motion.button
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.975 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="group relative overflow-hidden px-3.5 py-2 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold text-muted-foreground hover:text-foreground inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="relative z-10">Cancel</span>
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.975 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              type="button"
              onClick={handleExecute}
              disabled={isLoading || confirmationCode !== 'CONFIRM_PURGE'}
              className="group relative overflow-hidden px-4 py-2 rounded-lg bg-destructive hover:bg-destructive/90 text-destructive-foreground text-xs font-bold inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors shadow-sm disabled:opacity-40 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-destructive"
            >
              <span className="relative z-10">{isLoading ? 'Purging Records...' : 'Execute Live Purge'}</span>
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
};
