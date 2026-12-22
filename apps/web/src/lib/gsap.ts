/**
 * SentinelX GSAP Motion Engine & Reusable Hooks
 *
 * Official GSAP + @gsap/react integration for SentinelX.
 * All animations are scoped, GPU-composited (transform/opacity only),
 * automatically cleaned up on unmount, and respect prefers-reduced-motion.
 */

import React, { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import { useGSAP } from '@gsap/react';

// Register plugins safely once on the client
if (typeof window !== 'undefined') {
  gsap.registerPlugin(useGSAP, ScrollTrigger, ScrollSmoother);
}

export { gsap, ScrollTrigger, ScrollSmoother, useGSAP };

/**
 * GSAP Duration Tokens (seconds) — synced with src/styles/motion-tokens.css
 */
export const GSAP_DURATION = {
  instant: 0.1,
  fast: 0.15,
  normal: 0.2,
  slow: 0.3,
  page: 0.42,
  scroll: 0.55,
} as const;

/**
 * GSAP Easing Tokens
 */
export const GSAP_EASE = {
  standard: 'power2.out',
  emphasized: 'power3.out',
  enter: 'cubic-bezier(0.23, 1, 0.32, 1)',
  exit: 'power2.in',
  snappy: 'power4.out',
} as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isFinePointerDevice(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

export interface UseMagneticOptions {
  /** Maximum pull distance in pixels (default: 4) */
  strength?: number;
  /** Disable magnetic behavior (e.g. when button is disabled) */
  disabled?: boolean;
}

/**
 * Subtle magnetic button interaction using gsap.quickTo().
 * Active only on desktop fine-pointer devices and when reduced-motion is off.
 */
export function useMagnetic(
  ref: React.RefObject<HTMLElement | null>,
  options: UseMagneticOptions = {}
): void {
  const { strength = 4, disabled = false } = options;

  useEffect(() => {
    const el = ref.current;
    if (!el || disabled || prefersReducedMotion() || !isFinePointerDevice()) {
      return;
    }

    const xTo = gsap.quickTo(el, 'x', {
      duration: GSAP_DURATION.normal,
      ease: GSAP_EASE.emphasized,
    });
    const yTo = gsap.quickTo(el, 'y', {
      duration: GSAP_DURATION.normal,
      ease: GSAP_EASE.emphasized,
    });

    const handleMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width - 0.5;
      const relY = (e.clientY - rect.top) / rect.height - 0.5;
      xTo(relX * strength * 2);
      yTo(relY * strength * 2);
    };

    const handleLeave = () => {
      xTo(0);
      yTo(0);
    };

    el.addEventListener('mousemove', handleMove);
    el.addEventListener('mouseleave', handleLeave);

    return () => {
      el.removeEventListener('mousemove', handleMove);
      el.removeEventListener('mouseleave', handleLeave);
      gsap.set(el, { x: 0, y: 0 });
    };
  }, [ref, strength, disabled]);
}

export interface UsePageEntranceOptions {
  /** Optional child selector for staggered entrance */
  selector?: string;
  /** Vertical start offset in px (default: 10) */
  y?: number;
  /** Stagger interval in seconds (default: 0.045) */
  stagger?: number;
  /** Animation duration in seconds */
  duration?: number;
}

/**
 * Subtle page/section entrance animation with automatic useGSAP cleanup.
 * Uses gsap.from() with clearProps so content is never permanently hidden.
 */
export function usePageEntrance(
  scopeRef: React.RefObject<HTMLElement | null>,
  options: UsePageEntranceOptions = {}
): void {
  const {
    selector,
    y = 10,
    stagger = 0.045,
    duration = GSAP_DURATION.page,
  } = options;

  useGSAP(
    () => {
      const scope = scopeRef.current;
      if (!scope || prefersReducedMotion()) return;

      const targets = selector ? scope.querySelectorAll(selector) : [scope];
      if (!targets.length) return;

      gsap.from(targets, {
        y,
        opacity: 0,
        duration,
        stagger,
        ease: GSAP_EASE.emphasized,
        clearProps: 'transform,opacity',
      });
    },
    { scope: scopeRef }
  );
}

/**
 * Selective ScrollTrigger reveal with automatic cleanup on unmount.
 */
export function useScrollReveal(
  scopeRef: React.RefObject<HTMLElement | null>,
  selector: string,
  options: { y?: number; duration?: number; stagger?: number } = {}
): void {
  const { y = 14, duration = GSAP_DURATION.scroll, stagger = 0.06 } = options;

  useGSAP(
    () => {
      const scope = scopeRef.current;
      if (!scope || prefersReducedMotion()) return;

      const targets = scope.querySelectorAll(selector);
      if (!targets.length) return;

      gsap.from(targets, {
        y,
        opacity: 0,
        duration,
        stagger,
        ease: GSAP_EASE.emphasized,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: scope,
          start: 'top 85%',
          once: true,
        },
      });
    },
    { scope: scopeRef }
  );
}
