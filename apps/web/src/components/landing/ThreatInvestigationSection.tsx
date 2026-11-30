import React, { useRef, useState } from 'react';
import { motion, useScroll, useTransform, useSpring, AnimatePresence } from 'motion/react';
import { ShieldAlert, Activity, Server, CheckCircle2 } from 'lucide-react';
import { useReducedMotionPreference } from '../../lib/motion';

interface ThreatScenario {
  id: string;
  technique: string;
  targetHost: string;
  inputEvent: string;
  parser: string;
  evalTime: string;
  ruleId: string;
  severity: 'CRITICAL' | 'HIGH';
  action: string;
}

const SCENARIOS: ThreatScenario[] = [
  {
    id: 'lsass',
    technique: 'T1003.001',
    targetHost: 'WIN-SRV-DC01',
    inputEvent: 'Event 4688: Process Access mask 0x1010 (PROCESS_VM_READ) target lsass.exe',
    parser: 'Windows ETW Kernel Stream → ECS Lineage',
    evalTime: '2.4ms',
    ruleId: 'SEC-RUL-002',
    severity: 'CRITICAL',
    action: 'Auto-Contained (Host Isolated + Handle Terminated)',
  },
  {
    id: 'powershell',
    technique: 'T1059.001',
    targetHost: 'WIN-SRV-DC01',
    inputEvent: 'Event 4104: Script block execution with -EncodedCommand -NoProfile -W Hidden',
    parser: 'PowerShell Operational Log → AST Tokenizer',
    evalTime: '1.8ms',
    ruleId: 'SEC-RUL-014',
    severity: 'HIGH',
    action: 'Session Quarantined + Process Ancestry Tree Frozen',
  },
  {
    id: 'shadowcopy',
    technique: 'T1490',
    targetHost: 'WIN-SRV-DC01',
    inputEvent: 'vssadmin.exe delete shadows /all /quiet && bcdedit /set recoveryenabled No',
    parser: 'Sysmon Event 1 → Ransomware Defense FSM',
    evalTime: '1.2ms',
    ruleId: 'SEC-RUL-008',
    severity: 'CRITICAL',
    action: 'Process Killed + VSS Snapshot Lock Triggered',
  },
];

/**
 * ThreatInvestigationSection — Scene 02: Threat Investigation
 *
 * Implements a balanced 12-column grid layout within max-w-7xl:
 * - Left column (lg:col-span-5): Editorial headline, timeline metadata, and technical security context.
 * - Right column (lg:col-span-7): Full-width interactive Liquid Glass Threat HUD card.
 */
export const ThreatInvestigationSection: React.FC = () => {
  const isReducedMotion = useReducedMotionPreference();
  const sectionRef = useRef<HTMLElement>(null);
  const [activeScenarioId, setActiveScenarioId] = useState<string>('lsass');

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    restDelta: 0.001,
  });

  const headerOpacity = useTransform(smoothProgress, [0.15, 0.35, 0.75, 0.9], [0, 1, 1, 0]);
  const headerY = useTransform(smoothProgress, [0.15, 0.35], [isReducedMotion ? 0 : 35, 0]);

  const cardRotateX = useTransform(smoothProgress, [0.2, 0.45, 0.7], [isReducedMotion ? 0 : 12, 0, isReducedMotion ? 0 : -8]);
  const cardScale = useTransform(smoothProgress, [0.2, 0.45, 0.7], [0.94, 1, 0.96]);
  const cardY = useTransform(smoothProgress, [0.15, 0.45], [isReducedMotion ? 0 : 45, 0]);

  const activeScenario = SCENARIOS.find((s) => s.id === activeScenarioId) || SCENARIOS[0];

  return (
    <section
      ref={sectionRef}
      id="threat-investigation"
      data-sx-scene="monitor"
      style={{ perspective: 1200 }}
      className="scroll-mt-20 py-24 sm:py-32 relative text-left overflow-hidden min-h-[90vh] flex flex-col justify-center"
    >
      <span id="observe" className="absolute -top-20" aria-hidden="true" />
      <span id="autonomy" className="absolute -top-20" aria-hidden="true" />

      {/* Atmospheric Restrained Vignette (No generic radial color blobs) */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column (5 Cols): Editorial Heading & Context Checklist */}
          <motion.div
            style={{ y: headerY, opacity: headerOpacity }}
            className="lg:col-span-5 space-y-6 p-6 sm:p-7 rounded-2xl bg-[var(--card)] border border-[var(--line)] shadow-sm"
          >
            <div className="text-xs font-mono font-medium text-muted-foreground">
              Threat Investigation
            </div>

            <h2 className="text-3xl sm:text-4xl md:text-5xl font-semibold text-foreground tracking-tight leading-tight">
              Threat Ingestion &amp; Instant Correlation
            </h2>

            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
              Track anomalous host signals across the local kernel event bus before lateral movement occurs.
            </p>

            {/* Structured Security Specifications (single surface with dividers) */}
            <div className="divide-y divide-[var(--line)] border-t border-[var(--line)] pt-1 text-xs font-mono">
              <div className="flex items-center gap-3 py-3">
                <Server className="h-[18px] w-[18px] text-foreground shrink-0" strokeWidth={1.75} />
                <div className="flex-1">
                  <div className="text-[11px] text-foreground font-semibold">Tracked Endpoint</div>
                  <div className="text-[10px] text-muted-foreground">WIN-SRV-DC01 (Domain Controller)</div>
                </div>
                <span className="text-[11px] text-muted-foreground font-medium">Primary Host</span>
              </div>

              <div className="flex items-center gap-3 py-3">
                <Activity className="h-[18px] w-[18px] text-emerald-600 dark:text-emerald-400 shrink-0" strokeWidth={1.75} />
                <div className="flex-1">
                  <div className="text-[11px] text-foreground font-semibold">Detection Response</div>
                  <div className="text-[10px] text-muted-foreground">Deterministic sub-2.4ms local execution</div>
                </div>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold text-[11px]">Verified</span>
              </div>

              <div className="flex items-center gap-3 pt-3">
                <CheckCircle2 className="h-[18px] w-[18px] text-foreground shrink-0" strokeWidth={1.75} />
                <div className="flex-1">
                  <div className="text-[11px] text-foreground font-semibold">Cloud Confidentiality</div>
                  <div className="text-[10px] text-muted-foreground">0 KB transmitted outside local perimeter</div>
                </div>
                <span className="text-muted-foreground font-medium text-[11px]">Air-gapped</span>
              </div>
            </div>
          </motion.div>

          {/* Right Column (7 Cols): Threat Scenario Panel */}
          <motion.div
            style={{
              rotateX: cardRotateX,
              y: cardY,
              scale: cardScale,
              transformStyle: 'preserve-3d',
            }}
            className="lg:col-span-7 w-full rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 sm:p-7 shadow-sm relative overflow-hidden"
          >
            {/* Top Bar with Interactive Scenario Selector */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--line)] text-xs font-mono">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-[18px] w-[18px] text-[var(--red)]" strokeWidth={1.75} />
                <span className="text-foreground font-semibold">Active Intrusion Telemetry</span>
                <span className="px-2 py-0.5 rounded-lg bg-red-500/10 border border-red-500/20 text-[var(--red)] text-[10px] font-semibold">
                  {activeScenario.severity}
                </span>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--card-subtle)] border border-[var(--line)]">
                {SCENARIOS.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setActiveScenarioId(s.id)}
                    className={`inline-flex items-center justify-center px-3 py-1 min-h-[26px] rounded-md text-[11px] font-mono transition-colors duration-150 cursor-pointer leading-none select-none active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] ${activeScenarioId === s.id
                      ? 'bg-primary text-primary-foreground font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                      }`}
                  >
                    {s.technique}
                  </button>
                ))}
              </div>
            </div>

            {/* Scenario Telemetry Content */}
            <AnimatePresence mode="wait">
              <motion.div
                key={activeScenario.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs font-mono"
              >
                {/* Left Sub-Column: Event Ingestion */}
                <div className="space-y-4">
                  <div>
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
                      Target Endpoint
                    </div>
                    <div className="text-sm font-semibold text-foreground flex items-center gap-2 mt-1">
                      <span className="h-2 w-2 rounded-full bg-[var(--red)]" />
                      <span>{activeScenario.targetHost}</span>
                      <span className="text-muted-foreground text-[11px] font-normal">
                        (Domain Controller)
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
                      Raw Kernel Ingestion
                    </div>
                    <div className="mt-1 p-2.5 rounded-lg bg-[var(--card-subtle)] border border-[var(--line)] text-muted-foreground text-[11px] font-mono break-all">
                      {activeScenario.inputEvent}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
                      Telemetry Normalization
                    </div>
                    <div className="text-foreground mt-0.5">{activeScenario.parser}</div>
                  </div>
                </div>

                {/* Right Sub-Column: Engine Response & Containment */}
                <div className="space-y-4 p-4 rounded-lg bg-[var(--card-subtle)] border border-[var(--line)] flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Evaluation Latency</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold tabular-nums text-sm">
                        {activeScenario.evalTime}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">AST Rule Match</span>
                      <span className="text-foreground font-semibold">{activeScenario.ruleId}</span>
                    </div>

                    <div className="pt-2 border-t border-[var(--line)]">
                      <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
                        Containment Action
                      </div>
                      <div className="text-emerald-600 dark:text-emerald-400 font-semibold text-xs mt-1 flex items-center gap-1.5">
                        <Activity className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                        <span>{activeScenario.action}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-[10px] text-muted-foreground pt-2 border-t border-[var(--line)]">
                    Local execution &bull; 0 KB sent to public internet
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default ThreatInvestigationSection;
