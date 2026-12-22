import { gsap, prefersReducedMotion } from '../../lib/gsap';

export type SceneTransitionPreset =
  | 'monitor-dive'
  | 'door-wipe-left'
  | 'war-room-iris'
  | 'corridor-pan'
  | 'diagonal-unmask'
  | 'server-dolly'
  | 'map-aperture'
  | 'terminal-curtain'
  | 'matrix-pan'
  | 'pipeline-wipe-right'
  | 'window-parallax'
  | 'console-pullback'
  | 'viewport-expand'
  | 'horizon-glide';

export interface SceneTransitionTargets {
  section: HTMLElement;
  stage: HTMLElement | null;
  media: HTMLElement | null;
  copyPanel: HTMLElement | null;
  previewCol: HTMLElement | null;
  seamFlare: HTMLElement | null;
}

/**
 * Registers GPU-composited GSAP + ScrollTrigger foreground depth choreography
 * for a storytelling section floating over the single borderless ContinuousWorldBackdrop.
 * Must be called inside a `useGSAP` scope so every tween and ScrollTrigger
 * is automatically reverted on unmount.
 */
export function applySceneTransition(
  preset: SceneTransitionPreset,
  targets: SceneTransitionTargets
): void {
  if (prefersReducedMotion()) return;

  const { section, copyPanel, previewCol } = targets;
  const isCompact = typeof window !== 'undefined' && window.innerWidth < 768;
  if (isCompact) return;

  const scrubConfig = {
    trigger: section,
    start: 'top bottom',
    end: 'bottom top',
    scrub: true,
  };

  // Subtle per-scene directional nuance for foreground columns synced 1:1 with ScrollSmoother
  const lateralOffset = (() => {
    switch (preset) {
      case 'door-wipe-left':
      case 'matrix-pan':
        return -14;
      case 'corridor-pan':
      case 'pipeline-wipe-right':
      case 'horizon-glide':
        return 14;
      default:
        return 0;
    }
  })();

  if (copyPanel) {
    gsap.fromTo(
      copyPanel,
      { y: 24, force3D: true },
      { y: -18, force3D: true, ease: 'none', scrollTrigger: scrubConfig }
    );
  }

  if (previewCol) {
    gsap.fromTo(
      previewCol,
      { y: 42, x: lateralOffset, force3D: true },
      { y: -24, x: -lateralOffset, force3D: true, ease: 'none', scrollTrigger: scrubConfig }
    );
  }
}
