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
} from '../../lib/liquidGlass';
import { useTheme } from '../../context/ThemeContext';

const TINT_STORAGE_KEY = 'sentinelx_lg_tint';
const REF_STORAGE_KEY = 'sentinelx_lg_refraction';
const MAX_ACTIVE_LENSES = 6;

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
    readStoredNumber(TINT_STORAGE_KEY, isChromium ? 0.78 : 1.3, 0.1, 2.0)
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
      if (!isChromium || !defsRef.current) {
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

  // Adaptive backdrop tone probe when scrolled over alternating [data-tone] landing bands
  useEffect(() => {
    let rafId = 0;

    const updateTones = () => {
      rafId = 0;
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
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateTones);
      }
    };

    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue, { passive: true });
    queue();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
    };
  }, [theme]);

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
  const ctx = useContext(LiquidGlassContext);
  const cleanupRef = useRef<(() => void) | null>(null);
  const nodeRef = useRef<T | null>(null);

  const attach = useCallback(
    (node: T | null) => {
      nodeRef.current = node;
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
      if (enabled && ctx && node) {
        cleanupRef.current = ctx.registerLens(node, variant);
      }
    },
    [ctx, variant, enabled]
  );

  useEffect(() => {
    if (!enabled || !ctx || !nodeRef.current) {
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
      return;
    }
    if (!cleanupRef.current) {
      cleanupRef.current = ctx.registerLens(nodeRef.current, variant);
    }
    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
    };
  }, [ctx, variant, enabled]);

  return attach;
}
