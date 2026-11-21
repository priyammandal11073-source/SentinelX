import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useScroll, useTransform, useSpring } from 'motion/react';
import {
  Workflow,
  Laptop,
  Radio,
  Database,
  Cpu,
  ShieldAlert,
  FolderGit2,
  CheckCircle2,
  Play,
  Pause
} from 'lucide-react';
import { useReducedMotionPreference } from '../../lib/motion';

interface PipelineStage {
  id: number;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  latency: string;
  tech: string;
  description: string;
  inputs: string[];
  outputs: string[];
  guarantees: string;
}

const STAGES: PipelineStage[] = [
  {
    id: 1,
    title: 'Endpoint agent',
    subtitle: 'Kernel-level telemetry collection',
    icon: Laptop,
    latency: '< 1ms local hook',
    tech: 'Rust / Python & Windows Event Tracing',
    description: 'Intercepts Security Event Logs (4688, 4624, 4672) and Sysmon events. Buffers locally in encrypted SQLite spool when offline.',
    inputs: ['Windows Event Log API', 'ETW Security Provider', 'Process creation hooks'],
    outputs: ['Encrypted TLS telemetry payloads', 'Periodic 5s heartbeats with queue metrics'],
    guarantees: 'Zero event loss during network severance through disk-backed FIFO queue.'
  },
  {
    id: 2,
    title: 'Ingestion gateway',
    subtitle: 'Mutual token authenticated ingest',
    icon: Radio,
    latency: '< 3ms response',
    tech: 'Node.js 22 & Express gateway',
    description: 'Validates agent bearer tokens, checks active revocation status in memory, enforces payload batch limits, and rejects tampered envelopes.',
    inputs: ['HTTPS batch ingestion POST', 'Agent heartbeat telemetry'],
    outputs: ['Accepted batch acknowledgment (202 Accepted)', 'Ingestion queue stream'],
    guarantees: 'Instant revocation termination: revoked keys are rejected within zero clock drift.'
  },
  {
    id: 3,
    title: 'Normalization & storage',
    subtitle: 'Elastic Common Schema (ECS)',
    icon: Database,
    latency: '< 4ms write time',
    tech: 'TypeScript ECS Mapper & MongoDB 7.0',
    description: 'Converts disparate XML event payloads into indexed ECS JSON documents with SHA-256 process lineage and parent-child relationship graphs.',
    inputs: ['Ingestion stream', 'ECS normalization dictionary'],
    outputs: ['Normalized event collection', 'Deduplicated event indexes'],
    guarantees: 'Immutable event retention: raw unparsed XML is preserved alongside parsed fields for compliance.'
  },
  {
    id: 4,
    title: 'Detection engine',
    subtitle: 'Deterministic MITRE evaluation',
    icon: Cpu,
    latency: '< 5ms rule eval',
    tech: 'Python microservice / Mongo aggregations',
    description: 'Executes sliding-window detection rules against normalized telemetry. Maps matches directly to MITRE ATT&CK tactics, techniques, and severity levels.',
    inputs: ['Normalized event stream', 'Active detection rules (YAML/JSON)'],
    outputs: ['Security alert objects with trigger summaries and evidence payloads'],
    guarantees: 'Strict deterministic evaluation: zero cloud roundtrip, zero external AI hallucination.'
  },
  {
    id: 5,
    title: 'Alert triage & FSM',
    subtitle: 'Audited finite state management',
    icon: ShieldAlert,
    latency: 'Real-time Socket.IO sync',
    tech: 'Audited FSM & WebSocket broadcast',
    description: 'Alerts transition strictly through OPEN -> ACKNOWLEDGED -> INVESTIGATING -> CLOSED. Closing as False Positive enforces mandatory rationale logging.',
    inputs: ['Detection engine alert triggers', 'Analyst triage decisions'],
    outputs: ['Real-time WebSocket alerts to SOC console', 'Audit trails for compliance'],
    guarantees: 'Illegal state transitions are rejected with HTTP 400 Bad Request.'
  },
  {
    id: 6,
    title: 'Incident investigation',
    subtitle: 'Multi-alert correlation & containment',
    icon: FolderGit2,
    latency: 'Sub-second action trigger',
    tech: 'Incident case dossiers & RBAC',
    description: 'Correlates related alerts across multiple endpoints into cohesive incident cases. Enacts network containment and agent credential revocation.',
    inputs: ['Associated alerts', 'Analyst forensic commentary', 'Evidence artifacts'],
    outputs: ['Incident case dossier', 'Endpoint host isolation commands'],
    guarantees: 'Strict RBAC enforcement: only authorized Incident Responders can execute containment.'
  }
];

export const ArchitectureFlowSection: React.FC = () => {
  const isReducedMotion = useReducedMotionPreference();
  const sectionRef = useRef<HTMLElement>(null);
  const [selectedStageId, setSelectedStageId] = useState<number>(1);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);
  const activeStage = STAGES.find((s) => s.id === selectedStageId) || STAGES[0];

  // Section-specific scroll tracking
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 28,
    restDelta: 0.001,
  });

  // Background circuit diagram parallax shift
  const circuitShiftY = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 0 : 35, isReducedMotion ? 0 : -35]);

  // Traveling data packet horizontal coordinate along desktop bus conduit (4% to 96%)
  const packetBusProgress = useTransform(smoothProgress, [0.22, 0.78], ['4%', '96%']);

  // Continuous scroll transforms for header and pipeline stage chassis
  const headerY = useTransform(smoothProgress, [0, 0.25, 0.5], [isReducedMotion ? 0 : 30, 0, isReducedMotion ? 0 : -20]);
  const headerOpacity = useTransform(smoothProgress, [0, 0.15, 0.85, 1], [0.5, 1, 1, 0.5]);
  const pipelineRotateX = useTransform(smoothProgress, [0, 0.45, 1], [isReducedMotion ? 0 : 6, 0, isReducedMotion ? 0 : -5]);
  const pipelineY = useTransform(smoothProgress, [0, 0.45, 1], [isReducedMotion ? 0 : 35, 0, isReducedMotion ? 0 : -25]);
  const pipelineScale = useTransform(smoothProgress, [0, 0.45, 1], [0.96, 1, 0.97]);

  // Scroll progression: gradually illuminates each stage as user scrolls through the section
  useEffect(() => {
    if (isReducedMotion) return;

    const unsubscribe = smoothProgress.on('change', (latest) => {
      if (latest >= 0.22 && latest <= 0.78) {
        const computedStage = Math.min(
          6,
          Math.max(1, Math.floor(((latest - 0.22) / (0.78 - 0.22)) * 6) + 1)
        );
        setSelectedStageId(computedStage);
      }
    });

    return () => unsubscribe();
  }, [smoothProgress, isReducedMotion]);

  // Timed progression when playback is manually enabled
  useEffect(() => {
    if (!isAutoPlaying || isReducedMotion) return;

    const interval = setInterval(() => {
      setSelectedStageId((prev) => (prev >= 6 ? 1 : prev + 1));
    }, 4500);

    return () => clearInterval(interval);
  }, [isAutoPlaying, isReducedMotion]);

  return (
    <section
      ref={sectionRef}
      id="architecture"
      style={{ perspective: 1200 }}
      className="scroll-mt-20 py-20 md:py-28 relative overflow-hidden text-left lg:min-h-[175vh]"
    >
      <span id="respond" className="absolute -top-20" aria-hidden="true" />
      {/* Background Circuit Diagram Parallax */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <motion.div
          style={{ y: circuitShiftY }}
          className="absolute inset-0 opacity-[0.03] dark:opacity-[0.06]"
        >
          <svg className="w-full h-full" viewBox="0 0 1200 800" fill="none">
            <path d="M 80 200 L 400 200 L 600 350 L 900 350 L 1120 500" stroke="currentColor" strokeWidth="1.2" strokeDasharray="6 6" className="text-primary" />
            <circle cx="400" cy="200" r="3.5" fill="currentColor" className="text-primary" />
            <circle cx="600" cy="350" r="4.5" fill="currentColor" className="text-emerald-500" />
            <circle cx="900" cy="350" r="3.5" fill="currentColor" className="text-primary" />
          </svg>
        </motion.div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 relative z-10 lg:sticky lg:top-24">
        {/* Section Header with Parallax Float */}
        <motion.div style={{ y: headerY, opacity: headerOpacity }} className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono font-medium border border-border/80 dark:border-white/10 bg-surface-elevated/80 dark:bg-white/[0.03] backdrop-blur-md text-secondary-foreground">
            <Workflow className="h-3.5 w-3.5 text-primary shrink-0" />
            <span>Architecture & data flow</span>
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-semibold text-foreground tracking-tight leading-tight">
            How SentinelX operates: telemetry pipeline architecture
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
            Every security event follows an audited, deterministic lifecycle from the endpoint agent
            to final forensic resolution without leaving your sovereign local network.
          </p>
        </motion.div>

        {/* Pipeline Controls Bar */}
        <div className="flex items-center justify-between text-xs font-mono text-muted-foreground pt-2">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>Pipeline Component <span className="text-foreground tabular-nums font-semibold">{selectedStageId}</span> of 6</span>
          </div>

          {!isReducedMotion && (
            <button
              onClick={() => setIsAutoPlaying(!isAutoPlaying)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border/80 dark:border-white/10 bg-surface-elevated/80 dark:bg-white/[0.03] backdrop-blur-md hover:bg-surface-elevated dark:hover:bg-white/[0.08] text-foreground transition-colors"
            >
              {isAutoPlaying ? (
                <>
                  <Pause className="h-3 w-3 text-muted-foreground" />
                  <span>Pause stream</span>
                </>
              ) : (
                <>
                  <Play className="h-3 w-3 text-primary" />
                  <span>Cycle pipeline</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Continuous Scroll Animated Pipeline Chassis */}
        <motion.div
          style={{
            rotateX: pipelineRotateX,
            y: pipelineY,
            scale: pipelineScale,
            transformStyle: 'preserve-3d',
          }}
          className="space-y-6 will-change-transform"
        >
          {/* Horizontal Pipeline Steps Stepper with Quiet Connected Conduit */}
          <div className="relative">
            {/* Desktop Connecting Conduit Track with Scroll-Driven Traveling Packet */}
            <div className="hidden lg:block absolute top-[28px] left-[8%] right-[8%] h-2 z-0 pointer-events-none">
              <svg className="w-full h-8 overflow-visible">
                <line
                  x1="0%"
                  y1="4"
                  x2="100%"
                  y2="4"
                  stroke="currentColor"
                  strokeOpacity="0.14"
                  strokeWidth="1.5"
                />
                {!isReducedMotion && (
                  <>
                    <line
                      x1="0%"
                      y1="4"
                      x2="100%"
                      y2="4"
                      stroke="#3b82f6"
                      strokeWidth="1.5"
                      strokeDasharray="6 14"
                      strokeOpacity="0.35"
                    />
                    {/* Scroll-Responsive Travelling Data Packet */}
                    <motion.circle
                      cx={packetBusProgress}
                      cy="4"
                      r="4"
                      fill="#3b82f6"
                    />
                  </>
                )}
              </svg>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 relative z-10">
              {STAGES.map((stage) => {
                const Icon = stage.icon;
                const isSelected = selectedStageId === stage.id;
                return (
                  <button
                    key={stage.id}
                    onClick={() => {
                      setSelectedStageId(stage.id);
                      setIsAutoPlaying(false);
                    }}
                    className={`relative flex flex-col text-left p-3.5 rounded-lg border transition-colors select-none ${isSelected
                      ? 'border-primary/60 bg-surface/90 dark:bg-white/[0.06] backdrop-blur-md shadow-lg'
                      : 'border-border/80 dark:border-white/10 bg-surface/80 dark:bg-white/[0.02] backdrop-blur-md hover:bg-surface-elevated/90 dark:hover:bg-white/[0.06]'
                      }`}
                  >
                    {isSelected && (
                      <motion.div
                        layoutId="active-stage-indicator"
                        className="absolute inset-0 rounded-lg border-2 border-primary/70 pointer-events-none"
                        transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      />
                    )}
                    <div className="flex items-center justify-between w-full mb-3">
                      <span className={`text-[11px] font-mono tabular-nums ${isSelected ? 'text-primary font-semibold' : 'text-muted-foreground'
                        }`}>
                        0{stage.id}
                      </span>
                      <span className={`h-1.5 w-1.5 rounded-full ${isSelected ? 'bg-primary' : 'bg-muted-foreground/30'
                        }`} />
                    </div>

                    <div className={`flex h-8 w-8 items-center justify-center rounded-md border mb-3 transition-colors ${isSelected ? 'border-primary/30 bg-primary/10 text-primary' : 'border-border/70 dark:border-white/10 bg-surface-elevated/80 dark:bg-white/[0.04] text-muted-foreground'
                      }`}>
                      <Icon className="h-4 w-4" />
                    </div>

                    <span className="text-xs font-medium text-foreground leading-snug line-clamp-1">
                      {stage.title}
                    </span>
                    <span className="text-[11px] font-mono text-muted-foreground mt-1 tabular-nums">
                      {stage.latency}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Stage Deep-Dive Card */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeStage.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-xl border border-border/80 dark:border-white/10 bg-surface/85 dark:bg-white/[0.025] backdrop-blur-md p-6 sm:p-8 text-left shadow-2xl relative before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-border/60 before:to-transparent dark:before:via-white/10"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-border/70 dark:border-white/10">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 backdrop-blur-sm text-primary border border-primary/20">
                    <activeStage.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-medium text-primary">Pipeline Step {activeStage.id}</span>
                      <span className="text-xs font-mono text-muted-foreground">•</span>
                      <span className="text-xs font-mono text-muted-foreground">{activeStage.tech}</span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-semibold text-foreground tracking-tight mt-0.5">
                      {activeStage.title}
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="px-3 py-1.5 rounded-md border border-border/70 dark:border-white/10 bg-surface-elevated/70 dark:bg-white/[0.02] backdrop-blur-md text-left">
                    <span className="text-[10px] font-mono text-muted-foreground block">Latency ceiling</span>
                    <span className="text-xs font-mono font-semibold text-emerald-500 tabular-nums">{activeStage.latency}</span>
                  </div>
                </div>
              </div>

              {/* Stage Description & Details */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
                <div className="md:col-span-2 space-y-4">
                  <p className="text-sm text-foreground/90 leading-relaxed">
                    {activeStage.description}
                  </p>

                  <div className="p-4 rounded-lg border border-border/70 dark:border-white/10 bg-surface-elevated/70 dark:bg-white/[0.02] backdrop-blur-md space-y-1">
                    <span className="text-xs font-mono font-semibold text-emerald-500 flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Operational invariant guarantee
                    </span>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {activeStage.guarantees}
                    </p>
                  </div>
                </div>

                {/* Data Contracts (Inputs / Outputs) */}
                <div className="space-y-4 md:border-l md:border-border/70 dark:md:border-white/10 md:pl-6">
                  <div>
                    <span className="text-[11px] font-mono text-muted-foreground block mb-2">
                      Stage ingress
                    </span>
                    <ul className="space-y-1.5 text-xs font-mono text-foreground">
                      {activeStage.inputs.map((inp, idx) => (
                        <li key={idx} className="flex items-center gap-2">
                          <span className="h-1 w-1 rounded-full bg-primary flex-shrink-0" />
                          <span>{inp}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-2">
                    <span className="text-[11px] font-mono text-muted-foreground block mb-2">
                      Stage egress
                    </span>
                    <ul className="space-y-1.5 text-xs font-mono text-foreground">
                      {activeStage.outputs.map((out, idx) => (
                        <li key={idx} className="flex items-center gap-2">
                          <span className="h-1 w-1 rounded-full bg-emerald-500 flex-shrink-0" />
                          <span>{out}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
};
