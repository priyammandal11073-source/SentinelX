import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  FileText,
  Printer,
  Download,
  Plus,
  Edit2,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  X,
  RefreshCw,
  Award,
  FileCheck2,
} from '../icons';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../toast/ToastContext';
import {
  getIncidentFindings,
  createIncidentFinding,
  updateIncidentFinding,
  deleteIncidentFinding,
  getForensicReport,
} from '../../services/api';
import {
  IInvestigationFinding,
  CreateFindingPayload,
  FindingCategory,
  FindingConfidence,
  FindingVerificationStatus,
  IForensicReport,
} from '../../types/forensics';
import { AnimatedSelect, ConfirmActionModal } from '../common';
import { cn } from '../../lib/utils';

interface FindingsAndReportViewProps {
  incidentId: string;
}

export const FindingsAndReportView: React.FC<FindingsAndReportViewProps> = ({ incidentId }) => {
  const { authFetch } = useAuth();
  const { toast } = useToast();

  const [activeSubTab, setActiveSubTab] = useState<'findings' | 'dossier'>('findings');
  const [findings, setFindings] = useState<IInvestigationFinding[]>([]);
  const [report, setReport] = useState<IForensicReport | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Finding Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingFinding, setEditingFinding] = useState<IInvestigationFinding | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<FindingCategory>('root_cause');
  const [confidence, setConfidence] = useState<FindingConfidence>('high');
  const [verificationStatus, setVerificationStatus] = useState<FindingVerificationStatus>('confirmed');
  const [mitreId, setMitreId] = useState('');
  const [mitreName, setMitreName] = useState('');
  const [mitreTactic, setMitreTactic] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchFindings = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getIncidentFindings(authFetch, incidentId);
      setFindings(data);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch forensic findings');
    } finally {
      setIsLoading(false);
    }
  }, [authFetch, incidentId]);

  const fetchReport = useCallback(async () => {
    try {
      const rep = await getForensicReport(authFetch, incidentId);
      setReport(rep);
    } catch (err: any) {
      console.error('Failed to load forensic dossier report:', err);
    }
  }, [authFetch, incidentId]);

  useEffect(() => {
    fetchFindings();
    fetchReport();
  }, [fetchFindings, fetchReport]);

  const handleOpenAdd = () => {
    setEditingFinding(null);
    setTitle('');
    setDescription('');
    setCategory('root_cause');
    setConfidence('high');
    setVerificationStatus('confirmed');
    setMitreId('');
    setMitreName('');
    setMitreTactic('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (f: IInvestigationFinding) => {
    setEditingFinding(f);
    setTitle(f.title);
    setDescription(f.description);
    setCategory(f.category);
    setConfidence(f.confidence);
    setVerificationStatus(f.verification_status);
    setMitreId(f.mitre_technique_id || '');
    setMitreName(f.mitre_technique_name || '');
    setMitreTactic(f.mitre_tactic || '');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      toast.error('Title and description are required');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: CreateFindingPayload = {
        title: title.trim(),
        description: description.trim(),
        category,
        confidence,
        verification_status: verificationStatus,
        mitre_technique_id: mitreId.trim() || undefined,
        mitre_technique_name: mitreName.trim() || undefined,
        mitre_tactic: mitreTactic.trim() || undefined,
      };

      if (editingFinding) {
        const updated = await updateIncidentFinding(
          authFetch,
          incidentId,
          editingFinding.finding_id,
          payload
        );
        setFindings((prev) =>
          prev.map((f) => (f.finding_id === updated.finding_id ? updated : f))
        );
        toast.success('Finding updated successfully');
      } else {
        const created = await createIncidentFinding(authFetch, incidentId, payload);
        setFindings((prev) => [created, ...prev]);
        toast.success('New forensic finding documented');
      }

      setIsModalOpen(false);
      fetchReport(); // Refresh report data
    } catch (err: any) {
      toast.error('Failed to save finding', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const [pendingDeleteFindingId, setPendingDeleteFindingId] = useState<string | null>(null);
  const [isDeletingFinding, setIsDeletingFinding] = useState(false);

  const handleDelete = (findingId: string) => {
    setPendingDeleteFindingId(findingId);
  };

  const executeDeleteFinding = async () => {
    if (!pendingDeleteFindingId) return;
    setIsDeletingFinding(true);
    try {
      await deleteIncidentFinding(authFetch, incidentId, pendingDeleteFindingId);
      setFindings((prev) => prev.filter((f) => f.finding_id !== pendingDeleteFindingId));
      toast.success('Finding deleted');
      setPendingDeleteFindingId(null);
      fetchReport();
    } catch (err: any) {
      toast.error('Failed to delete finding', err.message);
    } finally {
      setIsDeletingFinding(false);
    }
  };

  // Export handlers
  const handlePrint = () => {
    window.print();
  };

  const handleDownloadJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sentinelx_forensic_dossier_${incidentId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Forensic report downloaded (JSON)');
  };

  const handleDownloadMarkdown = () => {
    if (!report) return;
    const md = `# SentinelX Digital Forensics Dossier: ${report.incident.title}
**Incident ID:** ${report.incident.incident_id}
**Report ID:** ${report.report_metadata.report_id}
**Generated At:** ${report.report_metadata.generated_at}
**Severity / Priority:** ${report.incident.severity} / ${report.incident.priority}
**Status:** ${report.incident.status} | **Classification:** ${report.incident.classification}

---

## Executive Summary
${report.incident.description}

## Incident Metrics
- Total Alerts: ${report.metrics.total_alerts}
- Affected Endpoints: ${report.metrics.affected_endpoints_count}
- Affected Users: ${report.metrics.affected_users_count}
- Preserved Evidence: ${report.metrics.total_evidence_collected} (${report.metrics.evidence_verified_count} cryptographically verified)
- Documented Findings: ${report.metrics.total_findings}

---

## Cryptographic Evidence Ledger (SHA-256)
${report.evidence_ledger
  .map(
    (e) => `### ${e.title} (${e.evidence_id})
- **Type:** ${e.type}
- **SHA-256 Digest:** \`${e.sha256_hash}\`
- **Integrity Status:** ${e.verification_status.toUpperCase()}
- **Collected At:** ${e.collected_at} by ${e.collected_by}`
  )
  .join('\n\n')}

---

## Investigation Findings
${report.findings
  .map(
    (f) => `### ${f.title} (${f.finding_id})
- **Category:** ${f.category}
- **Confidence:** ${f.confidence.toUpperCase()}
- **Status:** ${f.verification_status}
${f.mitre_technique_id ? `- **MITRE ATT&CK:** ${f.mitre_technique_id} (${f.mitre_technique_name})` : ''}

${f.description}`
  )
  .join('\n\n')}

---

## Chain of Custody & Legal Attestation
> ${report.chain_of_custody_statement.statement}
**Sign-off:** ${report.chain_of_custody_statement.sign_off}
`;

    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sentinelx_forensic_dossier_${incidentId}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Forensic report downloaded (Markdown)');
  };

  return (
    <div className="space-y-4">
      {/* Subtab Navigation Bar */}
      <div className="flex items-center justify-between gap-3 bg-surface-elevated/40 p-3.5 rounded-xl border border-glass-border">
        <div className="flex items-center bg-surface/80 rounded-lg p-0.5 border border-border text-xs">
          <button
            onClick={() => setActiveSubTab('findings')}
            className={cn(
              'px-3 py-1.5 rounded-md font-semibold transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none active:scale-[0.98]',
              activeSubTab === 'findings'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Award className="h-3.5 w-3.5" />
            Structured Findings ({findings.length})
          </button>
          <button
            onClick={() => {
              setActiveSubTab('dossier');
              fetchReport();
            }}
            className={cn(
              'px-3 py-1.5 rounded-md font-semibold transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none active:scale-[0.98]',
              activeSubTab === 'dossier'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <FileText className="h-3.5 w-3.5" />
            Printable Dossier Report
          </button>
        </div>

        {activeSubTab === 'findings' ? (
          <button
            onClick={handleOpenAdd}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-sm"
          >
            <Plus className="h-3.5 w-3.5" />
            Document Finding
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadJson}
              className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs rounded-lg bg-surface border border-border text-foreground hover:bg-surface-elevated whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all"
            >
              <Download className="h-3 w-3" />
              JSON
            </button>
            <button
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs rounded-lg bg-surface border border-border text-foreground hover:bg-surface-elevated whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all"
            >
              <Download className="h-3 w-3" />
              Markdown
            </button>
            <button
              onClick={handlePrint}
              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-sm"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Export PDF
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3 text-xs bg-[#790B13]/10 border border-[var(--line)] rounded-xl text-[#790B13] dark:text-[#FFF0DC] flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* SUBTAB 1: FINDINGS LIST */}
      {activeSubTab === 'findings' && (
        <div className="space-y-3">
          {isLoading && findings.length === 0 ? (
            <div className="p-12 text-center text-xs font-mono text-muted-foreground">
              <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-primary" />
              Loading forensic findings...
            </div>
          ) : findings.length === 0 ? (
            <div className="p-12 text-center text-xs text-muted-foreground bg-surface-elevated/20 rounded-xl border border-dashed border-border">
              <Award className="h-8 w-8 mx-auto mb-2 text-muted-foreground/60" />
              <p className="font-semibold text-foreground">No investigation findings documented</p>
              <p className="mt-1">
                Document root cause analyses, lateral movement evidence, and remediation advice.
              </p>
            </div>
          ) : (
            findings.map((f) => (
              <motion.div
                key={f.finding_id}
                layout
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-surface-elevated/50 border border-glass-border hover:border-glass-border-highlight rounded-xl p-4 space-y-2 shadow-sm transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[11px] font-bold text-primary">
                        {f.finding_id}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-surface border border-border text-muted-foreground">
                        {f.category.replace('_', ' ')}
                      </span>
                      <span
                        className={cn(
                          'px-1.5 py-0.5 rounded text-[10px] font-bold uppercase border',
                          f.confidence === 'confirmed'
                            ? 'bg-[#4A111A]/15 text-[#4A111A] border-[#4A111A]/30'
                            : f.confidence === 'high'
                            ? 'bg-[#4A111A]/15 text-[#4A111A] border-[#4A111A]/30'
                            : 'bg-[#4A111A]/15 text-[#4A111A]/80 border-[#4A111A]/30'
                        )}
                      >
                        Confidence: {f.confidence}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono text-muted-foreground bg-surface/80 border border-border">
                        Status: {f.verification_status}
                      </span>
                    </div>

                    <h4 className="text-sm font-semibold text-foreground mt-1.5 tracking-tight">
                      {f.title}
                    </h4>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleOpenEdit(f)}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface inline-flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                      title="Edit Finding"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(f.finding_id)}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-[#790B13] hover:bg-[#790B13]/10 inline-flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                      title="Delete Finding"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">
                  {f.description}
                </p>

                {/* MITRE & Metadata footer */}
                <div className="pt-2 border-t border-border/40 flex items-center justify-between text-[11px] font-mono text-muted-foreground flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    {f.mitre_technique_id && (
                      <span className="px-2 py-0.5 rounded bg-primary/10 text-primary border border-[var(--line)] text-[10px]">
                        MITRE {f.mitre_technique_id}
                        {f.mitre_technique_name ? `: ${f.mitre_technique_name}` : ''}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-[10px]">
                    <span>Author: <span className="text-foreground">{f.author}</span></span>
                    <span>Date: <span className="text-foreground">{new Date(f.created_at).toLocaleDateString()}</span></span>
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </div>
      )}

      {/* SUBTAB 2: PRINTABLE DOSSIER REPORT */}
      {activeSubTab === 'dossier' && report && (
        <div id="printable-forensic-report" className="space-y-6 bg-surface p-6 sm:p-8 rounded-2xl border border-glass-border shadow-md">
          {/* Header */}
          <div className="border-b border-border pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-primary font-bold tracking-widest uppercase">
                <ShieldCheck className="h-4 w-4" /> SentinelX Digital Forensics Report
              </div>
              <h2 className="text-xl font-bold text-foreground mt-1 tracking-tight">
                {report.incident.title}
              </h2>
              <p className="text-xs text-muted-foreground font-mono mt-0.5">
                Incident ID: {report.incident.incident_id} | Report Ref: {report.report_metadata.report_id}
              </p>
            </div>

            <div className="text-right font-mono text-xs text-muted-foreground space-y-0.5">
              <div>Generated: {new Date(report.report_metadata.generated_at).toLocaleString()}</div>
              <div>Digest Algorithm: {report.report_metadata.hash_algorithm}</div>
            </div>
          </div>

          {/* Overview & Metadata Table */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-surface-elevated/40 p-4 rounded-xl border border-border text-xs font-mono">
            <div>
              <span className="text-muted-foreground block text-[10px] uppercase">Severity</span>
              <span className="text-severity-critical font-bold">{report.incident.severity}</span>
            </div>
            <div>
              <span className="text-muted-foreground block text-[10px] uppercase">Priority</span>
              <span className="text-foreground font-bold">{report.incident.priority}</span>
            </div>
            <div>
              <span className="text-muted-foreground block text-[10px] uppercase">Status</span>
              <span className="text-primary font-bold">{report.incident.status}</span>
            </div>
            <div>
              <span className="text-muted-foreground block text-[10px] uppercase">Classification</span>
              <span className="text-foreground font-bold">{report.incident.classification}</span>
            </div>
          </div>

          {/* Incident Description */}
          <div className="space-y-1.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Incident Summary & Context
            </h3>
            <p className="text-xs text-foreground bg-surface-elevated/30 p-3 rounded-xl border border-border leading-relaxed">
              {report.incident.description}
            </p>
          </div>

          {/* Cryptographic Evidence Ledger */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <FileCheck2 className="h-4 w-4 text-primary" /> Cryptographic Evidence Ledger
              </h3>
              <span className="text-xs font-mono text-muted-foreground">
                Total Items: {report.evidence_ledger.length}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-surface-elevated border-b border-border text-muted-foreground text-[10px] uppercase">
                  <tr>
                    <th className="p-2.5">Evidence ID</th>
                    <th className="p-2.5">Title</th>
                    <th className="p-2.5">Type</th>
                    <th className="p-2.5">SHA-256 Digest Fingerprint</th>
                    <th className="p-2.5">Integrity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {report.evidence_ledger.map((e) => (
                    <tr key={e.evidence_id} className="hover:bg-surface-elevated/40">
                      <td className="p-2.5 font-bold text-primary">{e.evidence_id}</td>
                      <td className="p-2.5 text-foreground">{e.title}</td>
                      <td className="p-2.5 capitalize">{e.type.replace('_', ' ')}</td>
                      <td className="p-2.5 text-[10px] truncate max-w-xs text-foreground/90 font-mono">
                        {e.sha256_hash}
                      </td>
                      <td className="p-2.5">
                        <span
                          className={cn(
                            'px-1.5 py-0.5 rounded text-[10px] font-bold uppercase border',
                            e.verification_status === 'verified'
                              ? 'bg-[#4A111A]/15 text-[#4A111A] border-[#4A111A]/30'
                              : 'bg-[#4A111A]/15 text-[#4A111A] border-[#4A111A]/30'
                          )}
                        >
                          {e.verification_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Structured Findings */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Award className="h-4 w-4 text-primary" /> Key Forensic Findings
            </h3>

            <div className="space-y-2">
              {report.findings.map((f) => (
                <div
                  key={f.finding_id}
                  className="p-3.5 rounded-xl border border-border bg-surface-elevated/30 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-foreground">{f.title}</span>
                    <span className="font-mono text-muted-foreground uppercase text-[10px]">
                      {f.category} | {f.confidence} confidence
                    </span>
                  </div>
                  <p className="text-muted-foreground text-xs leading-relaxed">{f.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Chain of Custody & Attestation */}
          <div className="pt-4 border-t border-border space-y-2 text-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Chain of Custody & Legal Attestation
            </h3>
            <blockquote className="border-l-2 border-foreground/40 pl-3 py-1 text-muted-foreground italic text-xs leading-relaxed">
              "{report.chain_of_custody_statement.statement}"
            </blockquote>
            <p className="text-right font-mono text-[11px] text-foreground font-semibold pt-2">
              {report.chain_of_custody_statement.sign_off}
            </p>
          </div>
        </div>
      )}

      {/* Add / Edit Finding Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B090A]/60">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg rounded-2xl border border-glass-border bg-surface-elevated p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-primary" />
                  <h3 className="text-sm font-semibold text-foreground">
                    {editingFinding ? 'Edit Forensic Finding' : 'Document Forensic Finding'}
                  </h3>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-foreground mb-1">Finding Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Initial Access via Encoded PowerShell from Phishing Email"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border focus:ring-1 focus:ring-primary text-foreground"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-foreground mb-1">Category</label>
                    <AnimatedSelect
                      value={category}
                      onChange={(val) => setCategory(val as FindingCategory)}
                      options={[
                        { value: 'root_cause', label: 'Root Cause' },
                        { value: 'initial_access', label: 'Initial Access' },
                        { value: 'execution', label: 'Execution' },
                        { value: 'persistence', label: 'Persistence' },
                        { value: 'privilege_escalation', label: 'Privilege Escalation' },
                        { value: 'defense_evasion', label: 'Defense Evasion' },
                        { value: 'lateral_movement', label: 'Lateral Movement' },
                        { value: 'exfiltration', label: 'Exfiltration' },
                        { value: 'impact', label: 'Impact' },
                        { value: 'remediation', label: 'Remediation' },
                        { value: 'other', label: 'Other' },
                      ]}
                      size="md"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-foreground mb-1">Confidence</label>
                    <AnimatedSelect
                      value={confidence}
                      onChange={(val) => setConfidence(val as FindingConfidence)}
                      options={[
                        { value: 'confirmed', label: 'Confirmed' },
                        { value: 'high', label: 'High' },
                        { value: 'medium', label: 'Medium' },
                        { value: 'low', label: 'Low' },
                      ]}
                      size="md"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-foreground mb-1">MITRE Technique ID</label>
                    <input
                      type="text"
                      placeholder="e.g. T1059.001"
                      value={mitreId}
                      onChange={(e) => setMitreId(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border focus:ring-1 focus:ring-primary text-foreground font-mono"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-foreground mb-1">Technique Name</label>
                    <input
                      type="text"
                      placeholder="e.g. PowerShell"
                      value={mitreName}
                      onChange={(e) => setMitreName(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border focus:ring-1 focus:ring-primary text-foreground"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-foreground mb-1">
                    Forensic Finding Description & Analysis *
                  </label>
                  <textarea
                    rows={4}
                    required
                    placeholder="Document root cause details, attacker techniques, artifact correlation, and impact."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border focus:ring-1 focus:ring-primary text-foreground"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-3 py-1.5 rounded-lg border border-border text-muted-foreground hover:bg-surface whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-4 py-1.5 rounded-lg bg-primary text-primary-foreground font-semibold hover:bg-primary/90 whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {isSubmitting ? 'Saving...' : editingFinding ? 'Update Finding' : 'Create Finding'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmActionModal
        isOpen={Boolean(pendingDeleteFindingId)}
        title="Delete investigation finding"
        description="Remove this documented finding from the incident investigation record?"
        confirmLabel="Delete Finding"
        variant="danger"
        isLoading={isDeletingFinding}
        onConfirm={executeDeleteFinding}
        onCancel={() => setPendingDeleteFindingId(null)}
      />
    </div>
  );
};
