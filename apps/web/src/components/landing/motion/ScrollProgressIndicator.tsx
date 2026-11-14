import React, { useState, useEffect } from 'react';
import { motion, useScroll, useSpring } from 'motion/react';
import { useReducedMotionPreference } from '../../../lib/motion';

interface Chapter {
  id: string;
  label: string;
  targetId: string;
}

const CHAPTERS: Chapter[] = [
  { id: 'ch-overview', label: '01 Overview', targetId: 'overview' },
  { id: 'ch-autonomy', label: '02 Autonomy', targetId: 'autonomy' },
  { id: 'ch-engine', label: '03 Engine', targetId: 'engine' },
  { id: 'ch-capabilities', label: '04 Capabilities', targetId: 'capabilities' },
  { id: 'ch-showcase', label: '05 Console', targetId: 'showcase' },
  { id: 'ch-architecture', label: '06 Pipeline', targetId: 'architecture' },
  { id: 'ch-offline', label: '07 Air-Gap', targetId: 'offline-first' },
  { id: 'ch-deploy', label: '08 Deployment', targetId: 'deploy' },
];

/**
 * ScrollProgressIndicator — Cinematic right-edge timeline HUD
 * Displays active section and overall narrative progress
 */
export const ScrollProgressIndicator: React.FC = () => {
  const isReducedMotion = useReducedMotionPreference();
  const [activeChapter, setActiveChapter] = useState<string>('overview');
  const [hoveredChapter, setHoveredChapter] = useState<string | null>(null);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 30,
    restDelta: 0.001,
  });

  useEffect(() => {
    const handleScroll = () => {
      const scrollPos = window.scrollY + window.innerHeight * 0.4;
      
      for (let i = CHAPTERS.length - 1; i >= 0; i--) {
        const el = document.getElementById(CHAPTERS[i].targetId);
        if (el) {
          const docTop = el.getBoundingClientRect().top + window.scrollY;
          if (scrollPos >= docTop) {
            setActiveChapter(CHAPTERS[i].targetId);
            return;
          }
        }
      }
      setActiveChapter(CHAPTERS[0].targetId);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: isReducedMotion ? 'auto' : 'smooth' });
    }
  };

  return (
    <aside
      aria-label="Story chapters navigation"
      className="fixed right-4 sm:right-6 top-1/2 -translate-y-1/2 z-40 hidden lg:flex flex-col items-end gap-3 select-none pointer-events-auto"
    >
      {/* Vertical Progress Rail */}
      <div className="relative py-2 px-1 flex flex-col items-center gap-3.5 rounded-full bg-surface/70 backdrop-blur-md border border-border/80 shadow-xs">
        {/* Fill bar */}
        <div className="absolute top-2 bottom-2 w-0.5 bg-border/40 rounded-full overflow-hidden">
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
                <motion.div
                  initial={{ opacity: 0, x: 6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 4 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-7 px-2.5 py-1 rounded text-[11px] font-mono tracking-wide whitespace-nowrap bg-surface-elevated/95 border border-border text-foreground shadow-md pointer-events-none"
                >
                  {ch.label}
                </motion.div>
              )}

              {/* Waypoint Dot */}
              <button
                type="button"
                onClick={() => scrollTo(ch.targetId)}
                aria-label={`Scroll to ${ch.label}`}
                className="relative z-10 p-1 group focus:outline-hidden"
              >
                <span
                  className={`block rounded-full transition-all duration-200 ${
                    isActive
                      ? 'w-2 h-4 bg-primary rounded-xs ring-2 ring-primary/20'
                      : 'w-1.5 h-1.5 bg-muted-foreground/40 group-hover:bg-foreground group-hover:scale-125'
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

