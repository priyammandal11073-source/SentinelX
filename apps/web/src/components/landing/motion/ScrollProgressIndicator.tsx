import React, { useState, useEffect } from 'react';
import { motion, useScroll, useSpring } from 'motion/react';
import { useRouter } from '../../../context/RouterContext';
import { useLiquidGlassRef } from '../../glass/LiquidGlassProvider';

interface Chapter {
  id: string;
  label: string;
  targetId: string;
}

const CHAPTERS: Chapter[] = [
  { id: 'ch-arrival', label: '01 Network Arrival', targetId: 'overview' },
  { id: 'ch-threat', label: '02 Threat Investigation', targetId: 'threat-investigation' },
  { id: 'ch-core', label: '03 Detection Core', targetId: 'detection-core' },
  { id: 'ch-capabilities', label: '04 Capabilities Journey', targetId: 'capabilities' },
  { id: 'ch-product', label: '05 Architecture & Reveal', targetId: 'showcase' },
  { id: 'ch-sovereign', label: '06 Sovereign Final Reveal', targetId: 'offline-first' },
];

/**
 * ScrollProgressIndicator — Cinematic right-edge timeline HUD
 * Displays active section and overall narrative progress across the 6 continuous scenes.
 */
export const ScrollProgressIndicator: React.FC = () => {
  const [activeChapter, setActiveChapter] = useState<string>('overview');
  const [hoveredChapter, setHoveredChapter] = useState<string | null>(null);
  const railRef = useLiquidGlassRef<HTMLDivElement>('ios');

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
      const scrollPos = window.scrollY + window.innerHeight * 0.4;

      let nextId = CHAPTERS[0].targetId;
      for (let i = CHAPTERS.length - 1; i >= 0; i--) {
        const el = document.getElementById(CHAPTERS[i].targetId);
        if (el) {
          const docTop = el.getBoundingClientRect().top + window.scrollY;
          if (scrollPos >= docTop) {
            nextId = CHAPTERS[i].targetId;
            break;
          }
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

  const { navigate } = useRouter();

  const scrollTo = (id: string) => {
    navigate(`#${id}`);
  };

  return (
    <aside
      aria-label="Story chapters navigation"
      className="fixed right-4 sm:right-6 top-1/2 -translate-y-1/2 z-40 hidden lg:flex flex-col items-end gap-3 select-none pointer-events-auto"
    >
      {/* Vertical Progress Rail */}
      <div
        ref={railRef}
        data-lg-adaptive="true"
        className="relative py-2 px-1 flex flex-col items-center gap-3.5 rounded-xl glass-regular"
      >
        {/* Fill bar */}
        <div className="absolute top-2 bottom-2 w-0.5 bg-[var(--line)] rounded-md overflow-hidden">
          <motion.div
            style={{ scaleY: smoothProgress, transformOrigin: 'top' }}
            className="w-full h-full bg-primary"
          />
        </div>

        {CHAPTERS.map((ch) => {
          const isActive = activeChapter === ch.targetId;
          const isHovered = hoveredChapter === ch.id;

          return (
            <div
              key={ch.id}
              className="relative flex items-center justify-end"
              onMouseEnter={() => setHoveredChapter(ch.id)}
              onMouseLeave={() => setHoveredChapter(null)}
            >
              {/* Flyout Label on Hover */}
              {isHovered && (
                <div className="absolute right-7 px-2.5 py-1 rounded-md text-[11px] font-mono whitespace-nowrap glass-prominent text-foreground pointer-events-none">
                  {ch.label}
                </div>
              )}

              {/* Waypoint Dot */}
              <button
                type="button"
                onClick={() => scrollTo(ch.targetId)}
                aria-label={`Scroll to ${ch.label}`}
                className="relative z-10 p-1 group focus:outline-hidden"
              >
                <span
                  className={`block rounded-xs transition-colors duration-150 ${isActive
                    ? 'w-2 h-4 bg-primary rounded-xs'
                    : 'w-1.5 h-1.5 bg-muted-foreground/40 group-hover:bg-foreground'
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
