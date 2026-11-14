import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useScroll, useTransform, useSpring } from 'motion/react';
import {
  LayoutDashboard,
  ShieldAlert,
  Laptop,
  FolderGit2,
  Activity,
  Server,
  Play,
  Pause
} from 'lucide-react';
import { useReducedMotionPreference } from '../../lib/motion';

interface SimulatedEvent {
  id: string;
  code: string;
  title: string;
  hostname: string;
  mitre: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'INFO';
  timestamp: string;
}

const INITIAL_EVENTS: SimulatedEvent[] = [
  {
    id: 'ev-1',
    code: '4688',
    title: 'LSASS memory extraction attempt',
    hostname: 'WIN-SRV-DC01',
    mitre: 'T1003.001',
    severity: 'CRITICAL',
    timestamp: '03:42:18',
  },
  {
    id: 'ev-2',
    code: '4688',
    title: 'PowerShell encoded command executed',
    hostname: 'SECENG-WS01',
    mitre: 'T1059.001',
    severity: 'HIGH',
    timestamp: '03:42:15',
  },
  {
    id: 'ev-3',
    code: '4624',
    title: 'Logon success via Kerberos ticket',
    hostname: 'SEC-OPS-02',
    mitre: 'T1078',
    severity: 'INFO',
    timestamp: '03:42:11',
  },
  {
    id: 'ev-4',
    code: '4688',
    title: 'Local reconnaissance (whoami /all)',
    hostname: 'FIN-WORKSTN',
    mitre: 'T1082',
    severity: 'MEDIUM',
    timestamp: '03:42:04',
  },
];

const STREAM_POOL: Omit<SimulatedEvent, 'id' | 'timestamp'>[] = [
  {
    code: '4688',
    title: 'rundll32.exe spawned unsigned payload',
    hostname: 'WIN-SRV-DC01',
    mitre: 'T1218.011',
    severity: 'HIGH',
  },
  {
    code: '4625',
    title: 'Failed NTLM logon burst detected',
    hostname: 'FIN-WORKSTN',
    mitre: 'T1110.001',
    severity: 'MEDIUM',
  },
  {
    code: '4688',
    title: 'Certutil download utility invocation',
    hostname: 'SECENG-WS01',
    mitre: 'T1105',
    severity: 'HIGH',
  },
  {
    code: '7045',
    title: 'New Windows service installation',
    hostname: 'WIN-SRV-DC01',
    mitre: 'T1543.003',
    severity: 'CRITICAL',
  },
  {
    code: '4624',
    title: 'Interactive logon on workstation',
    hostname: 'SECENG-WS01',
    mitre: 'T1078',
    severity: 'INFO',
  },
  {
    code: '4698',
    title: 'Scheduled task registered',
    hostname: 'WIN-SRV-DC01',
    mitre: 'T1053.005',
    severity: 'HIGH',
  },
];

export const ProductShowcaseSection: React.FC = () => {
  const isReducedMotion = useReducedMotionPreference();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'alerts' | 'endpoints' | 'incidents'>('dashboard');
  const [events, setEvents] = useState<SimulatedEvent[]>(INITIAL_EVENTS);
  const [isStreaming, setIsStreaming] = useState<boolean>(!isReducedMotion);
  const [eventCount, setEventCount] = useState<number>(4820);

  // Simulated live event ingestion stream
  useEffect(() => {
    if (!isStreaming || isReducedMotion) return;

    const interval = setInterval(() => {
      const now = new Date();
      const timeStr = now.toTimeString().split(' ')[0];
      const randomTemplate = STREAM_POOL[Math.floor(Math.random() * STREAM_POOL.length)];

      const newEvent: SimulatedEvent = {
        id: `ev-${Date.now()}`,
        timestamp: timeStr,
        ...randomTemplate,
      };

      setEvents((prev) => [newEvent, ...prev.slice(0, 3)]);
      setEventCount((prev) => prev + Math.floor(Math.random() * 4) + 1);
    }, 3800);

    return () => clearInterval(interval);
  }, [isStreaming, isReducedMotion]);

  const sectionRef = useRef<HTMLElement>(null);

  // Scroll tracking to bring the dashboard preview from depth into foreground
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'center center'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 28,
    restDelta: 0.001,
  });

  const frameRotateX = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 0 : 8, 0]);
  const frameScale = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 1 : 0.93, 1]);
  const frameZ = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 0 : -160, 0]);
  const frameY = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 0 : 38, 0]);
  const frameOpacity = useTransform(smoothProgress, [0, 0.35, 1], [0.65, 0.9, 1]);

  const headerY = useTransform(smoothProgress, [0, 0.45, 1], [isReducedMotion ? 0 : 16, 0, 0]);
  const headerOpacity = useTransform(smoothProgress, [0, 0.25, 1], [0.8, 1, 1]);

  const tabs = [
    { id: 'dashboard', label: 'SOC dashboard', icon: LayoutDashboard },
    { id: 'alerts', label: 'Alert triage', icon: ShieldAlert },
    { id: 'endpoints', label: 'Endpoint fleet', icon: Laptop },
    { id: 'incidents', label: 'Incident dossier', icon: FolderGit2 },
  ] as const;

  return (
    <section
      ref={sectionRef}
      id="showcase"
      style={{ perspective: 1200 }}
      className="scroll-mt-20 py-20 md:py-24 border-t border-border/80 dark:border-white/10 bg-transparent relative text-left overflow-hidden"
    >
      <span id="platform" className="absolute -top-20" aria-hidden="true" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Section Header with Clear Visual Area */}
        <motion.div style={{ y: headerY, opacity: headerOpacity }} className="max-w-3xl space-y-3 relative z-20">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#E52D20] dark:text-primary font-medium">
            <LayoutDashboard className="h-3.5 w-3.5 text-[#E52D20] dark:text-primary shrink-0" />
            <span>Product showcase</span>
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-semibold text-[#20232B] dark:text-foreground tracking-tight leading-tight">
            The analyst experience, unfiltered
          </h2>
          <p className="text-sm sm:text-base text-[#4A5160] dark:text-muted-foreground leading-relaxed max-w-2xl">
            Inspect the operational interface designed for fast forensic triage, deep MITRE correlation,
            and immediate threat containment.
          </p>
        </motion.div>

        {/* Segmented Tab Navigation Controls */}
        <div className="flex overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 relative z-20">
          <div className="inline-flex p-1 rounded-lg bg-[#F0EFEA] dark:bg-white/[0.03] backdrop-blur-md border border-[#E4E2DC] dark:border-white/10 whitespace-nowrap min-w-max">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-colors select-none ${isActive
                    ? 'text-[#20232B] dark:text-foreground font-semibold'
                    : 'text-[#4A5160] dark:text-muted-foreground hover:text-[#20232B] dark:hover:text-foreground'
                    }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="showcase-active-tab"
                      className="absolute inset-0 rounded-md bg-white dark:bg-white/[0.06] backdrop-blur-sm shadow-xs border border-[#E4E2DC] dark:border-white/10"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2">
                    <Icon className={`h-3.5 w-3.5 ${isActive ? 'text-[#E52D20] dark:text-primary' : 'text-[#646C7B] dark:text-muted-foreground'}`} />
                    <span>{tab.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Application Window Frame — Dimensional 3D Perspective Gliding Forward */}
        <motion.div
          style={{
            rotateX: frameRotateX,
            scale: frameScale,
            z: frameZ,
            y: frameY,
            opacity: frameOpacity,
            transformStyle: 'preserve-3d',
          }}
          className="w-full rounded-2xl border border-[#E4E2DC] dark:border-white/10 bg-white dark:bg-[#0c0c12]/85 backdrop-blur-xl shadow-[0_24px_64px_-16px_rgba(32,35,43,0.08),0_6px_20px_-4px_rgba(32,35,43,0.04)] dark:shadow-2xl overflow-hidden text-left will-change-transform relative before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-[#E4E2DC] before:to-transparent dark:before:via-white/10"
        >
          {/* Top Window Titlebar Chrome */}
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#E4E2DC] dark:border-white/10 bg-[#F7F6F2] dark:bg-white/[0.015] backdrop-blur-sm select-none">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#E4E2DC] dark:bg-border" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#E4E2DC] dark:bg-border" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#E4E2DC] dark:bg-border" />
              <span className="ml-2 text-xs font-mono text-[#4A5160] dark:text-muted-foreground hidden sm:inline">
                SentinelX Sovereign Console • Node 01
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-white dark:bg-white/[0.02] backdrop-blur-sm border border-[#E4E2DC] dark:border-white/10 text-[#4A5160] dark:text-muted-foreground truncate max-w-[170px] sm:max-w-none">
                https://sentinelx.local/soc/console
              </span>
              <span className="text-[10px] font-mono text-[#159B72] dark:text-emerald-400 font-medium hidden md:inline shrink-0">
                ● TLS 1.3 Local
              </span>
            </div>
          </div>

          {/* Interactive Screen Preview Viewport */}
          <div className="p-5 sm:p-6 bg-white dark:bg-transparent">
            <AnimatePresence mode="wait">
              {/* TAB 1: SOC DASHBOARD PREVIEW */}
              {activeTab === 'dashboard' && (
                <motion.div
                  key="tab-dashboard"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-5"
                >
                  {/* KPI Metrics Row */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div className="p-3.5 rounded-lg border border-[#E4E2DC] dark:border-white/10 bg-[#F7F6F2] dark:bg-white/[0.02] hover:bg-[#F0EFEA] dark:hover:bg-white/[0.04] transition-all shadow-xs">
                      <div className="flex items-center justify-between text-[#4A5160] dark:text-muted-foreground text-xs font-mono">
                        <span>Total endpoints</span>
                        <Laptop className="h-3.5 w-3.5 text-[#646C7B] dark:text-muted-foreground" />
                      </div>
                      <div className="text-2xl font-semibold font-mono text-[#20232B] dark:text-foreground mt-1 tabular-nums">128</div>
                      <span className="text-[10px] font-mono text-[#159B72] dark:text-emerald-400 font-medium">126 online • 2 disconnected</span>
                    </div>

                    <div className="p-3.5 rounded-lg border border-[#E4E2DC] dark:border-white/10 bg-[#F7F6F2] dark:bg-white/[0.02] hover:bg-[#F0EFEA] dark:hover:bg-white/[0.04] transition-all shadow-xs">
                      <div className="flex items-center justify-between text-[#4A5160] dark:text-muted-foreground text-xs font-mono">
                        <span>Active alerts</span>
                        <ShieldAlert className="h-3.5 w-3.5 text-[#E52D20] dark:text-red-500" />
                      </div>
                      <div className="text-2xl font-semibold font-mono text-[#E52D20] dark:text-red-500 mt-1 tabular-nums">4</div>
                      <span className="text-[10px] font-mono text-[#E52D20] dark:text-red-500 font-medium">1 critical • 3 high</span>
                    </div>

                    <div className="p-3.5 rounded-lg border border-[#E4E2DC] dark:border-white/10 bg-[#F7F6F2] dark:bg-white/[0.02] hover:bg-[#F0EFEA] dark:hover:bg-white/[0.04] transition-all shadow-xs">
                      <div className="flex items-center justify-between text-[#4A5160] dark:text-muted-foreground text-xs font-mono">
                        <span>Open incidents</span>
                        <FolderGit2 className="h-3.5 w-3.5 text-[#E52D20] dark:text-primary" />
                      </div>
                      <div className="text-2xl font-semibold font-mono text-[#20232B] dark:text-foreground mt-1 tabular-nums">2</div>
                      <span className="text-[10px] font-mono text-[#E52D20] dark:text-primary font-medium">1 under containment</span>
                    </div>

                    <div className="p-3.5 rounded-lg border border-[#E4E2DC] dark:border-white/10 bg-[#F7F6F2] dark:bg-white/[0.02] hover:bg-[#F0EFEA] dark:hover:bg-white/[0.04] transition-all shadow-xs">
                      <div className="flex items-center justify-between text-[#4A5160] dark:text-muted-foreground text-xs font-mono">
                        <span>Ingestion rate</span>
                        <Activity className="h-3.5 w-3.5 text-[#159B72] dark:text-emerald-500" />
                      </div>
                      <div className="text-2xl font-semibold font-mono text-[#20232B] dark:text-foreground mt-1 tabular-nums">
                        {eventCount.toLocaleString()}
                      </div>
                      <span className="text-[10px] font-mono text-[#646C7B] dark:text-muted-foreground">Events / sec • Sub-4ms</span>
                    </div>
                  </div>

                  {/* Dual Dashboard Modules */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
                    {/* Active Incident Card */}
                    <div className="lg:col-span-2 p-4 rounded-lg border border-[#E4E2DC] dark:border-white/10 bg-[#F7F6F2] dark:bg-white/[0.02] space-y-2.5 shadow-xs">
                      <div className="flex items-center justify-between pb-2 border-b border-[#E4E2DC] dark:border-white/10">
                        <span className="text-xs font-semibold text-[#20232B] dark:text-foreground font-mono">Active incident dossier</span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-[#FFF0ED] text-[#E52D20] border border-[#E52D20]/25 dark:bg-red-500/10 dark:text-red-500 dark:border-red-500/20">
                          Priority: P1
                        </span>
                      </div>
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-[#20232B] dark:text-foreground">INC-20261109-8441: LSASS memory extraction on DC01</div>
                        <p className="text-[11px] text-[#4A5160] dark:text-muted-foreground">
                          Adversary tool triggered rule SEC-RUL-002. Endpoint isolated, lead analyst assigned.
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#E4E2DC] dark:border-white/10 text-[10px] font-mono text-[#646C7B] dark:text-muted-foreground">
                        <span>Assignee: Priyam Mandal (Platform Lead)</span>
                        <span className="text-[#159B72] dark:text-emerald-400 font-medium">SLA: 18m remaining</span>
                      </div>
                    </div>

                    {/* MITRE ATT&CK Tactic Distribution */}
                    <div className="p-4 rounded-lg border border-[#E4E2DC] dark:border-white/10 bg-[#F7F6F2] dark:bg-white/[0.02] space-y-2.5 shadow-xs">
                      <span className="text-xs font-semibold text-[#20232B] dark:text-foreground font-mono block pb-2 border-b border-[#E4E2DC] dark:border-white/10">
                        Tactic breakdown (24h)
                      </span>
                      <div className="space-y-2 text-[11px] font-mono">
                        <div className="flex items-center justify-between">
                          <span className="text-[#4A5160] dark:text-muted-foreground">Credential Access</span>
                          <span className="text-[#E52D20] dark:text-red-500 tabular-nums font-semibold">54%</span>
                        </div>
                        <div className="w-full bg-[#E4E2DC] dark:bg-white/10 rounded-md h-1 overflow-hidden">
                          <div className="bg-[#E52D20] dark:bg-red-500 h-full w-[54%]" />
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="text-[#4A5160] dark:text-muted-foreground">Execution</span>
                          <span className="text-amber-600 dark:text-amber-500 tabular-nums font-semibold">32%</span>
                        </div>
                        <div className="w-full bg-[#E4E2DC] dark:bg-white/10 rounded-md h-1 overflow-hidden">
                          <div className="bg-amber-500 h-full w-[32%]" />
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="text-[#4A5160] dark:text-muted-foreground">Persistence</span>
                          <span className="text-[#E52D20] dark:text-primary tabular-nums font-semibold">14%</span>
                        </div>
                        <div className="w-full bg-[#E4E2DC] dark:bg-white/10 rounded-md h-1 overflow-hidden">
                          <div className="bg-[#E52D20] dark:bg-primary h-full w-[14%]" />
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* TAB 2: ALERT MANAGEMENT & LIVE TELEMETRY PREVIEW */}
              {activeTab === 'alerts' && (
                <motion.div
                  key="tab-alerts"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      <span className="text-xs font-mono text-foreground font-medium">
                        Simulated ingestion stream
                      </span>
                    </div>

                    {!isReducedMotion && (
                      <button
                        onClick={() => setIsStreaming(!isStreaming)}
                        className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono border border-border/80 dark:border-white/10 bg-surface-elevated/80 dark:bg-white/[0.04] hover:bg-surface-elevated dark:hover:bg-white/[0.08] text-muted-foreground transition-colors"
                      >
                        {isStreaming ? (
                          <>
                            <Pause className="h-3 w-3 text-amber-500" />
                            <span>Pause telemetry</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3 text-emerald-500" />
                            <span>Resume telemetry</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="rounded-lg border border-[#E4E2DC] dark:border-white/10 bg-[#F7F6F2] dark:bg-white/[0.02] overflow-x-auto shadow-xs">
                    <table className="w-full text-left text-xs font-mono min-w-[560px]">
                      <thead className="bg-[#F0EFEA] dark:bg-white/[0.03] border-b border-[#E4E2DC] dark:border-white/10 text-[10px] text-[#4A5160] dark:text-muted-foreground">
                        <tr>
                          <th className="py-2 px-3 font-medium">Severity</th>
                          <th className="py-2 px-3 font-medium">Event / Rule</th>
                          <th className="py-2 px-3 font-medium">Host</th>
                          <th className="py-2 px-3 font-medium">MITRE</th>
                          <th className="py-2 px-3 font-medium">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E2DC] dark:divide-white/5">
                        {events.map((ev) => (
                          <tr
                            key={ev.id}
                            className="hover:bg-[#F0EFEA]/70 dark:hover:bg-white/[0.03] transition-colors"
                          >
                            <td className="py-2 px-3">
                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-medium ${ev.severity === 'CRITICAL'
                                ? 'bg-[#FFF0ED] text-[#E52D20] border border-[#E52D20]/25 dark:bg-red-500/10 dark:text-red-500 dark:border-red-500/20'
                                : ev.severity === 'HIGH'
                                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                                  : ev.severity === 'MEDIUM'
                                    ? 'bg-blue-500/10 text-blue-700 dark:text-blue-400'
                                    : 'bg-[#F0EFEA] dark:bg-white/[0.05] text-[#4A5160] dark:text-muted-foreground'
                                }`}>
                                {ev.severity}
                              </span>
                            </td>
                            <td className="py-2 px-3 font-medium text-[#20232B] dark:text-foreground">
                              {ev.title}
                            </td>
                            <td className="py-2 px-3 text-[#4A5160] dark:text-muted-foreground">{ev.hostname}</td>
                            <td className="py-2 px-3 text-[#E52D20] dark:text-primary font-medium">{ev.mitre}</td>
                            <td className="py-2 px-3 text-[#646C7B] dark:text-muted-foreground tabular-nums">{ev.timestamp}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              )}

              {/* TAB 3: ENDPOINT INVENTORY PREVIEW */}
              {activeTab === 'endpoints' && (
                <motion.div
                  key="tab-endpoints"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-medium text-[#20232B] dark:text-foreground">Endpoint registry</span>
                    <span className="text-[10px] font-mono text-[#646C7B] dark:text-muted-foreground">Order: Heartbeat</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-lg border border-[#E52D20]/30 bg-[#FFF0ED] dark:bg-red-500/[0.03] space-y-1.5 shadow-xs">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Server className="h-4 w-4 text-[#E52D20] dark:text-primary" />
                          <span className="text-xs font-semibold font-mono text-[#20232B] dark:text-foreground">WIN-SRV-DC01</span>
                        </div>
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-white text-[#E52D20] border border-[#E52D20]/25 dark:bg-red-500/10 dark:text-red-500 font-medium">
                          Threat active
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-[#4A5160] dark:text-muted-foreground">
                        Windows Server 2022 • IP: 10.0.1.10 • Spool: 0
                      </div>
                      <div className="text-[10px] font-mono text-[#159B72] dark:text-emerald-400 font-medium">
                        Heartbeat: 1s ago (Sub-second sync)
                      </div>
                    </div>

                    <div className="p-3.5 rounded-lg border border-[#E4E2DC] dark:border-white/10 bg-[#F7F6F2] dark:bg-white/[0.02] space-y-1.5 shadow-xs">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Laptop className="h-4 w-4 text-[#646C7B] dark:text-muted-foreground" />
                          <span className="text-xs font-semibold font-mono text-[#20232B] dark:text-foreground">SECENG-WS01</span>
                        </div>
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-[#E8F8F2] text-[#159B72] border border-[#159B72]/20 dark:bg-emerald-500/10 dark:text-emerald-400 font-medium">
                          Healthy
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-[#4A5160] dark:text-muted-foreground">
                        Windows 11 Enterprise • IP: 10.0.4.42 • Spool: 0
                      </div>
                      <div className="text-[10px] font-mono text-[#646C7B] dark:text-muted-foreground">
                        Heartbeat: 2s ago (Active)
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* TAB 4: INCIDENT CASE PREVIEW */}
              {activeTab === 'incidents' && (
                <motion.div
                  key="tab-incidents"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-3.5 text-left"
                >
                  <div className="p-4 rounded-lg border border-[#E4E2DC] dark:border-white/10 bg-[#F7F6F2] dark:bg-white/[0.02] space-y-2.5 shadow-xs">
                    <div className="flex items-center justify-between pb-2 border-b border-[#E4E2DC] dark:border-white/10">
                      <div className="flex items-center gap-2">
                        <FolderGit2 className="h-4 w-4 text-[#E52D20] dark:text-primary" />
                        <span className="text-xs font-mono font-semibold text-[#20232B] dark:text-foreground">
                          Case dossier: INC-20261109-8441
                        </span>
                      </div>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-[#FFF0ED] text-[#E52D20] border border-[#E52D20]/25 dark:bg-red-500/10 dark:text-red-500">
                        Priority: P1
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                      <div>
                        <span className="text-[10px] text-[#646C7B] dark:text-muted-foreground block">Classification</span>
                        <span className="text-[#20232B] dark:text-foreground font-semibold">True positive</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#646C7B] dark:text-muted-foreground block">Lead assignee</span>
                        <span className="text-[#20232B] dark:text-foreground font-semibold">Priyam Mandal</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#646C7B] dark:text-muted-foreground block">Containment state</span>
                        <span className="text-[#159B72] dark:text-emerald-400 font-semibold">Contained</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#646C7B] dark:text-muted-foreground block">Correlated alerts</span>
                        <span className="text-[#E52D20] dark:text-primary font-semibold tabular-nums">3 detected</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Window Footer Watermark — Clearly Identified as Illustrative */}
          <div className="px-4 py-2.5 border-t border-[#E4E2DC] dark:border-white/10 bg-[#F7F6F2] dark:bg-white/[0.015] backdrop-blur-sm flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[10px] sm:text-[11px] font-mono text-[#646C7B] dark:text-muted-foreground">
            <span>Illustrative demonstration console • Simulated activity (not live telemetry)</span>
            <span className="text-[#20232B] dark:text-foreground font-semibold shrink-0">100% offline architecture</span>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
