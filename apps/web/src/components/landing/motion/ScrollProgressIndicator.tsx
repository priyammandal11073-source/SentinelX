import React, { useState, useEffect } from 'react';
import { motion, useScroll, useSpring } from 'motion/react';
import { useRouter } from '../../../context/RouterContext';
import { useLiquidGlassRef } from '../../glass/LiquidGlassProvider';
import { ScrollProgressController } from '../3d/ScrollProgressController';

interface Chapter {
  id: string;
  label: string;
  targetAnchor: string;
  range: [number, number];
}

const CHAPTERS: Chapter[] = ScrollProgressController.CHECKPOINTS.map((cp) => ({
  id: cp.id,
  label: cp.label,
  targetAnchor: cp.anchor,
  range: cp.range,
}));

/**
 * ScrollProgressIndicator — Cinematic right-edge timeline HUD synced to the 6 continuous 3D scenes.
 */
export const ScrollProgressIndicator: React.FC = () => {
  const [activeChapter, setActiveChapter] = useState<string>(CHAPTERS[0].id);
  const [hoveredChapter, setHoveredChapter] = useState<string | null>(null);
  const railRef = useLiquidGlassRef<HTMLDivElement>('ios');
  const { navigate } = useRouter();

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 95,
    damping: 26,
    restDelta: 0.0005,
  });

  useEffect(() => {
    let rafId = 0;
    const updateActive = () => {
      rafId = 0;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = Math.max(0, Math.min(1, window.scrollY / maxScroll));

      let nextId = CHAPTERS[0].id;
      for (let i = 0; i < CHAPTERS.length; i++) {
        const [start, end] = CHAPTERS[i].range;
        if (p >= start && p <= end) {
          nextId = CHAPTERS[i].id;
          break;
        }
      }
      setActiveChapter((prev) => (prev === nextId ? prev : nextId));
    };

    const handleScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(updateActive);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    updateActive();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  // Keyboard chapter stepping with ArrowUp/ArrowDown when not focused on form elements
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;

      const idx = CHAPTERS.findIndex((c) => c.id === activeChapter);
      if (idx === -1) return;

      if (e.key === 'ArrowDown' && idx < CHAPTERS.length - 1) {
        e.preventDefault();
        navigate(CHAPTERS[idx + 1].targetAnchor);
      } else if (e.key === 'ArrowUp' && idx > 0) {
        e.preventDefault();
        navigate(CHAPTERS[idx - 1].targetAnchor);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeChapter, navigate]);

  return (
    <aside
      aria-label="Story chapters navigation"
      className="fixed right-4 sm:right-6 top-1/2 -translate-y-1/2 z-40 hidden lg:flex flex-col items-end gap-3 select-none pointer-events-auto"
    >
      <div
        ref={railRef}
        data-lg-adaptive="true"
        className="relative py-2.5 px-1.5 flex flex-col items-center gap-3.5 rounded-xl glass-regular border border-[#4A111A]/10 dark:border-[#FFF0DC]/10 shadow-[0_8px_24px_-6px_rgba(23,20,22,0.14)] dark:shadow-none"
      >
        <div className="absolute top-2.5 bottom-2.5 w-0.5 bg-[var(--line)] rounded-md overflow-hidden">
          <motion.div
            style={{ scaleY: smoothProgress, transformOrigin: 'top' }}
            className="w-full h-full bg-[var(--red)]"
          />
        </div>

        {CHAPTERS.map((ch) => {
          const isActive = activeChapter === ch.id;
          const isHovered = hoveredChapter === ch.id;

          return (
            <div
              key={ch.id}
              className="relative flex items-center justify-end"
              onMouseEnter={() => setHoveredChapter(ch.id)}
              onMouseLeave={() => setHoveredChapter(null)}
            >
              {isHovered && (
                <div className="absolute right-7 px-2.5 py-1 rounded-md text-[11px] font-mono whitespace-nowrap glass-prominent text-foreground pointer-events-none">
                  {ch.label}
                </div>
              )}

              <button
                type="button"
                onClick={() => navigate(ch.targetAnchor)}
                aria-label={`Jump to ${ch.label}`}
                className="relative z-10 p-1 group focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
              >
                <span
                  className={`block rounded-xs transition-all duration-150 ${
                    isActive
                      ? 'w-2 h-4 bg-[var(--red)]'
                      : 'w-1.5 h-1.5 bg-muted-foreground/45 group-hover:bg-foreground'
                  }`}
                />
              </button>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
