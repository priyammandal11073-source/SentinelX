import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowRight, Terminal } from '../icons';
import { useRouter } from '../../context/RouterContext';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo } from '../common/BrandLogo';
import { useReducedMotionPreference } from '../../lib/motion';
import {
  MonitorFilter,
  WorldInteractionState,
  worldInteraction,
} from './3d/WorldInteraction';

function smoothStep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1)));
  return t * t * (3 - 2 * t);
}

function bandOpacity(p: number, start: number, peakIn: number, peakOut: number, end: number): number {
  if (p < start || p > end) return 0;
  if (p < peakIn) return smoothStep(start, peakIn, p);
  if (p > peakOut) return 1 - smoothStep(peakOut, end, p);
  return 1;
}

const RESPONSE_STEPS = [
  'Suspicious activity detected',
  'Event investigated',
  'Incident classified',
  'Response initiated',
];

const DETECTION_SIGNALS = [
  { label: 'Unusual login attempt', detail: 'Event 4625 · Failed logon burst' },
  { label: 'Unknown process', detail: 'Event 4688 · Suspicious execution' },
  { label: 'Unexpected network link', detail: 'IOC Match · Outbound anomaly' },
  { label: 'Suspicious file activity', detail: 'Event 4663 · Sensitive path write' },
];

const INVESTIGATION_NODES = [
  { label: 'Event Info', detail: '4688 · Process Access' },
  { label: 'Source Device', detail: 'WIN-SRV-DC01' },
  { label: 'Timestamp', detail: '01:42:18.402 UTC' },
  { label: 'Severity', detail: 'CRITICAL · T1003' },
  { label: 'Detection Rule', detail: 'YAML · SEC-RUL-002' },
];

const GLASS_PILL_CLS =
  'border border-[#4A111A]/10 dark:border-[#FFF0DC]/15 bg-[#FFF0DC]/85 dark:bg-[#0B090A]/65 backdrop-blur-md shadow-[0_6px_20px_-6px_rgba(23,20,22,0.12)] dark:shadow-[0_8px_24px_-8px_rgba(11,9,10,0.45)]';

function sceneInteractionCls(opacity: number, activeThreshold = 0.2): string {
  if (opacity < 0.05) return 'pointer-events-none invisible';
  return opacity > activeThreshold ? 'pointer-events-auto' : 'pointer-events-none';
}

/**
 * LandingSceneHud — Interactive Minimal Graphics-First Narrative Overlay
 */
export const LandingSceneHud: React.FC = () => {
  const { navigate } = useRouter();
  const { isAuthenticated } = useAuth();
  const isReduced = useReducedMotionPreference();
  const [progress, setProgress] = useState(0);
  const [interaction, setInteraction] = useState<WorldInteractionState>(() =>
    worldInteraction.getState()
  );

  useEffect(() => {
    return worldInteraction.subscribe(setInteraction);
  }, []);

  useEffect(() => {
    let rafId = 0;
    const sync = () => {
      rafId = 0;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const next = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      setProgress(next);
    };
    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(sync);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    sync();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const opA = progress < 0.16 ? 1 - smoothStep(0.09, 0.16, progress) : 0;
  const opB = bandOpacity(progress, 0.13, 0.20, 0.29, 0.36);
  const opC = bandOpacity(progress, 0.31, 0.38, 0.47, 0.54);
  const opD = bandOpacity(progress, 0.49, 0.56, 0.65, 0.72);
  const opE = bandOpacity(progress, 0.67, 0.74, 0.82, 0.87);
  const opF = smoothStep(0.83, 0.91, progress);

  const scrollResponseStep = Math.min(
    3,
    Math.max(0, Math.floor(((progress - 0.68) / 0.16) * 4))
  );
  const activeResponseStep = interaction.responseStageOverride ?? scrollResponseStep;

  const transitionStyle = isReduced ? undefined : { transition: 'opacity 140ms linear' };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Gentle edge contrast scrims (kept light in dark mode so luminous 3D atmosphere shines through) */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-[#FFF0DC]/85 via-[#FFF0DC]/35 to-transparent dark:from-[#171416]/35 dark:via-transparent dark:to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#FFF0DC]/85 via-[#FFF0DC]/35 to-transparent dark:from-[#171416]/40 dark:via-transparent dark:to-transparent"
      />

      {/* Interactive 3D Node Hover Tooltip */}
      {interaction.hovered && !isReduced && (
        <div
          className={`fixed z-40 hidden sm:flex flex-col px-3 py-1.5 rounded-xl pointer-events-none ${GLASS_PILL_CLS}`}
          style={{
            left: Math.min(window.innerWidth - 220, interaction.hovered.x + 14),
            top: Math.max(76, interaction.hovered.y - 42),
          }}
        >
          <span className="text-[11px] font-mono font-semibold text-foreground">
            {interaction.hovered.title}
          </span>
          <span className="text-[10px] font-mono text-muted-foreground">
            {interaction.hovered.detail}
          </span>
        </div>
      )}

      {/* =========================================================================
          SCENE A: THE DIGITAL WORLD (0.00 - 0.16)
         ========================================================================= */}
      <div
        style={{ opacity: opA, ...transitionStyle }}
        aria-hidden={opA < 0.05}
        className={`absolute inset-0 flex flex-col justify-between items-center text-center px-6 pt-28 pb-10 sm:pt-32 sm:pb-12 ${
          opA > 0.15 ? 'pointer-events-auto' : sceneInteractionCls(opA, 0.15)
        }`}
      >
        <div className="space-y-3 max-w-2xl">
          <div
            className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-[11px] font-mono tracking-[0.22em] text-muted-foreground uppercase ${GLASS_PILL_CLS}`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--red)]" />
            <span>
              SENTINEL<span className="text-[var(--red)] font-semibold">X</span>
            </span>
          </div>
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-semibold tracking-[-0.03em] text-foreground leading-[1.06]">
            Your digital world.
            <span className="block text-muted-foreground mt-1">Under protection.</span>
          </h1>
        </div>

        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('#monitor')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-mono text-foreground hover:border-[var(--red)]/50 transition-colors cursor-pointer ${GLASS_PILL_CLS}`}
          >
            <span>Scroll to enter</span>
            <ArrowDown className="h-3.5 w-3.5 text-[var(--red)]" />
          </button>
          <span className="hidden sm:inline text-[11px] font-mono text-muted-foreground/80">
            Move &amp; click 3D nodes to inspect
          </span>
        </div>
      </div>

      {/* =========================================================================
          SCENE B: CONTINUOUS MONITORING (0.16 - 0.34)
         ========================================================================= */}
      <div
        style={{ opacity: opB, ...transitionStyle }}
        aria-hidden={opB < 0.05}
        className={`absolute inset-x-0 bottom-8 sm:bottom-12 px-4 sm:px-8 flex flex-col items-center text-center gap-4 ${
          sceneInteractionCls(opB)
        }`}
      >
        <div className="space-y-1">
          <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[var(--tag)] font-semibold">
            Continuous Monitoring
          </span>
          <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-foreground">
            Connected systems. Live visibility.
          </h2>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          {(
            [
              { key: 'devices', label: 'Devices', dot: 'bg-[#4A111A]/35 dark:bg-[#4A111A]' },
              { key: 'activity', label: 'System Activity', dot: 'bg-foreground' },
              { key: 'events', label: 'Security Events', dot: 'bg-[var(--red)]' },
            ] as { key: MonitorFilter; label: string; dot: string }[]
          ).map((item) => {
            const active = interaction.monitorFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => worldInteraction.setMonitorFilter(item.key)}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-mono transition-all cursor-pointer ${
                  active
                    ? 'border border-[var(--red)]/60 bg-[#FFF0DC] dark:bg-[#171416]/90 text-foreground scale-[1.03]'
                    : `${GLASS_PILL_CLS} text-foreground hover:border-[#4A111A]/25 dark:hover:border-[#FFF0DC]/30`
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${item.dot}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* =========================================================================
          SCENE C: THREAT DETECTION (0.34 - 0.52)
         ========================================================================= */}
      <div
        style={{ opacity: opC, ...transitionStyle }}
        aria-hidden={opC < 0.05}
        className={`absolute inset-0 px-5 sm:px-10 pt-24 pb-10 flex flex-col justify-between items-center text-center ${
          sceneInteractionCls(opC)
        }`}
      >
        <div className="space-y-1.5 max-w-xl">
          <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[var(--red)] font-semibold">
            Something unusual?
          </span>
          <h2 className="text-3xl sm:text-5xl font-semibold tracking-tight text-foreground">
            Threat detected.
          </h2>
          {interaction.detectionSignalIdx !== null && (
            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono text-foreground ${GLASS_PILL_CLS}`}>
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--red)]" />
              <span>{DETECTION_SIGNALS[interaction.detectionSignalIdx].detail}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 max-w-2xl">
          {DETECTION_SIGNALS.map((signal, idx) => {
            const active = interaction.detectionSignalIdx === idx;
            return (
              <button
                key={signal.label}
                type="button"
                onClick={() => worldInteraction.setDetectionSignal(idx)}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border backdrop-blur-md text-xs font-mono text-foreground transition-all cursor-pointer ${
                  active
                    ? 'border-[var(--red)] bg-[#FFF0DC] dark:bg-[#2B090E]/70 scale-[1.03]'
                    : 'border-[var(--red)]/35 bg-[#FFF0DC]/88 dark:bg-[#0B090A]/70 hover:border-[var(--red)]/70'
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--red)]" />
                <span>{signal.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* =========================================================================
          SCENE D: INVESTIGATION & ANALYSIS (0.52 - 0.70)
         ========================================================================= */}
      <div
        style={{ opacity: opD, ...transitionStyle }}
        aria-hidden={opD < 0.05}
        className={`absolute inset-0 px-5 sm:px-10 pt-24 pb-10 flex flex-col justify-between items-center text-center ${
          sceneInteractionCls(opD)
        }`}
      >
        <div className="space-y-1.5 max-w-xl">
          <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-muted-foreground font-semibold">
            Understand the threat.
          </span>
          <h2 className="text-3xl sm:text-5xl font-semibold tracking-tight text-foreground">
            Investigate the activity.
          </h2>
          {interaction.investigationNodeIdx !== null && (
            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono text-foreground ${GLASS_PILL_CLS}`}>
              <span className="text-[var(--red)] font-semibold">
                {INVESTIGATION_NODES[interaction.investigationNodeIdx].label}:
              </span>
              <span>{INVESTIGATION_NODES[interaction.investigationNodeIdx].detail}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {INVESTIGATION_NODES.map((node, i) => {
            const active = interaction.investigationNodeIdx === i;
            return (
              <button
                key={node.label}
                type="button"
                onClick={() => worldInteraction.setInvestigationNode(i)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-mono transition-all cursor-pointer ${
                  active
                    ? 'border border-[var(--red)]/65 bg-[#FFF0DC] dark:bg-[#171416]/90 text-foreground scale-[1.03]'
                    : `${GLASS_PILL_CLS} text-muted-foreground hover:text-foreground`
                }`}
              >
                <span className="text-[var(--red)] font-semibold">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="text-foreground font-medium">{node.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* =========================================================================
          SCENE E: INCIDENT RESPONSE (0.70 - 0.85)
         ========================================================================= */}
      <div
        style={{ opacity: opE, ...transitionStyle }}
        aria-hidden={opE < 0.05}
        className={`absolute inset-0 px-5 sm:px-10 pt-24 pb-10 flex flex-col justify-between items-center text-center ${
          sceneInteractionCls(opE)
        }`}
      >
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center justify-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-muted-foreground font-semibold">
            <span>See it.</span>
            <span className="text-[var(--red)]">/</span>
            <span>Understand it.</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-semibold tracking-tight text-foreground">
            Respond to it.
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-w-3xl w-full">
          {RESPONSE_STEPS.map((label, idx) => {
            const done = idx <= activeResponseStep;
            const selected = interaction.responseStageOverride === idx;
            return (
              <button
                key={label}
                type="button"
                onClick={() => worldInteraction.setResponseStage(idx)}
                className={`px-3.5 py-2.5 rounded-xl border backdrop-blur-md text-left transition-all cursor-pointer ${
                  selected
                    ? 'border-[#4A111A]/70 bg-[#FFF0DC] dark:bg-[#171416]/95 text-foreground scale-[1.02]'
                    : done
                      ? 'border-[#4A111A]/15 dark:border-[#FFF0DC]/20 bg-[#FFF0DC]/92 dark:bg-[#0B090A]/75 text-foreground shadow-[0_8px_24px_-6px_rgba(23,20,22,0.14)] dark:shadow-none'
                      : 'border-[#4A111A]/8 dark:border-[#FFF0DC]/10 bg-[#FFF0DC]/65 dark:bg-[#0B090A]/45 text-muted-foreground opacity-75 hover:opacity-100'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      idx === 3 && done
                        ? 'bg-[#4A111A] dark:bg-[#4A111A]'
                        : done
                          ? 'bg-[var(--red)]'
                          : 'bg-muted-foreground/40'
                    }`}
                  />
                  <span>0{idx + 1}</span>
                </div>
                <div className="text-xs font-medium mt-0.5 leading-snug">{label}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* =========================================================================
          SCENE F: SENTINELX GUARDIAN FOX IDENTITY (0.85 - 1.00)
         ========================================================================= */}
      <div
        style={{ opacity: opF, ...transitionStyle }}
        aria-hidden={opF < 0.05}
        className={`absolute inset-0 flex flex-col justify-between items-center text-center px-6 pt-24 pb-10 sm:pb-12 ${
          sceneInteractionCls(opF)
        }`}
      >
        {/* Top Guardian Badge */}
        <div
          className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-[11px] font-mono tracking-[0.18em] text-muted-foreground uppercase ${GLASS_PILL_CLS}`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#4A111A] dark:bg-[#4A111A]" />
          <span>Guardian Identity</span>
        </div>

        {/* Bottom Brand Lockup & Functional Actions */}
        <div className="flex flex-col items-center gap-4 max-w-lg w-full">
          <BrandLogo variant="horizontal" size="lg" priority />

          <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-foreground">
            Stay Aware. Stay Protected.
          </h2>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto pt-1">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-xl text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_8px_22px_-6px_rgba(23,20,22,0.28)] dark:shadow-[0_8px_24px_-6px_rgba(255,240,220,0.16)] transition-colors w-full sm:w-auto cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>{isAuthenticated ? 'Enter Dashboard' : 'Enter Dashboard'}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/login')}
              className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-xl text-xs font-semibold text-foreground hover:bg-[#FFF0DC] dark:hover:bg-[#171416]/85 transition-colors w-full sm:w-auto cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${GLASS_PILL_CLS}`}
            >
              <Terminal className="h-4 w-4 shrink-0 text-[var(--red)]" />
              <span>Sign In</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LandingSceneHud;
