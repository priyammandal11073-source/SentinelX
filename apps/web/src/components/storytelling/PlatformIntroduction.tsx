import React, { useRef } from 'react';
import {
  AlertsSquircleIcon,
  DetectionRulesSquircleIcon,
  EndpointsSquircleIcon,
  EventsSquircleIcon,
  IncidentsSquircleIcon,
  PlaybooksSquircleIcon,
  ReportsSquircleIcon,
  ThreatIntelSquircleIcon,
} from '../icons';
import { gsap, useGSAP, GSAP_EASE, prefersReducedMotion } from '../../lib/gsap';

interface PlatformIntroductionProps {
  isDark: boolean;
  onJumpToModule: (sceneId: string) => void;
}

const CAPABILITIES = [
  {
    icon: EventsSquircleIcon,
    title: 'Security monitoring',
    desc: 'Continuous telemetry visibility across dashboards, alerts, and event streams.',
    target: 'scene-dashboard',
  },
  {
    icon: AlertsSquircleIcon,
    title: 'Threat detection',
    desc: 'Real-time signal correlation ranked by severity and adversary context.',
    target: 'scene-alerts',
  },
  {
    icon: IncidentsSquircleIcon,
    title: 'Incident investigation',
    desc: 'Structured timelines, evidence boards, and collaborative case resolution.',
    target: 'scene-incidents',
  },
  {
    icon: EndpointsSquircleIcon,
    title: 'Endpoint monitoring',
    desc: 'Live agent health, process lineage, and rapid network isolation.',
    target: 'scene-endpoints',
  },
  {
    icon: ThreatIntelSquircleIcon,
    title: 'Threat intelligence',
    desc: 'Verified IOC enrichment linking IPs, domains, hashes, and campaigns.',
    target: 'scene-threat-intel',
  },
  {
    icon: DetectionRulesSquircleIcon,
    title: 'Detection engineering',
    desc: 'Tune, test, and toggle correlation rules mapped to MITRE ATT&CK.',
    target: 'scene-detection-rules',
  },
  {
    icon: PlaybooksSquircleIcon,
    title: 'Security automation',
    desc: 'Deterministic SOAR playbooks with human-in-the-loop approval gates.',
    target: 'scene-playbooks',
  },
  {
    icon: ReportsSquircleIcon,
    title: 'Compliance & reporting',
    desc: 'Audit-ready control matrices for SOC 2, ISO 27001, and leadership.',
    target: 'scene-reports',
  },
];

const EDITORIAL_SERIF: React.CSSProperties = {
  fontFamily:
    "'Cormorant Garamond', 'Instrument Serif', 'Playfair Display', Georgia, 'Times New Roman', serif",
};

export const PlatformIntroduction: React.FC<PlatformIntroductionProps> = React.memo(({
  isDark,
  onJumpToModule,
}) => {
  const sectionRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (!sectionRef.current || prefersReducedMotion()) return;

      gsap.from('.sx-intro-head', {
        y: 10,
        opacity: 0,
        duration: 0.22,
        stagger: 0.035,
        ease: GSAP_EASE.emphasized,
        force3D: true,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 94%',
          once: true,
        },
      });

      gsap.from('.sx-intro-card', {
        y: 10,
        duration: 0.22,
        stagger: { amount: 0.14, from: 'start' },
        ease: GSAP_EASE.emphasized,
        force3D: true,
        clearProps: 'transform',
        scrollTrigger: {
          trigger: '.sx-intro-grid',
          start: 'top 95%',
          once: true,
        },
      });
    },
    { scope: sectionRef }
  );

  const headingTone = isDark ? 'text-[#FFF0DC] font-medium' : 'text-[#790B13] font-medium';
  const secondary = isDark ? 'text-[#FFF0DC]/95 font-normal' : 'text-[#2B090E] font-normal';
  const cardDesc = isDark ? 'text-[#FFF0DC]/95 font-normal' : 'text-[#2B090E] font-normal';
  const muted = isDark ? 'text-[#FFF0DC] font-normal' : 'text-[#2B090E] font-normal';
  const eyebrowPill = isDark ? 'text-[#FFF0DC] font-medium' : 'text-[#790B13] font-medium';

  return (
    <section
      id="platform-intro"
      ref={sectionRef}
      className="relative flex min-h-[100svh] w-full items-center py-24 sm:py-32"
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 lg:hidden ${
          isDark
            ? 'bg-gradient-to-b from-[#0B090A]/80 via-[#0B090A]/76 to-[#0B090A]/84'
            : 'bg-gradient-to-b from-[#FFF0DC]/86 via-[#FFF0DC]/82 to-[#FFF0DC]/88'
        }`}
      />
      <div className="relative z-10 mx-auto w-full max-w-7xl px-6 lg:pr-16 xl:pr-20">
        <div className="sx-open-text-shadow flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className={`sx-intro-head inline-flex items-center gap-2.5 font-mono text-xs transition-colors duration-300 ${eyebrowPill}`}>
              <span className="h-2 w-2 rounded-full bg-[#790B13]" aria-hidden="true" />
              <span>Platform overview</span>
            </div>
            <h2
              style={EDITORIAL_SERIF}
              className={`sx-intro-head sx-display-h2 mt-3 text-3xl leading-[1.08] tracking-[-0.02em] transition-colors duration-300 sm:text-4xl lg:text-[2.75rem] ${headingTone}`}
            >
              Fourteen modules, one local-first operations console
            </h2>
          </div>
          <p className={`sx-intro-head sx-prose-pretty max-w-md text-sm leading-relaxed transition-colors duration-300 sm:text-base ${secondary}`}>
            From raw ingestion pipelines to executive compliance reporting, select any capability below to jump straight
            to its interactive environment.
          </p>
        </div>

        <div className="sx-intro-grid mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CAPABILITIES.map(({ icon: Icon, title, desc, target }, idx) => (
            <button
              key={title}
              type="button"
              onClick={() => onJumpToModule(target)}
              className={`sx-intro-card sx-glass-card group flex flex-col items-start rounded-2xl p-6 text-left transition-[background-color,transform] duration-200 ${
                isDark
                  ? 'hover:bg-[#2B090E]/60'
                  : 'hover:bg-[#FFF0DC]'
              }`}
            >
              <div className="mb-4 flex w-full items-center justify-between">
                <Icon
                  className={`h-4 w-4 transition-colors duration-200 ${
                    isDark
                      ? 'text-[#FFF0DC]/72 group-hover:text-[#FFF0DC]'
                      : 'text-[#790B13]/72 group-hover:text-[#790B13]'
                  }`}
                  strokeWidth={1.5}
                />
                <span className={`font-mono text-[11px] font-medium tabular-nums ${muted}`}>
                  0{idx + 1}
                </span>
              </div>
              <h3
                className={`text-[15px] font-medium tracking-[-0.01em] transition-colors duration-200 ${
                  isDark ? 'group-hover:text-[#FFF0DC]' : 'text-[#790B13] group-hover:text-[#4A111A]'
                }`}
              >
                {title}
              </h3>
              <p className={`sx-prose-pretty mt-2 text-sm leading-relaxed ${cardDesc}`}>{desc}</p>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
});
PlatformIntroduction.displayName = 'PlatformIntroduction';
