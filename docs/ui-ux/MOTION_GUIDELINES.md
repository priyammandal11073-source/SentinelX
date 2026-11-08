# SentinelX — Motion & Interaction Design Guidelines

## 1. Motion Philosophy: Purposeful, Restrained & Performant

In a high-intensity Security Operations Center (SOC) environment, motion must never be decorative or theatrical. Analysts process thousands of telemetry records and triage dozens of alerts per shift; sluggish, floaty, or continuous animations induce visual fatigue, cause distraction, and artificially delay incident triage decisions.

SentinelX adopts the motion principles articulated in **Emil Kowalski's Design Skills** (`https://github.com/emilkowalski/skills.git`), adapted specifically for cybersecurity workflows:

1. **Information over Entertainment:** Animations exist solely to communicate state changes (e.g., a critical alert arrived, an incident was escalated, a filter was applied).
2. **GPU-Only Compositor Acceleration:** Strictly animate properties executed on the GPU compositor thread: `transform` (translation, scale) and `opacity`. Never animate layout-triggering properties (`width`, `height`, `top`, `margin`, `padding`) which cause expensive browser reflow cycles.
3. **Snappy, Non-Linear Easing:** Use crisp, high-velocity deceleration curves (`ease-out-expo`) rather than linear or symmetric `ease-in-out` transitions.
4. **Immediate Interruptibility:** If an analyst navigates away or presses a key mid-animation, the transition must abort or reverse instantly without blocking input.
5. **Strict Accessibility Compliance:** Full respect for `@media (prefers-reduced-motion: reduce)` by bypassing all non-essential spatial transitions.

---

## 2. Animation Physics & Easing Tokens

Using **Motion for React** (formerly Framer Motion), SentinelX standardizes on three core motion profiles:

```typescript
// Shared motion tokens in apps/web/src/lib/motion.ts

export const EASING = {
  // Snappy deceleration curve for UI micro-interactions (Emil Kowalski standard)
  easeOutExpo: [0.16, 1, 0.3, 1] as const,
  // Gentle standard curve for exits
  easeInQuad: [0.55, 0.085, 0.68, 0.53] as const,
};

export const SPRINGS = {
  // Crisp spring for sheets, drawers, and modal dialogs
  snappy: {
    type: "spring",
    stiffness: 400,
    damping: 30,
    mass: 0.8,
  },
  // Bounded spring for subtle badge or toggle state transitions
  micro: {
    type: "spring",
    stiffness: 500,
    damping: 25,
  },
};

export const DURATIONS = {
  instant: 0.1,    // 100ms - hover states, button presses
  snappy: 0.15,    // 150ms - dropdowns, popovers, tooltip appearances
  standard: 0.2,  // 200ms - modal sheets, drawer entrances
  exit: 0.12,      // 120ms - element dismissals (exits are always faster)
};
```

---

## 3. Specific Interaction Patterns

### 3.1 Live Alert Arrival (Socket.IO `alert:new`)
- **Trigger:** Detection engine synthesizes an alert and broadcasts via Socket.IO.
- **Animation:**
  - The alert card mounts at the top of the Alert Triage Queue.
  - Motion specification:
    ```tsx
    <motion.div
      initial={{ opacity: 0, y: -12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: DURATIONS.standard, ease: EASING.easeOutExpo }}
      className="border-l-2 border-red-500 bg-surface ..."
    >
      {/* Alert Content */}
    </motion.div>
    ```
  - **Subtle Accent Pulse:** A 1-cycle border opacity glow (duration: 600ms) highlights the newly arrived card, then settles to resting state. No infinite blinking.

### 3.2 Slide-Out Triage Drawer (`<AlertDetailSheet />`)
- **Trigger:** Analyst selects an alert row or presses `Enter`.
- **Direction:** Slides out from the right viewport boundary (`w-[540px]`).
- **Compositor Rule:** Animate `transform: translateX(...)`, never CSS `right` or `width`.
- **Animation:**
  ```tsx
  <motion.div
    initial={{ x: "100%" }}
    animate={{ x: 0 }}
    exit={{ x: "100%" }}
    transition={SPRINGS.snappy}
    className="fixed right-0 top-0 h-full w-[540px] bg-surface border-l border-border ..."
  />
  ```

### 3.3 Modal Dialogs & Command Palette (`<CommandMenu />`)
- **Trigger:** Shortcut `Cmd/Ctrl + K` or modal trigger button.
- **Animation:**
  - Backdrop fades in (`opacity: 0` to `opacity: 1` over 150ms).
  - Dialog scales slightly up into position:
    ```tsx
    <motion.div
      initial={{ opacity: 0, scale: 0.96, y: -8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: -8 }}
      transition={{ duration: DURATIONS.snappy, ease: EASING.easeOutExpo }}
    />
    ```

### 3.4 Button & Micro-Interactions
- **Hover:** Immediate background tint change (`transition-colors duration-100`).
- **Press / Click:** Subtle tactile feedback using Motion:
  ```tsx
  <motion.button
    whileTap={{ scale: 0.98 }}
    transition={{ duration: 0.05 }}
    className="..."
  >
    Escalate to Incident
  </motion.button>
  ```

### 3.5 Status Badge Transitions
- **Trigger:** Analyst updates alert triage state (e.g., from `NEW` to `UNDER_INVESTIGATION`).
- **Animation:** Uses Motion's `layout` prop to smoothly animate layout boundaries as badge text width changes, preventing abrupt snapping:
  ```tsx
  <motion.span layout transition={{ duration: 0.15 }} className="badge ...">
    {status}
  </motion.span>
  ```

### 3.6 Skeleton Loaders
- **Design:** Neutral background opacity pulse.
- **Rule:** Never use glaring, high-speed diagonal shimmer gradients that distract analysts. Instead, apply a gentle CSS opacity oscillation:
  ```css
  @keyframes pulse-subtle {
    0%, 100% { opacity: 0.4; }
    50% { opacity: 0.8; }
  }
  .animate-pulse-subtle {
    animation: pulse-subtle 1.8s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  }
  ```

### 3.7 Ingestion Velocity Metric Counter
- **Trigger:** Real-time ingestion counter updates every second (e.g., `14.5 EPS`).
- **Implementation:** Numbers animate vertically using a tabular digit roller (`font-mono tabular-nums`), sliding old digits up and new digits in with smooth opacity transitions.

---

## 4. Reduced-Motion Implementation

All Motion animations strictly respect user system accessibility preferences:

### 4.1 Global Reduced-Motion Hook
```tsx
import { useReducedMotion } from "motion/react";

export function useAccessibleMotion() {
  const shouldReduceMotion = useReducedMotion();

  return {
    shouldReduceMotion,
    // When reduced motion is preferred, transitions complete instantaneously (0s)
    transition: shouldReduceMotion ? { duration: 0 } : { duration: 0.18, ease: [0.16, 1, 0.3, 1] },
    spring: shouldReduceMotion ? { duration: 0 } : { type: "spring", stiffness: 400, damping: 30 },
    fadeOnly: shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 },
  };
}
```

### 4.2 CSS Fallback Rule
```css
@media (prefers-reduced-motion: reduce) {
  *, ::before, ::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

---

## 5. Performance Benchmarks & Constraints

1. **Frame Budget:** All table scrolling, drawer slide-ins, and alert arrival transitions must sustain **60 FPS** (16.6ms frame budget) on standard integrated GPUs.
2. **Virtualization Isolation:** Animations must never execute on off-screen virtualized table rows.
3. **No Layout Shifts (CLS = 0):** Drawers slide in as fixed overlays; modals mount in portals; badges use fixed height dimensions to guarantee zero Cumulative Layout Shift during telemetry updates.

