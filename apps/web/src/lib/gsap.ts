/**
 * SentinelX GSAP Motion Engine & Tokens
 *
 * Official GSAP + @gsap/react integration for SentinelX.
 * All animations are scoped, GPU-composited (transform/opacity only),
 * automatically cleaned up on unmount, and respect prefers-reduced-motion.
 */

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

// Register plugins safely once on the client
if (typeof window !== 'undefined') {
  gsap.registerPlugin(useGSAP, ScrollTrigger);
}

export { gsap, ScrollTrigger, useGSAP };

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
