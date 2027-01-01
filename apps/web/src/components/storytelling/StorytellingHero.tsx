import React, { useRef } from 'react';
import { ArrowRight } from '../icons';
import { gsap, useGSAP, GSAP_EASE, prefersReducedMotion } from '../../lib/gsap';
import { STORYTELLING_SCENES } from './data/sceneConfig';

interface StorytellingHeroProps {
  isDark: boolean;
  onNavigate: (path: string) => void;
  onExplore: () => void;
}

const HERO_SPECS = [
  { value: String(STORYTELLING_SCENES.length), label: 'SOC modules' },
  { value: '100%', label: 'Local-first telemetry' },
  { value: 'ATT&CK', label: 'Rule correlation' },
];

const EDITORIAL_SERIF: React.CSSProperties = {
  fontFamily:
    "'Cormorant Garamond', 'Instrument Serif', 'Playfair Display', Georgia, 'Times New Roman', serif",
};

export const StorytellingHero: React.FC<StorytellingHeroProps> = React.memo(({
  isDark,
  onNavigate,
  onExplore,
}) => {
  const heroRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!heroRef.current || prefersReducedMotion()) return;

      gsap.from('.sx-hero-enter', {
        y: 12,
        opacity: 0,
        duration: 0.24,
        stagger: 0.04,
        ease: GSAP_EASE.emphasized,
        force3D: true,
        clearProps: 'transform,opacity',
      });

      if (contentRef.current) {
        gsap.to(contentRef.current, {
          y: -36,
          opacity: 0.35,
          force3D: true,
          ease: 'none',
          scrollTrigger: {
            trigger: heroRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }
    },
    { scope: heroRef }
  );

  const headingTone = isDark ? 'text-[#FFF0DC] font-medium' : 'text-[#790B13] font-medium';
  const secondary = isDark ? 'text-[#FFF0DC]/95 font-normal' : 'text-[#2B090E] font-normal';
  const muted = isDark ? 'text-[#FFF0DC] font-normal' : 'text-[#2B090E] font-normal';
  const eyebrowPill = isDark ? 'text-[#FFF0DC] font-medium' : 'text-[#790B13] font-medium';

  return (
    <section
      id="hero"
      ref={heroRef}
      className="relative flex min-h-[100svh] w-full flex-col justify-end md:justify-center lg:justify-end overflow-x-hidden pt-28 pb-16 sm:pb-20"
    >
      {/* Desktop (lg+) directional left scrim so headline stays crisp over bright windows */}
      <div
        aria-hidden="true"
        className={`pointer-events-none hidden lg:block absolute inset-y-0 left-0 w-[68%] ${
          isDark
            ? 'bg-gradient-to-r from-[#0B090A]/86 via-[#0B090A]/58 to-transparent'
            : 'bg-gradient-to-r from-[#FFF0DC]/90 via-[#FFF0DC]/64 to-transparent'
        }`}
      />
      {/* Mobile & tablet (<=1024px) readability scrim so hero copy stays crisp over architectural windows */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 lg:hidden ${
          isDark
            ? 'bg-gradient-to-t from-[#0B090A]/94 via-[#0B090A]/82 to-[#0B090A]/35'
            : 'bg-gradient-to-t from-[#FFF0DC]/96 via-[#FFF0DC]/86 to-[#FFF0DC]/42'
        }`}
      />
      {/* Foreground Editorial Hero Typography over ContinuousWorldBackdrop */}
      <div ref={contentRef} className="relative z-10 mx-auto w-full max-w-7xl px-6 lg:pr-16 xl:pr-20">
        <div className="sx-open-text-shadow max-w-2xl">
          <div className={`sx-hero-enter mb-4 inline-flex items-center gap-2.5 font-mono text-xs transition-colors duration-300 ${eyebrowPill}`}>
            <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-[#2BD48D]" aria-hidden="true" />
            <span>SentinelX · Local-first SOC platform</span>
          </div>

          <h1
            style={EDITORIAL_SERIF}
            className={`sx-hero-enter sx-display-h1 text-4xl leading-[1.04] tracking-[-0.025em] transition-colors duration-300 sm:text-5xl lg:text-[4rem] ${headingTone}`}
          >
            Detect, investigate, and contain threats on your own enclave
          </h1>

          <p className={`sx-hero-enter sx-prose-pretty mt-5 max-w-[54ch] text-base leading-relaxed sm:text-lg ${secondary}`}>
            A local-first security operations console uniting telemetry ingestion, MITRE ATT&amp;CK detection
            rules, incident response, and compliance reporting with zero cloud egress.
          </p>

          <div className="sx-hero-enter mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onExplore}
              className="sx-pressable-primary inline-flex h-11 items-center gap-2 rounded-[8px] px-6 text-sm font-medium"
            >
              Explore platform
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/dashboard')}
              className={`sx-glass-button inline-flex h-11 items-center gap-2 rounded-[8px] px-6 text-sm font-medium ${
                isDark
                  ? 'border border-[#FFF0DC]/24 bg-[#171416]/90 text-[#FFF0DC] hover:bg-[#171416]'
                  : 'border border-[#790B13]/20 bg-[#FFF0DC]/92 text-[#790B13] hover:bg-[#FFF0DC]'
              }`}
            >
              Open SOC console
            </button>
          </div>

          <div
            className={`sx-hero-enter mt-10 grid grid-cols-3 gap-4 sm:gap-6 rounded-2xl border px-4 py-3.5 backdrop-blur-md transition-colors duration-300 ${
              isDark
                ? 'border-[#FFF0DC]/14 bg-[#0B090A]/76'
                : 'border-[#790B13]/14 bg-[#FFF0DC]/88'
            }`}
          >
            {HERO_SPECS.map((spec) => (
              <div key={spec.label} className="min-w-0">
                <div
                  className={`font-mono text-base font-medium tabular-nums transition-colors duration-300 sm:text-lg ${
                    isDark ? 'text-[#FFF0DC]' : 'text-[#790B13]'
                  }`}
                >
                  {spec.value}
                </div>
                <div className={`mt-1 text-xs leading-snug ${muted}`}>{spec.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
});
StorytellingHero.displayName = 'StorytellingHero';
