import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  attachLiquidGlassLens,
  isChromiumEngine,
  LiquidGlassHandle,
  LiquidGlassVariant,
  prefersReducedMotionMedia,
} from '../../lib/liquidGlass';
import { useTheme } from '../../context/ThemeContext';

const TINT_STORAGE_KEY = 'sentinelx_lg_tint';
const REF_STORAGE_KEY = 'sentinelx_lg_refraction';
const MAX_ACTIVE_LENSES = 8;

interface LiquidGlassContextType {
  tint: number;
  setTint: (value: number) => void;
  refraction: number;
  setRefraction: (value: number) => void;
  isChromium: boolean;
  activeLensCount: number;
  registerLens: (el: HTMLElement, variant: LiquidGlassVariant) => () => void;
}

const LiquidGlassContext = createContext<LiquidGlassContextType | undefined>(undefined);
type RegisterLensFn = (el: HTMLElement, variant: LiquidGlassVariant) => () => void;
const LiquidGlassRegistryContext = createContext<RegisterLensFn | undefined>(undefined);

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function readStoredNumber(key: string, fallback: number, min: number, max: number): number {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const num = Number(raw);
    return Number.isFinite(num) ? clamp(num, min, max) : fallback;
  } catch {
    return fallback;
  }
}

export const LiquidGlassProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme } = useTheme();
  const isChromium = useMemo(() => isChromiumEngine(), []);

  // Default tint leans slightly higher on non-Chromium browsers where optical rim refraction falls back to blur
  const [tint, setTintState] = useState<number>(() =>
    readStoredNumber(TINT_STORAGE_KEY, isChromium ? 0.65 : 1.25, 0.1, 2.0)
  );
  const [refraction, setRefractionState] = useState<number>(() =>
    readStoredNumber(REF_STORAGE_KEY, 1.0, 0, 2.0)
  );

  const defsRef = useRef<SVGDefsElement | null>(null);
  const handlesRef = useRef<Map<HTMLElement, LiquidGlassHandle>>(new Map());
  const refractionRef = useRef<number>(refraction);
  const [activeLensCount, setActiveLensCount] = useState<number>(0);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--lg-tint', tint.toFixed(2));
    root.style.setProperty('--lg-ref', refraction.toFixed(2));
    root.setAttribute('data-tone', theme);
  }, [tint, refraction, theme]);

  const setTint = useCallback((value: number) => {
    const next = clamp(value, 0.1, 2.0);
    setTintState(next);
    try {
      localStorage.setItem(TINT_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const setRefraction = useCallback((value: number) => {
    const next = clamp(value, 0, 2.0);
    refractionRef.current = next;
    setRefractionState(next);
    try {
      localStorage.setItem(REF_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage write errors
    }
    handlesRef.current.forEach((handle) => handle.update(next));
  }, []);

  const registerLens = useCallback(
    (el: HTMLElement, variant: LiquidGlassVariant) => {
      const inSocShell = Boolean(el.closest('.sentinelx-3d-shell'));
      const isPreview = Boolean(el.closest('[data-lg-preview="true"]'));
      if (!isChromium || !defsRef.current || (inSocShell && !isPreview)) {
        return () => { };
      }
      if (handlesRef.current.has(el)) {
        return () => {
          const existing = handlesRef.current.get(el);
          existing?.destroy();
          handlesRef.current.delete(el);
          setActiveLensCount(handlesRef.current.size);
        };
      }
      // Enforce Apple Liquid Glass SKILL performance ceiling (< 6 simultaneous SVG lenses per view)
      if (handlesRef.current.size >= MAX_ACTIVE_LENSES) {
        return () => { };
      }

      const handle = attachLiquidGlassLens(
        el,
        defsRef.current,
        variant,
        () => refractionRef.current
      );
      handlesRef.current.set(el, handle);
      setActiveLensCount(handlesRef.current.size);

      return () => {
        const active = handlesRef.current.get(el);
        active?.destroy();
        handlesRef.current.delete(el);
        setActiveLensCount(handlesRef.current.size);
      };
    },
    [isChromium]
  );

  // Adaptive backdrop tone probe + virtual tilt specular highlight angle
  useEffect(() => {
    let rafId = 0;
    let tiltRaf = 0;

    const isInSocShell = () => Boolean(document.querySelector('.sentinelx-3d-shell'));

    const updateTones = () => {
      rafId = 0;
      if (isInSocShell()) return;
      const defaultTone = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
      document.querySelectorAll<HTMLElement>('[data-lg-adaptive="true"]').forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const stack = document.elementsFromPoint(cx, cy);
        const carrier = stack
          .filter((node) => !el.contains(node) && !node.closest('.lg-chrome'))
          .map((node) => node.closest<HTMLElement>('[data-tone]'))
          .find(Boolean);
        const nextTone = carrier?.dataset.tone || defaultTone;
        if (el.dataset.tone !== nextTone) {
          el.dataset.tone = nextTone;
        }
      });
    };

    const queue = () => {
      if (!rafId && !isInSocShell()) {
        rafId = window.requestAnimationFrame(updateTones);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (prefersReducedMotionMedia() || tiltRaf) return;
      if (isInSocShell()) return;
      const clientX = e.clientX;
      tiltRaf = window.requestAnimationFrame(() => {
        tiltRaf = 0;
        const nx = (clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
        document.documentElement.style.setProperty('--lg-tilt', `${(nx * 24).toFixed(1)}deg`);
      });
    };

    // Pooled dynamic optical SVG lens for hovered/pressed cards, tiles & pills (non-SOC routes only)
    const SURFACE_SELECTOR =
      '[data-lg-surface="true"], .glass-card, .soc-card, .sx-card, .glass-interactive, .glass-pill, .sx-pill-btn';
    let dynamicEl: HTMLElement | null = null;
    let dynamicCleanup: (() => void) | null = null;

    const releaseDynamic = () => {
      if (dynamicCleanup) {
        dynamicCleanup();
        dynamicCleanup = null;
      }
      dynamicEl = null;
    };

    const onSurfaceEngage = (e: PointerEvent) => {
      if (!isChromium || !defsRef.current) return;
      if (
        e.target instanceof Element &&
        e.target.closest('.sentinelx-3d-shell') &&
        !e.target.closest('[data-lg-preview="true"]')
      ) {
        if (dynamicEl) releaseDynamic();
        return;
      }
      const target = e.target instanceof Element ? e.target.closest<HTMLElement>(SURFACE_SELECTOR) : null;
      if (!target || target.classList.contains('lg') || target.closest('.lg')) {
        if (!target) releaseDynamic();
        return;
      }
      if (target === dynamicEl) return;

      const rect = target.getBoundingClientRect();
      if (rect.width < 32 || rect.height < 24 || rect.height > 640 || rect.width > 1280) {
        releaseDynamic();
        return;
      }

      releaseDynamic();
      if (handlesRef.current.size >= MAX_ACTIVE_LENSES) return;

      const variant: LiquidGlassVariant = Math.min(rect.width, rect.height) > 95 ? 'card' : 'ios';
      dynamicEl = target;
      dynamicCleanup = registerLens(target, variant);
    };

    const onWindowPointerLeave = () => {
      releaseDynamic();
    };

    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerover', onSurfaceEngage, { passive: true });
    document.addEventListener('pointerdown', onSurfaceEngage, { passive: true });
    document.documentElement.addEventListener('pointerleave', onWindowPointerLeave, { passive: true });
    queue();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (tiltRaf) window.cancelAnimationFrame(tiltRaf);
      releaseDynamic();
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerover', onSurfaceEngage);
      document.removeEventListener('pointerdown', onSurfaceEngage);
      document.documentElement.removeEventListener('pointerleave', onWindowPointerLeave);
    };
  }, [theme, isChromium, registerLens]);

  const contextValue = useMemo(
    () => ({
      tint,
      setTint,
      refraction,
      setRefraction,
      isChromium,
      activeLensCount,
      registerLens,
    }),
    [tint, setTint, refraction, setRefraction, isChromium, activeLensCount, registerLens]
  );

  return (
    <LiquidGlassRegistryContext.Provider value={registerLens}>
      <LiquidGlassContext.Provider value={contextValue}>
        <svg
          width="0"
          height="0"
          style={{ position: 'fixed', inset: 0, pointerEvents: 'none' }}
          aria-hidden="true"
          focusable="false"
        >
          <defs ref={defsRef} id="sx-lg-defs" />
        </svg>
        {children}
      </LiquidGlassContext.Provider>
    </LiquidGlassRegistryContext.Provider>
  );
};

export function useLiquidGlass(): LiquidGlassContextType {
  const ctx = useContext(LiquidGlassContext);
  if (!ctx) {
    throw new Error('useLiquidGlass must be used within a LiquidGlassProvider');
  }
  return ctx;
}

/**
 * Returns a stable React callback ref that attaches a Tier-1 Chromium SVG
 * displacement lens (within the 6-lens budget) as soon as the DOM node mounts,
 * and detaches/cleans up its SVG filter deterministically on unmount.
 */
export function useLiquidGlassRef<T extends HTMLElement>(
  variant: LiquidGlassVariant = 'ios',
  enabled: boolean = true
): React.RefCallback<T> {
  const registerLens = useContext(LiquidGlassRegistryContext);
  const cleanupRef = useRef<(() => void) | null>(null);
  const nodeRef = useRef<T | null>(null);

  const attach = useCallback(
    (node: T | null) => {
      nodeRef.current = node;
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
      if (enabled && registerLens && node) {
        cleanupRef.current = registerLens(node, variant);
      }
    },
    [registerLens, variant, enabled]
  );

  useEffect(() => {
    if (!enabled || !registerLens || !nodeRef.current) {
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
      return;
    }
    if (!cleanupRef.current) {
      cleanupRef.current = registerLens(nodeRef.current, variant);
    }
    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
    };
  }, [registerLens, variant, enabled]);

  return attach;
}
