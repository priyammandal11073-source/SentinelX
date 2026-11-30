import React, { useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Edit3,
  Activity,
  Search,
} from 'lucide-react';
import {
  IComplianceControl,
  IComplianceMatrixStats,
  ComplianceFramework,
} from '../../types/reporting';

interface ComplianceMatrixTabProps {
  controls: IComplianceControl[];
  stats: IComplianceMatrixStats | null;
  disclaimer: string;
  isLoading: boolean;
  onEditControl: (control: IComplianceControl) => void;
  canEdit: boolean;
}

const FRAMEWORK_LABELS: Record<ComplianceFramework, string> = {
  NIST_CSF: 'NIST CSF 2.0',
  CIS_CONTROLS: 'CIS Controls v8',
  ISO_27001: 'ISO/IEC 27001:2022',
};

export const ComplianceMatrixTab: React.FC<ComplianceMatrixTabProps> = ({
  controls,
  stats,
  disclaimer,
  isLoading,
  onEditControl,
  canEdit,
}) => {
  const [selectedFramework, setSelectedFramework] = useState<ComplianceFramework>('NIST_CSF');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const filteredControls = controls.filter((ctrl) => {
    if (ctrl.framework !== selectedFramework) return false;
    if (statusFilter !== 'ALL' && ctrl.coverage_status !== statusFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      return (
        ctrl.control_id.toLowerCase().includes(q) ||
        ctrl.title.toLowerCase().includes(q) ||
        ctrl.description.toLowerCase().includes(q) ||
        (ctrl.rationale && ctrl.rationale.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Disclaimer Banner */}
      <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-start gap-3 text-xs text-amber-800 dark:text-amber-300 leading-relaxed shadow-sm">
        <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-bold text-amber-900 dark:text-amber-300 text-sm">
            Informational Technical Reference Aid Disclaimer
          </div>
          <p className="text-muted-foreground">
            {disclaimer ||
              'SentinelX Compliance Mappings and Evidence Summaries are provided solely as informational technical reference aids and do not constitute legal advice, official compliance certification, or third-party audit approval.'}
          </p>
        </div>
      </div>

      {/* Stats Summary Grid */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="p-4 rounded-xl bg-card border border-border shadow-sm space-y-1">
            <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider block font-semibold">
              Reference Coverage
            </span>
            <div className="text-2xl font-bold font-mono text-primary">
              {stats.overall_coverage_pct}%
            </div>
            <span className="text-[10px] text-muted-foreground">Weighted platform score</span>
          </div>

          <div className="p-4 rounded-xl bg-card border border-border shadow-sm space-y-1">
            <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider block font-semibold">
              Total Controls
            </span>
            <div className="text-2xl font-bold font-mono text-foreground">
              {stats.total_controls}
            </div>
            <span className="text-[10px] text-muted-foreground">Cross-framework baseline</span>
          </div>

          <div className="p-4 rounded-xl bg-card border border-border shadow-sm space-y-1">
            <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block font-semibold">
              Implemented
            </span>
            <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {stats.implemented_count}
            </div>
            <span className="text-[10px] text-muted-foreground">Operational safeguards</span>
          </div>

          <div className="p-4 rounded-xl bg-card border border-border shadow-sm space-y-1">
            <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400 uppercase tracking-wider block font-semibold">
              Partial Coverage
            </span>
            <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
              {stats.partial_count}
            </div>
            <span className="text-[10px] text-muted-foreground">Expanding telemetry</span>
          </div>

          <div className="p-4 rounded-xl bg-card border border-border shadow-sm space-y-1">
            <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider block font-semibold">
              Unsupported
            </span>
            <div className="text-2xl font-bold font-mono text-foreground">
              {stats.unsupported_count}
            </div>
            <span className="text-[10px] text-muted-foreground">Requires 3rd-party tool</span>
          </div>
        </div>
      )}

      {/* Framework Navigation & Status Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-3.5 bg-card border border-border rounded-xl shadow-sm">
        {/* Framework Selector Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
          {(['NIST_CSF', 'CIS_CONTROLS', 'ISO_27001'] as ComplianceFramework[]).map((fw) => (
            <button
              key={fw}
              type="button"
              onClick={() => setSelectedFramework(fw)}
              className={`h-8 px-3.5 text-xs font-semibold rounded-lg transition-all border whitespace-nowrap ${
                selectedFramework === fw
                  ? 'bg-primary text-primary-foreground border-transparent shadow-sm font-bold'
                  : 'bg-background text-muted-foreground border-border hover:text-foreground hover:bg-muted'
              }`}
            >
              {FRAMEWORK_LABELS[fw]}
            </button>
          ))}
        </div>

        {/* Search & Status Filter */}
        <div className="flex items-center gap-3">
          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search controls..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full h-8 bg-background border border-border rounded-lg pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="flex items-center gap-1 p-0.5 bg-muted/60 border border-border rounded-lg shrink-0">
            {['ALL', 'IMPLEMENTED', 'PARTIAL', 'UNSUPPORTED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2 py-1 text-[11px] font-semibold rounded transition-all ${
                  statusFilter === st
                    ? 'bg-card text-foreground shadow-sm font-bold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {st === 'ALL' ? 'All' : st.charAt(0) + st.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Control Cards List */}
      {isLoading ? (
        <div className="p-12 text-center text-muted-foreground bg-card border border-border rounded-xl shadow-sm">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <p className="text-xs">Gathering live telemetry evidence & controls...</p>
        </div>
      ) : filteredControls.length === 0 ? (
        <div className="p-12 text-center text-muted-foreground bg-card border border-border rounded-xl shadow-sm">
          <ShieldCheck className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
          <h4 className="text-sm font-bold text-foreground">No Controls Found</h4>
          <p className="text-xs text-muted-foreground mt-1">
            No controls match the selected framework and filter criteria.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredControls.map((control) => {
            const statusConfig = {
              IMPLEMENTED: {
                label: 'IMPLEMENTED',
                badge: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
                icon: CheckCircle2,
              },
              PARTIAL: {
                label: 'PARTIAL',
                badge: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
                icon: AlertCircle,
              },
              UNSUPPORTED: {
                label: 'UNSUPPORTED',
                badge: 'bg-muted text-muted-foreground border-border',
                icon: HelpCircle,
              },
            }[control.coverage_status] || {
              label: control.coverage_status,
              badge: 'bg-muted text-muted-foreground border-border',
              icon: HelpCircle,
            };

            const StatusIcon = statusConfig.icon;
            const evidence = control.live_evidence || {};
            const evidenceEntries = Object.entries(evidence);

            return (
              <div
                key={`${control.framework}-${control.control_id}`}
                className="p-5 rounded-xl bg-card hover:bg-card/90 border border-border shadow-sm transition-all space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary px-2 py-0.5 rounded bg-primary/10 border border-[var(--line)]">
                        {control.control_id}
                      </span>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-md border flex items-center gap-1 font-bold ${statusConfig.badge}`}
                      >
                        <StatusIcon className="w-3 h-3" />
                        {statusConfig.label}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-foreground">
                      {control.title}
                    </h3>
                  </div>

                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => onEditControl(control)}
                      className="h-8 px-2.5 rounded-lg bg-card hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-semibold border border-border transition-colors self-start shrink-0 flex items-center gap-1.5 shadow-sm"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-primary" />
                      Edit Mapping
                    </button>
                  )}
                </div>

                <p className="text-xs text-muted-foreground leading-relaxed">
                  {control.description}
                </p>

                {/* Mapped Modules Chips */}
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="text-muted-foreground font-mono text-[10px] font-semibold">
                    MAPPED MODULES:
                  </span>
                  {control.mapped_modules?.map((mod) => (
                    <span
                      key={mod}
                      className="px-2 py-0.5 rounded bg-muted/60 border border-border text-foreground font-mono text-[10px] uppercase font-medium"
                    >
                      {mod}
                    </span>
                  ))}
                </div>

                {/* Live Telemetry Evidence Enriched Badges */}
                {evidenceEntries.length > 0 && (
                  <div className="p-3 rounded-lg bg-background border border-border space-y-1.5">
                    <div className="text-[10px] font-mono uppercase text-primary font-bold flex items-center gap-1.5">
                      <Activity className="w-3 h-3" />
                      Dynamic Live Platform Evidence
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs">
                      {evidenceEntries.map(([k, v]) => (
                        <div
                          key={k}
                          className="px-2 py-1 rounded bg-card border border-border text-[11px] font-mono text-foreground"
                        >
                          <span className="text-muted-foreground mr-1.5">
                            {k.replace(/_/g, ' ')}:
                          </span>
                          <span className="text-primary font-bold">{String(v)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Rationale & Reviewer Metadata */}
                {(control.rationale || control.last_reviewed_by) && (
                  <div className="pt-2 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-muted-foreground gap-1">
                    {control.rationale ? (
                      <div className="italic text-muted-foreground">
                        &quot;{control.rationale}&quot;
                      </div>
                    ) : (
                      <div />
                    )}
                    {control.last_reviewed_by && (
                      <div className="text-[10px] font-mono text-muted-foreground shrink-0">
                        Reviewed by{' '}
                        <span className="text-foreground font-semibold">
                          {control.last_reviewed_by}
                        </span>
                        {control.last_reviewed_at && (
                          <span> on {new Date(control.last_reviewed_at).toLocaleDateString()}</span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
