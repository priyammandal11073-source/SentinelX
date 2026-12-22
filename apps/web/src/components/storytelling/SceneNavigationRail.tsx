import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { STORYTELLING_SCENES } from './data/sceneConfig';

interface SceneNavigationRailProps {
  activeSceneId: string;
  isDark: boolean;
  onSelectScene: (id: string) => void;
}

/**
 * Floating Vernier Telemetry Index — frameless right-edge chapter scrubber.
 * Replaces the bulky opaque pill with a precision right-aligned vernier ruler
 * that expands with magnetic neighbor wave physics on hover/focus and auto-collapses
 * chapter labels 1.5s after scroll idle.
 *
 * Strictly adheres to the 6-color brand palette:
 * #790B13, #FFF0DC, #0B090A, #171416, #2B090E, #4A111A.
 */
export const SceneNavigationRail: React.FC<SceneNavigationRailProps> = ({
  activeSceneId,
  isDark,
  onSelectScene,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [isScrolling, setIsScrolling] = useState(false);
  const idleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolling(true);
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }
      idleTimerRef.current = window.setTimeout(() => {
        setIsScrolling(false);
        idleTimerRef.current = null;
      }, 1500);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
    };
  }, []);

  const activeIndex = Math.max(
    0,
    STORYTELLING_SCENES.findIndex((s) => s.id === activeSceneId)
  );
  const totalScenes = STORYTELLING_SCENES.length;
  const activeScene = STORYTELLING_SCENES[activeIndex] ?? STORYTELLING_SCENES[0];
  const progressPct = totalScenes > 1 ? (activeIndex / (totalScenes - 1)) * 100 : 0;

  // Focal index drives the subtle vernier neighbor-wave magnification
  const focalIndex = hoveredIndex !== null ? hoveredIndex : activeIndex;

  return (
    <nav
      aria-label="SOC Module Scene Navigation"
      className="group/rail fixed right-4 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-end xl:flex select-none"
      onMouseLeave={() => setHoveredIndex(null)}
    >
      {/* Compact Precision Counter Chip (e.g. • 01/14) */}
      <div
        className="mb-3 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 backdrop-blur-md transition-[background-color,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]"
        style={{
          backgroundColor: isDark
            ? 'rgba(11, 9, 10, 0.82)'
            : 'rgba(255, 240, 220, 0.92)',
          border: isDark
            ? '1px solid rgba(255, 240, 220, 0.16)'
            : '1px solid rgba(121, 11, 19, 0.22)',
          boxShadow: isDark
            ? '0 8px 20px -8px rgba(11, 9, 10, 0.78), inset 0 1px 0 rgba(255, 240, 220, 0.08)'
            : '0 8px 20px -8px rgba(43, 9, 14, 0.16), inset 0 1px 0 rgba(255, 240, 220, 0.96)',
        }}
      >
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-[#790B13]"
        />
        <span
          className="font-mono text-[10.5px] font-semibold tabular-nums leading-none tracking-tight"
          style={{ color: isDark ? '#FFF0DC' : '#790B13' }}
        >
          {activeScene.number}
        </span>
        <span
          className="font-mono text-[9.5px] font-medium tabular-nums leading-none"
          style={{
            color: isDark
              ? 'rgba(255, 240, 220, 0.48)'
              : 'rgba(74, 17, 26, 0.58)',
          }}
        >
          /{String(totalScenes).padStart(2, '0')}
        </span>
      </div>

      {/* Open Frameless Vernier Scale (subtle frosted sheath reveals only on hover/focus) */}
      <div className="relative flex flex-col items-end py-2 pr-1.5 pl-2.5">
        {/* Whisper-thin hover/focus frosted glass sheath — invisible at rest so skyline stays unobstructed */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 backdrop-blur-md transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover/rail:opacity-100 group-focus-within/rail:opacity-100"
          style={{
            backgroundColor: isDark
              ? 'rgba(11, 9, 10, 0.72)'
              : 'rgba(255, 240, 220, 0.86)',
            border: isDark
              ? '1px solid rgba(255, 240, 220, 0.12)'
              : '1px solid rgba(121, 11, 19, 0.16)',
            boxShadow: isDark
              ? '0 14px 32px -10px rgba(11, 9, 10, 0.80)'
              : '0 14px 32px -10px rgba(43, 9, 14, 0.16)',
          }}
        />

        {/* Ultra-fine 1.5px Right-Edge Telemetry Spine */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[5px] top-3.5 bottom-3.5 w-[1.5px] rounded-full"
          style={{
            backgroundColor: isDark
              ? 'rgba(255, 240, 220, 0.18)'
              : 'rgba(43, 9, 14, 0.22)',
          }}
        />

        {/* Animated Progress Fill along the Right-Edge Spine */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[5px] top-3.5 bottom-3.5 w-[1.5px] overflow-hidden rounded-full"
        >
          <div
            className="w-full rounded-full transition-[height] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]"
            style={{
              height: `${progressPct}%`,
              backgroundColor: isDark ? '#FFF0DC' : '#790B13',
            }}
          />
        </div>

        {/* 14 Right-Aligned Vernier Ruler Ticks */}
        {STORYTELLING_SCENES.map((scene, index) => {
          const active = scene.id === activeSceneId;
          const visited = index < activeIndex;
          const isHovered = hoveredIndex === index;
          const distance = Math.abs(index - focalIndex);
          const isNeighbor = distance === 1;
          const anotherHovered = hoveredIndex !== null && hoveredIndex !== index;
          const showLabel = isHovered || (active && isScrolling && !anotherHovered);

          // Vernier ruler width cascade: active/hovered -> neighbor -> visited -> resting
          const tickWidth = active || isHovered
            ? 22
            : isNeighbor
              ? 13
              : visited
                ? 10
                : 7;

          const tickHeight = active || isHovered ? 2.5 : 1.5;

          const tickColor = active
            ? isDark
              ? '#FFF0DC'
              : '#790B13'
            : isHovered
              ? isDark
                ? '#FFF0DC'
                : '#790B13'
              : visited
                ? isDark
                  ? 'rgba(255, 240, 220, 0.68)'
                  : 'rgba(121, 11, 19, 0.66)'
                : isDark
                  ? 'rgba(255, 240, 220, 0.36)'
                  : 'rgba(43, 9, 14, 0.44)';

          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => onSelectScene(scene.id)}
              onMouseEnter={() => setHoveredIndex(index)}
              onFocus={() => setHoveredIndex(index)}
              onBlur={() => setHoveredIndex(null)}
              aria-label={`Jump to scene ${scene.number}: ${scene.title}`}
              aria-current={active ? 'location' : undefined}
              className="group relative flex h-[20px] w-8 items-center justify-end pr-0.5 cursor-pointer transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.95] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#790B13] rounded-md"
            >
              {/* Floating Editorial Chapter Tag (auto-collapses 1.5s after scroll idle) */}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute right-10 flex items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-1 backdrop-blur-md transition-[transform,opacity] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                  showLabel
                    ? 'translate-x-0 opacity-100'
                    : 'translate-x-1.5 opacity-0'
                }`}
                style={{
                  backgroundColor: isDark
                    ? 'rgba(11, 9, 10, 0.92)'
                    : 'rgba(255, 240, 220, 0.96)',
                  border: active
                    ? isDark
                      ? '1px solid rgba(121, 11, 19, 0.72)'
                      : '1px solid rgba(121, 11, 19, 0.34)'
                    : isDark
                      ? '1px solid rgba(255, 240, 220, 0.16)'
                      : '1px solid rgba(74, 17, 26, 0.20)',
                  boxShadow: isDark
                    ? '0 10px 24px -8px rgba(11, 9, 10, 0.85), inset 0 1px 0 rgba(255, 240, 220, 0.08)'
                    : '0 10px 24px -8px rgba(43, 9, 14, 0.20), inset 0 1px 0 rgba(255, 240, 220, 0.98)',
                }}
              >
                <span
                  className="inline-flex h-4 min-w-[20px] items-center justify-center rounded px-1 font-mono text-[9.5px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: active
                      ? '#790B13'
                      : isDark
                        ? 'rgba(255, 240, 220, 0.10)'
                        : 'rgba(121, 11, 19, 0.10)',
                    color: active
                      ? '#FFF0DC'
                      : isDark
                        ? '#FFF0DC'
                        : '#790B13',
                  }}
                >
                  {scene.number}
                </span>
                <span
                  className="font-sans text-[11.5px] font-medium tracking-[-0.01em]"
                  style={{ color: isDark ? '#FFF0DC' : '#2B090E' }}
                >
                  {scene.shortTitle}
                </span>
              </span>

              {/* Active Vernier Jewel Pip (spring-animated along the active tick tip) */}
              {active && (
                <motion.span
                  layoutId="sx-rail-active-pip"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  aria-hidden="true"
                  className="pointer-events-none mr-1.5 h-1.5 w-1.5 rounded-full bg-[#790B13] shrink-0"
                  style={{
                    boxShadow: isDark
                      ? '0 0 0 2px rgba(255, 240, 220, 0.22)'
                      : '0 0 0 2px rgba(255, 240, 220, 0.90)',
                  }}
                />
              )}

              {/* Precision Right-Aligned Vernier Tick Mark */}
              <span
                className="relative z-10 block rounded-full transition-[width,height,background-color] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)]"
                style={{
                  width: `${tickWidth}px`,
                  height: `${tickHeight}px`,
                  backgroundColor: tickColor,
                  boxShadow: isDark
                    ? '0 1px 4px rgba(11, 9, 10, 0.85)'
                    : '0 1px 3px rgba(255, 240, 220, 0.95)',
                }}
              />
            </button>
          );
        })}
      </div>
    </nav>
  );
};
