# 003 — Use spring physics for swipeable toasts

- **Status**: DONE
- **Commit**: f44edc4
- **Severity**: CRITICAL
- **Category**: Interruptibility
- **Estimated scope**: 1 file (`apps/web/src/components/toast/ToastContext.tsx`)

## Problem

In `apps/web/src/components/toast/ToastContext.tsx:169-183`, toast notifications support horizontal drag-to-dismiss (`drag="x"`) and vertical list restacking (`layout`), yet drive entrance, drag snap-back, and exit with fixed-duration easing tweens (`0.2s` and `0.16s`). Releasing a toast halfway back to center or flicking it drops the pointer's velocity and creates an abrupt mechanical snap instead of continuous physical momentum. It also ignores `useReducedMotionPreference()` for entrance/exit displacement.

```tsx
// apps/web/src/components/toast/ToastContext.tsx:169-183 — current
<motion.div
  key={t.id}
  layout
  drag="x"
  dragConstraints={{ left: 0, right: 260 }}
  dragElastic={{ left: 0.05, right: 0.6 }}
  onDragEnd={(_e, info) => {
    if (info.offset.x > 60 || info.velocity.x > 250) {
      dismissToast(t.id);
    }
  }}
  initial={{ opacity: 0, y: 12, scale: 0.97 }}
  animate={{ opacity: 1, y: 0, scale: 1 }}
  exit={{ opacity: 0, x: 40, scale: 0.97, transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] } }}
  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
```

## Target

- Drive drag elasticity/snap-back and toast stack repositioning (`layout` / default motion) with an under-damped-free, velocity-preserving spring:
  `{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }`
- Keep exit snappy with `DURATION.fast` (`0.15s`) and `EASING.exit` (`[0.23, 1, 0.32, 1]`), sliding cleanly horizontally on dismissal while stacking siblings spring smoothly via `layout="position"`.
- Respect `useReducedMotionPreference()`: disable `drag`, `y`, `x`, and `scale` displacement when reduced motion is active, preserving `opacity` crossfade (`0 -> 1 -> 0`, `0.15s`).

## Repo conventions to follow

- Import `DURATION`, `EASING`, and `useReducedMotionPreference` from `../../lib/motion`.

## Steps

1. **Edit `apps/web/src/components/toast/ToastContext.tsx`:**
   - Import `DURATION, EASING, useReducedMotionPreference` from `../../lib/motion` (create helper `const isReduced = useReducedMotionPreference();` inside `ToastProvider`).
   - Update `<motion.div>` props at lines `169-183`:
     - Use `layout={isReduced ? false : 'position'}` so sibling toasts slide vertically smoothly without squashing typography width.
     - Use `drag={isReduced ? false : 'x'}` and add `dragSnapToOrigin` (so non-dismissed partial drags spring cleanly back to `x: 0` with release velocity!).
     - Replace `transition` and `exit`:
       ```tsx
       initial={isReduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
       animate={{ opacity: 1, y: 0, scale: 1 }}
       exit={
         isReduced
           ? { opacity: 0, transition: { duration: DURATION.fast, ease: EASING.exit } }
           : { opacity: 0, x: 48, scale: 0.97, transition: { duration: DURATION.fast, ease: EASING.exit } }
       }
       transition={
         isReduced
           ? { duration: DURATION.fast, ease: EASING.enter }
           : { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }
       }
       ```
   - On the toast dismiss `<button>` (`:200-206`), drop `active:scale-[0.95]` inline class so it uses the unified `index.css` `scale: 0.97` cleanly.

## Boundaries

- Only touch `apps/web/src/components/toast/ToastContext.tsx`.
- Do NOT alter toast auto-dismiss timer behavior, toast API signature, or styling colors/borders.

## Verification

- **Mechanical:** `npx tsc --noEmit` and `npx vite build` pass cleanly in `apps/web`.
- **Feel check:**
  - Trigger 3 stacked toasts rapidly, then drag the middle toast halfway right (`~35px`) and release slowly: confirm it springs fluidly back to rest without a jump.
  - Flick a toast briskly right (`> 250` velocity or `> 60px`): confirm it dismisses smoothly while remaining toasts glide into position via spring rather than snapping.
  - Enable `prefers-reduced-motion: reduce`: confirm toasts fade cleanly in place with zero slide/drag bounce.
- **Done when:** Swipe snap-back and stack reflow run on velocity-preserving spring physics and honor reduced motion while keeping opacity fades.
