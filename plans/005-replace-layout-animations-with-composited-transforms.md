# 005 — Replace layout-triggering animations with composited transforms

- **Status**: DONE
- **Commit**: f44edc4
- **Severity**: HIGH
- **Category**: Performance
- **Estimated scope**: 4 files (`VolumeTrendChart.tsx`, `ThreatActivityChart.tsx`, `LandingNavbar.tsx`, `AlertDetailsModal.tsx`)

## Problem

Several components trigger CSS layout (`height`, `padding`, `left`/`top`) during interactive updates or scroll:

1. **`apps/web/src/components/dashboard/VolumeTrendChart.tsx:114-117`:**
   ```tsx
   <motion.div
     initial={{ height: 0 }}
     animate={{ height: `${pct}%` }}
     transition={{ type: 'spring', stiffness: 350, damping: 28, delay: idx * 0.03 }}
   ```
   Animates CSS `height` on every bar across timeframe switches, causing repeated layout passes and exceeding `300ms` settle time. Also fails to check `useReducedMotionPreference()`.

2. **`apps/web/src/components/dashboard/ThreatActivityChart.tsx:230-238`:**
   ```tsx
   <div
     className="absolute z-30 pointer-events-none transition-all duration-150"
     style={{
       left: `${(hoveredPoint.x / chartWidth) * 100}%`,
       top: `${Math.max(10, (hoveredPoint.y / chartHeight) * 100 - 35)}%`,
       transform: 'translateX(-50%)',
     }}
   ```
   Relies on `left`/`top` offsets (and `.transition-all` strips `left`/`top` anyway via `index.css:1306`), snapping abruptly between data points instead of GPU-compositing crosshair movement.

3. **`apps/web/src/components/landing/LandingNavbar.tsx:80, 217-221`:**
   - Top bar uses `transition-[border-color,padding] duration-200 ease-out` (layout `padding` on scroll toggle).
   - Mobile drawer animates `height: 0 -> 'auto'`.

4. **`apps/web/src/components/alerts/AlertDetailsModal.tsx:570-574`:**
   - Evidence accordion animates `initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}`, triggering container layout recalculation on every expand/collapse frame.

## Target

- **`VolumeTrendChart.tsx`:** Keep bar container `style={{ height: `${pct}%` }}` fixed in layout, and animate GPU `scaleY` from `0` to `1` (`style={{ transformOrigin: 'bottom', height: `${pct}%` }}`, `initial={{ scaleY: 0, opacity: 0.4 }} animate={{ scaleY: 1, opacity: 1 }}`, `transition={{ duration: DURATION.standard, ease: EASING.enter, delay: Math.min(idx * 0.025, 0.18) }}`; when `isReduced`, skip `scaleY` and fade `opacity`).
- **`ThreatActivityChart.tsx`:** Position tooltip via `left: 0; top: 0;` and `transform: translate3d(...)` inside the relative wrapper (using measured container width/height or SVG percentage mapping via wrapper with `style={{ left: ..., top: ... }}` transitioned only on `opacity`+`scale`, or container-percent positioning cleanly if pixel coords are unknown — use CSS `transform: translate(calc(-50%), 0)` + transition `opacity 150ms` & `transform 150ms var(--motion-ease-out)` OR pass pixel `transform: translate(...)` using parent wrapper `inset-0` + SVG ratio). Wait — simplest zero-layout, exact-coordinate approach: keep tooltip wrapper `inset-0 pointer-events-none`, compute CSS percentage with container ref or `left: 0; top: 0` inside an element sized to `chartWidth` viewBox aspect ratio — or even cleaner: compute `pctX = (hoveredPoint.x / chartWidth) * 100` and `pctY = Math.max(10, (hoveredPoint.y / chartHeight) * 100 - 35)` on an outer `div className="absolute inset-0 pointer-events-none"` using `style={{ transform: \`translate(${pctX}%, ${pctY}%)\` }}`? Wait: percentage `translate` is relative to the *element's own width*, not the parent! So for an `inset-0` wrapper that spans `100% × 100%` of the chart container, `transform: translate(pctX%, pctY%)` **IS** relative to the `100% × 100%` chart area! Then the inner card uses `transform: translateX(-50%)` to center! Zero `left`/`top` reflows!
- **`LandingNavbar.tsx`:**
  - Lock outer `<header>` vertical padding (`py-2.5`) and animate only `border-color` + `box-shadow` (or subtle inner GPU `scale`), removing `padding` from `transition-[...]`.
  - Mobile drawer (`217-221`): animate via `clipPath: 'inset(0% 0% 100% 0% round 0 0 16px 16px)'` -> `'inset(0% 0% 0% 0% round 0 0 16px 16px)'` + `opacity` (`duration: DURATION.standard, ease: EASING.enter`, fallback `opacity` when `isReduced`) instead of `height: 'auto'`.
- **`AlertDetailsModal.tsx` (`570-574`):**
   - Replace `height: 0 -> 'auto'` accordion animation with a two-part composited grid/clip reveal or CSS Grid row transition (`grid-template-rows: 0fr -> 1fr`, or `clipPath: 'inset(0% 0% 100% 0%)' -> 'inset(0% 0% 0% 0%)'` + `opacity: 0 -> 1` in `180ms EASING.enter`) inside a wrapper without mid-animation layout thrashing. Wait: if neighboring evidence items must move smoothly when opening one accordion, `clipPath` inside a static-height element leaves a blank gap unless height changes or CSS `grid-template-rows: 0fr -> 1fr` is used. Better: use CSS `grid-template-rows` (`grid-rows-[0fr]` -> `grid-rows-[1fr]`, `transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]`) or `clipPath: inset` only where container height is fixed! Specify CSS `grid-template-rows` + inner `overflow-hidden` (`min-h-0`) cleanly for `AlertDetailsModal` accordion + `clipPath` where height shouldn't shift.

## Repo conventions to follow

- `DURATION` & `EASING` tokens (`[0.23, 1, 0.32, 1]`) and `useReducedMotionPreference()` in `apps/web/src/lib/motion.ts`.

## Steps

1. **`apps/web/src/components/dashboard/VolumeTrendChart.tsx`:**
   - Import `DURATION, EASING, useReducedMotionPreference` from `../../lib/motion`.
   - Set `style={{ height: \`${pct}%\`, transformOrigin: 'bottom' }}` on `<motion.div>` (`:114-117`), changing `initial` / `animate` from `height` to `scaleY`:
     ```tsx
     initial={isReduced ? { opacity: 0 } : { scaleY: 0, opacity: 0.4 }}
     animate={{ scaleY: 1, opacity: 1 }}
     transition={
       isReduced
         ? { duration: DURATION.fast, ease: EASING.enter }
         : { duration: DURATION.standard, ease: EASING.enter, delay: Math.min(idx * 0.025, 0.18) }
     }
     ```
2. **`apps/web/src/components/dashboard/ThreatActivityChart.tsx` (`229-239`):**
   - Wrap crosshair tooltip in `<div className="absolute inset-0 pointer-events-none z-30 overflow-visible">` and apply GPU transform:
     ```tsx
     style={{
       transform: `translate3d(${(hoveredPoint.x / chartWidth) * 100}%, ${Math.max(10, (hoveredPoint.y / chartHeight) * 100 - 35)}%, 0)`,
       transition: 'transform 150ms var(--motion-ease-out), opacity 150ms var(--motion-ease-out)',
     }}
     ```
     containing `<div className="inline-block -translate-x-1/2">...</div>` so both pointer X/Y tracking and centering run purely on the compositor without updating `left`/`top`.
3. **`apps/web/src/components/landing/LandingNavbar.tsx` (`80, 217-221`):**
   - Replace `transition-[border-color,padding] duration-200 ease-out` + `py-2.5`/`py-3` toggle with static `py-2.5` and `transition-[border-color,background-color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]`.
   - Change mobile drawer `:217-221` from `height: 0 / 'auto'` to:
     ```tsx
     initial={isReduced ? { opacity: 0 } : { opacity: 0, clipPath: 'inset(0% 0% 100% 0% round 0 0 16px 16px)' }}
     animate={{ opacity: 1, clipPath: 'inset(0% 0% 0% 0% round 0 0 16px 16px)' }}
     exit={isReduced ? { opacity: 0 } : { opacity: 0, clipPath: 'inset(0% 0% 100% 0% round 0 0 16px 16px)' }}
     transition={{ duration: DURATION.standard, ease: EASING.enter }}
     ```
4. **`apps/web/src/components/alerts/AlertDetailsModal.tsx` (`568-595`):**
   - Replace `<AnimatePresence><motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} ...>` with compositor-friendly reveal or CSS Grid row transition: wrap the evidence body in:
     ```tsx
     <div
       className={cn(
         'grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
         isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
       )}
     >
       <div className="overflow-hidden min-h-0">
         <div className="border-t border-glass-border bg-background/40 p-3 space-y-2">
           ...
         </div>
       </div>
     </div>
     ```
     (Remove inner `<AnimatePresence>` around `{isExpanded && ...}` and guard `transition-none` / opacity-only fade via `index.css` reduced-motion rule.)

## Boundaries

- Do NOT modify `VolumeTrendChart` timeframe pill buttons (handled in `009`) or tooltip appearance (handled in `008`).
- Do NOT alter `AlertDetailsModal` tab indicator springs (handled in `007`) or tab panel bodies / copy buttons (handled in `010`).

## Verification

- **Mechanical:** `npx tsc --noEmit` and `npx vite build` pass cleanly in `apps/web`.
- **Feel check:**
  - Switch `24h` / `7d` / `30d` in Dashboard Volume Trend chart while recording DevTools Performance: confirm zero `Layout` / `Recalculate Style` warnings caused by bar scaling, and all bars settle crisply `< 260ms` from bottom up.
  - Scrub pointer across `ThreatActivityChart`: confirm the crosshair tracks smoothly via `transform` without jumping or triggering `top`/`left` layout shifts.
  - Scroll Landing page across `y = 20px` threshold and open/close mobile drawer: confirm navbar padding doesn't jitter page flow and drawer unrolls cleanly via `clip-path`.
- **Done when:** Zero Motion animations target `height` or `left`/`top` in these 4 components.
