import React, { useRef } from 'react';
import { ArrowRight, Lock } from '../icons';
import { gsap, useGSAP, GSAP_EASE, prefersReducedMotion } from '../../lib/gsap';
import type { StorytellingSceneConfig } from './data/sceneConfig';
import { PREVIEW_DATA } from './data/previewData';
import { InteractiveSOCPreview } from './InteractiveSOCPreview';
import { applySceneTransition } from './sceneTransitions';

interface StorytellingSceneProps {
  scene: StorytellingSceneConfig;
  isDark: boolean;
  onNavigate: (path: string) => void;
}

const EDITORIAL_SERIF: React.CSSProperties = {
  fontFamily:
    "'Cormorant Garamond', 'Instrument Serif', 'Playfair Display', Georgia, 'Times New Roman', serif",
};

export const StorytellingScene: React.FC<StorytellingSceneProps> = React.memo(({
  scene,
  isDark,
  onNavigate,
}) => {
  const sectionRef = useRef<HTMLElement>(null);
  const copyPanelRef = useRef<HTMLDivElement>(null);
  const previewColRef = useRef<HTMLDivElement>(null);
  const previewData = PREVIEW_DATA[scene.moduleKey] ?? PREVIEW_DATA.dashboard;

  useGSAP(
    () => {
      if (!sectionRef.current || prefersReducedMotion()) return;

      applySceneTransition(scene.transitionPreset, {
        section: sectionRef.current,
        stage: null,
        media: null,
        copyPanel: copyPanelRef.current,
        previewCol: previewColRef.current,
        seamFlare: null,
      });

      gsap.from('.sx-scene-copy', {
        y: 10,
        opacity: 0,
        duration: 0.22,
        stagger: 0.03,
        ease: GSAP_EASE.emphasized,
        force3D: true,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 94%',
          once: true,
        },
      });

      // Keep preview card surface opaque immediately (no blank/half-loaded flash)
      gsap.from('.sx-scene-preview-inner', {
        y: 12,
        duration: 0.24,
        ease: GSAP_EASE.emphasized,
        force3D: true,
        clearProps: 'transform',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 94%',
          once: true,
        },
      });
    },
    { scope: sectionRef, dependencies: [scene.transitionPreset] }
  );

  const headingTone = isDark ? 'text-[#FFF0DC] font-medium' : 'text-[#790B13] font-medium';
  const secondary = isDark ? 'text-[#FFF0DC]/95 font-normal' : 'text-[#2B090E] font-normal';
  const muted = isDark ? 'text-[#FFF0DC] font-normal' : 'text-[#2B090E] font-normal';
  const envBadge = isDark
    ? 'font-mono text-xs font-medium text-[#FFF0DC]'
    : 'font-mono text-xs font-medium text-[#790B13]';
  const routeBadge = isDark
    ? 'inline-flex items-center rounded-md border border-[#FFF0DC]/16 bg-[#0B090A]/78 px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-[#FFF0DC] backdrop-blur-sm'
    : 'inline-flex items-center rounded-md border border-[#790B13]/20 bg-[#FFF0DC]/90 px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-[#2B090E] backdrop-blur-sm';
  const textOrder = scene.align === 'left' ? 'lg:order-1' : 'lg:order-2';
  const previewOrder = scene.align === 'left' ? 'lg:order-2' : 'lg:order-1';

  return (
    <section
      id={scene.id}
      ref={sectionRef}
      data-scene-id={scene.id}
      data-transition={scene.transitionPreset}
      style={{ contain: 'layout style paint' }}
      className="relative flex min-h-[100svh] w-full items-center py-24"
    >
      {/* Mobile & tablet (<=1024px) readability scrim over background scenes */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 lg:hidden ${
          isDark
            ? 'bg-[#0B090A]/82'
            : 'bg-[#FFF0DC]/86'
        }`}
      />
      <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-10 px-6 lg:grid-cols-12 lg:gap-12 lg:pr-16 xl:pr-20">
        {/* Editorial Narrative Copy */}
        <div
          ref={copyPanelRef}
          className={`sx-open-text-shadow lg:col-span-5 ${textOrder}`}
        >
          <div className="sx-scene-copy flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center rounded-[6px] bg-[#790B13] px-2 py-0.5 font-mono text-xs font-medium tabular-nums text-[#FFF0DC] [text-shadow:none]">
              {scene.number}
            </span>
            <span className={`transition-colors duration-300 ${envBadge}`}>
              {scene.environmentLabel}
            </span>
          </div>

          <h2
            style={EDITORIAL_SERIF}
            className={`sx-scene-copy sx-display-h2 mt-4 text-3xl leading-[1.08] tracking-[-0.02em] transition-colors duration-300 sm:text-4xl lg:text-[2.625rem] ${headingTone}`}
          >
            {scene.title}
          </h2>

          {scene.roleNote && (
            <div className={`sx-scene-copy mt-3 inline-flex items-center gap-1.5 font-mono text-xs ${muted}`}>
              <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
              <span>{scene.roleNote}</span>
            </div>
          )}

          <p className={`sx-scene-copy sx-prose-pretty mt-4 text-sm leading-relaxed transition-colors duration-300 sm:text-base ${secondary}`}>
            {scene.description}
          </p>

          <ul className="sx-scene-copy mt-6 space-y-2.5">
            {scene.capabilities.map((cap) => (
              <li key={cap} className={`flex items-baseline gap-3 text-sm leading-snug transition-colors duration-300 ${secondary}`}>
                <span
                  aria-hidden="true"
                  className="inline-block h-[2px] w-3 shrink-0 translate-y-[-3px] rounded-full bg-[#790B13]"
                />
                <span>{cap}</span>
              </li>
            ))}
          </ul>

          <div className="sx-scene-copy mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate(scene.route)}
              className="sx-pressable-primary inline-flex h-10 items-center gap-2 rounded-[8px] px-5 text-sm font-medium"
            >
              Open {scene.shortTitle}
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <span className={`transition-colors duration-300 ${routeBadge}`}>
              {scene.route}
            </span>
          </div>
        </div>

        {/* Interactive Miniature SOC Preview Column */}
        <div ref={previewColRef} className={`lg:col-span-7 ${previewOrder}`}>
          <div className="sx-scene-preview-inner">
            <InteractiveSOCPreview
              data={previewData}
              title={scene.title}
              route={scene.route}
              isDark={isDark}
              onNavigate={onNavigate}
            />
          </div>
        </div>
      </div>
    </section>
  );
});
StorytellingScene.displayName = 'StorytellingScene';
