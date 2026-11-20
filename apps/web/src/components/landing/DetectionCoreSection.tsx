import React, { useRef, useState } from 'react';
import { motion, useScroll, useTransform, useSpring, AnimatePresence } from 'motion/react';
import { Cpu, Zap, ShieldCheck, Layers } from 'lucide-react';
import { useReducedMotionPreference } from '../../lib/motion';
import { AegisCharacter } from '../character';

interface EngineSpec {
  metric: string;
  value: string;
  subtext: string;
  badge: string;
}

const ENGINE_SPECS: EngineSpec[] = [
  {
    metric: 'AST Evaluation Latency',
    value: '< 3.8ms',
    subtext: 'P99 on 8-core local host',
    badge: 'Real-time',
  },
  {
    metric: 'Throughput Headroom',
    value: '25,000 EPS',
    subtext: 'Zero memory backpressure',
    badge: 'High-volume',
  },
  {
    metric: 'Rule Tree Depth',
    value: '14 Levels',
    subtext: 'Binary expression AST',
    badge: 'Deterministic',
  },
  {
    metric: 'WAN Egress Audit',
    value: '0 KB/day',
    subtext: 'Total perimeter isolation',
    badge: 'Air-gapped',
  },
];

/**
 * DetectionCoreSection — Scene 03: Detection Core Traversal
 *
 * Implements a balanced alternating 12-column grid layout within max-w-7xl:
 * - Left column (lg:col-span-7): Full-width interactive Sigmar AST Engine card.
 * - Right column (lg:col-span-5): Editorial headline, timeline metadata, and technical engine architecture details.
 */
export const DetectionCoreSection: React.FC = () => {
  const isReducedMotion = useReducedMotionPreference();
  const sectionRef = useRef<HTMLElement>(null);
  const [activeTab, setActiveTab] = useState<'ast' | 'pipeline'>('ast');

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

  const cardRotateX = useTransform(smoothProgress, [0.2, 0.45, 0.7], [isReducedMotion ? 0 : 10, 0, isReducedMotion ? 0 : -8]);
  const cardScale = useTransform(smoothProgress, [0.2, 0.45, 0.7], [0.94, 1, 0.96]);
  const cardY = useTransform(smoothProgress, [0.15, 0.45], [isReducedMotion ? 0 : 40, 0]);

  return (
    <section
      ref={sectionRef}
      id="detection-core"
      style={{ perspective: 1200 }}
      className="scroll-mt-20 py-24 sm:py-32 relative text-left overflow-hidden min-h-[90vh] flex flex-col justify-center"
    >
      <span id="detect" className="absolute -top-20" aria-hidden="true" />
      <span id="engine" className="absolute -top-20" aria-hidden="true" />

      {/* Atmospheric Core Illumination (No generic radial color blobs) */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column (7 Cols): Transparent Liquid Glass Core Instrument */}
          <motion.div
            style={{
              rotateX: cardRotateX,
              y: cardY,
              scale: cardScale,
              transformStyle: 'preserve-3d',
            }}
            className="lg:col-span-7 w-full rounded-2xl border border-primary/30 bg-surface/90 dark:bg-primary/[0.04] backdrop-blur-md p-5 sm:p-7 shadow-2xl space-y-6 will-change-transform"
          >
            {/* Top Engine Selector Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/70 dark:border-white/10 text-xs font-mono">
              <div className="flex items-center gap-2 text-foreground font-semibold">
                <Cpu className="h-4 w-4 text-primary" />
                <span>Sigmar AST Execution Kernel</span>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">
                  Deterministic
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveTab('ast')}
                  className={`px-3 py-1.5 min-h-[26px] rounded-md text-[11px] font-mono transition-colors cursor-pointer ${activeTab === 'ast'
                    ? 'bg-primary/20 text-primary font-semibold border border-primary/30'
                    : 'text-muted-foreground hover:text-foreground'
                    }`}
                >
                  AST Matcher
                </button>
                <button
                  onClick={() => setActiveTab('pipeline')}
                  className={`px-3 py-1.5 min-h-[26px] rounded-md text-[11px] font-mono transition-colors cursor-pointer ${activeTab === 'pipeline'
                    ? 'bg-primary/20 text-primary font-semibold border border-primary/30'
                    : 'text-muted-foreground hover:text-foreground'
                    }`}
                >
                  Specs &amp; Latency
                </button>
              </div>
            </div>

            <AnimatePresence mode="wait">
              {activeTab === 'ast' ? (
                <motion.div
                  key="ast-view"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs font-mono"
                >
                  <div className="space-y-3">
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
                      Compiled Sigmar AST Syntax Tree
                    </div>
                    <pre
                      tabIndex={0}
                      role="region"
                      aria-label="Compiled Sigmar AST Syntax Tree"
                      className="p-3.5 rounded-xl bg-surface-elevated/70 dark:bg-black/40 border border-border/70 dark:border-white/10 text-[11px] text-emerald-600 dark:text-emerald-400 overflow-x-auto leading-relaxed focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/60 focus-visible:ring-offset-1 focus-visible:ring-offset-background"
                    >
                      {`rule SEC_RUL_002_LSASS_DUMP {
  meta:
    severity = "CRITICAL"
    mitre = "T1003.001"
  condition:
    event.id == 4688 and
    process.target == "lsass.exe" and
    process.access_mask in [0x1010, 0x1410]
  action:
    containment.isolate_host()
}`}
                    </pre>
                  </div>

                  <div className="space-y-4 p-4 rounded-xl bg-surface-elevated/60 dark:bg-white/[0.02] border border-border/70 dark:border-white/10 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Evaluation Cycle</span>
                        <span className="text-foreground font-semibold">Pre-compiled Bytecode</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Correlation Cache</span>
                        <span className="text-foreground font-semibold">In-Memory Ring Buffer</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Engine Spool Guarantee</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Zero Memory Leak</span>
                      </div>
                    </div>
                    <div className="pt-2 border-t border-border/70 dark:border-white/10 text-[10px] text-muted-foreground leading-relaxed">
                      Sliding window stateful evaluation retains correlations across 300-second windows without external database roundtrips.
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="specs-view"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-4"
                >
                  {ENGINE_SPECS.map((spec) => (
                    <div
                      key={spec.metric}
                      className="p-4 rounded-xl bg-surface-elevated/60 dark:bg-white/[0.02] border border-border/70 dark:border-white/10 space-y-1 font-mono"
                    >
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>{spec.metric}</span>
                        <span className="text-primary text-[10px] px-1.5 py-0.5 rounded bg-primary/10">
                          {spec.badge}
                        </span>
                      </div>
                      <div className="text-2xl font-bold text-foreground tabular-nums">{spec.value}</div>
                      <div className="text-[10px] text-muted-foreground">{spec.subtext}</div>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Right Column (5 Cols): Editorial Heading & Architecture Feature List with Calm Space */}
          <motion.div
            style={{ y: headerY, opacity: headerOpacity }}
            className="lg:col-span-5 space-y-6 p-6 sm:p-7 rounded-2xl bg-background/60 dark:bg-[#0c0c10]/55 backdrop-blur-sm border border-border/50 dark:border-white/[0.05]"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg border border-primary/30 bg-primary/10 text-xs font-mono text-primary">
              <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
              <span>Detection Core Traversal • Timeline 0.32–0.48</span>
            </div>

            <h2 className="text-3xl sm:text-4xl md:text-5xl font-semibold text-foreground tracking-tight leading-tight">
              Inside the Sovereign Detection Core
            </h2>

            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
              Sub-4ms deterministic Sigmar AST evaluation with zero external dependencies and zero WAN egress.
            </p>

            {/* Structured Technical Highlights */}
            <div className="space-y-3 pt-2 text-xs font-mono">
              <div className="flex items-center gap-3 p-3 rounded-lg border border-primary/25 bg-primary/[0.04] backdrop-blur-md">
                <div className="w-9 h-9 shrink-0 relative flex items-center justify-center">
                  <AegisCharacter variant="badge" showRings={false} showTelemetry={false} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-foreground font-semibold">AEGIS DIGITAL GUARDIAN</span>
                    <span className="text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">ARMED</span>
                  </div>
                  <div className="text-[10px] text-muted-foreground truncate">Real-time AST surveillance &amp; threat containment</div>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-lg border border-border/80 dark:border-white/10 bg-surface/85 dark:bg-white/[0.025] backdrop-blur-md">
                <Zap className="h-4 w-4 text-primary shrink-0" />
                <div className="flex-1">
                  <div className="text-[11px] text-foreground font-semibold">Zero-Lag Ingestion Bus</div>
                  <div className="text-[10px] text-muted-foreground">Direct kernel hook stream processing</div>
                </div>
                <span className="text-primary font-bold text-[10px]">SUB-4MS</span>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-lg border border-border/80 dark:border-white/10 bg-surface/85 dark:bg-white/[0.025] backdrop-blur-md">
                <Layers className="h-4 w-4 text-emerald-500 shrink-0" />
                <div className="flex-1">
                  <div className="text-[11px] text-foreground font-semibold">Stateful Temporal Window</div>
                  <div className="text-[10px] text-muted-foreground">In-memory 300-second correlation rings</div>
                </div>
                <span className="text-emerald-500 font-bold text-[10px]">CORRELATED</span>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-lg border border-border/80 dark:border-white/10 bg-surface/85 dark:bg-white/[0.025] backdrop-blur-md">
                <ShieldCheck className="h-4 w-4 text-sky-500 shrink-0" />
                <div className="flex-1">
                  <div className="text-[11px] text-foreground font-semibold">Zero SaaS Dependence</div>
                  <div className="text-[10px] text-muted-foreground">Operates during 100% WAN blackout</div>
                </div>
                <span className="text-sky-500 font-bold text-[10px]">ISOLATED</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default DetectionCoreSection;
