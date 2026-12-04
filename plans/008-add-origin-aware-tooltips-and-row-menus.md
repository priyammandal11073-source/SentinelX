# 008 — Add warm tooltip state and origin-anchored menus & tooltips

- **Status**: DONE
- **Commit**: f44edc4
- **Severity**: MEDIUM
- **Category**: Physicality, Easing & Missed Opportunities
- **Estimated scope**: 4 files (`Sidebar.tsx`, `LogSourcesPage.tsx`, `VolumeTrendChart.tsx`, `ScrollProgressIndicator.tsx`)

## Problem

1. **Collapsed sidebar tooltip group lacks warm-state instant switching and `transformOrigin` (`apps/web/src/components/layout/Sidebar.tsx:738-769`):**
   Every collapsed rail item hover enters through a fresh `AnimatePresence` slide (`initial={{ opacity: 0, x: -4 }}`, `0.12s`) with no `transformOrigin`, so scrubbing down the collapsed icon bar triggers repeated entrance slides on every item instead of warming up once and switching instantaneously.
2. **Instantaneous pop-in tooltips & row action menus with zero origin:**
   - `apps/web/src/pages/LogSourcesPage.tsx:653-655`: row action menu mounts `{actionMenuOpenId === src.id && (<div className="absolute right-0 top-full ...">)}` directly from nothing, with no `AnimatePresence`, scale/y reveal, or `transformOrigin: 'top right'`.
   - `apps/web/src/components/dashboard/VolumeTrendChart.tsx:96-109`: bar tooltip swaps `hidden group-hover:flex` abruptly instead of transitioning opacity/scale from `transformOrigin: 'bottom center'`.
   - `apps/web/src/components/landing/motion/ScrollProgressIndicator.tsx:106-110`: chapter waypoint label `{isHovered && <div className="absolute right-7 ...">}` pops in without origin (`right center`) or subtle scale/opacity fade.

## Target

- **Collapsed sidebar rail (`Sidebar.tsx`):**
  - Track a lightweight `hasActiveTooltip` state across pointer-in / pointer-out of the nav rail (or ref resetting after a ~`250ms` leave grace window). When switching directly between rail items while the tooltip group is warm, update position/content instantaneously (`transition={{ duration: 0 }}`); only animate the initial entrance (`scale: 0.96 -> 1, x: -4 -> 0, opacity: 0 -> 1`, `duration: 0.14`, `ease: EASING.enter`, `transformOrigin: 'left center'`) and exit (`0.12s`).
- **Row action dropdown (`LogSourcesPage.tsx:653`):**
  - Wrap with `AnimatePresence`, `initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: -4 }}`, `animate={{ opacity: 1, scale: 1, y: 0 }}`, `exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: -4 }}`, `transition={{ duration: DURATION.fast, ease: EASING.enter }}`, `style={{ transformOrigin: 'top right' }}`.
- **Chart bar tooltip (`VolumeTrendChart.tsx:96`):**
  - Replace `hidden group-hover:flex` with always-mounted `flex pointer-events-none opacity-0 scale-95 translate-y-1 origin-bottom transition-[opacity,transform] duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:opacity-100 group-hover:scale-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:scale-100 group-focus-within:translate-y-0` (composited CSS transition that retargets smoothly if the mouse sweeps across adjacent bars!).
- **Scroll indicator label (`ScrollProgressIndicator.tsx:106`):**
  - Render via `AnimatePresence` + `motion.div` with `style={{ transformOrigin: 'right center' }}`, `initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, x: 4 }}`, `animate={{ opacity: 1, scale: 1, x: 0 }}`, `exit={{ opacity: 0 }}`, `transition={{ duration: 0.14, ease: EASING.enter }}`.

## Repo conventions to follow

- Exemplar trigger-anchored dropdown: `apps/web/src/components/glass/NotificationPanel.tsx` (`dropdownVariants` with explicit `transformOrigin: 'top right'`) and `apps/web/src/components/common/AnimatedSelect.tsx:249-262` (dynamic `transformOrigin`).

## Steps

1. **`apps/web/src/components/layout/Sidebar.tsx` (`738-770` + tooltip state handler):**
   - Track whether the collapsed tooltip session is already warm (`wasWarmRef` set true when tooltip becomes non-null and cleared via `setTimeout(..., 260)` when mouse leaves the entire rail).
   - Remove `key="sidebar-collapsed-tooltip"` remounting differences and pass `style={{ top: tooltip.top, transformOrigin: 'left center' }}`.
   - Use `initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, x: -4 }}`, `animate={{ opacity: 1, scale: 1, x: 0 }}`, `exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, x: -4 }}`, and `transition={isReduced || isWarmSwitch ? { duration: 0.08, ease: EASING.enter } : { duration: 0.14, ease: EASING.enter }}` (where vertical `top` tracking updates instantly when scrubbing across items without re-fading!).
2. **`apps/web/src/pages/LogSourcesPage.tsx` (`652-665`):**
   - Wrap `{actionMenuOpenId === src.id && (...)}` inside `<AnimatePresence>` and upgrade the `<div className="absolute right-0 top-full mt-1 ...">` to `<motion.div style={{ transformOrigin: 'top right' }} initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: -4 }} transition={{ duration: DURATION.fast, ease: EASING.enter }} ...>`. Ensure `AnimatePresence, motion` and `DURATION, EASING, useReducedMotionPreference` are imported.
3. **`apps/web/src/components/dashboard/VolumeTrendChart.tsx` (`96-109`):**
   - Change `hidden group-hover:flex` to `flex opacity-0 scale-95 translate-y-1 origin-bottom transition-[opacity,transform] duration-[150ms] ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:opacity-100 group-hover:scale-100 group-hover:translate-y-0` (keep `pointer-events-none`). Guard `@media (hover: hover) and (pointer: fine)` / reduced-motion transform rules via `index.css` (from `001`).
4. **`apps/web/src/components/landing/motion/ScrollProgressIndicator.tsx` (`106-110`):**
   - Import `AnimatePresence, motion` (if not already imported) and `EASING, useReducedMotionPreference` from `../../../lib/motion`.
   - Wrap `{isHovered && ...}` in `<AnimatePresence>` with `<motion.div style={{ transformOrigin: 'right center' }} initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, x: 4 }} animate={{ opacity: 1, scale: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.14, ease: EASING.enter }}>`.

## Boundaries

- Do NOT animate sidebar desktop collapse `width` (removed in `004`).
- Keep `pointer-events-none` on all tooltips so they never trap hover flicker.

## Verification

- **Mechanical:** `npx tsc --noEmit` and `npx vite build` pass cleanly in `apps/web`.
- **Feel check:**
  - Collapse sidebar (`Ctrl+B`), hover one item (see `~140ms` crisp fade+scale from left edge), then sweep cursor down 5 icons: confirm labels follow without re-playing entrance pop on every item.
  - Open row action menu in Log Sources: confirm it unfolds from its `MoreVertical` icon (`top right`), never center.
  - Sweep cursor across bars in Volume Trend Chart: confirm tooltip emerges smoothly upward from `bottom` (`150ms`).
- **Done when:** All 4 surfaces have explicit `transformOrigin` values matching their triggers and warm tooltip switching avoids repeated delays.
