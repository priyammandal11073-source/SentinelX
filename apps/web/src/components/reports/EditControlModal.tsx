import React, { useState, useEffect } from 'react';
import { ShieldCheck, Save, X } from 'lucide-react';
import { IComplianceControl, CoverageStatus } from '../../types/reporting';
import { MotionModal } from '../common';

interface EditControlModalProps {
  control: IComplianceControl | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    controlId: string,
    payload: {
      framework: string;
      coverage_status?: CoverageStatus;
      rationale?: string;
      linked_rule_ids?: string[];
    }
  ) => Promise<void>;
  isSaving: boolean;
}

export const EditControlModal: React.FC<EditControlModalProps> = ({
  control,
  isOpen,
  onClose,
  onSave,
  isSaving,
}) => {
  const [coverageStatus, setCoverageStatus] = useState<CoverageStatus>('IMPLEMENTED');
  const [rationale, setRationale] = useState('');
  const [linkedRulesText, setLinkedRulesText] = useState('');

  useEffect(() => {
    if (control) {
      setCoverageStatus(control.coverage_status || 'IMPLEMENTED');
      setRationale(control.rationale || '');
      setLinkedRulesText((control.linked_rule_ids || []).join(', '));
    }
  }, [control]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!control) return;
    const rulesArray = linkedRulesText
      .split(',')
      .map((r) => r.trim())
      .filter(Boolean);

    await onSave(control.control_id, {
      framework: control.framework,
      coverage_status: coverageStatus,
      rationale: rationale.trim(),
      linked_rule_ids: rulesArray,
    });
  };

  return (
    <MotionModal
      isOpen={isOpen && Boolean(control)}
      onClose={onClose}
      maxWidthClassName="max-w-lg"
      ariaLabel="Edit Compliance Control Mapping"
      className="overflow-hidden flex flex-col"
    >
      {control && (
        <>
        {/* Modal Header */}
        <div className="p-5 border-b border-border flex items-center justify-between bg-muted/30">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-primary/10 border border-[var(--line)] text-primary">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-primary">
                  {control.control_id}
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground uppercase font-bold">
                  {control.framework.replace(/_/g, ' ')}
                </span>
              </div>
              <h3 className="text-sm font-bold text-foreground mt-0.5 line-clamp-1">
                {control.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="Close modal"
          >
            <X className="w-4 h-4 shrink-0" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Description */}
          <div className="p-3 rounded-lg bg-muted/40 border border-border text-xs text-muted-foreground leading-relaxed">
            {control.description}
          </div>

          {/* Coverage Status */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">
              Coverage Status
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                {
                  id: 'IMPLEMENTED',
                  label: 'Implemented',
                  desc: 'Fully mapped to platform telemetry',
                  color:
                    'border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
                },
                {
                  id: 'PARTIAL',
                  label: 'Partial',
                  desc: 'Under development or selective logging',
                  color:
                    'border-amber-500/50 bg-amber-500/10 text-amber-600 dark:text-amber-400',
                },
                {
                  id: 'UNSUPPORTED',
                  label: 'Unsupported',
                  desc: 'Requires third-party integration',
                  color: 'border-border bg-muted/60 text-muted-foreground',
                },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setCoverageStatus(s.id as CoverageStatus)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    coverageStatus === s.id
                      ? `${s.color} ring-1 ring-offset-0 font-bold`
                      : 'border-border bg-card text-muted-foreground hover:bg-muted'
                  }`}
                >
                  <div className="text-xs font-bold">{s.label}</div>
                  <div className="text-[10px] opacity-80 mt-0.5 line-clamp-1">{s.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Technical Rationale */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">
              Technical Implementation Rationale & Evidence Notes
            </label>
            <textarea
              rows={3}
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              placeholder="Document the technical rationale, verification artifacts, or policy references..."
              className="w-full bg-background border border-border rounded-lg p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary font-sans"
            />
          </div>

          {/* Linked Rule IDs */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">
              Linked Detection Rule IDs
            </label>
            <input
              type="text"
              value={linkedRulesText}
              onChange={(e) => setLinkedRulesText(e.target.value)}
              placeholder="e.g. RUL-001, RUL-004, RUL-009 (comma separated)"
              className="w-full h-9 bg-background border border-border rounded-lg px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
            />
            <p className="text-[10px] text-muted-foreground">
              Link active detection rules that operationalize this compliance safeguard.
            </p>
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-border flex items-center justify-between">
            <span className="text-[11px] text-muted-foreground">
              Audit log will record this change with your username.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="h-9 px-3.5 rounded-lg border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="h-9 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none active:scale-[0.975] transition-all shadow-sm disabled:opacity-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span>{isSaving ? 'Saving...' : 'Save Mapping'}</span>
              </button>
            </div>
          </div>
        </form>
        </>
      )}
    </MotionModal>
  );
};
