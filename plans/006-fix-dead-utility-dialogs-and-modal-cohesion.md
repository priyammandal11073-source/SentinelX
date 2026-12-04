# 006 — Replace dead-utility dialogs and unify modal/drawer timings

- **Status**: DONE
- **Commit**: f44edc4
- **Severity**: HIGH
- **Category**: Cohesion, Easing & Dead Utilities
- **Estimated scope**: 5 files (`RolesPermissionsTab.tsx`, `EndpointDetailsModal.tsx`, `ProfilePhotoModal.tsx`, `RuleTestModal.tsx`, `motion.ts`)

## Problem

1. **Dead utility classes leave dialogs and result cards completely un-animated:**
   - `apps/web/src/components/admin/RolesPermissionsTab.tsx:247-248` uses `animate-in fade-in duration-200` on its Delete Custom Role confirmation modal. `tailwindcss-animate` is not installed (`package.json` and `tailwind.config.ts:138` have `plugins: []`), so the modal snaps open with zero backdrop fade or entrance transform.
   - `apps/web/src/components/endpoints/EndpointDetailsModal.tsx:887-888` similarly mounts the Event Payload Inspection modal with dead `animate-in fade-in duration-150`.
   - `apps/web/src/components/detection-rules/RuleTestModal.tsx:220-226` applies an undefined `animate-fadeIn` utility on its test match result panel (`index.css` defines no `fadeIn` keyframes).
2. **Inconsistent modal/drawer exit durations & mismatched modal personality:**
   - `apps/web/src/components/common/ProfilePhotoModal.tsx:63-68` enters/exits with `{ type: 'spring', stiffness: 450, damping: 32 }`, clashing with `MotionModal` (`apps/web/src/components/common/MotionModal.tsx`) crisp `EASING.enter` tweens used across every other dialog in SentinelX.
   - `apps/web/src/lib/motion.ts:168, 198, 225, 246` defines modal and drawer exit durations of `0.12s–0.18s` (below the `200–500ms` modal/drawer range) and `drawerPanelVariants` uses `EASING.enter` + animates `boxShadow` instead of pure `x` transform under `--ease-drawer` (`[0.32, 0.72, 0, 1]`).

```tsx
// apps/web/src/components/admin/RolesPermissionsTab.tsx:246-248 — current
{roleToDelete && (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 animate-in fade-in duration-200">
    <div className="bg-card border border-border w-full max-w-md rounded-xl shadow-2xl p-6 space-y-4">
```

```tsx
// apps/web/src/components/common/ProfilePhotoModal.tsx:63-68 — current
<motion.div
  initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 8 }}
  animate={{ opacity: 1, scale: 1, y: 0 }}
  exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 8 }}
  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
```

## Target

- All dialogs (`RolesPermissionsTab`, `EndpointDetailsModal` payload lightbox, `ProfilePhotoModal`) use the shared `MotionModal` (`modalBackdropVariants` + `modalDialogVariants`), yielding consistent backdrop fade (`200ms`) + centered dialog reveal (`opacity: 0, scale: 0.96, y: 8` -> `1, 1, 0` in `220ms–240ms var(--motion-ease-out)`), with `200ms` exit.
- `RuleTestModal` result panel animates via `<AnimatePresence mode="wait">` (`key={testResult.matched ? 'match' : 'nomatch'}`, `opacity: 0, y: 6` -> `1, 0`, `180ms` `EASING.enter`, opacity-only when `isReduced`).
- `drawerPanelVariants` in `apps/web/src/lib/motion.ts:210-232` animates only `x` (`'100%'` <-> `0%`) at `280ms` enter / `220ms` exit using `EASING.drawer` (`[0.32, 0.72, 0, 1]`), dropping `boxShadow` transition.

## Repo conventions to follow

- Exemplar dialog wrapper: `apps/web/src/components/common/MotionModal.tsx` (wraps `AnimatePresence`, Escape/backdrop dismissal, reduced-motion awareness, and `modalBackdropVariants` / `modalDialogVariants`).

## Steps

1. **Update modal & drawer variants in `apps/web/src/lib/motion.ts` (`155-252`):**
   - Set `modalBackdropVariants`: enter `0.22s EASING.enter`, exit `0.20s EASING.exit` (inside `200–500ms` band).
   - Set `modalDialogVariants`: `initial: { opacity: 0, scale: 0.96, y: 8 }`, `animate` `{ duration: 0.24, ease: EASING.enter }`, `exit` `{ duration: 0.20, ease: EASING.exit }`.
   - Set `drawerPanelVariants`: remove `boxShadow` from `initial`/`animate`/`exit`; use `x: '100%' -> 0`, enter `{ duration: 0.28, ease: EASING.drawer }`, exit `{ duration: 0.22, ease: EASING.drawer }`; `drawerBackdropVariants` enter `0.24s` / exit `0.20s`.
2. **Migrate `RolesPermissionsTab.tsx:246-288` onto `MotionModal`:**
   - Import `MotionModal` from `../common/MotionModal`.
   - Replace `<div className="fixed inset-0 z-50 ... animate-in fade-in duration-200">` with `<MotionModal isOpen={Boolean(roleToDelete)} onClose={() => setRoleToDelete(null)} maxWidth="max-w-md">` preserving card classes, padding, and buttons.
3. **Migrate `EndpointDetailsModal.tsx:886-925` Payload Inspection Lightbox onto `MotionModal`:**
   - Import `MotionModal` from `../common/MotionModal`.
   - Replace `<div className="fixed inset-0 z-50 ... animate-in fade-in duration-150">` with `<MotionModal isOpen={Boolean(selectedEvent)} onClose={() => setSelectedEvent(null)} maxWidth="max-w-2xl">`.
4. **Migrate `ProfilePhotoModal.tsx:56-188` onto `MotionModal`:**
   - Import `MotionModal` from `./MotionModal`.
   - Replace custom portal + `motion.div` spring wrapper (`:63-68`) with `<MotionModal isOpen={isOpen} onClose={onClose} maxWidth="max-w-md">` so it shares the platform dialog physics and reduced-motion behavior.
5. **Animate `RuleTestModal.tsx:219-265` result panel:**
   - Import `AnimatePresence, motion` from `motion/react` and `DURATION, EASING, useReducedMotionPreference` from `../../lib/motion`.
   - Replace `{testResult && <div className="... animate-fadeIn">...</div>}` with `<AnimatePresence mode="wait">{testResult && (<motion.div key={String(testResult.matched) + (testResult.execution_time_ms ?? '')} initial={isReduced ? { opacity: 0 } : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: DURATION.fast, ease: EASING.enter }} className="...">...</motion.div>)}</AnimatePresence>`.

## Boundaries

- Do NOT modify tab indicators or tab bodies inside `EndpointDetailsModal.tsx` (handled in `007` and `010`).
- Preserve all ARIA labels, close buttons, ESC key behavior, and z-index layering.

## Verification

- **Mechanical:** `npx tsc --noEmit` and `npx vite build` pass cleanly in `apps/web`.
- **Feel check:**
  - Open Roles -> Delete Role dialog, Endpoint -> CES Event Payload dialog, Profile Photo dialog, and Detection Rules -> Dry-Run Test Result: verify every modal smoothly fades backdrop (`220ms`) and scales up cleanly (`0.96 -> 1`), and exits at `200ms` without harsh disappearance.
  - Open `RuleDetailsDrawer` or `IocDetailsDrawer` at 10% playback speed in DevTools: confirm the drawer decelerates along `[0.32, 0.72, 0, 1]` smoothly (`280ms` in, `220ms` out) without animating `box-shadow`.
- **Done when:** Grep for `animate-in`, `fade-in`, and `animate-fadeIn` in `apps/web/src` returns 0 matches, and `ProfilePhotoModal` no longer defines a modal spring.
