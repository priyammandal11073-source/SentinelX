import React, { useState } from 'react';
import {
  FileText,
  Download,
  Trash2,
  ShieldCheck,
  Search,
  Check,
  Copy,
  Calendar,
  Clock,
  X,
} from 'lucide-react';
import { IGeneratedReport } from '../../types/reporting';

interface ReportHistoryTabProps {
  reports: IGeneratedReport[];
  isLoading: boolean;
  onDownload: (id: string, format: 'pdf' | 'csv' | 'json') => void;
  onDelete: (id: string) => void;
  downloadingId: string | null;
  downloadingFormat: string | null;
}

export const ReportHistoryTab: React.FC<ReportHistoryTabProps> = ({
  reports,
  isLoading,
  onDownload,
  onDelete,
  downloadingId,
  downloadingFormat,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
  const [selectedReportForChecksum, setSelectedReportForChecksum] =
    useState<IGeneratedReport | null>(null);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedHash(text);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  const filteredReports = reports.filter((r) => {
    const matchesSearch =
      r.report_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.generated_by.username.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesType = typeFilter === 'ALL' || r.report_type === typeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-4">
      {/* Search and Filters Header */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 bg-card border border-border rounded-xl shadow-sm">
        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by Report ID, title, analyst..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-9 bg-background border border-border rounded-lg pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-muted-foreground font-medium">Filter Type:</span>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-9 bg-background border border-border rounded-lg px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="ALL">All Categories ({reports.length})</option>
            <option value="SOC_OVERVIEW">SOC Overview</option>
            <option value="ALERT_SUMMARY">Alert Summary</option>
            <option value="INCIDENT_REPORT">Incident Report</option>
            <option value="ENDPOINT_HEALTH">Endpoint Health</option>
            <option value="THREAT_INTELLIGENCE">Threat Intelligence</option>
            <option value="DETECTION_COVERAGE">Detection Coverage</option>
            <option value="ANALYST_ACTIVITY">Analyst Activity</option>
            <option value="AUDIT_REPORT">Audit Report</option>
          </select>
        </div>
      </div>

      {/* Reports Table */}
      {isLoading ? (
        <div className="p-12 text-center text-muted-foreground bg-card border border-border rounded-xl shadow-sm">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <p className="text-xs">Loading report archives...</p>
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="p-12 text-center text-muted-foreground bg-card border border-border rounded-xl shadow-sm space-y-2">
          <div className="w-12 h-12 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center justify-center mx-auto mb-1">
            <FileText className="w-6 h-6" />
          </div>
          <h4 className="text-sm font-bold text-foreground">No Reports Found</h4>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            {reports.length === 0
              ? 'No reports have been compiled yet. Use the Report Catalog tab to generate your first dossier.'
              : 'No reports match your active filter criteria.'}
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/60 text-muted-foreground uppercase font-mono text-[10px]">
                  <th className="px-4 py-3 font-bold">Report Dossier</th>
                  <th className="px-4 py-3 font-bold">Scope & Window</th>
                  <th className="px-4 py-3 font-bold">Compiled By</th>
                  <th className="px-4 py-3 font-bold">Artifact Downloads</th>
                  <th className="px-4 py-3 font-bold text-center">Integrity</th>
                  <th className="px-4 py-3 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredReports.map((report) => (
                  <tr
                    key={report.report_id}
                    className="hover:bg-muted/30 transition-colors text-foreground"
                  >
                    {/* Report Title & ID */}
                    <td className="px-4 py-3.5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-primary font-bold">
                            {report.report_id}
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase bg-muted text-muted-foreground border border-border">
                            {report.report_type}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-foreground line-clamp-1">
                          {report.title}
                        </div>
                      </div>
                    </td>

                    {/* Window & Timestamp */}
                    <td className="px-4 py-3.5 font-mono text-[11px] text-muted-foreground">
                      <div className="flex items-center gap-1.5 text-foreground font-semibold">
                        <Calendar className="w-3.5 h-3.5 text-primary" />
                        <span>{report.parameters?.time_window?.toUpperCase()}</span>
                      </div>
                      <div className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3 text-muted-foreground" />
                        {new Date(report.generated_at).toLocaleString()}
                      </div>
                    </td>

                    {/* Actor */}
                    <td className="px-4 py-3.5 text-[11px]">
                      <div className="text-foreground font-semibold">
                        {report.generated_by?.username}
                      </div>
                      <div className="text-[10px] text-muted-foreground uppercase font-mono">
                        {report.generated_by?.role}
                      </div>
                    </td>

                    {/* Export Artifacts */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        {/* PDF */}
                        <button
                          type="button"
                          onClick={() => onDownload(report.report_id, 'pdf')}
                          disabled={
                            downloadingId === report.report_id && downloadingFormat === 'pdf'
                          }
                          className="px-2 py-1 rounded bg-red-500/10 hover:bg-red-500/20 text-red-500 dark:text-red-400 border border-red-500/30 text-[10px] font-mono font-bold transition-all flex items-center gap-1"
                          title="Download standalone binary PDF"
                        >
                          <Download className="w-2.5 h-2.5" />
                          PDF
                        </button>

                        {/* CSV */}
                        <button
                          type="button"
                          onClick={() => onDownload(report.report_id, 'csv')}
                          disabled={
                            downloadingId === report.report_id && downloadingFormat === 'csv'
                          }
                          className="px-2 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-[10px] font-mono font-bold transition-all flex items-center gap-1"
                          title="Download RFC-4180 formula-sanitized CSV"
                        >
                          <Download className="w-2.5 h-2.5" />
                          CSV
                        </button>

                        {/* JSON */}
                        <button
                          type="button"
                          onClick={() => onDownload(report.report_id, 'json')}
                          disabled={
                            downloadingId === report.report_id && downloadingFormat === 'json'
                          }
                          className="px-2 py-1 rounded bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30 text-[10px] font-mono font-bold transition-all flex items-center gap-1"
                          title="Download versioned structured JSON dossier"
                        >
                          <Download className="w-2.5 h-2.5" />
                          JSON
                        </button>
                      </div>
                    </td>

                    {/* Checksum Trigger */}
                    <td className="px-4 py-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedReportForChecksum(report)}
                        className="px-2 py-1 rounded bg-muted hover:bg-muted/80 text-foreground border border-border text-[10px] font-mono font-semibold transition-all inline-flex items-center gap-1"
                      >
                        <ShieldCheck className="w-3 h-3 text-primary" />
                        SHA-256
                      </button>
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onDelete(report.report_id)}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition-colors"
                        title="Delete report dossier and clean storage"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SHA-256 Integrity Modal */}
      {selectedReportForChecksum && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-lg p-5 rounded-2xl bg-card border border-border shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
                <h3 className="text-sm font-bold text-foreground">
                  Cryptographic Integrity Verification
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReportForChecksum(null)}
                className="text-muted-foreground hover:text-foreground text-xs font-mono p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-muted-foreground">
              SHA-256 hashes generated at compilation time. Verify that downloaded files match
              these fingerprints before submitting to compliance auditors.
            </p>

            <div className="space-y-3 font-mono text-xs">
              {['pdf', 'csv', 'json'].map((fmt) => {
                const item =
                  selectedReportForChecksum.exports?.[fmt as 'pdf' | 'csv' | 'json'];
                if (!item) return null;
                const isCopied = copiedHash === item.sha256_hash;

                return (
                  <div
                    key={fmt}
                    className="p-3 bg-background rounded-lg border border-border space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span className="uppercase font-bold text-foreground">
                        {fmt} ({Math.round(item.file_size / 1024)} KB)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(item.sha256_hash)}
                        className="flex items-center gap-1 text-primary hover:underline font-sans font-semibold transition-colors"
                      >
                        {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {isCopied ? 'Copied' : 'Copy Hash'}
                      </button>
                    </div>
                    <div className="text-[10px] text-muted-foreground break-all select-all font-mono">
                      {item.sha256_hash}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedReportForChecksum(null)}
                className="h-9 px-4 rounded-lg bg-card hover:bg-muted text-foreground border border-border text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
