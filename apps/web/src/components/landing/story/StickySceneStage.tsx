import React, { useEffect, useState } from 'react';
import { MotionValue } from 'motion/react';
import { STORY_BEATS } from './storyboard';
import { SceneBackground } from './SceneBackground';
import {
  BeatScrollRange,
  buildFallbackBeatRanges,
  computeBeatRanges,
  shouldPreloadBeat,
} from './CinematicCamera';

export interface StickySceneStageProps {
  progress: MotionValue<number>;
  activeIndex: number;
  isReduced: boolean;
}

/**
 * StickySceneStage — Continuous pinned full-bleed photographic environment.
 * Supports an arbitrary number of beats, measures real rendered <section> offsets
 * via ResizeObserver, and lazy-windows high-res image decoding around activeIndex.
 */
export const StickySceneStage: React.FC<StickySceneStageProps> = ({
  progress,
  activeIndex,
  isReduced,
}) => {
  const [ranges, setRanges] = useState<BeatScrollRange[]>(() =>
    buildFallbackBeatRanges(STORY_BEATS.length)
  );

  useEffect(() => {
    const measure = () => {
      const main = document.getElementById('main-content');
      if (!main) return;

      const mainRect = main.getBoundingClientRect();
      const mainTop = mainRect.top + window.scrollY;
      const maxScroll = Math.max(1, main.offsetHeight - window.innerHeight);

      const sectionStarts = STORY_BEATS.map((beat) => {
        const el = document.getElementById(beat.id);
        if (!el) return 0;
        const top = el.getBoundingClientRect().top + window.scrollY - mainTop;
        return Math.max(0, Math.min(1, top / maxScroll));
      });

      setRanges(computeBeatRanges(sectionStarts));
    };

    measure();
    const raf = requestAnimationFrame(measure);
    window.addEventListener('resize', measure);

    let ro: ResizeObserver | null = null;
    const main = document.getElementById('main-content');
    if (main && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(main);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      ro?.disconnect();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 h-[100svh] w-full overflow-hidden bg-[var(--sx-landing-charcoal)] pointer-events-none"
    >
      {STORY_BEATS.map((beat, index) => (
        <SceneBackground
          key={beat.id}
          scene={beat}
          index={index}
          totalScenes={STORY_BEATS.length}
          range={ranges[index]}
          progress={progress}
          isReduced={isReduced}
          isFirst={index === 0}
          eagerLoad={shouldPreloadBeat(index, activeIndex, 1, 2)}
        />
      ))}

      {/* Subtle architectural film grain veil for photographic cohesion */}
      <div
        className="absolute inset-0 z-20 opacity-[0.03] mix-blend-overlay pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,240,220,0.6) 0.5px, transparent 0.5px)',
          backgroundSize: '3px 3px',
        }}
      />
    </div>
  );
};
