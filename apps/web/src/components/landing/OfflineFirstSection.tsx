import React, { useRef } from 'react';
import { motion, useScroll, useTransform, useSpring } from 'motion/react';
import { WifiOff, Shield, Laptop, Server, Database, Cpu, LayoutDashboard } from 'lucide-react';
import { useReducedMotionPreference } from '../../lib/motion';

export const OfflineFirstSection: React.FC = () => {
  const isReducedMotion = useReducedMotionPreference();
  const sectionRef = useRef<HTMLElement>(null);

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

  // Background animated local-network illustration parallax shifts
  const bgShiftY = useTransform(smoothProgress, [0, 1], [isReducedMotion ? 0 : 40, isReducedMotion ? 0 : -40]);
  const perimeterRotate = useTransform(smoothProgress, [0, 1], [0, isReducedMotion ? 0 : 15]);
  const bgGlowOpacity = useTransform(smoothProgress, [0, 0.5, 1], [0.12, 0.22, 0.12]);

  // Continuous scroll transforms for header, architecture circuit diagram, and matrix table
  const headerY = useTransform(smoothProgress, [0, 0.25, 0.5], [isReducedMotion ? 0 : 30, 0, isReducedMotion ? 0 : -20]);
  const headerOpacity = useTransform(smoothProgress, [0, 0.15, 0.85, 1], [0.5, 1, 1, 0.5]);
  const diagramRotateX = useTransform(smoothProgress, [0, 0.45, 1], [isReducedMotion ? 0 : 6, 0, isReducedMotion ? 0 : -4]);
  const diagramY = useTransform(smoothProgress, [0, 0.45, 1], [isReducedMotion ? 0 : 35, 0, isReducedMotion ? 0 : -25]);
  const diagramScale = useTransform(smoothProgress, [0, 0.45, 1], [0.96, 1, 0.97]);

  const stackItems = [
    {
      component: 'Endpoint ingestion',
      localTech: 'Encrypted SQLite spool FIFO',
      externalDep: 'Zero (local disk)',
      status: '100% offline'
    },
    {
      component: 'Ingestion gateway',
      localTech: 'Node.js 22 REST & Socket.IO bus',
      externalDep: 'Zero (private network)',
      status: '100% offline'
    },
    {
      component: 'Database storage',
      localTech: 'On-premises MongoDB storage',
      externalDep: 'Zero (local replica set)',
      status: '100% offline'
    },
    {
      component: 'Detection engine',
      localTech: 'Sub-second Python evaluator',
      externalDep: 'Zero (local rule files)',
      status: '100% offline'
    },
    {
      component: 'Threat intelligence',
      localTech: 'Pre-bundled MITRE ATT&CK schema',
      externalDep: 'Zero (static JSON matrix)',
      status: '100% offline'
    },
    {
      component: 'Web presentation',
      localTech: 'Vite 6 pre-compiled bundle',
      externalDep: 'Zero (no external CDNs or webfonts)',
      status: '100% offline'
    },
  ];

  return (
    <section
      ref={sectionRef}
      id="offline-first"
      style={{ perspective: 1200 }}
      className="py-20 md:py-28 border-t border-border/80 dark:border-white/10 bg-transparent relative overflow-hidden text-left"
    >
      {/* =========================================================================
          SECTION-SPECIFIC BACKGROUND PARALLAX: AIR-GAP PERIMETER & CONCENTRIC RADIALS
         ========================================================================= */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        {/* Subtle Sovereign Emerald Ambient Glow */}
        <motion.div
          style={{
            y: bgShiftY,
            opacity: bgGlowOpacity,
          }}
          className="absolute -top-10 right-1/4 w-[480px] h-[480px] rounded-full bg-emerald-500/10 blur-[100px]"
        />

        {/* Concentric Local Network Topology Vectors */}
        <motion.div
          style={{
            y: bgShiftY,
            rotate: perimeterRotate,
          }}
          className="absolute -right-20 top-1/4 w-[460px] h-[460px] opacity-[0.05] dark:opacity-[0.08]"
        >
          <svg viewBox="0 0 400 400" className="w-full h-full" fill="none">
            <circle cx="200" cy="200" r="180" stroke="currentColor" strokeWidth="1" strokeDasharray="4 8" className="text-emerald-500" />
            <circle cx="200" cy="200" r="130" stroke="currentColor" strokeWidth="1.2" strokeDasharray="6 6" className="text-primary" />
            <circle cx="200" cy="200" r="80" stroke="currentColor" strokeWidth="1" className="text-indigo-400" />
            <line x1="20" y1="200" x2="380" y2="200" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2 4" className="text-muted-foreground" />
            <line x1="200" y1="20" x2="200" y2="380" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2 4" className="text-muted-foreground" />
          </svg>
        </motion.div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 relative z-10">
        {/* Section Header with Parallax Drift */}
        <motion.div style={{ y: headerY, opacity: headerOpacity }} className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono font-medium border border-border/80 dark:border-white/10 bg-surface-elevated/80 dark:bg-white/[0.03] backdrop-blur-md text-secondary-foreground">
            <WifiOff className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            <span>Air-gapped operational model</span>
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-semibold text-foreground tracking-tight leading-tight">
            The offline-first architectural imperative
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
            When an adversary severs external network uplinks or during strict air-gapped critical infrastructure
            operations, security monitoring must not collapse. SentinelX guarantees continuous detection and
            triage without requiring active internet connectivity.
          </p>
        </motion.div>

        {/* Sovereign Processing Architecture Diagram with Continuous Scroll Perspective */}
        <motion.div
          style={{
            rotateX: diagramRotateX,
            y: diagramY,
            scale: diagramScale,
            transformStyle: 'preserve-3d',
          }}
          className="rounded-xl border border-border/80 dark:border-white/10 bg-surface/85 dark:bg-white/[0.025] backdrop-blur-md p-6 sm:p-8 text-left shadow-2xl relative will-change-transform before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-border/60 before:to-transparent dark:before:via-white/10"
        >
          <div className="flex items-center justify-between pb-4 border-b border-border/70 dark:border-white/10">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-emerald-500" />
              <span className="text-xs font-mono font-medium text-foreground">
                Sovereign processing circuit topology
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-500">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>External uplink: severed (safe)</span>
            </div>
          </div>

          <div className="py-6">
            <svg viewBox="0 0 760 260" className="w-full h-auto overflow-visible select-none">
              {/* Protected Air-Gap Security Boundary */}
              <rect
                x="20"
                y="16"
                width="530"
                height="228"
                rx="12"
                fill="none"
                stroke="#10b981"
                strokeOpacity="0.25"
                strokeWidth="1.2"
                strokeDasharray="5 5"
              />
              <text x="36" y="38" className="text-[10px] font-mono font-medium fill-emerald-500">
                Protected air-gapped perimeter
              </text>

              {/* External Cloud Sector (Severed) */}
              <rect
                x="585"
                y="16"
                width="155"
                height="228"
                rx="12"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.15"
                strokeWidth="1.2"
                strokeDasharray="4 4"
                className="text-muted-foreground"
              />
              <text x="600" y="38" className="text-[10px] font-mono font-medium fill-muted-foreground">
                Public cloud (WAN)
              </text>
              <text x="600" y="118" className="text-[10px] font-mono fill-muted-foreground">
                No telemetry ingress
              </text>
              <text x="600" y="136" className="text-[10px] font-mono fill-muted-foreground">
                No third-party SaaS
              </text>
              <text x="600" y="154" className="text-[10px] font-mono fill-muted-foreground">
                0% egress cost
              </text>

              {/* Severed Link Mark between Local and Cloud */}
              <line x1="550" y1="130" x2="585" y2="130" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" strokeDasharray="3 3" className="text-muted-foreground" />
              <circle cx="568" cy="130" r="9" className="fill-surface stroke-border/70 dark:fill-black/90 dark:stroke-white/20" strokeWidth="1.2" />
              <line x1="563" y1="125" x2="573" y2="135" stroke="currentColor" strokeWidth="1.2" className="text-muted-foreground" />
              <line x1="573" y1="125" x2="563" y2="135" stroke="currentColor" strokeWidth="1.2" className="text-muted-foreground" />

              {/* Internal Local Processing Circuit Loop Hairlines */}
              <path
                d="M 100 130 L 175 130"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.2"
                strokeWidth="1.5"
              />
              <path
                d="M 215 115 Q 240 75, 290 75"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.2"
                strokeWidth="1.5"
              />
              <path
                d="M 215 145 Q 240 185, 290 185"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.2"
                strokeWidth="1.5"
              />
              <path
                d="M 350 75 Q 400 75, 425 115"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.2"
                strokeWidth="1.5"
              />
              <path
                d="M 350 185 Q 400 185, 425 145"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.2"
                strokeWidth="1.5"
              />

              {/* Moving Data Particles Between Local Processing Nodes */}
              {!isReducedMotion && (
                <>
                  <circle r="2.5" fill="#10b981" opacity="0.8">
                    <animateMotion path="M 100 130 L 175 130" dur="2s" repeatCount="indefinite" />
                  </circle>
                  <circle r="2.5" fill="#3b82f6" opacity="0.8">
                    <animateMotion path="M 215 115 Q 240 75, 290 75" dur="2.2s" repeatCount="indefinite" />
                  </circle>
                  <circle r="2.5" fill="#6366f1" opacity="0.8">
                    <animateMotion path="M 215 145 Q 240 185, 290 185" dur="2s" repeatCount="indefinite" />
                  </circle>
                  <circle r="2.5" fill="#10b981" opacity="0.8">
                    <animateMotion path="M 350 75 Q 400 75, 425 115" dur="2.4s" repeatCount="indefinite" />
                  </circle>
                  <circle r="2.5" fill="#3b82f6" opacity="0.8">
                    <animateMotion path="M 350 185 Q 400 185, 425 145" dur="2.2s" repeatCount="indefinite" />
                  </circle>
                </>
              )}

              {/* 5 Local Environments */}
              {/* 1. Host Agent */}
              <g transform="translate(75, 130)">
                <circle r="22" className="fill-surface stroke-border/70 dark:fill-black/90 dark:stroke-white/20" strokeWidth="1.2" />
                <foreignObject x="-9" y="-9" width="18" height="18">
                  <div className="flex items-center justify-center text-primary">
                    <Laptop className="h-4 w-4" />
                  </div>
                </foreignObject>
                <text y="34" textAnchor="middle" className="text-[10px] font-mono font-medium fill-foreground">
                  Host agent
                </text>
              </g>

              {/* 2. Ingestion Gateway */}
              <g transform="translate(195, 130)">
                <circle r="22" className="fill-surface stroke-border/70 dark:fill-black/90 dark:stroke-white/20" strokeWidth="1.2" />
                <foreignObject x="-9" y="-9" width="18" height="18">
                  <div className="flex items-center justify-center text-primary">
                    <Server className="h-4 w-4" />
                  </div>
                </foreignObject>
                <text y="34" textAnchor="middle" className="text-[10px] font-mono font-medium fill-foreground">
                  Ingestion bus
                </text>
              </g>

              {/* 3. Local Mongo Storage */}
              <g transform="translate(320, 75)">
                <circle r="22" className="fill-surface stroke-border/70 dark:fill-black/90 dark:stroke-white/20" strokeWidth="1.2" />
                <foreignObject x="-9" y="-9" width="18" height="18">
                  <div className="flex items-center justify-center text-emerald-500">
                    <Database className="h-4 w-4" />
                  </div>
                </foreignObject>
                <text y="34" textAnchor="middle" className="text-[10px] font-mono font-medium fill-foreground">
                  Local MongoDB
                </text>
              </g>

              {/* 4. Local Python Engine */}
              <g transform="translate(320, 185)">
                <circle r="22" className="fill-surface stroke-border/70 dark:fill-black/90 dark:stroke-white/20" strokeWidth="1.2" />
                <foreignObject x="-9" y="-9" width="18" height="18">
                  <div className="flex items-center justify-center text-primary">
                    <Cpu className="h-4 w-4" />
                  </div>
                </foreignObject>
                <text y="34" textAnchor="middle" className="text-[10px] font-mono font-medium fill-foreground">
                  Detection engine
                </text>
              </g>

              {/* 5. SOC Dashboard */}
              <g transform="translate(450, 130)">
                <circle r="22" className="fill-surface stroke-border/70 dark:fill-black/90 dark:stroke-white/20" strokeWidth="1.2" />
                <foreignObject x="-9" y="-9" width="18" height="18">
                  <div className="flex items-center justify-center text-primary">
                    <LayoutDashboard className="h-4 w-4" />
                  </div>
                </foreignObject>
                <text y="34" textAnchor="middle" className="text-[10px] font-mono font-medium fill-foreground">
                  SOC dashboard
                </text>
              </g>

              {/* Telemetry Invariant Metric Tags */}
              <g className="text-[9px] font-mono fill-muted-foreground">
                <text x="110" y="122">TLS 1.3 JSON</text>
                <text x="235" y="72">ECS write &lt;4ms</text>
                <text x="235" y="200">Rule eval &lt;5ms</text>
                <text x="365" y="100">Sync &lt;2ms</text>
              </g>
            </svg>
          </div>
        </motion.div>

        {/* 6 Sovereign Architectural Components Table */}
        <div className="rounded-xl border border-border/80 dark:border-white/10 bg-surface/85 dark:bg-white/[0.025] backdrop-blur-md overflow-hidden shadow-2xl relative before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-border/60 before:to-transparent dark:before:via-white/10">
          <div className="px-4 sm:px-6 py-3.5 border-b border-border/70 dark:border-white/10 bg-surface-elevated/70 dark:bg-white/[0.015] backdrop-blur-sm flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h3 className="text-xs font-mono font-semibold text-foreground">
              Offline dependency audit matrix
            </h3>
            <span className="text-xs font-mono text-emerald-500 font-medium">
              0 remote SaaS APIs required
            </span>
          </div>

          <div className="divide-y divide-border/40 dark:divide-white/5">
            {stackItems.map((item, idx) => (
              <div key={idx} className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-surface-elevated/60 dark:hover:bg-white/[0.03] transition-colors">
                <div className="space-y-0.5">
                  <div className="text-xs font-mono font-medium text-foreground">
                    {item.component}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Local implementation: <span className="font-mono text-secondary-foreground font-medium">{item.localTech}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 sm:gap-4 text-xs font-mono">
                  <span className="text-muted-foreground">Cloud dependencies: <strong className="text-foreground font-medium">{item.externalDep}</strong></span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 backdrop-blur-sm border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-medium text-[11px] tabular-nums shrink-0">
                    {item.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
