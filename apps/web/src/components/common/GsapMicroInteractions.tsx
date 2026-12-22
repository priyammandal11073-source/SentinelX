import React, { useEffect } from 'react';
import { gsap, GSAP_EASE } from '../../lib/gsap';
import { useReducedMotionPreference } from '../../lib/motion';

const PRESSABLE_SELECTOR = [
  'button:not([disabled]):not([data-gsap-ignore]):not(.sx-pressable):not(.sx-pressable-primary):not([data-projection-id])',
  '[role="button"]:not([aria-disabled="true"]):not([data-gsap-ignore]):not(.sx-pressable):not([data-projection-id])',
  '[role="tab"]:not([aria-disabled="true"]):not([data-gsap-ignore]):not(.sx-pressable):not([data-projection-id])',
  '[role="menuitem"]:not([aria-disabled="true"]):not([data-gsap-ignore]):not(.sx-pressable):not([data-projection-id])',
  '[role="switch"]:not([aria-disabled="true"]):not([data-gsap-ignore]):not([data-projection-id])',
  'summary:not([data-gsap-ignore]):not([data-projection-id])',
].join(', ');

const INTERACTIVE_CARD_SELECTOR = [
  '.sentinelx-3d-shell .soc-card.cursor-pointer:not([data-gsap-ignore]):not([data-projection-id])',
  '.sentinelx-3d-shell .glass-card.cursor-pointer:not([data-gsap-ignore]):not([data-projection-id])',
  '.sentinelx-3d-shell .sx-card.cursor-pointer:not([data-gsap-ignore]):not([data-projection-id])',
].join(', ');

const MAGNETIC_CTA_SELECTOR = [
  '.sentinelx-3d-shell button.bg-primary:not([disabled]):not([data-gsap-ignore]):not([data-projection-id])',
  '.sentinelx-3d-shell [data-gsap-magnetic]:not([disabled]):not([data-gsap-ignore]):not([data-projection-id])',
].join(', ');

function resolvePressable(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const el = target.closest<HTMLElement>(PRESSABLE_SELECTOR);
  if (!el || el.closest('[data-gsap-ignore]')) return null;
  return el;
}

/**
 * Global GSAP Micro-Interaction Engine (60fps, Compositor-Only, Collision-Free)
 *
 * Driven by gsap.matchMedia() so touch devices never get sticky hover states and
 * reduced-motion users get zero transform motion:
 *  1. Tactile press feedback (scale 0.97 -> 1) on every button/tab/switch/menuitem
 *  2. Subtle elevation lift (y: -2px) on clickable SOC cards
 *  3. Subtle magnetic pull (gsap.quickTo, 3px max) on primary CTAs
 *  4. Trailing arrow micro-nudge (x: +3px) inside buttons on hover
 *  5. Sidebar nav icon micro-pop (scale: 1.1) & TopBar theme/bell micro-motion
 *  6. Clickable table row first-cell micro-nudge (x: +3px) without layout thrash
 */
export const GsapMicroInteractions: React.FC = () => {
  const isReduced = useReducedMotionPreference();

  useEffect(() => {
    if (isReduced) return;

    const mm = gsap.matchMedia();

    // 1. Tactile Press Feedback (Desktop + Touch, Reduced Motion Off)
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      let activeEl: HTMLElement | null = null;

      const onPointerDown = (e: PointerEvent) => {
        const el = resolvePressable(e.target);
        if (!el) return;
        activeEl = el;
        gsap.to(el, {
          scale: 0.97,
          duration: 0.1,
          ease: GSAP_EASE.snappy,
          force3D: true,
          overwrite: 'auto',
        });
      };

      const releaseActive = () => {
        if (!activeEl) return;
        const el = activeEl;
        activeEl = null;
        gsap.to(el, {
          scale: 1,
          duration: 0.16,
          ease: GSAP_EASE.emphasized,
          force3D: true,
          overwrite: 'auto',
          clearProps: 'transform',
        });
      };

      document.addEventListener('pointerdown', onPointerDown, { passive: true });
      document.addEventListener('pointerup', releaseActive, { passive: true });
      document.addEventListener('pointercancel', releaseActive, { passive: true });

      return () => {
        document.removeEventListener('pointerdown', onPointerDown);
        document.removeEventListener('pointerup', releaseActive);
        document.removeEventListener('pointercancel', releaseActive);
        releaseActive();
      };
    });

    // 2. Fine-Pointer Hover & Magnetic Micro-Interactions (Desktop Only, SOC Shell Scoped)
    mm.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
      let hoveredCard: HTMLElement | null = null;
      let hoveredRowCell: HTMLElement | null = null;
      let hoveredArrow: SVGElement | null = null;
      let hoveredNavIcon: SVGElement | null = null;
      let hoveredMagnetic: HTMLElement | null = null;
      let hoveredMagneticRect: DOMRect | null = null;
      let magXTo: gsap.QuickToFunc | null = null;
      let magYTo: gsap.QuickToFunc | null = null;

      const clearMagnetic = () => {
        if (!hoveredMagnetic) return;
        const el = hoveredMagnetic;
        hoveredMagnetic = null;
        hoveredMagneticRect = null;
        magXTo = null;
        magYTo = null;
        gsap.to(el, {
          x: 0,
          y: 0,
          duration: 0.22,
          ease: GSAP_EASE.emphasized,
          overwrite: 'auto',
          clearProps: 'transform',
        });
      };

      const onPointerOver = (e: PointerEvent) => {
        if (!(e.target instanceof Element)) return;
        const related = e.relatedTarget instanceof Node ? e.relatedTarget : null;

        // A. Clickable SOC Card subtle elevation lift
        const card = e.target.closest<HTMLElement>(INTERACTIVE_CARD_SELECTOR);
        if (card !== hoveredCard) {
          if (hoveredCard && (!card || !hoveredCard.contains(card))) {
            gsap.to(hoveredCard, {
              y: 0,
              duration: 0.22,
              ease: GSAP_EASE.standard,
              overwrite: 'auto',
              clearProps: 'transform',
            });
            hoveredCard = null;
          }
          if (card && (!related || !card.contains(related))) {
            hoveredCard = card;
            gsap.to(card, {
              y: -2,
              duration: 0.18,
              ease: GSAP_EASE.emphasized,
              force3D: true,
              overwrite: 'auto',
            });
          }
        }

        // B. Clickable Table Row first-cell subtle slide
        const row = e.target.closest<HTMLTableRowElement>('.sentinelx-3d-shell tbody tr.cursor-pointer');
        const firstCell = row ? (row.cells[0] as HTMLElement | undefined) ?? null : null;
        if (firstCell !== hoveredRowCell) {
          if (hoveredRowCell) {
            gsap.to(hoveredRowCell, {
              x: 0,
              duration: 0.18,
              ease: GSAP_EASE.standard,
              overwrite: 'auto',
              clearProps: 'transform',
            });
            hoveredRowCell = null;
          }
          if (firstCell && (!related || !row?.contains(related))) {
            hoveredRowCell = firstCell;
            gsap.to(firstCell, {
              x: 3,
              duration: 0.16,
              ease: GSAP_EASE.emphasized,
              force3D: true,
              overwrite: 'auto',
            });
          }
        }

        // C. Primary CTA subtle magnetic pull (quickTo with cached bounding rect)
        const magnetic = e.target.closest<HTMLElement>(MAGNETIC_CTA_SELECTOR);
        if (magnetic !== hoveredMagnetic) {
          clearMagnetic();
          if (magnetic && (!related || !magnetic.contains(related))) {
            hoveredMagnetic = magnetic;
            hoveredMagneticRect = magnetic.getBoundingClientRect();
            magXTo = gsap.quickTo(magnetic, 'x', { duration: 0.18, ease: GSAP_EASE.emphasized });
            magYTo = gsap.quickTo(magnetic, 'y', { duration: 0.18, ease: GSAP_EASE.emphasized });
          }
        }

        // D. Button trailing arrow nudge
        const btn = e.target.closest<HTMLElement>('.sentinelx-3d-shell button:not([disabled])');
        const arrow = btn
          ? btn.querySelector<SVGElement>('svg.lucide-arrow-right, svg.lucide-chevron-right, svg.lucide-arrow-up-right')
          : null;
        if (arrow !== hoveredArrow) {
          if (hoveredArrow) {
            gsap.to(hoveredArrow, {
              x: 0,
              duration: 0.18,
              ease: GSAP_EASE.standard,
              overwrite: 'auto',
              clearProps: 'transform',
            });
            hoveredArrow = null;
          }
          if (arrow && btn && (!related || !btn.contains(related))) {
            hoveredArrow = arrow;
            gsap.to(arrow, {
              x: 3,
              duration: 0.16,
              ease: GSAP_EASE.emphasized,
              force3D: true,
              overwrite: 'auto',
            });
          }
        }

        // E. Sidebar nav icon subtle pop
        const navBtn = e.target.closest<HTMLElement>('.sentinelx-3d-shell .glass-sidebar button');
        const navIcon = navBtn ? navBtn.querySelector<SVGElement>('svg') : null;
        if (navIcon !== hoveredNavIcon) {
          if (hoveredNavIcon) {
            gsap.to(hoveredNavIcon, {
              scale: 1,
              duration: 0.16,
              ease: GSAP_EASE.standard,
              overwrite: 'auto',
              clearProps: 'transform',
            });
            hoveredNavIcon = null;
          }
          if (navIcon && navBtn && (!related || !navBtn.contains(related))) {
            hoveredNavIcon = navIcon;
            gsap.to(navIcon, {
              scale: 1.1,
              duration: 0.15,
              ease: GSAP_EASE.emphasized,
              force3D: true,
              overwrite: 'auto',
            });
          }
        }

        // F. TopBar theme toggle icon spin & bell chime wiggle
        const themeBtn = e.target.closest<HTMLElement>('[data-gsap-theme-toggle]');
        if (themeBtn && (!related || !themeBtn.contains(related))) {
          const icon = themeBtn.querySelector<SVGElement>('svg');
          if (icon) {
            gsap.fromTo(
              icon,
              { rotation: 0, scale: 1 },
              {
                rotation: 24,
                scale: 1.08,
                duration: 0.2,
                ease: GSAP_EASE.emphasized,
                yoyo: true,
                repeat: 1,
                overwrite: 'auto',
                clearProps: 'transform',
              }
            );
          }
        }

        const bellBtn = e.target.closest<HTMLElement>('[data-gsap-bell]');
        if (bellBtn && (!related || !bellBtn.contains(related))) {
          const icon = bellBtn.querySelector<SVGElement>('svg');
          if (icon) {
            gsap.fromTo(
              icon,
              { rotation: 0 },
              {
                keyframes: [
                  { rotation: 14, duration: 0.08 },
                  { rotation: -12, duration: 0.08 },
                  { rotation: 7, duration: 0.07 },
                  { rotation: 0, duration: 0.08 },
                ],
                transformOrigin: 'top center',
                ease: GSAP_EASE.standard,
                overwrite: 'auto',
                clearProps: 'transform',
              }
            );
          }
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!hoveredMagnetic || !hoveredMagneticRect || !magXTo || !magYTo) return;
        const rect = hoveredMagneticRect;
        if (rect.width === 0 || rect.height === 0) return;
        const relX = (e.clientX - rect.left) / rect.width - 0.5;
        const relY = (e.clientY - rect.top) / rect.height - 0.5;
        magXTo(relX * 6);
        magYTo(relY * 4);
      };

      const onPointerOut = (e: PointerEvent) => {
        if (e.relatedTarget === null) {
          clearMagnetic();
        }
      };

      document.addEventListener('pointerover', onPointerOver, { passive: true });
      document.addEventListener('pointermove', onPointerMove, { passive: true });
      document.addEventListener('pointerout', onPointerOut, { passive: true });

      return () => {
        document.removeEventListener('pointerover', onPointerOver);
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerout', onPointerOut);
        clearMagnetic();
      };
    });

    return () => mm.revert();
  }, [isReduced]);

  return null;
};
