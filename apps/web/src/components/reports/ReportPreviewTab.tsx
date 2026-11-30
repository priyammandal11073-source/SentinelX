import React from 'react';
import {
  FileText,
  Calendar,
  AlertTriangle,
  Download,
  Layers,
  ArrowLeft,
} from 'lucide-react';
import { IReportPreview } from '../../types/reporting';

interface ReportPreviewTabProps {
  preview: IReportPreview | null;
  isLoading: boolean;
  onBackToBuilder: () => void;
  onGenerate: () => void;
  isGenerateLoading: boolean;
}

export const ReportPreviewTab: React.FC<ReportPreviewTabProps> = ({
  preview,
  isLoading,
  onBackToBuilder,
  onGenerate,
  isGenerateLoading,
}) => {
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 text-center space-y-3 bg-card border border-border rounded-xl shadow-sm">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <h3 className="text-sm font-bold text-foreground">Aggregating Telemetry Dossier...</h3>
        <p className="text-xs text-muted-foreground max-w-sm">
          Gathering live MongoDB facet data, cross-correlating alerts, and preparing preview.
        </p>
      </div>
    );
  }

  if (!preview) {
    return (
      <div className="flex flex-col items-center justify-center p-16 text-center space-y-3 bg-card border border-border rounded-xl shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary border border-[var(--line)] flex items-center justify-center mx-auto mb-1">
          <FileText className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-bold text-foreground">No Preview Generated</h3>
        <p className="text-xs text-muted-foreground max-w-sm">
          Select a report template in the Report Catalog tab and click &quot;Live Preview&quot; to inspect real-time metrics before generating.
        </p>
        <button
          type="button"
          onClick={onBackToBuilder}
          className="mt-2 flex items-center gap-2 h-9 px-4 rounded-lg bg-primary/10 text-primary border border-[var(--line)] text-xs font-bold hover:bg-primary/20 transition-all"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Go to Report Catalog
        </button>
      </div>
    );
  }

  const kpis = Object.entries(preview.summary_metrics || {});

  return (
    <div className="space-y-6">
      {/* Dossier Header Card */}
      <div className="p-6 rounded-xl bg-card border border-border shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-primary/10 text-primary border border-[var(--line)] font-bold">
                {preview.report_type}
              </span>
              <span className="text-xs text-muted-foreground flex items-center gap-1 font-mono">
                <Calendar className="w-3 h-3 text-muted-foreground" />
                {preview.period_text}
              </span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              {preview.title}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBackToBuilder}
              className="h-9 px-3.5 rounded-lg border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-semibold transition-all shadow-sm"
            >
              Modify Scope
            </button>
            <button
              type="button"
              onClick={onGenerate}
              disabled={isGenerateLoading}
              className="h-9 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold transition-all shadow-sm active:scale-[0.98] flex items-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              {isGenerateLoading ? 'Saving...' : 'Save & Export to Vault'}
            </button>
          </div>
        </div>

        {/* Disclaimer Callout Banner */}
        <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-lg flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <strong className="text-amber-900 dark:text-amber-300 block font-bold mb-0.5">
              Technical Reference Aid Disclaimer
            </strong>
            {preview.disclaimer}
          </div>
        </div>
      </div>

      {/* Summary KPI Grid */}
      {kpis.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {kpis.map(([key, val]) => (
            <div
              key={key}
              className="p-3.5 rounded-xl bg-card border border-border shadow-sm space-y-1"
            >
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block truncate">
                {key.replace(/_/g, ' ')}
              </span>
              <div className="text-lg font-bold font-mono text-primary truncate">
                {val === null || val === 'unavailable' ? (
                  <span className="text-muted-foreground text-sm font-sans">N/A</span>
                ) : typeof val === 'number' ? (
                  val.toLocaleString()
                ) : (
                  String(val)
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Sections & Tabular Data */}
      <div className="space-y-6">
        {preview.sections?.map((sec, secIdx) => (
          <div
            key={sec.title || secIdx}
            className="rounded-xl bg-card border border-border overflow-hidden shadow-sm"
          >
            <div className="p-4 bg-muted/40 border-b border-border flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-primary" />
                {sec.title}
              </h3>
              <span className="text-[11px] font-mono text-muted-foreground">
                {sec.rows?.length || 0} Records
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/60 text-muted-foreground uppercase font-mono text-[10px]">
                    {sec.headers?.map((h, hIdx) => (
                      <th key={hIdx} className="px-4 py-2.5 font-bold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {sec.rows && sec.rows.length > 0 ? (
                    sec.rows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className="hover:bg-muted/30 transition-colors text-foreground"
                      >
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-4 py-2.5 font-mono text-[11px]">
                            {cell === null || cell === undefined || cell === '' ? (
                              <span className="text-muted-foreground italic">None</span>
                            ) : (
                              String(cell)
                            )}
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={sec.headers?.length || 1}
                        className="px-4 py-6 text-center text-muted-foreground italic"
                      >
                        No data available for this section in selected period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
