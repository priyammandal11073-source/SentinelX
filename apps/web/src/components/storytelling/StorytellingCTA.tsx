import React, { useRef } from 'react';
import { ArrowRight, ArrowUp } from '../icons';
import { gsap, useGSAP, GSAP_EASE, prefersReducedMotion } from '../../lib/gsap';

interface StorytellingCTAProps {
  isDark: boolean;
  onNavigate: (path: string) => void;
  onReturnTop: () => void;
}

const EDITORIAL_SERIF: React.CSSProperties = {
  fontFamily:
    "'Cormorant Garamond', 'Instrument Serif', 'Playfair Display', Georgia, 'Times New Roman', serif",
};

export const StorytellingCTA: React.FC<StorytellingCTAProps> = React.memo(({
  isDark,
  onNavigate,
  onReturnTop,
}) => {
  const sectionRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (!sectionRef.current || prefersReducedMotion()) return;

      gsap.from('.sx-cta-item', {
        y: 10,
        opacity: 0,
        duration: 0.22,
        stagger: 0.04,
        ease: GSAP_EASE.emphasized,
        force3D: true,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 92%',
          once: true,
        },
      });
    },
    { scope: sectionRef }
  );

  const headingTone = isDark ? 'text-[#FFF0DC] font-medium' : 'text-[#790B13] font-medium';
  const secondary = isDark ? 'text-[#FFF0DC]/95 font-normal' : 'text-[#2B090E] font-normal';
  const eyebrowPill = isDark ? 'text-[#FFF0DC] font-medium' : 'text-[#790B13] font-medium';

  return (
    <section
      id="final-cta"
      ref={sectionRef}
      className="relative flex min-h-[76svh] w-full items-center py-24 sm:py-32"
    >
      <div className="relative z-10 mx-auto max-w-3xl px-6">
        <div
          className={`sx-cta-panel sx-open-text-shadow rounded-3xl border px-6 py-8 text-center backdrop-blur-md sm:px-10 sm:py-12 ${
            isDark
              ? 'border-[#FFF0DC]/10 bg-[#0B090A]/68'
              : 'border-[#790B13]/12 bg-[#FFF0DC]/90'
          }`}
        >
          <div className={`sx-cta-item inline-flex items-center gap-2 font-mono text-xs transition-colors duration-300 ${eyebrowPill}`}>
            <span className="h-2 w-2 rounded-full bg-[#790B13]" aria-hidden="true" />
            <span>SentinelX enclave</span>
          </div>
          <h2
            style={{ ...EDITORIAL_SERIF, textWrap: 'balance' }}
            className={`sx-cta-item sx-display-h2 mx-auto mt-4 max-w-[18ch] text-3xl leading-[1.06] tracking-[-0.02em] transition-colors duration-300 sm:text-5xl ${headingTone}`}
          >
            Run your SOC with zero cloud egress
          </h2>
          <p className={`sx-cta-item sx-prose-pretty mx-auto mt-4 max-w-[54ch] text-base leading-relaxed transition-colors duration-300 sm:text-lg ${secondary}`}>
            Monitoring, detection engineering, incident response, and compliance reporting running locally on your own
            workstation or enclave.
          </p>

          <div className="sx-cta-item mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/dashboard')}
              className="sx-pressable-primary inline-flex h-11 items-center gap-2 rounded-[8px] px-6 text-sm font-medium"
            >
              Open SOC console
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={onReturnTop}
              className="sx-glass-button inline-flex h-11 items-center gap-2 rounded-[8px] px-6 text-sm font-medium"
            >
              <ArrowUp className="h-4 w-4" strokeWidth={1.5} />
              Back to top
            </button>
          </div>
        </div>
      </div>
    </section>
  );
});
StorytellingCTA.displayName = 'StorytellingCTA';
