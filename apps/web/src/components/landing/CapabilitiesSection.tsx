import React from 'react';
import {
  Laptop,
  ShieldAlert,
  Radar,
  Workflow,
  Zap,
  Crosshair,
  type LucideIcon,
} from 'lucide-react';

interface CapabilityItem {
  code: string;
  title: string;
  description: string;
  spec: string;
  icon: LucideIcon;
  accent?: boolean;
}

const CAPABILITIES: CapabilityItem[] = [
  {
    code: '01 // TELEMETRY',
    title: 'Endpoint Telemetry Collection',
    description:
      'Lightweight Windows and Linux agents capture process creation, authentication, and registry events with disk-backed offline buffering.',
    spec: 'SQLite FIFO Spool · Zero Event Loss',
    icon: Laptop,
  },
  {
    code: '02 // DETECTION',
    title: 'Deterministic Rule Engine',
    description:
      'Sliding-window Python evaluation executes YAML and JSON detection rules against normalized ECS events without external cloud latency.',
    spec: '< 5ms Rule Evaluation · Deterministic',
    icon: ShieldAlert,
    accent: true,
  },
  {
    code: '03 // INTELLIGENCE',
    title: 'Local Threat Intelligence',
    description:
      'Enrich incoming network connections and file hashes against curated local IOC feeds, STIX indicators, and domain reputation lists.',
    spec: 'Offline IOC Matching · Hash & IP',
    icon: Radar,
  },
  {
    code: '04 // TRIAGE',
    title: 'Incident State Machine',
    description:
      'Structured alert lifecycle transitions from initial trigger to analyst acknowledgment, forensic investigation, and verified closure.',
    spec: '4-Stage Auditable Lifecycle',
    icon: Workflow,
  },
  {
    code: '05 // RESPONSE',
    title: 'Automated Playbooks',
    description:
      'Execute controlled containment actions including host network isolation, process termination, and token revocation with approval gates.',
    spec: 'Host Isolation · Approval Gates',
    icon: Zap,
    accent: true,
  },
  {
    code: '06 // COVERAGE',
    title: 'MITRE ATT&CK Mapping',
    description:
      'Every detection rule and alert maps directly to MITRE ATT&CK tactics and techniques for immediate adversary behavior context.',
    spec: 'T1003 · T1059 · T1543 · T1070',
    icon: Crosshair,
  },
];

/**
 * CapabilitiesSection — Platform Capabilities (#capabilities)
 */
export const CapabilitiesSection: React.FC = () => {
  return (
    <section
      id="capabilities"
      aria-label="Platform Capabilities"
      className="relative py-20 sm:py-28 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Section Header */}
        <div className="max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[var(--red)] font-semibold">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--red)]" />
            <span>Platform Capabilities</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-[1.12]">
            Core security operations architecture
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Six integrated subsystems built to collect, normalize, detect, and contain host and
            network threats inside private infrastructure.
          </p>
        </div>

        {/* 6-Pillar Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {CAPABILITIES.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.code}
                className="group relative flex flex-col justify-between rounded-2xl border border-[var(--line)] bg-[var(--card)]/90 backdrop-blur-md p-6 hover:-translate-y-0.5 hover:border-[var(--line-strong)] transition-[transform,border-color,background-color] duration-150 shadow-[var(--glass-shadow-subtle)]"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                        item.accent
                          ? 'border-[var(--red)]/30 bg-[var(--red)]/10 text-[var(--red)]'
                          : 'border-[var(--line)] bg-[var(--card-elevated)] text-foreground'
                      }`}
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.75} />
                    </div>
                    <span className="text-[11px] font-mono text-muted-foreground tracking-wider">
                      {item.code}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-base sm:text-lg font-semibold text-foreground tracking-tight">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-[var(--line)] flex items-center justify-between text-[11px] font-mono text-muted-foreground">
                  <span>{item.spec}</span>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      item.accent ? 'bg-[var(--red)]' : 'bg-emerald-500'
                    }`}
                  />
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default CapabilitiesSection;
