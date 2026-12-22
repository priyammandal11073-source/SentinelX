import React, { useRef } from 'react';
import { ArrowRight, ArrowUp } from '../icons';
import { BrandLogo } from '../common/BrandLogo';
import { gsap, useGSAP, GSAP_EASE, prefersReducedMotion } from '../../lib/gsap';
import { STORYTELLING_SCENES } from './data/sceneConfig';

interface StorytellingFooterProps {
  isDark: boolean;
  onNavigate: (path: string) => void;
  onScrollTo: (id: string) => void;
}

/**
 * Editorial Security Enclave Colophon Footer — strictly adhering to the 6-color brand palette:
 * #790B13, #FFF0DC, #0B090A, #171416, #2B090E, #4A111A.
 */
export const StorytellingFooter: React.FC<StorytellingFooterProps> = React.memo(({
  isDark,
  onNavigate,
  onScrollTo,
}) => {
  const footerRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (!footerRef.current || prefersReducedMotion()) return;
      gsap.from('.sx-footer-col', {
        y: 8,
        opacity: 0,
        duration: 0.22,
        stagger: 0.04,
        ease: GSAP_EASE.emphasized,
        force3D: true,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: footerRef.current,
          start: 'top 95%',
          once: true,
        },
      });
    },
    { scope: footerRef }
  );

  const surfaceCls = isDark
    ? 'bg-[#0B090A]/97 text-[#FFF0DC]'
    : 'bg-[#FFF0DC]/98 text-[#2B090E]';

  const bodyMuted = isDark ? 'text-[#FFF0DC]/78' : 'text-[#4A111A]/85';
  const colophonMuted = isDark ? 'text-[#FFF0DC]/68' : 'text-[#4A111A]/75';
  const sectionLabel = isDark ? 'text-[#FFF0DC]/90' : 'text-[#790B13]';
  const dividerCls = isDark ? 'border-[#FFF0DC]/10' : 'border-[#4A111A]/12';

  const navItemCls = isDark
    ? 'text-[#FFF0DC]/84 hover:text-[#FFF0DC] hover:bg-[#FFF0DC]/[0.07]'
    : 'text-[#2B090E]/90 hover:text-[#790B13] hover:bg-[#790B13]/[0.07]';

  const moduleIndexCls = isDark
    ? 'text-[#FFF0DC]/48 group-hover:text-[#FFF0DC]'
    : 'text-[#790B13]/80 group-hover:text-[#790B13]';

  const secondaryBtnCls = isDark
    ? 'border-[#FFF0DC]/20 bg-[#171416]/90 text-[#FFF0DC] hover:bg-[#FFF0DC]/12 hover:border-[#FFF0DC]/32'
    : 'border-[#4A111A]/20 bg-[#4A111A]/[0.04] text-[#2B090E] hover:bg-[#790B13]/[0.09] hover:text-[#790B13] hover:border-[#790B13]/30';

  return (
    <footer
      ref={footerRef}
      className={`sx-glass-footer relative overflow-hidden pt-16 pb-10 transition-colors duration-300 ${surfaceCls}`}
    >
      {/* Signature Architectural Top Seam (Crimson-to-Hairline Gradient) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{
          background: isDark
            ? 'linear-gradient(90deg, rgba(121, 11, 19, 0.85) 0%, rgba(74, 17, 26, 0.42) 32%, rgba(255, 240, 220, 0.12) 72%, rgba(255, 240, 220, 0) 100%)'
            : 'linear-gradient(90deg, rgba(121, 11, 19, 0.55) 0%, rgba(74, 17, 26, 0.22) 36%, rgba(74, 17, 26, 0.08) 76%, rgba(74, 17, 26, 0) 100%)',
        }}
      />

      <div className="mx-auto max-w-7xl px-6 lg:pr-16 xl:pr-20">
        {/* Main Editorial Grid */}
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Brand Column + Local-First Posture + Quick Launch */}
          <div className="sx-footer-col flex flex-col items-start lg:col-span-4">
            <button
              type="button"
              onClick={() => onScrollTo('hero')}
              aria-label="SentinelX — Return to top"
              className="sx-pressable rounded-lg py-0.5 text-left"
            >
              <BrandLogo
                variant="horizontal"
                theme={isDark ? 'dark' : 'light'}
                size="md"
                priority={false}
                className="h-8"
              />
            </button>

            <p className={`sx-prose-pretty mt-4 max-w-[32ch] text-sm leading-relaxed ${bodyMuted}`}>
              Local-first Blue Team security operations for monitoring, detection engineering, investigation, and
              autonomous response.
            </p>

            {/* Enclave Posture Pill */}
            <div
              className={`mt-5 inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[10.5px] font-medium tracking-[0.06em] uppercase ${
                isDark
                  ? 'border-[#FFF0DC]/14 bg-[#171416]/90 text-[#FFF0DC]/88'
                  : 'border-[#790B13]/18 bg-[#790B13]/[0.05] text-[#4A111A]'
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#790B13] shrink-0" aria-hidden="true" />
              <span>Local-first · Zero cloud egress</span>
            </div>

            {/* Direct Launch Controls */}
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="sx-pressable-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-medium cursor-pointer"
              >
                <span>Open SOC console</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className={`sx-pressable inline-flex h-9 items-center rounded-lg border px-3.5 text-xs font-medium cursor-pointer ${secondaryBtnCls}`}
              >
                Operator sign in
              </button>
            </div>
          </div>

          {/* Platform Navigation Column */}
          <div className="sx-footer-col lg:col-span-2">
            <div className="flex items-center gap-2">
              <span className="h-[1.5px] w-3 rounded-full bg-[#790B13]" aria-hidden="true" />
              <h3 className={`font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] ${sectionLabel}`}>
                Platform
              </h3>
            </div>
            <ul className="mt-4 space-y-1">
              {[
                { label: 'Overview', action: () => onScrollTo('hero') },
                { label: 'Capabilities', action: () => onScrollTo('platform-intro') },
                { label: 'Architecture', action: () => onScrollTo('scene-log-sources') },
                { label: 'Sign in', action: () => onNavigate('/login') },
                { label: 'SOC console', action: () => onNavigate('/dashboard') },
              ].map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={item.action}
                    className={`sx-pressable -ml-2 inline-flex w-full items-center rounded-lg px-2 py-1.5 text-left text-sm font-medium transition-colors duration-150 cursor-pointer ${navItemCls}`}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Curated 14-Module Architectural Index */}
          <div className="sx-footer-col lg:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-[1.5px] w-3 rounded-full bg-[#790B13]" aria-hidden="true" />
                <h3 className={`font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] ${sectionLabel}`}>
                  SOC Modules
                </h3>
              </div>
              <span className={`font-mono text-[10.5px] tabular-nums ${colophonMuted}`}>
                {String(STORYTELLING_SCENES.length).padStart(2, '0')} environments
              </span>
            </div>

            <ul className="mt-4 grid grid-cols-2 gap-x-2 gap-y-1 sm:grid-cols-3">
              {STORYTELLING_SCENES.map((scene) => (
                <li key={scene.id}>
                  <button
                    type="button"
                    onClick={() => onScrollTo(scene.id)}
                    className={`group sx-pressable -ml-2 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13.5px] font-medium transition-colors duration-150 cursor-pointer ${navItemCls}`}
                  >
                    <span
                      className={`font-mono text-[11px] font-semibold tabular-nums transition-colors duration-150 ${moduleIndexCls}`}
                    >
                      {scene.number}
                    </span>
                    <span className="truncate">{scene.shortTitle}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Colophon Bar */}
        <div
          className={`mt-12 flex flex-col items-start justify-between gap-4 border-t pt-6 text-xs sm:flex-row sm:items-center ${dividerCls}`}
        >
          <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11.5px] ${colophonMuted}`}>
            <span>© {new Date().getFullYear()} SentinelX Security Operations Platform</span>
            <span aria-hidden="true" className="opacity-45">·</span>
            <span>MITRE ATT&amp;CK Mapped</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onScrollTo('hero')}
              className={`sx-pressable inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-[11px] font-medium transition-colors duration-150 cursor-pointer ${secondaryBtnCls}`}
            >
              <ArrowUp className="h-3 w-3" strokeWidth={1.75} />
              <span>Back to top</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
});
StorytellingFooter.displayName = 'StorytellingFooter';
