/**
 * SentinelX Motion Design System
 * 
 * Reusable motion tokens, easing physics, and Framer Motion / Motion for React variants.
 * Grounded in Apple Liquid Glass & Material Design motion principles:
 * - GPU-accelerated transforms and opacity only
 * - Physics-based deceleration for entrances, acceleration for exits
 * - WCAG 2.3.3 compliant prefers-reduced-motion alternatives
 * - Stagger caps to prevent cascade overload in dense SOC tables
 */

import { useState, useEffect } from 'react';
import { Variants, Transition, useReducedMotion } from 'motion/react';

// --- Duration Tokens (seconds) ---
export const DURATION = {
  instant: 0.08,     // 80ms: Micro feedback (button tap, toggle, haptic equivalent)
  fast: 0.18,        // 180ms: Hover states, small movements, dropdown indicators
  standard: 0.25,    // 250ms: Modals, sheets, page sections, cards
  page: 0.35,        // 350ms: Page navigation, complex state transitions
  maxFunctional: 0.50, // 500ms: Maximum allowable functional UI duration
} as const;

// --- Easing Curves (Unslop Craft Curve) ---
export const EASING = {
  enter: [0.22, 1, 0.36, 1] as const,
  exit: [0.22, 1, 0.36, 1] as const,
  standard: [0.22, 1, 0.36, 1] as const,
  snappy: [0.22, 1, 0.36, 1] as const,
} as const;

// CSS Easing strings for inline styles and Tailwind utilities
export const EASING_CSS = {
  enter: 'cubic-bezier(0.22, 1, 0.36, 1)',
  exit: 'cubic-bezier(0.22, 1, 0.36, 1)',
  standard: 'cubic-bezier(0.22, 1, 0.36, 1)',
  snappy: 'cubic-bezier(0.22, 1, 0.36, 1)',
} as const;

// --- Spring Physics Configurations ---
export const SPRINGS = {
  snappy: { type: 'spring', stiffness: 420, damping: 32 } as const,
  gentle: { type: 'spring', stiffness: 300, damping: 28 } as const,
  subtle: { type: 'spring', stiffness: 240, damping: 26 } as const,
} as const;

// --- Standardized Button Micro-Interactions (Emil Kowalski Design Principles) ---
export const BUTTON_MOTION = {
  // Standard action / CTA button: restrained hover scale (1.015), tactile press (0.975), zero vertical jumping
  standard: {
    hover: { scale: 1.015 },
    tap: { scale: 0.975 },
    transition: { type: 'spring', stiffness: 500, damping: 30 } as Transition,
  },
  // Icon-only buttons / compact controls: subtle expansion (1.03), tactile press (0.94)
  icon: {
    hover: { scale: 1.03 },
    tap: { scale: 0.94 },
    transition: { type: 'spring', stiffness: 500, damping: 30 } as Transition,
  },
  // Segmented control tabs: zero hover scale to preserve tab boundary geometry, subtle tap
  tab: {
    hover: undefined,
    tap: { scale: 0.98 },
    transition: { type: 'spring', stiffness: 500, damping: 35 } as Transition,
  },
} as const;

// --- Standard Motion Transitions ---
export const TRANSITIONS = {
  instant: { duration: DURATION.instant, ease: EASING.enter } as Transition,
  fast: { duration: DURATION.fast, ease: EASING.enter } as Transition,
  standard: { duration: DURATION.standard, ease: EASING.enter } as Transition,
  exit: { duration: DURATION.fast, ease: EASING.exit } as Transition,
  page: { duration: DURATION.page, ease: EASING.enter } as Transition,
} as const;

// --- Motion Variants ---

/**
 * Application module page transitions
 * Preserves the application shell while providing smooth content continuity
 */
export const pageVariants: Variants = {
  initial: {
    opacity: 0,
    y: 6,
  },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATION.standard,
      ease: EASING.enter,
    },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: {
      duration: DURATION.fast,
      ease: EASING.exit,
    },
  },
};

/**
 * Modal backdrop overlay
 */
export const modalBackdropVariants: Variants = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: {
      duration: DURATION.fast,
      ease: EASING.enter,
    },
  },
  exit: {
    opacity: 0,
    transition: {
      duration: 0.14,
      ease: EASING.exit,
    },
  },
};

/**
 * Modal dialog container
 * Scales from 0.98 to 1 with small vertical translation
 */
export const modalDialogVariants: Variants = {
  initial: {
    opacity: 0,
    scale: 0.98,
    y: 6,
  },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      duration: DURATION.standard,
      ease: EASING.enter,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.985,
    y: 3,
    transition: {
      duration: 0.12,
      ease: EASING.exit,
    },
  },
};

/**
 * Slide-over inspector drawer container (right side)
 * Uses fluid physical entrance with decelerating curve
 */
export const drawerPanelVariants: Variants = {
  initial: {
    x: '100%',
    boxShadow: 'none',
  },
  animate: {
    x: 0,
    boxShadow: '-12px 0 36px rgba(0, 0, 0, 0.35)',
    transition: {
      duration: DURATION.standard,
      ease: EASING.enter,
    },
  },
  exit: {
    x: '100%',
    boxShadow: 'none',
    transition: {
      duration: DURATION.fast,
      ease: EASING.exit,
    },
  },
};

/**
 * Slide-over drawer backdrop overlay
 */
export const drawerBackdropVariants: Variants = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: {
      duration: DURATION.fast,
      ease: EASING.enter,
    },
  },
  exit: {
    opacity: 0,
    transition: {
      duration: 0.14,
      ease: EASING.exit,
    },
  },
};

/**
 * Command palette spotlight modal
 * Emil Kowalski / Raycast rule: high-frequency keyboard tool, ultra-low latency
 */
export const commandPaletteVariants: Variants = {
  initial: {
    opacity: 0,
    scale: 0.995,
    y: -2,
  },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      duration: 0.08,
      ease: EASING.snappy,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.995,
    y: -2,
    transition: {
      duration: 0.06,
      ease: EASING.exit,
    },
  },
};

/**
 * Popover and dropdown menus
 * Scales from anchor origin with subtle opacity
 */
export const dropdownVariants: Variants = {
  initial: {
    opacity: 0,
    scale: 0.975,
    y: -2,
  },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      duration: DURATION.fast,
      ease: EASING.enter,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.975,
    y: -2,
    transition: {
      duration: 0.12,
      ease: EASING.exit,
    },
  },
};

/**
 * Staggered card containers (e.g. Dashboard metric cards)
 * Caps total stagger to 200ms
 */
export const staggerContainerVariants: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.04,
      delayChildren: 0.02,
    },
  },
};

/**
 * Individual item in a staggered group
 */
export const staggerItemVariants: Variants = {
  initial: {
    opacity: 0,
    y: 8,
  },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATION.standard,
      ease: EASING.enter,
    },
  },
};

/**
 * Table row entrance for newly inserted security events/alerts
 * Small subtle vertical translate without reflow
 */
export const tableRowVariants: Variants = {
  initial: {
    opacity: 0,
    y: 4,
  },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATION.fast,
      ease: EASING.enter,
    },
  },
  exit: {
    opacity: 0,
    transition: {
      duration: DURATION.instant,
    },
  },
};

/**
 * High-priority alert arrival highlight pulse
 */
export const alertHighlightVariants: Variants = {
  initial: {
    borderColor: 'var(--glass-border-highlight)',
    boxShadow: '0 0 20px 2px rgba(239, 68, 68, 0.35)',
  },
  animate: {
    borderColor: 'var(--glass-border)',
    boxShadow: 'var(--glass-shadow-regular)',
    transition: {
      duration: 1.2,
      ease: EASING.exit,
    },
  },
};

let appReducedMotionOverride: boolean | null = null;
const reducedMotionListeners = new Set<() => void>();

export function setAppReducedMotionOverride(forceReduced: boolean | null): void {
  appReducedMotionOverride = forceReduced;
  reducedMotionListeners.forEach((listener) => listener());
}

/**
 * Hook to inspect user's prefers-reduced-motion system preference combined with
 * the in-app Preferences setting (`motionPreference: 'reduced' | 'standard'`).
 * Guarantees zero spatial movement and instant feedback when enabled.
 */
export function useReducedMotionPreference(): boolean {
  const osReduced = useReducedMotion() ?? false;
  const [override, setOverride] = useState<boolean | null>(() => appReducedMotionOverride);

  useEffect(() => {
    const sync = () => setOverride(appReducedMotionOverride);
    reducedMotionListeners.add(sync);
    return () => {
      reducedMotionListeners.delete(sync);
    };
  }, []);

  return override === true || osReduced;
}

/**
 * Adapts variants for reduced motion users:
 * Strips all spatial movement (x, y, scale, rotate) and restricts to pure opacity transitions.
 */
export function getAccessibleVariants(variants: Variants, isReduced: boolean): Variants {
  if (!isReduced) return variants;

  const accessible: Variants = {};
  for (const [key, val] of Object.entries(variants)) {
    if (typeof val === 'object' && val !== null) {
      accessible[key] = {
        ...val,
        x: 0,
        y: 0,
        scale: 1,
        rotate: 0,
        transition: {
          duration: 0.01,
        },
      };
    } else {
      accessible[key] = val;
    }
  }
  return accessible;
}

