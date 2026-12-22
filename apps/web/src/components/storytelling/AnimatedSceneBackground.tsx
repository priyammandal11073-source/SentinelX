import React, { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../lib/gsap';

export interface AnimatedSceneBackgroundProps {
  /** Path to the looping 2D illustrated MP4 clip (e.g. /scenes/scene-01-hero.mp4) */
  videoSrc: string;
  /** Path to the crisp WebP poster frame (e.g. /scenes/scene-01-hero.webp) */
  posterSrc: string;
  /** Accessible description of the illustrated scene */
  alt: string;
  /** Active SentinelX theme polarity */
  isDark: boolean;
  /** Eager-load & preload immediately (true for Hero; false for below-the-fold sections) */
  priority?: boolean;
  /** Scrim orientation matching the section content layout */
  align?: 'hero' | 'overview' | 'left' | 'right';
  /** Responsive object-position utility class for focal framing */
  objectPosition?: string;
  /** Optional ref for outer clip-path / wipe stage transitions (GSAP ScrollTrigger) */
  stageRef?: React.RefObject<HTMLDivElement>;
  /** Optional ref for inner camera pan / zoom transform layer (GSAP ScrollTrigger) */
  mediaRef?: React.RefObject<HTMLDivElement>;
}

/**
 * Full-bleed animated 2D illustrated background layer with distinct
 * Dark Mode (nocturnal obsidian contrast) and Light Mode (sunlit editorial
 * alabaster lift) optical grading, seamless multi-stop atmospheric edge
 * dissolution between scenes, and GSAP camera/wipe hooks.
 */
export const AnimatedSceneBackground: React.FC<AnimatedSceneBackgroundProps> = ({
  videoSrc,
  posterSrc,
  alt,
  isDark,
  priority = false,
  align = 'left',
  objectPosition = 'object-center',
  stageRef,
  mediaRef,
}) => {
  const internalRef = useRef<HTMLDivElement>(null);
  const containerRef = stageRef ?? internalRef;
  const videoRef = useRef<HTMLVideoElement>(null);

  const [shouldLoadVideo, setShouldLoadVideo] = useState<boolean>(priority);
  const [isInViewport, setIsInViewport] = useState<boolean>(priority);
  const [videoReady, setVideoReady] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => prefersReducedMotion());

  // Listen for live prefers-reduced-motion changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Lazy-load observer (mounts video source ~450px before entering viewport)
  useEffect(() => {
    if (priority || shouldLoadVideo || reducedMotion) return;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldLoadVideo(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoadVideo(true);
          observer.disconnect();
        }
      },
      { rootMargin: '450px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [priority, shouldLoadVideo, reducedMotion, containerRef]);

  // Viewport playback observer (pauses video when scrolled off-screen)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsInViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsInViewport(entry.isIntersecting);
        }
      },
      { rootMargin: '100px 0px', threshold: 0.01 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [containerRef]);

  // Coordinate play / pause with viewport visibility, reduced motion, and tab visibility
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const syncPlayback = () => {
      if (reducedMotion || !isInViewport || document.hidden) {
        if (!video.paused) {
          video.pause();
        }
      } else if (shouldLoadVideo) {
        const playPromise = video.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {
            // Autoplay blocked by browser policy; poster frame stays visible cleanly
          });
        }
      }
    };

    syncPlayback();
    document.addEventListener('visibilitychange', syncPlayback);
    return () => document.removeEventListener('visibilitychange', syncPlayback);
  }, [isInViewport, reducedMotion, shouldLoadVideo]);

  // Distinct optical grading per theme:
  // Dark Mode: rich nocturnal obsidian contrast.
  // Light Mode: sunlit editorial daylight lift so dusk illustrations read bright, crisp, and airy.
  const mediaFilter = isDark
    ? 'brightness(0.92) contrast(1.06) saturate(1.1)'
    : 'brightness(1.34) contrast(0.84) saturate(0.9) sepia(0.07)';

  // Distinct directional scrims per layout & theme:
  const scrimGradient = (() => {
    if (align === 'hero') {
      return isDark
        ? 'linear-gradient(180deg, rgba(23, 20, 22, 0.26) 0%, rgba(23, 20, 22, 0.10) 36%, rgba(23, 20, 22, 0.56) 74%, rgba(23, 20, 22, 0.96) 96%, #171416 100%)'
        : 'linear-gradient(180deg, rgba(255, 240, 220, 0.52) 0%, rgba(255, 240, 220, 0.34) 32%, rgba(255, 240, 220, 0.82) 66%, rgba(255, 240, 220, 0.96) 90%, #FFF0DC 100%)';
    }
    if (align === 'overview') {
      return isDark
        ? 'radial-gradient(80% 72% at 50% 48%, rgba(23, 20, 22, 0.38) 0%, rgba(23, 20, 22, 0.68) 72%, rgba(23, 20, 22, 0.88) 100%)'
        : 'radial-gradient(85% 75% at 50% 46%, rgba(255, 240, 220, 0.68) 0%, rgba(255, 240, 220, 0.84) 68%, rgba(255, 240, 220, 0.96) 100%)';
    }
    if (align === 'left') {
      return isDark
        ? 'linear-gradient(90deg, rgba(23, 20, 22, 0.78) 0%, rgba(23, 20, 22, 0.52) 38%, rgba(23, 20, 22, 0.18) 68%, rgba(23, 20, 22, 0.08) 100%)'
        : 'linear-gradient(90deg, rgba(255, 240, 220, 0.94) 0%, rgba(255, 240, 220, 0.86) 36%, rgba(255, 240, 220, 0.54) 64%, rgba(255, 240, 220, 0.28) 100%)';
    }
    return isDark
      ? 'linear-gradient(270deg, rgba(23, 20, 22, 0.78) 0%, rgba(23, 20, 22, 0.52) 38%, rgba(23, 20, 22, 0.18) 68%, rgba(23, 20, 22, 0.08) 100%)'
      : 'linear-gradient(270deg, rgba(255, 240, 220, 0.94) 0%, rgba(255, 240, 220, 0.86) 36%, rgba(255, 240, 220, 0.54) 64%, rgba(255, 240, 220, 0.28) 100%)';
  })();

  // Multi-stop atmospheric dissolution: melts top & bottom edges seamlessly into the exact page canvas
  // (#171416 dark / #FFF0DC light) so consecutive illustrated worlds blend with zero hard seams.
  const seamFeather = (() => {
    if (align === 'hero') {
      return isDark
        ? 'linear-gradient(180deg, rgba(23, 20, 22, 0) 76%, rgba(23, 20, 22, 0.65) 90%, #171416 100%)'
        : 'linear-gradient(180deg, rgba(255, 240, 220, 0) 72%, rgba(255, 240, 220, 0.72) 88%, #FFF0DC 100%)';
    }
    return isDark
      ? 'linear-gradient(180deg, #171416 0%, rgba(23, 20, 22, 0.82) 5%, rgba(23, 20, 22, 0.32) 13%, rgba(23, 20, 22, 0) 22%, rgba(23, 20, 22, 0) 78%, rgba(23, 20, 22, 0.36) 87%, rgba(23, 20, 22, 0.84) 95%, #171416 100%)'
      : 'linear-gradient(180deg, #FFF0DC 0%, rgba(255, 240, 220, 0.88) 6%, rgba(255, 240, 220, 0.42) 14%, rgba(255, 240, 220, 0) 24%, rgba(255, 240, 220, 0) 76%, rgba(255, 240, 220, 0.44) 86%, rgba(255, 240, 220, 0.90) 94%, #FFF0DC 100%)';
  })();

  const artworkOpacity = isDark ? 'opacity-95' : 'opacity-78';

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 overflow-hidden select-none will-change-[opacity,clip-path]"
      aria-hidden="true"
    >
      {/* Inner GSAP Camera Layer (scale / xPercent / yPercent) */}
      <div ref={mediaRef} className="absolute inset-0 h-full w-full will-change-transform">
        {/* Crisp 2D Illustrated Poster Frame (instant paint & reduced-motion fallback) */}
        <img
          src={posterSrc}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          style={{ filter: mediaFilter }}
          className={`h-full w-full object-cover ${objectPosition} transition-[opacity,filter] duration-500 ${artworkOpacity}`}
        />

        {/* Seamless Looping 2D Animated Scene Video */}
        {!reducedMotion && shouldLoadVideo && (
          <video
            ref={videoRef}
            src={videoSrc}
            poster={posterSrc}
            autoPlay={priority}
            loop
            muted
            playsInline
            preload={priority ? 'auto' : 'metadata'}
            onCanPlay={() => setVideoReady(true)}
            style={{ filter: mediaFilter }}
            className={`absolute inset-0 h-full w-full object-cover ${objectPosition} transition-[opacity,filter] duration-500 ${
              videoReady ? artworkOpacity : 'opacity-0'
            }`}
          />
        )}
      </div>

      {/* Theme-Specific Directional Contrast Scrim */}
      <div className="absolute inset-0" style={{ background: scrimGradient }} />

      {/* Seamless Top/Bottom Atmospheric Dissolution Feather */}
      <div className="absolute inset-0" style={{ background: seamFeather }} />
    </div>
  );
};
