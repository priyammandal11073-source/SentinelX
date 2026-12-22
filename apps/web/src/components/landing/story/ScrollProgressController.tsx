import React from 'react';
import { motion, useScroll, useSpring } from 'motion/react';
import { LANDING_SCENES, SceneId } from './storyboard';
import { useReducedMotionPreference } from '../../../lib/motion';

export interface ScrollProgressControllerProps {
  activeScene: SceneId;
  onJumpToScene: (id: SceneId) => void;
}

/**
 * ScrollProgressController — Editorial chapter progress indicator.
 * Desktop: restrained right-edge vertical rail with crisp hairlines.
 * Mobile: hairline progress bar along the top viewport edge.
 */
export const ScrollProgressController: React.FC<ScrollProgressControllerProps> = ({
  activeScene,
  onJumpToScene,
}) => {
  const isReduced = useReducedMotionPreference();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <>
      {/* Top Hairline Progress Bar */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-[60] h-[2px] bg-[var(--sx-landing-border)] pointer-events-none"
      >
        <motion.div
          className="h-full origin-left bg-[var(--sx-landing-burgundy)]"
          style={{ scaleX: isReduced ? scrollYProgress : smoothProgress }}
        />
      </div>

      {/* Desktop Right-Edge Chapter Rail */}
      <nav
        aria-label="Story chapters"
        className="hidden lg:flex fixed right-3 xl:right-4 2xl:right-6 top-1/2 -translate-y-1/2 z-40 flex-col items-end gap-3"
      >
        <div
          aria-live="polite"
          className="mb-1 text-[11px] font-mono tabular-nums text-[var(--sx-landing-taupe)]"
        >
          {LANDING_SCENES.find((s) => s.id === activeScene)?.index ?? '01'} /{' '}
          {String(LANDING_SCENES.length).padStart(2, '0')}
        </div>
        {LANDING_SCENES.map((scene) => {
          const isActive = scene.id === activeScene;
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => onJumpToScene(scene.id)}
              aria-current={isActive ? 'step' : undefined}
              aria-label={`Jump to Scene ${scene.index}: ${scene.navLabel}`}
              className="group flex items-center gap-3 py-0.5 text-right focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sx-landing-ring)] rounded-sm cursor-pointer"
            >
              <span
                className={`text-[11px] font-mono tabular-nums tracking-[0.02em] transition-[opacity,transform] duration-200 ${
                  isActive
                    ? 'hidden xl:inline text-[var(--sx-landing-ivory)] opacity-100 translate-x-0'
                    : 'text-[var(--sx-landing-ivory-soft)]/80 opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0'
                }`}
              >
                {scene.index} {scene.navLabel}
              </span>
              <span
                className={`block rounded-full transition-[width,background-color] duration-200 ${
                  isActive
                    ? 'h-[2px] w-6 bg-[var(--sx-landing-ivory)]'
                    : 'h-[2px] w-2.5 bg-[var(--sx-landing-border-strong)] group-hover:w-5 group-hover:bg-[var(--sx-landing-rose)]'
                }`}
              />
            </button>
          );
        })}
      </nav>
    </>
  );
};
