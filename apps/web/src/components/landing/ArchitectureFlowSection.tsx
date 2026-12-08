import React, { useState } from 'react';
import { Laptop, Radio, Database, Cpu, ShieldAlert, Workflow, type LucideIcon } from 'lucide-react';

interface ArchitectureStage {
  id: number;
  code: string;
  title: string;
  subtitle: string;
  latency: string;
  stack: string;
  description: string;
  inputs: string[];
  outputs: string[];
  guarantee: string;
  icon: LucideIcon;
}

const STAGES: ArchitectureStage[] = [
  {
    id: 1,
    code: '01',
    title: 'Endpoint Agent',
    subtitle: 'Kernel-level telemetry hook',
    latency: '< 1ms local hook',
    stack: 'Windows Event Tracing / Python',
    description:
      'Captures Security Event Logs (4688, 4624, 4625, 4672) and process creation hooks. Buffers locally in an encrypted SQLite FIFO spool when disconnected.',
    inputs: ['Windows Event Log API', 'Process creation hooks'],
    outputs: ['TLS telemetry batches', '5s heartbeat metrics'],
    guarantee: 'Zero event loss during network severance via disk-backed FIFO queue.',
    icon: Laptop,
  },
  {
    id: 2,
    code: '02',
    title: 'Ingestion Gateway',
    subtitle: 'Authenticated batch intake',
    latency: '< 3ms response',
    stack: 'Node.js 22 LTS · Express',
    description:
      'Validates agent bearer tokens against active revocation state, enforces payload schema bounds, and rejects tampered envelopes.',
    inputs: ['HTTPS batch POST', 'Agent heartbeat frames'],
    outputs: ['202 Accepted ack', 'Validated event stream'],
    guarantee: 'Revoked agent keys are terminated immediately with zero clock drift.',
    icon: Radio,
  },
  {
    id: 3,
    code: '03',
    title: 'ECS Normalizer & Store',
    subtitle: 'Elastic Common Schema',
    latency: '< 4ms write time',
    stack: 'TypeScript Mapper · MongoDB 7',
    description:
      'Maps raw XML and OS logs into indexed ECS JSON documents while preserving original unparsed payloads for forensic compliance.',
    inputs: ['Validated event stream', 'ECS field dictionary'],
    outputs: ['Indexed event documents', 'Process lineage links'],
    guarantee: 'Immutable raw event retention alongside normalized query fields.',
    icon: Database,
  },
  {
    id: 4,
    code: '04',
    title: 'Detection Engine',
    subtitle: 'Deterministic rule evaluator',
    latency: '< 5ms rule eval',
    stack: 'Python 3.11 Microservice',
    description:
      'Executes sliding-window detection rules against normalized telemetry and maps matches directly to MITRE ATT&CK techniques.',
    inputs: ['Normalized ECS stream', 'YAML/JSON rule definitions'],
    outputs: ['Severity-scored alerts', 'Evidence trigger payloads'],
    guarantee: '100% deterministic evaluation with zero external AI roundtrips.',
    icon: Cpu,
  },
  {
    id: 5,
    code: '05',
    title: 'SOC Console & Response',
    subtitle: 'Triage, playbooks & audit',
    latency: 'Real-time WebSocket',
    stack: 'React 18 · Socket.IO',
    description:
      'Streams live alerts to analysts, enforces the 4-stage incident state machine, and executes approval-gated host containment playbooks.',
    inputs: ['Alert stream', 'Analyst triage commands'],
    outputs: ['Host isolation policy', 'Tamper-evident audit log'],
    guarantee: 'Full operational sovereignty inside air-gapped or private networks.',
    icon: ShieldAlert,
  },
];

/**
 * ArchitectureFlowSection — Platform Architecture / How It Works (#architecture)
 */
export const ArchitectureFlowSection: React.FC = () => {
  const [activeId, setActiveId] = useState<number>(1);
  const current = STAGES.find((s) => s.id === activeId) || STAGES[0];
  const CurrentIcon = current.icon;

  return (
    <section
      id="architecture"
      aria-label="Platform Architecture"
      className="relative py-20 sm:py-28 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header */}
        <div className="max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[var(--red)] font-semibold">
            <Workflow className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Platform Architecture</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-[1.12]">
            Five deterministic stages from endpoint to containment
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Inspect each layer of the SentinelX pipeline—from local SQLite spooling on the
            endpoint to real-time WebSocket triage in the SOC console.
          </p>
        </div>

        {/* 5-Stage Pipeline Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {STAGES.map((stage) => {
            const Icon = stage.icon;
            const isActive = stage.id === activeId;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setActiveId(stage.id)}
                className={`text-left rounded-xl border p-4 transition-[border-color,background-color] duration-150 cursor-pointer flex flex-col justify-between gap-3 ${
                  isActive
                    ? 'border-[var(--red)]/60 bg-[var(--card-elevated)] shadow-[var(--glass-shadow-subtle)]'
                    : 'border-[var(--line)] bg-[var(--card)]/85 hover:border-[var(--line-strong)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-mono font-semibold ${
                      isActive ? 'text-[var(--red)]' : 'text-muted-foreground'
                    }`}
                  >
                    STAGE {stage.code}
                  </span>
                  <Icon
                    className={`h-4 w-4 ${
                      isActive ? 'text-[var(--red)]' : 'text-muted-foreground'
                    }`}
                    strokeWidth={1.75}
                  />
                </div>
                <div>
                  <div className="text-sm font-semibold text-foreground">{stage.title}</div>
                  <div className="text-[11px] font-mono text-muted-foreground mt-0.5">
                    {stage.latency}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Stage Specification Panel */}
        <div className="rounded-2xl border border-[var(--line-strong)] bg-[var(--card)]/95 backdrop-blur-md p-6 sm:p-8 shadow-[var(--glass-shadow-regular)] grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--red)]/30 bg-[var(--red)]/10 text-[var(--red)]">
                <CurrentIcon className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <div>
                <div className="text-xs font-mono text-muted-foreground">
                  STAGE {current.code} · {current.stack}
                </div>
                <h3 className="text-xl font-semibold text-foreground tracking-tight">
                  {current.title}
                </h3>
              </div>
            </div>

            <p className="text-sm text-muted-foreground leading-relaxed">
              {current.description}
            </p>

            <div className="rounded-xl border border-[var(--line)] bg-[var(--card-subtle)] p-4">
              <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                Operational Guarantee
              </div>
              <div className="text-xs sm:text-sm font-medium text-foreground mt-1">
                {current.guarantee}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
            <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)]/75 p-4 space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                Inputs
              </div>
              <ul className="space-y-1.5 text-xs font-mono text-foreground">
                {current.inputs.map((inp) => (
                  <li key={inp} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground shrink-0" />
                    <span>{inp}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)]/75 p-4 space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                Outputs
              </div>
              <ul className="space-y-1.5 text-xs font-mono text-foreground">
                {current.outputs.map((out) => (
                  <li key={out} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--red)] shrink-0" />
                    <span>{out}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ArchitectureFlowSection;
