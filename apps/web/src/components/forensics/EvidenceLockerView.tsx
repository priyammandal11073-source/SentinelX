import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  FileCheck2,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Plus,
  Copy,
  Check,
  Trash2,
  History,
  FileCode,
  HardDrive,
  Cpu,
  Radio,
  FileText,
  Key,
  X,
  RefreshCw,
  Clock,
} from '../icons';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import {
  getIncidentEvidence,
  createIncidentEvidence,
  verifyEvidenceIntegrity,
  deleteIncidentEvidence,
} from '../../services/api';
import {
  IInvestigationEvidence,
  CreateEvidencePayload,
  EvidenceType,
} from '../../types/forensics';
import { AnimatedSelect, ConfirmActionModal } from '../common';
import { cn } from '../../lib/utils';

interface EvidenceLockerViewProps {
  incidentId: string;
}

export const EvidenceLockerView: React.FC<EvidenceLockerViewProps> = ({ incidentId }) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();

  const [evidenceList, setEvidenceList] = useState<IInvestigationEvidence[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [historyEvidence, setHistoryEvidence] = useState<IInvestigationEvidence | null>(null);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  // New Evidence Form state
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<EvidenceType>('memory_dump');
  const [newDescription, setNewDescription] = useState('');
  const [newEndpoint, setNewEndpoint] = useState('');
  const [newRecordRef, setNewRecordRef] = useState('');
  const [newFileName, setNewFileName] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchEvidence = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getIncidentEvidence(authFetch, incidentId);
      setEvidenceList(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load forensic evidence');
    } finally {
      setIsLoading(false);
    }
  }, [authFetch, incidentId]);

  useEffect(() => {
    fetchEvidence();
  }, [fetchEvidence]);

  const handleCopyHash = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(hash);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  const handleVerify = async (evidence: IInvestigationEvidence) => {
    setVerifyingId(evidence.evidence_id);
    try {
      const res = await verifyEvidenceIntegrity(authFetch, incidentId, evidence.evidence_id);
      setEvidenceList((prev) =>
        prev.map((e) => (e.evidence_id === evidence.evidence_id ? res.evidence : e))
      );

      if (res.is_valid) {
        toast.success(
          'Cryptographic integrity verified! Deterministic SHA-256 match confirmed.',
          `Evidence: ${evidence.title}`
        );
      } else {
        toast.error(
          'INTEGRITY MISMATCH DETECTED! Computed SHA-256 does not match recorded digest.',
          `Evidence: ${evidence.title}`
        );
      }
    } catch (err: any) {
      toast.error('Verification failed', err.message);
    } finally {
      setVerifyingId(null);
    }
  };

  const [pendingDeleteEvidenceId, setPendingDeleteEvidenceId] = useState<string | null>(null);
  const [isDeletingEvidence, setIsDeletingEvidence] = useState(false);

  const handleDelete = (evidenceId: string) => {
    setPendingDeleteEvidenceId(evidenceId);
  };

  const executeDeleteEvidence = async () => {
    if (!pendingDeleteEvidenceId) return;
    setIsDeletingEvidence(true);
    try {
      await deleteIncidentEvidence(authFetch, incidentId, pendingDeleteEvidenceId);
      setEvidenceList((prev) => prev.filter((e) => e.evidence_id !== pendingDeleteEvidenceId));
      toast.success('Evidence deleted from investigation locker');
      setPendingDeleteEvidenceId(null);
    } catch (err: any) {
      toast.error('Failed to delete evidence', err.message);
    } finally {
      setIsDeletingEvidence(false);
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      toast.error('Evidence title is required');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: CreateEvidencePayload = {
        title: newTitle.trim(),
        evidence_type: newType,
        description: newDescription.trim() || undefined,
        source_endpoint_id: newEndpoint.trim() || undefined,
        source_record_ref: newRecordRef.trim() || undefined,
        file_name: newFileName.trim() || undefined,
        content_snapshot: newContent || undefined,
        collection_notes: newNotes.trim() || undefined,
      };

      const created = await createIncidentEvidence(authFetch, incidentId, payload);
      setEvidenceList((prev) => [created, ...prev]);
      toast.success('Evidence preserved in forensic locker', `SHA-256: ${created.sha256_hash.slice(0, 16)}...`);

      // Reset form
      setNewTitle('');
      setNewDescription('');
      setNewEndpoint('');
      setNewRecordRef('');
      setNewFileName('');
      setNewContent('');
      setNewNotes('');
      setIsAddModalOpen(false);
    } catch (err: any) {
      toast.error('Failed to preserve evidence', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getTypeIcon = (type: EvidenceType) => {
    switch (type) {
      case 'memory_dump':
        return Cpu;
      case 'pcap':
      case 'network_flow':
        return Radio;
      case 'disk_image':
        return HardDrive;
      case 'log_snippet':
        return FileText;
      case 'credential_artifact':
        return Key;
      default:
        return FileCode;
    }
  };

  return (
    <div className="space-y-4">
      {/* Top action bar */}
      <div className="flex items-center justify-between gap-3 bg-surface-elevated/40 backdrop-blur-md p-3.5 rounded-xl border border-glass-border">
        <div>
          <h3 className="text-xs font-semibold text-foreground tracking-tight">
            Forensic Evidence Locker
          </h3>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Preserve and cryptographically verify digital evidence with SHA-256 integrity proofs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[0.975] transition-all shadow-sm leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Plus className="h-3.5 w-3.5" />
            Preserve Evidence
          </button>
          <button
            onClick={fetchEvidence}
            className="inline-flex items-center justify-center p-1.5 rounded-lg bg-surface/80 border border-border text-muted-foreground hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            title="Refresh Evidence"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 text-xs bg-[#790B13]/10 border border-[var(--line)] rounded-xl text-[#790B13] dark:text-[#FFF0DC] flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Evidence Grid / List */}
      {isLoading && evidenceList.length === 0 ? (
        <div className="p-12 text-center text-xs font-mono text-muted-foreground">
          <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-primary" />
          Loading preserved evidence artifacts...
        </div>
      ) : evidenceList.length === 0 ? (
        <div className="p-12 text-center text-xs text-muted-foreground bg-surface-elevated/20 rounded-xl border border-dashed border-border">
          <FileCheck2 className="h-8 w-8 mx-auto mb-2 text-muted-foreground/60" />
          <p className="font-semibold text-foreground">No evidence items recorded yet</p>
          <p className="mt-1">
            Capture memory dumps, network PCAPs, files, or log snippets to maintain chain of custody.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {evidenceList.map((ev) => {
            const Icon = getTypeIcon(ev.evidence_type);
            const isVerifying = verifyingId === ev.evidence_id;

            return (
              <motion.div
                key={ev.evidence_id}
                layout
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-surface-elevated/50 border border-glass-border hover:border-glass-border-highlight rounded-xl p-4 flex flex-col justify-between shadow-sm transition-all"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-surface border border-border text-primary shrink-0">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[11px] font-bold text-primary">
                            {ev.evidence_id}
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase bg-surface border border-border text-muted-foreground">
                            {ev.evidence_type.replace('_', ' ')}
                          </span>
                        </div>
                        <h4 className="text-xs font-semibold text-foreground line-clamp-1 mt-0.5">
                          {ev.title}
                        </h4>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <div>
                      {ev.verification_status === 'verified' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30">
                          <ShieldCheck className="h-3 w-3" />
                          VERIFIED
                        </span>
                      ) : ev.verification_status === 'mismatch' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-[#790B13]/15 text-[#790B13] dark:text-[#FFF0DC] border border-[#790B13]/25">
                          <ShieldAlert className="h-3 w-3" strokeWidth={1.75} />
                          MISMATCH
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-[#4A111A]/15 text-[#4A111A] dark:text-[#FFF0DC] border border-[#4A111A]/30">
                          <Clock className="h-3 w-3" />
                          UNVERIFIED
                        </span>
                      )}
                    </div>
                  </div>

                  {ev.description && (
                    <p className="text-xs text-muted-foreground mb-3 line-clamp-2 leading-relaxed">
                      {ev.description}
                    </p>
                  )}

                  {/* SHA-256 Box */}
                  <div className="bg-surface/90 border border-border rounded-lg p-2 font-mono text-[11px] flex items-center justify-between gap-2 mb-3">
                    <div className="min-w-0 flex items-center gap-1.5">
                      <span className="text-muted-foreground text-[10px] uppercase font-bold shrink-0">
                        SHA-256:
                      </span>
                      <span className="text-foreground truncate font-mono text-[10px]" title={ev.sha256_hash}>
                        {ev.sha256_hash}
                      </span>
                    </div>

                    <button
                      onClick={() => handleCopyHash(ev.sha256_hash)}
                      className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-surface-elevated shrink-0 transition-colors"
                      title="Copy SHA-256 Hash"
                    >
                      {copiedHash === ev.sha256_hash ? (
                        <Check className="h-3.5 w-3.5 text-[#4A111A]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  {/* Metadata Chips */}
                  <div className="grid grid-cols-2 gap-2 text-[10px] font-mono text-muted-foreground mb-3">
                    <div>
                      <span>Source Host: </span>
                      <span className="text-foreground">{ev.source_endpoint_id || 'N/A'}</span>
                    </div>
                    <div>
                      <span>Collector: </span>
                      <span className="text-foreground">{ev.collected_by}</span>
                    </div>
                    <div>
                      <span>Collected At: </span>
                      <span className="text-foreground">
                        {new Date(ev.collected_at).toLocaleDateString()}
                      </span>
                    </div>
                    <div>
                      <span>Size: </span>
                      <span className="text-foreground">
                        {ev.file_size ? `${ev.file_size} B` : 'Snapshot'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="pt-2.5 border-t border-border/40 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setHistoryEvidence(ev)}
                      className="inline-flex items-center justify-center gap-1 text-[11px] text-muted-foreground hover:text-foreground px-2 py-1 rounded-lg bg-surface/60 border border-border transition-all active:scale-[0.975] leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <History className="h-3 w-3" />
                      Audit ({ev.verification_history?.length || 0})
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleVerify(ev)}
                      disabled={isVerifying}
                      className={cn(
                        'inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-all shadow-sm active:scale-[0.975] leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                        isVerifying
                          ? 'opacity-60 cursor-not-allowed'
                          : 'bg-primary/10 hover:bg-primary/20 text-primary border-[var(--line)]'
                      )}
                    >
                      <ShieldCheck className={cn('h-3.5 w-3.5', isVerifying && 'animate-spin')} />
                      {isVerifying ? 'Verifying...' : 'Verify Integrity'}
                    </button>

                    <button
                      onClick={() => handleDelete(ev.evidence_id)}
                      className="inline-flex items-center justify-center p-1.5 rounded-lg text-muted-foreground hover:text-[#790B13] hover:bg-[#790B13]/10 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)]"
                      title="Delete Evidence"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Add Evidence Modal */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B090A]/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg rounded-2xl border border-glass-border bg-surface-elevated p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="h-5 w-5 text-primary" />
                  <h3 className="text-sm font-semibold text-foreground">
                    Preserve Digital Evidence
                  </h3>
                </div>
                <button
                  onClick={() => setIsAddModalOpen(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleAddSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-foreground mb-1">Evidence Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Memory Dump of Suspicious PowerShell PID 2450"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border focus:ring-1 focus:ring-primary text-foreground"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-foreground mb-1">Evidence Type</label>
                    <AnimatedSelect
                      value={newType}
                      onChange={(val) => setNewType(val as EvidenceType)}
                      options={[
                        { value: 'memory_dump', label: 'Memory Dump' },
                        { value: 'file', label: 'File Artifact' },
                        { value: 'pcap', label: 'PCAP Packet Capture' },
                        { value: 'log_snippet', label: 'Log Snippet' },
                        { value: 'disk_image', label: 'Disk Image' },
                        { value: 'credential_artifact', label: 'Credential Artifact' },
                        { value: 'process_dump', label: 'Process Dump' },
                        { value: 'network_flow', label: 'Network Flow' },
                        { value: 'other', label: 'Other' },
                      ]}
                      size="md"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-foreground mb-1">Source Host</label>
                    <input
                      type="text"
                      placeholder="e.g. WS-FINANCE-01"
                      value={newEndpoint}
                      onChange={(e) => setNewEndpoint(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border focus:ring-1 focus:ring-primary text-foreground"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-foreground mb-1">File Name</label>
                    <input
                      type="text"
                      placeholder="e.g. powershell_dump.raw"
                      value={newFileName}
                      onChange={(e) => setNewFileName(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border focus:ring-1 focus:ring-primary text-foreground"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-foreground mb-1">Record Reference</label>
                    <input
                      type="text"
                      placeholder="e.g. evt-uuid or alert_id"
                      value={newRecordRef}
                      onChange={(e) => setNewRecordRef(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border focus:ring-1 focus:ring-primary text-foreground"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-foreground mb-1">
                    Content Snapshot / Hashable Payload
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Paste base64 payload, raw log snippet, or artifact content. SHA-256 will be deterministically calculated at ingestion."
                    value={newContent}
                    onChange={(e) => setNewContent(e.target.value)}
                    className="w-full font-mono text-[11px] px-3 py-1.5 rounded-lg bg-surface border border-border focus:ring-1 focus:ring-primary text-foreground"
                  />
                </div>

                <div>
                  <label className="block font-medium text-foreground mb-1">Description & Notes</label>
                  <textarea
                    rows={2}
                    placeholder="Forensic acquisition notes, physical chain of custody location..."
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border focus:ring-1 focus:ring-primary text-foreground"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg border border-border text-muted-foreground hover:bg-surface active:scale-[0.975] transition-all leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center justify-center px-4 py-1.5 rounded-lg bg-primary text-primary-foreground font-semibold hover:bg-primary/90 active:scale-[0.975] transition-all shadow-sm disabled:opacity-50 leading-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {isSubmitting ? 'Preserving...' : 'Save & Presume Hash'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Verification History Modal */}
      <AnimatePresence>
        {historyEvidence && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B090A]/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg rounded-2xl border border-glass-border bg-surface-elevated p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <History className="h-5 w-5 text-primary" />
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      Verification Audit Trail
                    </h3>
                    <p className="text-[11px] font-mono text-muted-foreground">
                      {historyEvidence.evidence_id} - {historyEvidence.title}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setHistoryEvidence(null)}
                  className="inline-flex items-center justify-center p-1 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  aria-label="Close history modal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3">
                {historyEvidence.verification_history?.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-6">
                    No verification checks executed yet for this evidence artifact.
                  </p>
                ) : (
                  historyEvidence.verification_history.map((vh, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-surface/80 border border-border text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span
                          className={cn(
                            'font-bold uppercase px-1.5 py-0.5 rounded text-[10px] border',
                            vh.status === 'verified'
                              ? 'bg-[#4A111A]/15 text-[#4A111A] border-[#4A111A]/30'
                              : 'bg-[#790B13]/15 text-[#790B13] border-[var(--line)]'
                          )}
                        >
                          {vh.status}
                        </span>
                        <span className="font-mono text-muted-foreground">
                          {new Date(vh.verified_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-muted-foreground">{vh.details}</p>
                      <div className="font-mono text-[10px] text-muted-foreground space-y-0.5 pt-1 border-t border-border/40">
                        <div>Verified By: <span className="text-foreground">{vh.verified_by}</span></div>
                        <div className="truncate">Expected: <span className="text-foreground">{vh.expected_hash}</span></div>
                        <div className="truncate">Computed: <span className="text-foreground">{vh.computed_hash}</span></div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmActionModal
        isOpen={Boolean(pendingDeleteEvidenceId)}
        title="Delete preserved evidence"
        description="Permanently remove this evidence item from the investigation locker? This action cannot be undone."
        confirmLabel="Delete Evidence"
        variant="danger"
        isLoading={isDeletingEvidence}
        onConfirm={executeDeleteEvidence}
        onCancel={() => setPendingDeleteEvidenceId(null)}
      />
    </div>
  );
};
