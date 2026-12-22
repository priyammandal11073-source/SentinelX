import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { useRouter } from '../../context/RouterContext';
import { ScrollTrigger, useGSAP } from '../../lib/gsap';
import { STORYTELLING_SCENES } from './data/sceneConfig';
import { StorytellingNavbar } from './StorytellingNavbar';
import { ContinuousWorldBackdrop } from './ContinuousWorldBackdrop';
import { StorytellingHero } from './StorytellingHero';
import { PlatformIntroduction } from './PlatformIntroduction';
import { StorytellingScene } from './StorytellingScene';
import { SceneNavigationRail } from './SceneNavigationRail';
import { StorytellingCTA } from './StorytellingCTA';
import { StorytellingFooter } from './StorytellingFooter';

export const StorytellingLandingPage: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { navigate } = useRouter();
  const isDark = theme === 'dark';

  const containerRef = useRef<HTMLDivElement>(null);
  const [activeSceneId, setActiveSceneId] = useState<string>(STORYTELLING_SCENES[0].id);
  const [activeSectionId, setActiveSectionId] = useState<string>('hero');
  const scrollAnimRef = useRef<number>(0);

  useEffect(() => {
    document.title = 'SentinelX — Explore the World of Security Operations';
    return () => {
      if (scrollAnimRef.current) window.cancelAnimationFrame(scrollAnimRef.current);
    };
  }, []);

  // Native compositor scrolling + lightweight ScrollTrigger tracking for both Navbar & Rail
  useGSAP(
    () => {
      const trackedIds = [
        'hero',
        'platform-intro',
        ...STORYTELLING_SCENES.map((s) => s.id),
        'final-cta',
      ];
      const sceneSet = new Set(STORYTELLING_SCENES.map((s) => s.id));

      trackedIds.forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        ScrollTrigger.create({
          trigger: el,
          start: 'top center',
          end: 'bottom center',
          onEnter: () => {
            setActiveSectionId(id);
            if (sceneSet.has(id)) setActiveSceneId(id);
          },
          onEnterBack: () => {
            setActiveSectionId(id);
            if (sceneSet.has(id)) setActiveSceneId(id);
          },
        });
      });

      // Recalculate trigger positions once fonts & initial layout settle
      const refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 180);
      return () => {
        window.clearTimeout(refreshTimer);
      };
    },
    { scope: containerRef }
  );

  // Clamped smooth scroll (<= 500ms) so jumping across 15,000px never crawls through mid-crossfades
  const smoothScrollToY = useCallback((targetY: number) => {
    if (scrollAnimRef.current) {
      window.cancelAnimationFrame(scrollAnimRef.current);
      scrollAnimRef.current = 0;
    }
    const clampedY = Math.max(0, targetY);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      window.scrollTo({ top: clampedY, behavior: 'auto' });
      return;
    }
    const startY = window.scrollY;
    const delta = clampedY - startY;
    if (Math.abs(delta) < 2) return;
    const duration = Math.min(500, Math.max(240, Math.abs(delta) * 0.08));
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      window.scrollTo(0, startY + delta * eased);
      if (t < 1) {
        scrollAnimRef.current = window.requestAnimationFrame(step);
      } else {
        scrollAnimRef.current = 0;
      }
    };
    scrollAnimRef.current = window.requestAnimationFrame(step);
  }, []);

  const scrollToSection = useCallback(
    (id: string) => {
      if (id === 'hero') {
        smoothScrollToY(0);
        return;
      }
      const el = document.getElementById(id);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const targetY = window.scrollY + rect.top - 88;
      smoothScrollToY(targetY);
    },
    [smoothScrollToY]
  );

  const handleExplore = useCallback(() => {
    scrollToSection('platform-intro');
  }, [scrollToSection]);

  const returnToTop = useCallback(() => {
    smoothScrollToY(0);
  }, [smoothScrollToY]);

  const baseThemeCls = isDark
    ? 'bg-[#0B090A] text-[#FFF0DC]'
    : 'bg-[#FFF0DC] text-[#790B13]';

  return (
    <div
      ref={containerRef}
      className={`sx-landing-root relative min-h-screen w-full transition-colors duration-300 ${baseThemeCls}`}
    >
      <a href="#main-content" className="sx-skip-link">
        Skip to main content
      </a>

      {/* Single Full-Viewport WebGL GLSL Borderless 4K World Canvas */}
      <ContinuousWorldBackdrop isDark={isDark} />

      <StorytellingNavbar
        isDark={isDark}
        activeSceneId={activeSectionId}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
        onScrollTo={scrollToSection}
      />

      <SceneNavigationRail
        activeSceneId={activeSceneId}
        isDark={isDark}
        onSelectScene={scrollToSection}
      />

      {/* Native hardware-compositor scroll container */}
      <div className="relative z-10">
        <main id="main-content" tabIndex={-1} className="focus:outline-none">
          <StorytellingHero
            isDark={isDark}
            onNavigate={navigate}
            onExplore={handleExplore}
          />

          <PlatformIntroduction
            isDark={isDark}
            onJumpToModule={scrollToSection}
          />

          {STORYTELLING_SCENES.map((scene) => (
            <StorytellingScene
              key={scene.id}
              scene={scene}
              isDark={isDark}
              onNavigate={navigate}
            />
          ))}

          <StorytellingCTA
            isDark={isDark}
            onNavigate={navigate}
            onReturnTop={returnToTop}
          />
        </main>

        <StorytellingFooter
          isDark={isDark}
          onNavigate={navigate}
          onScrollTo={scrollToSection}
        />
      </div>
    </div>
  );
};
