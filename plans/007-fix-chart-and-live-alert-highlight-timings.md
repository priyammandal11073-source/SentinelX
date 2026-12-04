# 007 — Fix chart duration, interruptible alert highlight, and tab spring drift

- **Status**: DONE
- **Commit**: f44edc4
- **Severity**: HIGH
- **Category**: Easing, Duration & Interruptibility
- **Estimated scope**: 9 files (`SeverityDonutChart.tsx`, `index.css`, `AlertsPage.tsx`, `motion.ts`, `DashboardAmbientBackdrop.tsx`, `AlertDetailsModal.tsx`, `IncidentDetailsModal.tsx`, `EndpointDetailsModal.tsx`, `RuleDetailsDrawer.tsx`, `LandingNavbar.tsx`)

## Problem

1. **Oversized durations & restartable `@keyframes` on live events:**
   - `apps/web/src/components/dashboard/SeverityDonutChart.tsx:93`: animates SVG `strokeDashoffset` over `0.8s` (`800ms`) with un-tokenized `[0.16, 1, 0.3, 1]` and ignores `useReducedMotionPreference()`.
   - `apps/web/src/index.css:1152-1179` + `apps/web/src/pages/AlertsPage.tsx:631`: `.animate-alert-highlight` runs a `1.2s` CSS `@keyframes alert-highlight-brief` on incoming WebSocket alerts, restarting from frame `0` on rapid burst events instead of retargeting smoothly. (`motion.ts:376-384` also defines unused `alertHighlightVariants` animating `borderColor` + `boxShadow` for `1.2s`).
2. **Perpetual decorative loop behind operational cards:**
   - `apps/web/src/components/dashboard/DashboardAmbientBackdrop.tsx:111-127` runs continuous `animate-spin` (`60s`) and `animate-pulse` purely for atmosphere in the live SOC workspace.
3. **Hardcoded divergent `layoutId` springs across tabs:**
   - `motion.ts:45` defines `SPRINGS.tab` (`stiffness: 480, damping: 34, mass: 0.7`), used cleanly by `AnimatedTabs.tsx:94`.
   - Yet 5 sibling components hardcode 3 different spring specs for identical tab/pill indicators: `AlertDetailsModal.tsx:514` & `IncidentDetailsModal.tsx:583` (`450/30`), `EndpointDetailsModal.tsx:311` & `RuleDetailsDrawer.tsx:209` (`500/35`), and `LandingNavbar.tsx:123` (`420/32`).

```tsx
// apps/web/src/components/dashboard/SeverityDonutChart.tsx:91-94 — current
initial={{ strokeDashoffset: circumference }}
animate={{ strokeDashoffset: seg.strokeDashoffset }}
transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
```

```css
/* apps/web/src/index.css:1152-1179 — current */
@keyframes alert-highlight-brief {
  0% { background-color: rgba(248, 81, 73, 0.15); }
  100% { background-color: transparent; }
}
.animate-alert-highlight {
  animation: alert-highlight-brief 1.2s cubic-bezier(0.22, 1, 0.36, 1) both;
}
```

## Target

- **`SeverityDonutChart.tsx`:** `transition={isReduced ? { duration: 0 } : { duration: 0.28, ease: EASING.enter }}` (`< 300ms`), and remove dead `.transition-all` on `<motion.circle>`.
- **Interruptible live-alert highlight:** Remove `@keyframes alert-highlight-brief` (`1.2s`) and `alertHighlightVariants`. Drive row highlight in `AlertsPage.tsx:631` using standard CSS background transition (`transition-colors duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] bg-[rgba(248,81,73,0.14)] ring-1 ring-primary/40` -> smoothly transitions back when `recentNewAlertId` clears, never restarting from zero).
- **`DashboardAmbientBackdrop.tsx`:** Remove `animate-spin` (`:111-112`) and `animate-pulse` (`:127`) so background geometry remains static and calm.
- **Unified `SPRINGS.tab`:** Replace hardcoded `layoutId` spring configs in `AlertDetailsModal.tsx:514`, `IncidentDetailsModal.tsx:583`, `EndpointDetailsModal.tsx:311`, `RuleDetailsDrawer.tsx:209`, and `LandingNavbar.tsx:123` with `SPRINGS.tab` (`disabled` or instant `{ duration: 0 }` when `isReduced` is true).

## Repo conventions to follow

- Exemplar tab indicator: `apps/web/src/components/common/AnimatedTabs.tsx:91-98` (`layoutId={isReduced ? undefined : layoutId}`, `transition={SPRINGS.tab}`).

## Steps

1. **`apps/web/src/components/dashboard/SeverityDonutChart.tsx` (`80-97`):**
   - Import `DURATION, EASING, useReducedMotionPreference` from `../../lib/motion`.
   - Call `const isReduced = useReducedMotionPreference();`.
   - Replace `initial={{ strokeDashoffset: circumference }}` with `initial={isReduced ? false : { strokeDashoffset: circumference }}`, `transition={{ duration: 0.28, ease: EASING.enter }}` (wait: use `DURATION.maxFunctional` `0.29` or `0.28`), and replace `className="transition-all hover:opacity-90"` with `className="transition-opacity duration-150 hover:opacity-90"`.
2. **`apps/web/src/index.css:1152-1179, 1332` & `apps/web/src/lib/motion.ts:376-384` & `apps/web/src/pages/AlertsPage.tsx:631`:**
   - Remove `@keyframes alert-highlight-brief` and `.animate-alert-highlight` (and its reference at `index.css:1332`) plus `alertHighlightVariants` in `motion.ts:376-384`.
   - Update `AlertsPage.tsx:630-631` row classes from `transition-colors duration-fast` + `animate-alert-highlight ring-1 ring-primary/40` to `transition-[background-color,box-shadow] duration-[290ms] ease-[cubic-bezier(0.23,1,0.32,1)]` and `al.alert_id === recentNewAlertId && 'bg-[#F85149]/15 ring-1 ring-primary/40'`. Also trim the `recentNewAlertId` auto-clear timeout if >1200ms? No, keep whatever highlight duration triggers clearing `recentNewAlertId` intact—now turning off fades out smoothly via CSS transition instead of snapping or restarting `@keyframes`!
3. **`apps/web/src/components/dashboard/DashboardAmbientBackdrop.tsx` (`105-129`):**
   - Remove `animate-spin` + `style={{ animationDuration: '60s' }}` at lines `111-112`, leaving `className="opacity-70"`.
   - Remove `className="animate-pulse"` at line `127` (static opacity dot `opacity-75`).
4. **Standardize `layoutId` indicators onto `SPRINGS.tab`:**
   - In `AlertDetailsModal.tsx:511-515`, `IncidentDetailsModal.tsx:580-584`, `EndpointDetailsModal.tsx:308-312`, `RuleDetailsDrawer.tsx:206-210`, and `LandingNavbar.tsx:121-126`, import `SPRINGS` (and `useReducedMotionPreference` if not already present) from `lib/motion` and update each `<motion.div layoutId={...}>` to:
     ```tsx
     layoutId={isReduced ? undefined : '...'}
     transition={SPRINGS.tab}
     ```

## Boundaries

- Execute after `004` so `AlertsPage.tsx` row element updates don't collide.
- Do NOT alter modal tab body rendering (handled in `010`) or `Sidebar.tsx` tooltips (handled in `008`).

## Verification

- **Mechanical:** `npx tsc --noEmit` and `npx vite build` pass cleanly in `apps/web`.
- **Feel check:**
  - Open Dashboard and refresh/filter: confirm `SeverityDonutChart` draws crisply under `300ms` (with zero lag behind the KPI counters) and the background backdrop wireframe sits still without ambient rotation/blinking.
  - Simulate two rapid live WebSocket alerts: confirm the highlight transitions cleanly via CSS color/ring instead of restarting `@keyframes` mid-fade.
  - Switch tabs inside Alert, Incident, Endpoint, Rule modals and the Landing navbar: confirm every sliding underline/pill matches the exact spring feel of `AnimatedTabs`.
- **Done when:** Zero `@keyframes alert-highlight-brief`, zero `animate-spin`/`animate-pulse` in `DashboardAmbientBackdrop`, and all modal/navbar `layoutId` tabs use `SPRINGS.tab`.
