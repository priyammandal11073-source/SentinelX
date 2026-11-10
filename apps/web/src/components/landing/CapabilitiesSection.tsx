import React, { useState, useRef } from 'react';
import { motion, AnimatePresence, useScroll, useTransform, useSpring } from 'motion/react';
import {
  Laptop,
  ShieldAlert,
  FolderGit2,
  Key,
  Layers,
  FileCode,
  Clock
} from 'lucide-react';
import { useReducedMotionPreference } from '../../lib/motion';

export const CapabilitiesSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const isReducedMotion = useReducedMotionPreference();

  // Scroll tracking for Features section
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 85,
    damping: 26,
    restDelta: 0.001,
  });

  // Background light effects moving between feature groups
  const lightOrb1Y = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 0 : 60, isReducedMotion ? 0 : 380]);
  const lightOrb2Y = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 0 : 180, isReducedMotion ? 0 : 620]);
  const shape1Y = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 0 : 40, isReducedMotion ? 0 : -80]);
  const shape2Y = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 0 : 90, isReducedMotion ? 0 : -60]);
  const shapeRotate = useTransform(smoothProgress, [0, 1], [0, isReducedMotion ? 0 : 65]);

  // State for Capability 1 (Endpoint Management Interactive simulation)
  const [isHostIsolated, setIsHostIsolated] = useState(false);
  const [isKeyRotated, setIsKeyRotated] = useState(false);

  // State for Capability 4 (Alert State Machine simulation)
  const [triageState, setTriageState] = useState<'OPEN' | 'ACKNOWLEDGED' | 'INVESTIGATING' | 'CLOSED'>('OPEN');

  // State for Capability 6 (MITRE Matrix Tactic Filter)
  const [selectedTactic, setSelectedTactic] = useState<string>('all');

  const mitreTechniques = [
    { id: 'T1059.001', name: 'PowerShell execution', tactic: 'Execution', severity: 'HIGH', rule: 'SEC-RUL-001' },
    { id: 'T1003.001', name: 'LSASS memory dumping', tactic: 'Credential Access', severity: 'CRITICAL', rule: 'SEC-RUL-002' },
    { id: 'T1053.005', name: 'Scheduled task persistence', tactic: 'Persistence', severity: 'HIGH', rule: 'SEC-RUL-003' },
    { id: 'T1082', name: 'System information discovery', tactic: 'Discovery', severity: 'MEDIUM', rule: 'SEC-RUL-004' },
    { id: 'T1110.001', name: 'Password brute forcing', tactic: 'Credential Access', severity: 'HIGH', rule: 'SEC-RUL-005' },
    { id: 'T1070.001', name: 'Clear Windows event logs', tactic: 'Defense Evasion', severity: 'CRITICAL', rule: 'SEC-RUL-006' },
  ];

  const filteredTechniques = selectedTactic === 'all'
    ? mitreTechniques
    : mitreTechniques.filter((t) => t.tactic.toLowerCase() === selectedTactic.toLowerCase());

  return (
    <section
      ref={sectionRef}
      id="capabilities"
      className="py-20 md:py-24 relative text-left overflow-hidden"
    >
      {/* Background Light Effects Moving Between Feature Groups */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <motion.div
          style={{ y: lightOrb1Y }}
          className="absolute top-1/4 -left-20 w-[480px] h-[480px] rounded-full bg-gradient-to-tr from-primary/10 via-indigo-500/08 to-transparent blur-[110px]"
        />

        <motion.div
          style={{ y: lightOrb2Y }}
          className="absolute top-1/3 -right-20 w-[520px] h-[520px] rounded-full bg-gradient-to-bl from-indigo-600/10 via-violet-600/08 to-transparent blur-[120px]"
        />

        <motion.div
          style={{ y: shape1Y, rotate: shapeRotate }}
          className="absolute top-1/4 right-[12%] opacity-[0.05] dark:opacity-[0.08]"
        >
          <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
            <rect x="5" y="5" width="30" height="30" stroke="currentColor" strokeWidth="1" className="text-primary" />
            <circle cx="20" cy="20" r="3" fill="currentColor" className="text-primary" />
          </svg>
        </motion.div>

        <motion.div
          style={{ y: shape2Y }}
          className="absolute top-2/3 left-[8%] opacity-[0.05] dark:opacity-[0.08]"
        >
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
            <polygon points="24,6 42,38 6,38" stroke="currentColor" strokeWidth="1" className="text-indigo-400" />
            <circle cx="24" cy="26" r="3" fill="currentColor" className="text-emerald-500" />
          </svg>
        </motion.div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20 relative z-10">
        {/* Section Heading */}
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono text-muted-foreground">
            <Layers className="h-3.5 w-3.5 text-primary shrink-0" />
            <span>Platform capabilities</span>
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-semibold text-foreground tracking-tight leading-tight">
            Six pillars of high-precision defense
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
            From low-level Windows kernel events to multi-stage forensic triage, SentinelX
            delivers deep host visibility, deterministic scoring, and rapid incident containment.
          </p>
        </div>

        {/* PILLAR 1: Endpoint Fleet Management */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-3">
            <span className="text-xs font-mono font-medium text-primary">
              Endpoint fleet management
            </span>
            <h3 className="text-xl sm:text-2xl font-semibold text-foreground tracking-tight">
              Host telemetry and isolation
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Maintain an authoritative inventory of enrolled endpoints. Track heartbeat intervals,
              OS build versions, and local event spool queue health with server-side degradation detection.
            </p>
            <ul className="space-y-2 pt-1 text-xs text-muted-foreground leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground">•</span>
                <span>Deterministic heartbeat timeouts (&gt;15s marks endpoint degraded)</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground">•</span>
                <span>Immediate agent credential revocation and key rotation</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground">•</span>
                <span>Zero-loss disk spooling during temporary host network severance</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-white/10 dark:border-white/10 bg-white/[0.03] dark:bg-white/[0.025] backdrop-blur-md p-5 shadow-2xl relative before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent dark:before:via-white/15">
              <div className="flex items-center justify-between pb-3.5 border-b border-white/10 dark:border-white/10">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.05] dark:bg-white/[0.04] text-primary border border-white/10 dark:border-white/10 shrink-0">
                    <Laptop className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold font-mono text-foreground">SECENG-WS01</span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-medium ${
                        isHostIsolated ? 'bg-red-500/10 text-red-500' : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      }`}>
                        {isHostIsolated ? 'Isolated' : 'Online'}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-muted-foreground truncate block max-w-[200px] sm:max-w-none">
                      Windows 11 Enterprise (23H2) • 10.0.4.42
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-[10px] font-mono text-muted-foreground">Heartbeat</span>
                  <div className="text-xs font-mono font-medium text-foreground">Active (2s ago)</div>
                </div>
              </div>

              {/* Metric Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-3.5">
                <div className="p-3 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.02] dark:bg-white/[0.02] backdrop-blur-md">
                  <span className="text-[10px] font-mono text-muted-foreground block">Event spool</span>
                  <div className="text-sm font-semibold font-mono text-foreground tabular-nums">0 queued</div>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono">0% disk lag</span>
                </div>
                <div className="p-3 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.02] dark:bg-white/[0.02] backdrop-blur-md">
                  <span className="text-[10px] font-mono text-muted-foreground block">Agent version</span>
                  <div className="text-sm font-semibold font-mono text-foreground">v1.2.0-win</div>
                  <span className="text-[10px] text-primary font-mono">Kernel hooked</span>
                </div>
                <div className="p-3 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.02] dark:bg-white/[0.02] backdrop-blur-md">
                  <span className="text-[10px] font-mono text-muted-foreground block">Ingestion rate</span>
                  <div className="text-sm font-semibold font-mono text-foreground tabular-nums">340 EPS</div>
                  <span className="text-[10px] text-muted-foreground font-mono">Continuous</span>
                </div>
              </div>

              {/* Interactive Controls Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10 dark:border-white/10 text-xs">
                <div className="flex items-center gap-2">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    transition={{ duration: 0.08 }}
                    onClick={() => setIsHostIsolated(!isHostIsolated)}
                    className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                      isHostIsolated
                        ? 'bg-red-600 text-white'
                        : 'border border-white/10 dark:border-white/10 bg-white/[0.04] dark:bg-white/[0.03] hover:bg-white/[0.08] text-foreground'
                    }`}
                  >
                    {isHostIsolated ? 'Reconnect host' : 'Simulate quarantine'}
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    transition={{ duration: 0.08 }}
                    onClick={() => {
                      setIsKeyRotated(true);
                      setTimeout(() => setIsKeyRotated(false), 2000);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 dark:border-white/10 bg-white/[0.04] dark:bg-white/[0.03] hover:bg-white/[0.08] text-foreground font-medium"
                  >
                    <Key className="h-3 w-3 text-muted-foreground" />
                    <span>{isKeyRotated ? 'Key rotated' : 'Rotate credential'}</span>
                  </motion.button>
                </div>
                <span className="text-[11px] font-mono text-muted-foreground">Interactive simulator</span>
              </div>
            </div>
          </div>
        </div>

        {/* PILLAR 2: Event Ingestion & Normalization */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 order-2 lg:order-1">
            <div className="rounded-2xl border border-white/10 dark:border-white/10 bg-white/[0.03] dark:bg-white/[0.025] backdrop-blur-md p-5 shadow-2xl relative before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent dark:before:via-white/15">
              <div className="flex items-center justify-between pb-3 border-b border-white/10 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <FileCode className="h-4 w-4 text-primary" />
                  <span className="text-xs font-semibold font-mono text-foreground">
                    Telemetry normalization pipeline
                  </span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/[0.04] dark:bg-white/[0.04] backdrop-blur-sm text-muted-foreground border border-white/10 dark:border-white/10">
                  XML → ECS JSON
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-3.5">
                <div className="p-3 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.02] dark:bg-white/[0.02] backdrop-blur-md font-mono text-[11px] space-y-1.5">
                  <div className="text-[10px] font-medium text-muted-foreground">
                    Raw Windows event (ID 4688)
                  </div>
                  <pre className="text-muted-foreground overflow-x-auto leading-relaxed text-[10px] sm:text-[11px] max-h-56">
{`<Event xmlns="schemas/2004/win">
  <System>
    <EventID>4688</EventID>
    <TimeCreated SystemTime="03:42"/>
  </System>
  <EventData>
    <Data Name="NewProcessName">
      C:\\Windows\\System32\\cmd.exe
    </Data>
    <Data Name="CommandLine">
      cmd.exe /c whoami /priv
    </Data>
  </EventData>
</Event>`}
                  </pre>
                </div>

                <div className="p-3 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.02] dark:bg-white/[0.02] backdrop-blur-md font-mono text-[11px] space-y-1.5">
                  <div className="text-[10px] font-medium text-primary">
                    Normalized SentinelX ECS document
                  </div>
                  <pre className="text-foreground overflow-x-auto leading-relaxed text-[10px] sm:text-[11px] max-h-56">
{`{
  "event_id": "4688",
  "category": "process",
  "action": "process_created",
  "process": {
    "name": "cmd.exe",
    "path": "C:\\\\Windows\\\\...",
    "command_line": "/c whoami /priv",
    "parent_name": "explorer.exe"
  },
  "host": { "name": "SECENG-WS01" }
}`}
                  </pre>
                </div>
              </div>

              <div className="mt-3.5 pt-2.5 border-t border-white/10 dark:border-white/10 flex items-center justify-between text-[11px] font-mono text-muted-foreground">
                <span>Throughput: &gt;5,000 EPS</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">Compound index deduplication</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 order-1 lg:order-2 space-y-3">
            <span className="text-xs font-mono font-medium text-primary">
              Event ingestion
            </span>
            <h3 className="text-xl sm:text-2xl font-semibold text-foreground tracking-tight">
              Structured schema mapping
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Windows Security logs, Sysmon events, and custom agent telemetry streams are automatically
              validated, deduplicated, and mapped to consistent ECS schemas before storage.
            </p>
            <ul className="space-y-2 pt-1 text-xs text-muted-foreground leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground">•</span>
                <span>Compound unique indexing guarantees zero duplicate batch entries</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground">•</span>
                <span>Partial batch acceptance with detailed ingestion audit reporting</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground">•</span>
                <span>Indexed on timestamps, hostnames, and event codes for sub-second queries</span>
              </li>
            </ul>
          </div>
        </div>

        {/* PILLAR 3: Threat Detection */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-3">
            <span className="text-xs font-mono font-medium text-primary">
              Threat detection
            </span>
            <h3 className="text-xl sm:text-2xl font-semibold text-foreground tracking-tight">
              Deterministic MITRE rule engine
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Evaluate events against deterministic detection rules with threshold conditions,
              sliding time windows, and automated severity classifications.
            </p>
            <ul className="space-y-2 pt-1 text-xs text-muted-foreground leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground">•</span>
                <span>Rule definitions map directly to official MITRE ATT&CK techniques</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground">•</span>
                <span>Sliding window threshold matching (e.g. 5 failed logins within 60s)</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground">•</span>
                <span>Sub-second Python rule engine with zero cloud roundtrip latency</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-white/10 dark:border-white/10 bg-white/[0.03] dark:bg-white/[0.025] backdrop-blur-md p-5 shadow-2xl space-y-3.5 relative before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent dark:before:via-white/15">
              <div className="flex items-center justify-between pb-3 border-b border-white/10 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-red-500" />
                  <span className="text-xs font-semibold font-mono text-foreground">
                    Rule specification: SEC-RUL-LSASS-DUMP
                  </span>
                </div>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-red-500/10 text-red-500 border border-red-500/20">
                  Critical
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 text-xs font-mono">
                <div className="p-3 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.02] dark:bg-white/[0.02] backdrop-blur-md">
                  <span className="text-[10px] text-muted-foreground block">MITRE tactic</span>
                  <span className="text-foreground font-medium">Credential Access (TA0006)</span>
                </div>
                <div className="p-3 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.02] dark:bg-white/[0.02] backdrop-blur-md">
                  <span className="text-[10px] text-muted-foreground block">Technique ID</span>
                  <span className="text-primary font-medium">T1003.001 (OS Credential Dumping)</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.02] dark:bg-white/[0.02] backdrop-blur-md font-mono text-xs space-y-1.5">
                <div className="text-[10px] text-muted-foreground">
                  Detection logic &amp; conditions
                </div>
                <code className="text-foreground block text-[11px] leading-relaxed break-all sm:break-normal overflow-x-auto">
                  event.code == "4688" &amp;&amp; process.target.path contains "lsass.exe" &amp;&amp; access_mask in ["0x0010", "0x1F0FFF"]
                </code>
              </div>

              <div className="flex items-center justify-between pt-1 text-[11px] font-mono text-muted-foreground">
                <span>Evaluation latency: &lt; 2.4ms</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">Automated alert generation</span>
              </div>
            </div>
          </div>
        </div>

        {/* PILLAR 4: Alert Management */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 order-2 lg:order-1">
            <div className="rounded-2xl border border-white/10 dark:border-white/10 bg-white/[0.03] dark:bg-white/[0.025] backdrop-blur-md p-5 shadow-2xl space-y-3.5 relative before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent dark:before:via-white/15">
              <div className="flex items-center justify-between pb-3 border-b border-white/10 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-primary" />
                  <span className="text-xs font-semibold font-mono text-foreground">
                    Alert lifecycle state machine
                  </span>
                </div>
                <span className="text-[10px] font-mono text-muted-foreground">
                  Interactive state transition
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {(['OPEN', 'ACKNOWLEDGED', 'INVESTIGATING', 'CLOSED'] as const).map((st) => {
                  const isSelected = triageState === st;
                  return (
                    <button
                      key={st}
                      onClick={() => setTriageState(st)}
                      className={`relative p-2 rounded-lg text-center font-mono text-xs transition-colors border select-none ${
                        isSelected
                          ? 'text-primary-foreground font-semibold border-primary'
                          : 'border-white/10 dark:border-white/10 bg-white/[0.03] dark:bg-white/[0.03] backdrop-blur-md hover:bg-white/[0.06] text-muted-foreground'
                      }`}
                    >
                      {isSelected && (
                        <motion.div
                          layoutId="triage-state-pill"
                          className="absolute inset-0 rounded-lg bg-primary shadow-xs"
                          transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                        />
                      )}
                      <div className="relative z-10 text-[9px] opacity-75">Step</div>
                      <div className="relative z-10">{st}</div>
                    </button>
                  );
                })}
              </div>

              <div className="p-3.5 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.02] dark:bg-white/[0.02] backdrop-blur-md space-y-1.5 min-h-[76px]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-semibold text-foreground">
                    State: {triageState}
                  </span>
                  <span className="text-[10px] font-mono text-muted-foreground">
                    Role: Analyst / SOC Lead
                  </span>
                </div>
                <AnimatePresence mode="wait">
                  <motion.p
                    key={triageState}
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                    className="text-xs text-muted-foreground leading-relaxed"
                  >
                    {triageState === 'OPEN' && 'New detection triggered. Awaiting initial triage. SLA timer active.'}
                    {triageState === 'ACKNOWLEDGED' && 'Analyst assigned to review evidence payload and correlated events.'}
                    {triageState === 'INVESTIGATING' && 'Forensic commentary active. Linked to parent incident case.'}
                    {triageState === 'CLOSED' && 'Terminal state. Requires mandatory explanation rationale in audit log.'}
                  </motion.p>
                </AnimatePresence>
              </div>

              <div className="flex items-center justify-between pt-1 text-[11px] font-mono text-muted-foreground">
                <span>Mandatory rationale on close</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">Audit trail immutable</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 order-1 lg:order-2 space-y-3">
            <span className="text-xs font-mono font-medium text-primary">
              Alert management
            </span>
            <h3 className="text-xl sm:text-2xl font-semibold text-foreground tracking-tight">
              Disciplined triage lifecycle
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Alerts move through an auditable finite state machine. Triage actions require explicit
              analyst justifications, preventing accidental alert dismissals without forensic context.
            </p>
            <ul className="space-y-2 pt-1 text-xs text-muted-foreground leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground">•</span>
                <span>Transition validation prevents illegal jumps from terminal states</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground">•</span>
                <span>Mandatory rationale required when closing as False Positive</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground">•</span>
                <span>Analyst assignment tracking with SLA countdown indicators</span>
              </li>
            </ul>
          </div>
        </div>

        {/* PILLAR 5: Incident Investigation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-3">
            <span className="text-xs font-mono font-medium text-primary">
              Incident investigation
            </span>
            <h3 className="text-xl sm:text-2xl font-semibold text-foreground tracking-tight">
              Multi-alert cases &amp; forensic timelines
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Consolidate correlated alerts into unified investigation dossiers. Track chronological
              evidence timelines, assign lead responders, and record containment actions.
            </p>
            <ul className="space-y-2 pt-1 text-xs text-muted-foreground leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground">•</span>
                <span>Correlate multiple host alerts into single incident cases</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground">•</span>
                <span>Chronological forensic activity timeline with immutable notes</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-muted-foreground">•</span>
                <span>Incident priority SLAs (P1 through P4) with response deadlines</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-white/10 dark:border-white/10 bg-white/[0.03] dark:bg-white/[0.025] backdrop-blur-md p-5 shadow-2xl space-y-3.5 relative before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent dark:before:via-white/15">
              <div className="flex items-center justify-between pb-3 border-b border-white/10 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <FolderGit2 className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-semibold font-mono text-foreground">
                    Incident dossier: INC-20261109-8441
                  </span>
                </div>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-red-500/10 text-red-500 border border-red-500/20">
                  Priority: P1
                </span>
              </div>

              {/* Forensic Timeline */}
              <div className="space-y-3 relative pl-4 border-l-2 border-white/15 dark:border-white/15 my-2">
                <div className="relative">
                  <span className="absolute -left-[21px] top-1 h-2 w-2 rounded-full bg-red-500" />
                  <span className="text-[10px] font-mono text-muted-foreground">03:28:12 — Alert associated</span>
                  <div className="text-xs font-medium text-foreground">LSASS credential access on WIN-SRV-DC01</div>
                  <p className="text-[11px] text-muted-foreground mt-0.5">Correlated from 4 discrete Event ID 4688 triggers.</p>
                </div>

                <div className="relative">
                  <span className="absolute -left-[21px] top-1 h-2 w-2 rounded-full bg-primary" />
                  <span className="text-[10px] font-mono text-muted-foreground">03:30:45 — Analyst containment</span>
                  <div className="text-xs font-medium text-foreground">Host network quarantine enacted</div>
                  <p className="text-[11px] text-muted-foreground mt-0.5">Investigator: Priyam Mandal (Platform Lead)</p>
                </div>

                <div className="relative">
                  <span className="absolute -left-[21px] top-1 h-2 w-2 rounded-full bg-emerald-500" />
                  <span className="text-[10px] font-mono text-muted-foreground">03:34:00 — Forensic commentary</span>
                  <div className="text-xs font-medium text-foreground">Memory dump quarantined, credential reset queued</div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/10 dark:border-white/10 text-[11px] font-mono text-muted-foreground">
                <span>Containment: Contained</span>
                <span className="text-primary font-medium">3 linked alerts correlated</span>
              </div>
            </div>
          </div>
        </div>

        {/* PILLAR 6: MITRE Matrix Alignment */}
        <div className="space-y-5 max-w-4xl">
          <div className="space-y-2">
            <span className="text-xs font-mono font-medium text-primary">
              Threat intelligence
            </span>
            <h3 className="text-xl sm:text-2xl font-semibold text-foreground tracking-tight">
              MITRE ATT&CK enterprise matrix alignment
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Every SentinelX detection rule is anchored to an adversary technique. Inspect real-time coverage
              across tactical stages.
            </p>
          </div>

          {/* Tactic Filter Buttons */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {['all', 'Execution', 'Credential Access', 'Persistence', 'Defense Evasion', 'Discovery'].map((tac) => {
              const isSelected = selectedTactic.toLowerCase() === tac.toLowerCase();
              return (
                <button
                  key={tac}
                  onClick={() => setSelectedTactic(tac)}
                  className={`relative px-3 py-1 rounded-md text-xs font-mono capitalize transition-colors select-none ${
                    isSelected
                      ? 'text-primary-foreground font-semibold'
                      : 'border border-white/10 dark:border-white/10 bg-white/[0.03] dark:bg-white/[0.03] backdrop-blur-md hover:bg-white/[0.06] text-muted-foreground'
                  }`}
                >
                  {isSelected && (
                    <motion.div
                      layoutId="mitre-tactic-pill"
                      className="absolute inset-0 rounded-md bg-primary shadow-xs"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10">{tac}</span>
                </button>
              );
            })}
          </div>

          {/* Techniques Grid */}
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            <AnimatePresence>
              {filteredTechniques.map((tech) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  key={tech.id}
                  className="p-3.5 rounded-xl border border-white/10 dark:border-white/10 bg-white/[0.03] dark:bg-white/[0.025] backdrop-blur-md hover:border-primary/50 hover:bg-white/[0.06] dark:hover:bg-white/[0.05] transition-all shadow-lg space-y-1.5 relative before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/15 before:to-transparent dark:before:via-white/10"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-semibold text-primary">{tech.id}</span>
                    <span className={`text-[9px] font-mono font-medium px-1.5 py-0.5 rounded ${
                      tech.severity === 'CRITICAL'
                        ? 'bg-red-500/10 text-red-500'
                        : tech.severity === 'HIGH'
                        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                        : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                    }`}>
                      {tech.severity}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-foreground leading-snug">{tech.name}</div>
                  <div className="flex items-center justify-between pt-1.5 border-t border-white/10 dark:border-white/10 text-[10px] font-mono text-muted-foreground">
                    <span>Tactic: {tech.tactic}</span>
                    <span>Rule: {tech.rule}</span>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
