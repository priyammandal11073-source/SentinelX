import React, { useState, useRef } from 'react';
import { motion, AnimatePresence, useScroll, useTransform, useSpring } from 'motion/react';
import {
  ShieldCheck,
  CloudOff,
  Server,
  AlertTriangle,
  Check,
  X,
  Zap,
  Cpu,
  Activity,
  ShieldAlert,
} from 'lucide-react';
import { useReducedMotionPreference } from '../../lib/motion';

export const IntroductionSection: React.FC = () => {
  const [activeComparison, setActiveComparison] = useState<'sentinelx' | 'cloud'>('sentinelx');
  const [activeScenario, setActiveScenario] = useState<'lsass' | 'powershell' | 'kerberoast'>('lsass');
  const sectionRef = useRef<HTMLElement>(null);
  const isReducedMotion = useReducedMotionPreference();

  // Scroll tracking for About SentinelX section
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 28,
    restDelta: 0.001,
  });

  // Background gradient shifts gradually with scroll
  const bgShiftY = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 0 : 40, isReducedMotion ? 0 : -40]);
  const linesShiftY = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 0 : 55, isReducedMotion ? 0 : -55]);
  const bgOpacity = useTransform(smoothProgress, [0, 0.5, 1], [0.12, 0.22, 0.12]);

  const scenarios = {
    lsass: {
      id: 'lsass',
      technique: 'T1003.001',
      title: 'LSASS Memory Extraction',
      inputEvent: 'Event 4688: Process Access mask 0x1010 (PROCESS_VM_READ) target lsass.exe',
      parser: 'Windows ETW Kernel Stream -> ECS Process Lineage',
      evalTime: '2.4ms',
      ruleId: 'SEC-RUL-002',
      action: 'Auto-Contained (Isolate Host + Kill Handle)',
      severity: 'CRITICAL',
      confidence: '99.4%',
    },
    powershell: {
      id: 'powershell',
      technique: 'T1059.001',
      title: 'Obfuscated PowerShell Invocation',
      inputEvent: 'Event 4688: powershell.exe -enc SQBFAFgA... from unquoted service path',
      parser: 'Command-Line Tokenizer & Base64 Decoder',
      evalTime: '3.1ms',
      ruleId: 'SEC-RUL-001',
      action: 'Alert Dispatched + Process Terminated',
      severity: 'HIGH',
      confidence: '98.1%',
    },
    kerberoast: {
      id: 'kerberoast',
      technique: 'T1558.003',
      title: 'Kerberoasting Ticket Request Burst',
      inputEvent: 'Event 4769: Kerberos Service Ticket with RC4-HMAC encryption requested',
      parser: 'Kerberos TGS Audit Filter & SPN Rate Tracker',
      evalTime: '2.8ms',
      ruleId: 'SEC-RUL-008',
      action: 'Triaged (Analyst Alert Created)',
      severity: 'HIGH',
      confidence: '96.7%',
    },
  };

  const currentScenario = scenarios[activeScenario];

  return (
    <section
      ref={sectionRef}
      id="autonomy"
      className="py-20 md:py-24 border-t border-white/10 dark:border-white/10 bg-transparent relative text-left overflow-hidden"
    >
      {/* Section-Specific Background Parallax: Shifting Gradient & Abstract Technical Lines */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <motion.div
          style={{ y: bgShiftY, opacity: bgOpacity }}
          className="absolute -top-24 left-1/3 w-[520px] h-[520px] rounded-full bg-gradient-to-br from-indigo-600/15 via-blue-600/10 to-transparent blur-[110px]"
        />
        <motion.div
          style={{ y: linesShiftY }}
          className="absolute inset-0 opacity-[0.04] dark:opacity-[0.07]"
        >
          <svg className="w-full h-full" viewBox="0 0 1200 600" fill="none">
            <path d="M 0 120 L 400 120 L 600 300 L 1000 300 L 1200 450" stroke="currentColor" strokeWidth="1" strokeDasharray="6 6" className="text-primary" />
            <path d="M 1200 150 L 800 150 L 500 350 L 200 350 L 0 500" stroke="currentColor" strokeWidth="1" strokeDasharray="4 8" className="text-indigo-400" />
            <circle cx="600" cy="300" r="4" fill="currentColor" className="text-primary" />
            <circle cx="500" cy="350" r="3.5" fill="currentColor" className="text-emerald-500" />
          </svg>
        </motion.div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 space-y-16">
        {/* Section Header */}
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
            <span>Operational resilience &bull; Scene 02</span>
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-semibold text-foreground tracking-tight leading-tight">
            Engineered for total operational autonomy
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
            Security operations cannot depend on external SaaS links or cloud processing queues.
            SentinelX unifies Windows kernel event collection with real-time detection inside your local
            network boundary.
          </p>
        </div>

        {/* Operational Resilience Matrix Card */}
        <div className="max-w-5xl rounded-2xl border border-white/10 dark:border-white/10 bg-white/[0.03] dark:bg-white/[0.025] backdrop-blur-md p-5 sm:p-7 shadow-2xl relative before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent dark:before:via-white/15">
          {/* Comparison Toggle Pill */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10 dark:border-white/10">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Operational model comparison</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Local-first sovereign architecture versus multi-tenant cloud SIEMs.
              </p>
            </div>

            <div className="w-full sm:w-auto overflow-x-auto no-scrollbar pb-0.5">
              <div className="inline-flex items-center p-1 rounded-lg bg-white/[0.04] dark:bg-white/[0.04] backdrop-blur-md border border-white/10 dark:border-white/10 text-xs whitespace-nowrap min-w-max">
                <button
                  onClick={() => setActiveComparison('sentinelx')}
                  className={`relative px-3 py-1.5 rounded-md font-medium transition-colors select-none ${
                    activeComparison === 'sentinelx'
                      ? 'text-foreground font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {activeComparison === 'sentinelx' && (
                    <motion.div
                      layoutId="comparison-active-pill"
                      className="absolute inset-0 rounded-md bg-white/[0.08] dark:bg-white/[0.08] backdrop-blur-sm shadow-xs border border-white/15 dark:border-white/15"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10">SentinelX (Local-first)</span>
                </button>
                <button
                  onClick={() => setActiveComparison('cloud')}
                  className={`relative px-3 py-1.5 rounded-md font-medium transition-colors select-none ${
                    activeComparison === 'cloud'
                      ? 'text-foreground font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {activeComparison === 'cloud' && (
                    <motion.div
                      layoutId="comparison-active-pill"
                      className="absolute inset-0 rounded-md bg-white/[0.08] dark:bg-white/[0.08] backdrop-blur-sm shadow-xs border border-white/15 dark:border-white/15"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10">Cloud SIEMs (Centralized)</span>
                </button>
              </div>
            </div>
          </div>

          {/* Tab Content Panels */}
          <div className="pt-6">
            <AnimatePresence mode="wait">
              {activeComparison === 'sentinelx' ? (
                <motion.div
                  key="sentinelx"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-950/10 backdrop-blur-md space-y-1.5">
                      <div className="flex items-center gap-1.5 text-emerald-500 font-mono text-xs font-medium">
                        <Check className="h-3.5 w-3.5" />
                        <span>Zero telemetry egress</span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Raw endpoint events remain on your private host network, eliminating compliance exposure.
                      </p>
                    </div>

                    <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-950/10 backdrop-blur-md space-y-1.5">
                      <div className="flex items-center gap-1.5 text-emerald-500 font-mono text-xs font-medium">
                        <Check className="h-3.5 w-3.5" />
                        <span>Sub-second deterministic triage</span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Detection rules compile locally with zero cloud API latency or cross-region jitter.
                      </p>
                    </div>

                    <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-950/10 backdrop-blur-md space-y-1.5">
                      <div className="flex items-center gap-1.5 text-emerald-500 font-mono text-xs font-medium">
                        <Check className="h-3.5 w-3.5" />
                        <span>Air-gap &amp; WAN severance resilience</span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Encrypted disk spools buffer events locally when disconnected, ensuring zero event loss.
                      </p>
                    </div>

                    <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-950/10 backdrop-blur-md space-y-1.5">
                      <div className="flex items-center gap-1.5 text-emerald-500 font-mono text-xs font-medium">
                        <Check className="h-3.5 w-3.5" />
                        <span>Predictable operational cost</span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        No surprise billing by gigabyte ingested. Scale endpoint coverage without ingest penalties.
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.02] dark:bg-white/[0.02] backdrop-blur-md flex items-center justify-between flex-wrap gap-2 text-xs">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <ShieldCheck className="h-4 w-4 text-emerald-500" />
                      <span>Validated for sovereign defence, air-gapped SCADA, and critical finance environments</span>
                    </div>
                    <span className="font-mono text-emerald-500 text-[11px]">
                      100% on-premises retention
                    </span>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="cloud"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="p-4 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.02] dark:bg-white/[0.02] backdrop-blur-md space-y-1.5">
                      <div className="flex items-center gap-1.5 text-red-500 font-mono text-xs font-medium">
                        <X className="h-3.5 w-3.5" />
                        <span>Mandatory WAN egress</span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Sensitive host credentials, memory hashes, and usernames leave your security boundary.
                      </p>
                    </div>

                    <div className="p-4 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.02] dark:bg-white/[0.02] backdrop-blur-md space-y-1.5">
                      <div className="flex items-center gap-1.5 text-red-500 font-mono text-xs font-medium">
                        <X className="h-3.5 w-3.5" />
                        <span>Variable ingestion billing</span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Spiking EPS during an active incident leads to budget exhaustion or log throttling.
                      </p>
                    </div>

                    <div className="p-4 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.02] dark:bg-white/[0.02] backdrop-blur-md space-y-1.5">
                      <div className="flex items-center gap-1.5 text-red-500 font-mono text-xs font-medium">
                        <X className="h-3.5 w-3.5" />
                        <span>Multi-second cloud latency</span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        WAN bandwidth throttles, buffer queues, and regional rate limits delay critical alerts.
                      </p>
                    </div>

                    <div className="p-4 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.02] dark:bg-white/[0.02] backdrop-blur-md space-y-1.5">
                      <div className="flex items-center gap-1.5 text-red-500 font-mono text-xs font-medium">
                        <X className="h-3.5 w-3.5" />
                        <span>Failure during WAN loss</span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        If external connectivity drops during an attack, remote security visibility collapses.
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.02] dark:bg-white/[0.02] backdrop-blur-md flex items-center justify-between flex-wrap gap-2 text-xs">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <AlertTriangle className="h-4 w-4 text-red-500" />
                      <span>Dependent on third-party cloud availability and continuous bandwidth</span>
                    </div>
                    <span className="font-mono text-red-500 text-[11px]">
                      Telemetry egress risk
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* =========================================================================
            SCENE 2: THE THREAT EMERGES (ILLUSTRATIVE INTRUSION PROPAGATION)
           ========================================================================= */}
        <div className="max-w-5xl rounded-2xl border border-red-500/20 dark:border-red-500/20 bg-red-950/[0.08] dark:bg-red-950/[0.06] backdrop-blur-md p-6 sm:p-8 shadow-2xl relative before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-red-500/30 before:to-transparent">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-white/10 text-left">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-mono text-red-400 mb-1">
                <ShieldAlert className="h-3.5 w-3.5 animate-pulse" />
                <span>Scene 02 &bull; Threat emergence sequence</span>
              </div>
              <h3 className="text-lg sm:text-xl font-semibold text-foreground">
                Autonomous threat identification &amp; path isolation
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                When an adversary injects unauthorized code, the detection core tracks the signal across network conduits in real-time.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-md text-[10px] font-mono font-medium border border-red-500/30 bg-red-500/10 text-red-400 shrink-0">
              Illustrative security scenario (Simulated threat propagation)
            </span>
          </div>

          {/* Emergent Intrusion Path Flow */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-6 text-left font-mono">
            <div className="p-4 rounded-xl border border-red-500/30 bg-red-950/20 space-y-2">
              <div className="text-[10px] text-red-400 flex items-center justify-between">
                <span>01 &bull; Host Origin</span>
                <span className="h-2 w-2 rounded-full bg-red-500 animate-ping" />
              </div>
              <div className="text-sm font-semibold text-foreground">WIN-SRV-DC01</div>
              <div className="text-[11px] text-muted-foreground">10.0.1.10 &bull; Domain Controller</div>
              <div className="text-[10px] text-red-400 pt-1">Threat Beacon Emitted</div>
            </div>

            <div className="p-4 rounded-xl border border-white/10 bg-white/[0.02] space-y-2">
              <div className="text-[10px] text-muted-foreground flex items-center justify-between">
                <span>02 &bull; Network Conduit</span>
                <span className="text-primary text-[10px]">&lt; 0.8ms</span>
              </div>
              <div className="text-sm font-semibold text-foreground">Conduit Branch Alpha</div>
              <div className="text-[11px] text-muted-foreground">Encrypted Kernel Stream</div>
              <div className="text-[10px] text-primary pt-1">Vector Path Highlighted</div>
            </div>

            <div className="p-4 rounded-xl border border-white/10 bg-white/[0.02] space-y-2">
              <div className="text-[10px] text-muted-foreground flex items-center justify-between">
                <span>03 &bull; Ingestion Core</span>
                <span className="text-emerald-400 text-[10px]">Active Scan</span>
              </div>
              <div className="text-sm font-semibold text-foreground">Detection Core</div>
              <div className="text-[11px] text-muted-foreground">Deterministic Evaluation</div>
              <div className="text-[10px] text-emerald-400 pt-1">AST Sliding Match</div>
            </div>

            <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-950/20 space-y-2">
              <div className="text-[10px] text-emerald-400 flex items-center justify-between">
                <span>04 &bull; Auto-Containment</span>
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
              </div>
              <div className="text-sm font-semibold text-foreground">Host Quarantined</div>
              <div className="text-[11px] text-muted-foreground">Handle Terminated</div>
              <div className="text-[10px] text-emerald-400 pt-1">T1003.001 Blocked</div>
            </div>
          </div>
        </div>

        {/* =========================================================================
            SCENE 3: EVENT-PROCESSING DETECTION ENGINE ARCHITECTURE INSTRUMENT
           ========================================================================= */}
        <div id="engine" className="max-w-5xl rounded-2xl border border-white/10 dark:border-white/10 bg-white/[0.03] dark:bg-white/[0.025] backdrop-blur-md p-6 sm:p-8 shadow-2xl relative before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent dark:before:via-white/15">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10 text-left">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-mono text-primary mb-1">
                <Cpu className="h-3.5 w-3.5" />
                <span>Scene 03 &bull; Processing engine</span>
              </div>
              <h3 className="text-lg sm:text-xl font-semibold text-foreground">
                Sub-4ms deterministic detection engine
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Incoming Windows kernel telemetry streams undergo instant ECS mapping, sliding-window AST evaluation, and auto-containment dispatching.
              </p>
            </div>

            {/* Interactive Attack Simulation Trigger */}
            <div className="flex items-center gap-1.5 p-1 rounded-lg bg-white/[0.04] border border-white/10 text-xs font-mono shrink-0">
              {(['lsass', 'powershell', 'kerberoast'] as const).map((sc) => (
                <button
                  key={sc}
                  onClick={() => setActiveScenario(sc)}
                  className={`relative px-2.5 py-1 rounded-md transition-colors select-none ${
                    activeScenario === sc ? 'text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {activeScenario === sc && (
                    <motion.div
                      layoutId="scenario-active-pill"
                      className="absolute inset-0 rounded-md bg-primary/20 border border-primary/30"
                      transition={{ type: 'spring', stiffness: 450, damping: 30 }}
                    />
                  )}
                  <span className="relative z-10 uppercase">{sc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 3-Stage Dynamic Processing Pipeline */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-6 items-center">
            {/* Stage A: Ingest Stream */}
            <div className="lg:col-span-4 p-4 rounded-xl border border-white/10 bg-white/[0.02] space-y-3 font-mono text-left">
              <div className="flex items-center justify-between text-xs text-muted-foreground border-b border-white/10 pb-2">
                <span className="flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-primary" />
                  <span>Kernel Event Stream</span>
                </span>
                <span className="text-[10px] text-emerald-500">Live Ingest</span>
              </div>
              <div className="p-2.5 rounded bg-black/40 border border-white/5 text-[11px] text-foreground leading-relaxed break-all">
                {currentScenario.inputEvent}
              </div>
              <div className="text-[10px] text-muted-foreground flex items-center justify-between">
                <span>Normalization:</span>
                <span className="text-foreground">ECS Schema 8.11</span>
              </div>
            </div>

            {/* Stage B: Central Deterministic Engine */}
            <div className="lg:col-span-4 p-5 rounded-xl border border-primary/30 bg-primary/5 space-y-3 text-center relative overflow-hidden">
              <div className="flex items-center justify-center gap-2 text-xs font-mono text-primary font-semibold">
                <Cpu className="h-4 w-4 animate-spin" />
                <span>Sigmar AST Matcher</span>
              </div>
              <div className="py-2">
                <div className="text-3xl font-mono font-bold text-foreground tabular-nums tracking-tight">
                  {currentScenario.evalTime}
                </div>
                <div className="text-[10px] font-mono text-muted-foreground mt-0.5">
                  Sliding Window Rule Execution
                </div>
              </div>
              <div className="pt-2 border-t border-primary/20 flex items-center justify-between text-[11px] font-mono">
                <span className="text-muted-foreground">Rule:</span>
                <span className="text-primary font-semibold">{currentScenario.ruleId}</span>
              </div>
            </div>

            {/* Stage C: Emerging Verdict */}
            <div className="lg:col-span-4 p-4 rounded-xl border border-red-500/30 bg-red-950/20 space-y-3 font-mono text-left">
              <div className="flex items-center justify-between text-xs text-muted-foreground border-b border-white/10 pb-2">
                <span className="flex items-center gap-1.5 text-red-400">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>Verdict Signal</span>
                </span>
                <span className="px-1.5 py-0.2 rounded bg-red-500/20 text-red-400 text-[10px] font-semibold">
                  {currentScenario.severity}
                </span>
              </div>
              <div>
                <div className="text-xs font-semibold text-foreground">
                  {currentScenario.title}
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  MITRE: <span className="text-foreground">{currentScenario.technique}</span> &bull; Conf: {currentScenario.confidence}
                </div>
              </div>
              <div className="pt-2 border-t border-white/10 text-[10px] text-emerald-400 flex items-center gap-1.5">
                <Check className="h-3 w-3 shrink-0" />
                <span className="truncate">{currentScenario.action}</span>
              </div>
            </div>
          </div>
        </div>

        {/* 3 Architecture Foundation Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-5xl">
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.15 }}
            className="p-5 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.03] dark:bg-white/[0.025] backdrop-blur-md space-y-2.5 hover:border-white/20 hover:bg-white/[0.05] dark:hover:bg-white/[0.04] transition-all shadow-2xl relative before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent dark:before:via-white/10"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
              <Server className="h-4 w-4" />
            </div>
            <h4 className="text-sm font-semibold text-foreground">Kernel-to-triage pipeline</h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Windows events stream through local TLS channels into the SentinelX Ingestion Gateway, bypassing third-party forwarders.
            </p>
          </motion.div>

          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.15 }}
            className="p-5 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.03] dark:bg-white/[0.025] backdrop-blur-md space-y-2.5 hover:border-white/20 hover:bg-white/[0.05] dark:hover:bg-white/[0.04] transition-all shadow-2xl relative before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent dark:before:via-white/10"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
              <Zap className="h-4 w-4" />
            </div>
            <h4 className="text-sm font-semibold text-foreground">Continuous rule evaluation</h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Detection rules map to MITRE ATT&CK techniques with severity weighting, deduplication, and automated rationale tracking.
            </p>
          </motion.div>

          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.15 }}
            className="p-5 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.03] dark:bg-white/[0.025] backdrop-blur-md space-y-2.5 hover:border-white/20 hover:bg-white/[0.05] dark:hover:bg-white/[0.04] transition-all shadow-2xl relative before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent dark:before:via-white/10"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
              <CloudOff className="h-4 w-4" />
            </div>
            <h4 className="text-sm font-semibold text-foreground">Air-gapped by design</h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              No remote analytics, external tracking scripts, or CDN font requests. SentinelX is self-contained with local storage.
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
