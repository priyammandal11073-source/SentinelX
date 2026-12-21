import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useScroll, useSpring } from 'motion/react';
import { useTheme } from '../context/ThemeContext';
import { useReducedMotionPreference } from '../lib/motion';
import { STORY_BEATS, BeatId } from '../components/landing/story/storyboard';
import { StickySceneStage } from '../components/landing/story/StickySceneStage';
import { LandingNavigation } from '../components/landing/story/LandingNavigation';
import { ScrollProgressController } from '../components/landing/story/ScrollProgressController';
import { SceneController } from '../components/landing/story/SceneController';
import { StoryLandingFooter } from '../components/landing/story/StoryLandingFooter';

const DARK_VARS = {
  '--sx-landing-bg': '#171416',
  '--sx-landing-charcoal': '#171416',
  '--sx-landing-charcoal-deep': '#110F10',
  '--sx-landing-burgundy': '#790B13',
  '--sx-landing-burgundy-hover': '#8E121B',
  '--sx-landing-burgundy-dark': '#39090E',
  '--sx-landing-ivory': '#FFF0DC',
  '--sx-landing-ivory-soft': '#E8DCCB',
  '--sx-landing-rose': '#A65D63',
  '--sx-landing-rose-ink': '#D49499',
  '--sx-landing-taupe': '#B8A99A',
  '--sx-landing-surface': 'rgba(255, 240, 220, 0.045)',
  '--sx-landing-surface-hover': 'rgba(255, 240, 220, 0.09)',
  '--sx-landing-glass': 'rgba(23, 20, 22, 0.68)',
  '--sx-landing-glass-subtle': 'rgba(23, 20, 22, 0.50)',
  '--sx-landing-glass-burgundy': 'rgba(57, 9, 14, 0.58)',
  '--sx-landing-glass-frame': 'rgba(20, 17, 18, 0.82)',
  '--sx-landing-glass-nav': 'rgba(23, 20, 22, 0.46)',
  '--sx-landing-glass-nav-scrolled': 'rgba(23, 20, 22, 0.84)',
  '--sx-landing-shadow': '0 26px 64px -20px rgba(0, 0, 0, 0.74), inset 0 1px 0 rgba(255, 240, 220, 0.05)',
  '--sx-landing-shadow-frame': '0 40px 100px -26px rgba(0, 0, 0, 0.88), inset 0 1px 0 rgba(255, 240, 220, 0.07)',
  '--sx-landing-ring': '#FFF0DC',
} as React.CSSProperties;

const LIGHT_VARS = {
  '--sx-landing-bg': '#F7F1E8',
  '--sx-landing-charcoal': '#FFF9F2',
  '--sx-landing-charcoal-deep': '#F1E8DC',
  '--sx-landing-burgundy': '#790B13',
  '--sx-landing-burgundy-hover': '#5E080F',
  '--sx-landing-burgundy-dark': '#EFE2D4',
  '--sx-landing-ivory': '#171416',
  '--sx-landing-ivory-soft': '#382F2E',
  '--sx-landing-rose': '#790B13',
  '--sx-landing-rose-ink': '#790B13',
  '--sx-landing-taupe': '#5E5450',
  '--sx-landing-surface': 'rgba(23, 20, 22, 0.045)',
  '--sx-landing-surface-hover': 'rgba(121, 11, 19, 0.09)',
  '--sx-landing-glass': 'rgba(255, 249, 242, 0.82)',
  '--sx-landing-glass-subtle': 'rgba(255, 249, 242, 0.72)',
  '--sx-landing-glass-burgundy': 'rgba(246, 232, 224, 0.82)',
  '--sx-landing-glass-frame': 'rgba(255, 249, 242, 0.90)',
  '--sx-landing-glass-nav': 'rgba(255, 249, 242, 0.72)',
  '--sx-landing-glass-nav-scrolled': 'rgba(255, 249, 242, 0.92)',
  '--sx-landing-shadow': '0 20px 48px -22px rgba(23, 20, 22, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.7)',
  '--sx-landing-shadow-frame': '0 32px 76px -24px rgba(23, 20, 22, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.8)',
  '--sx-landing-ring': '#790B13',
} as React.CSSProperties;

/**
 * LandingPage — SentinelX Continuous Cinematic Storytelling Experience.
 * Adapts seamlessly between Dark (Midnight Charcoal #171416 + Warm Ivory #FFF0DC)
 * and Light (Soft Ivory #F7F1E8 + Deep Crimson Burgundy #790B13) themes.
 */
export const LandingPage: React.FC = () => {
  const { theme } = useTheme();
  const isReduced = useReducedMotionPreference();
  const storyRef = useRef<HTMLElement>(null);
  const [activeScene, setActiveScene] = useState<BeatId>(STORY_BEATS[0].id);

  const isDark = theme === 'dark';
  const themeVars = isDark ? DARK_VARS : LIGHT_VARS;

  const activeIndex = useMemo(() => {
    const idx = STORY_BEATS.findIndex((b) => b.id === activeScene);
    return idx >= 0 ? idx : 0;
  }, [activeScene]);

  const { scrollYProgress } = useScroll({
    target: storyRef,
    offset: ['start start', 'end end'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    restDelta: 0.0005,
  });

  const stageProgress = isReduced ? scrollYProgress : smoothProgress;

  useEffect(() => {
    document.title = 'SentinelX — Your Guardian in the Digital World';
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = STORY_BEATS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => el !== null
    );
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveScene(visible[0].target.id as BeatId);
        }
      },
      {
        rootMargin: '-25% 0px -35% 0px',
        threshold: [0.15, 0.35, 0.55],
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const handleJumpToScene = useCallback(
    (id: string) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.scrollIntoView({
        behavior: isReduced ? 'auto' : 'smooth',
        block: 'start',
      });
    },
    [isReduced]
  );

  return (
    <div
      data-landing-theme={theme}
      className="relative min-h-screen bg-[var(--sx-landing-bg)] text-[var(--sx-landing-ivory)] antialiased overflow-x-clip transition-colors duration-300 selection:bg-[var(--sx-landing-burgundy)] selection:text-[#FFF0DC]"
      style={themeVars}
    >
      {/* Keyboard Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[70] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[var(--sx-landing-burgundy)] focus:text-[#FFF0DC] focus:text-xs focus:font-medium focus:outline-none focus:ring-2 focus:ring-[var(--sx-landing-ring)]"
      >
        Skip to content
      </a>

      {/* 1. Continuous Pinned Architectural Environment */}
      <StickySceneStage
        progress={stageProgress}
        activeIndex={activeIndex}
        isReduced={isReduced}
      />

      {/* 2. Floating Frosted Glass Navigation (with Dark/Light toggle) */}
      <LandingNavigation activeScene={activeScene} onJumpToScene={handleJumpToScene} />

      {/* 3. Editorial Milestone Progress Rail */}
      <ScrollProgressController
        activeScene={activeScene}
        onJumpToScene={handleJumpToScene}
      />

      {/* 4. Continuous Narrative Journey */}
      <main id="main-content" ref={storyRef} className="relative z-10">
        {STORY_BEATS.map((beat, index) => (
          <SceneController
            key={beat.id}
            scene={beat}
            index={index}
            totalBeats={STORY_BEATS.length}
            isReduced={isReduced}
            onScrollToSection={handleJumpToScene}
          />
        ))}
      </main>

      {/* 5. Closing Footer */}
      <StoryLandingFooter onJumpToScene={handleJumpToScene} />
    </div>
  );
};

export default LandingPage;
