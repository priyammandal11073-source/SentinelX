import React, { useState } from 'react';
import { ShieldCheck, ArrowRight, Lock, FileCheck2, AlertTriangle } from 'lucide-react';

interface ResponseStage {
  key: 'OPEN' | 'ACKNOWLEDGED' | 'INVESTIGATING' | 'CONTAINED';
  step: string;
  title: string;
  summary: string;
  playbookAction: string;
  auditRecord: string;
  slaStatus: string;
}

const STAGES: ResponseStage[] = [
  {
    key: 'OPEN',
    step: '01',
    title: 'Alert Triggered',
    summary:
      'Deterministic rule SEC-RUL-002 matched LSASS memory access on WIN-SRV-DC01 and emitted an immutable alert envelope.',
    playbookAction: 'Snapshot active process table & hash binary artifact',
    auditRecord: 'event=ALERT_CREATED rule=SEC-RUL-002 severity=CRITICAL',
    slaStatus: 'T+0.0s · Awaiting triage',
  },
  {
    key: 'ACKNOWLEDGED',
    step: '02',
    title: 'Analyst Acknowledged',
    summary:
      'SOC analyst claims ownership. Local threat intelligence enriches destination IPs and file hashes without external queries.',
    playbookAction: 'Attach local STIX/IOC reputation & host posture context',
    auditRecord: 'event=STATE_TRANSITION from=OPEN to=ACKNOWLEDGED actor=analyst_01',
    slaStatus: 'T+14s · Ownership locked',
  },
  {
    key: 'INVESTIGATING',
    step: '03',
    title: 'Forensic Investigation',
    summary:
      'Parent-child process lineage and socket telemetry reveal the spawning shell, user session, and lateral authentication attempts.',
    playbookAction: 'Correlate 4688/4624/4625 events across 15m sliding window',
    auditRecord: 'event=EVIDENCE_LINKED nodes=5 parent=services.exe',
    slaStatus: 'T+42s · Lineage verified',
  },
  {
    key: 'CONTAINED',
    step: '04',
    title: 'Host Contained & Sealed',
    summary:
      'Playbook executes host network isolation, revokes compromised session tokens, and seals the forensic timeline for compliance.',
    playbookAction: 'Apply local firewall quarantine & revoke agent bearer token',
    auditRecord: 'event=HOST_ISOLATED target=WIN-SRV-DC01 status=CONTAINED',
    slaStatus: 'T+58s · Threat neutralized',
  },
];

/**
 * IncidentResponseSection — Incident Response Workflow (#response)
 */
export const IncidentResponseSection: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isIsolated, setIsIsolated] = useState<boolean>(false);

  const current = STAGES[activeIndex];

  const handleAdvance = () => {
    setActiveIndex((prev) => {
      const next = (prev + 1) % STAGES.length;
      if (next === 3) setIsIsolated(true);
      if (next === 0) setIsIsolated(false);
      return next;
    });
  };

  const handleSelectStage = (idx: number) => {
    setActiveIndex(idx);
    setIsIsolated(idx === 3);
  };

  return (
    <section
      id="response"
      aria-label="Incident Response Workflow"
      className="relative py-20 sm:py-28 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[var(--red)] font-semibold">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Incident Response Workflow</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-[1.12]">
              Auditable state machine from alert to containment
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Every state transition is logged, verifiable, and paired with approval-gated
              containment playbooks.
            </p>
          </div>

          <button
            type="button"
            onClick={handleAdvance}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-lg text-xs font-semibold border border-[var(--line-strong)] bg-[var(--card)] hover:bg-[var(--card-elevated)] text-foreground transition-colors cursor-pointer self-start lg:self-auto"
          >
            <span>{activeIndex === 3 ? 'Reset Workflow' : 'Advance Incident Stage'}</span>
            <ArrowRight className="h-4 w-4 text-[var(--red)]" />
          </button>
        </div>

        {/* 4-Stage Stepper Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {STAGES.map((stage, idx) => {
            const isActive = idx === activeIndex;
            const isPast = idx < activeIndex;
            return (
              <button
                key={stage.key}
                type="button"
                onClick={() => handleSelectStage(idx)}
                className={`text-left rounded-xl border p-4 transition-[border-color,background-color] duration-150 cursor-pointer ${
                  isActive
                    ? 'border-[var(--red)]/60 bg-[var(--card-elevated)] shadow-[var(--glass-shadow-subtle)]'
                    : isPast
                    ? 'border-emerald-500/35 bg-[var(--card)]/90'
                    : 'border-[var(--line)] bg-[var(--card)]/75 hover:border-[var(--line-strong)]'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span
                    className={
                      isActive
                        ? 'text-[var(--red)] font-semibold'
                        : isPast
                        ? 'text-emerald-500 font-semibold'
                        : 'text-muted-foreground'
                    }
                  >
                    {stage.step} // {stage.key}
                  </span>
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isActive
                        ? 'bg-[var(--red)]'
                        : isPast
                        ? 'bg-emerald-500'
                        : 'bg-[var(--line-strong)]'
                    }`}
                  />
                </div>
                <div className="mt-2 text-sm font-semibold text-foreground">{stage.title}</div>
              </button>
            );
          })}
        </div>

        {/* Active Stage Detail Panel */}
        <div className="rounded-2xl border border-[var(--line-strong)] bg-[var(--card)]/95 backdrop-blur-md p-6 sm:p-8 shadow-[var(--glass-shadow-regular)] grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="px-2.5 py-1 rounded-md text-xs font-mono font-semibold border border-[var(--red)]/40 bg-[var(--red)]/10 text-[var(--red)]">
                STATE: {current.key}
              </span>
              <span className="text-xs font-mono text-muted-foreground">{current.slaStatus}</span>
            </div>

            <h3 className="text-xl sm:text-2xl font-semibold text-foreground tracking-tight">
              {current.title}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">{current.summary}</p>

            <div className="rounded-xl border border-[var(--line)] bg-[var(--card-subtle)] p-4 flex items-start gap-3">
              <FileCheck2 className="h-4 w-4 text-[var(--red)] shrink-0 mt-0.5" />
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  Automated Playbook Action
                </div>
                <div className="text-xs sm:text-sm font-medium text-foreground mt-0.5">
                  {current.playbookAction}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)]/80 p-4 font-mono text-xs space-y-2">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
                <span>Immutable Audit Trail</span>
                <span>SHA-256 Verified</span>
              </div>
              <div className="text-foreground break-all">{current.auditRecord}</div>
            </div>

            <div className="rounded-xl border border-[var(--line)] bg-[var(--card-subtle)] p-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {isIsolated ? (
                  <Lock className="h-4 w-4 text-emerald-500 shrink-0" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-[var(--red)] shrink-0" />
                )}
                <div>
                  <div className="text-xs font-semibold text-foreground">WIN-SRV-DC01</div>
                  <div className="text-[11px] font-mono text-muted-foreground">
                    {isIsolated ? 'Network Quarantine Active' : 'Monitoring Live Telemetry'}
                  </div>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded text-[10px] font-mono font-semibold border ${
                  isIsolated
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-500'
                    : 'border-[var(--red)]/40 bg-[var(--red)]/15 text-[var(--red)]'
                }`}
              >
                {isIsolated ? 'ISOLATED' : 'ACTIVE'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default IncidentResponseSection;
