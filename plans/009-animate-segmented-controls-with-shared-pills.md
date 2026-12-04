# 009 — Animate segmented controls with shared layoutId pills

- **Status**: DONE
- **Commit**: f44edc4
- **Severity**: MEDIUM
- **Category**: Missed Opportunities
- **Estimated scope**: 7 files (`IntroductionSection.tsx`, `ActiveIncidentsTable.tsx`, `VolumeTrendChart.tsx`, `AlertsPage.tsx`, `IncidentsPage.tsx`, `MitreAttackPage.tsx`, `TopBar.tsx`)

## Problem

1. **Half-broken `layoutId` pill (`apps/web/src/components/landing/IntroductionSection.tsx:130-154`):**
   The operational model switcher renders `<motion.div layoutId="comparison-active-pill" />` *only* when `activeComparison === 'cloud'`, while `'sentinelx'` applies raw `bg-primary` with no `layoutId` element. Clicking between options pops the pill out of existence instead of sliding between choices.
2. **Static segmented switches snap `bg-primary` abruptly across 6 core controls:**
   - `apps/web/src/components/dashboard/ActiveIncidentsTable.tsx:84-101` (`ALL` / `OPEN` / `INVESTIGATING` / `CONTAINED`)
   - `apps/web/src/components/dashboard/VolumeTrendChart.tsx:43-61` (`24h` / `7d` / `30d`)
   - `apps/web/src/pages/AlertsPage.tsx:350-377` (Time Range: `Last 24h` / `7 Days` / `30 Days` / `All time`)
   - `apps/web/src/pages/AlertsPage.tsx:387-408` (Severity: `ALL` / `CRITICAL` / ... / `INFORMATIONAL`)
   - `apps/web/src/pages/IncidentsPage.tsx:382-403` (Severity segmented group)
   - `apps/web/src/pages/MitreAttackPage.tsx:197-229` (`All` / `Active Alerts` / `Covered` / `Uncovered`)
   - `apps/web/src/components/layout/TopBar.tsx:425-462` (`Dark` / `Light` appearance segmented toggle)

```tsx
// apps/web/src/components/landing/IntroductionSection.tsx:130-154 — current
<button onClick={() => setActiveComparison('sentinelx')} className={`... ${activeComparison === 'sentinelx' ? 'bg-primary text-primary-foreground font-semibold' : '...'}`}>
  <span>SentinelX (Local-first)</span>
</button>
<button onClick={() => setActiveComparison('cloud')} ...>
  {activeComparison === 'cloud' && (
    <motion.div layoutId="comparison-active-pill" ... />
  )}
  <span className="relative z-10">Cloud SIEMs (Centralized)</span>
</button>
```

## Target

- Every segmented control renders an active `<motion.span layoutId={isReduced ? undefined : '<unique-id>'} transition={SPRINGS.tab} aria-hidden="true" className="absolute inset-0 rounded-lg ... z-0" />` inside whichever option is currently selected, with button text/icons wrapped in `relative z-10`.
- When `useReducedMotionPreference()` returns `true`, `layoutId` is omitted (`undefined`), snapping cleanly while retaining text color transitions (`150ms`).
- Ensure unique `layoutId` strings per control (`comparison-active-pill`, `dashboard-incidents-filter-pill`, `volume-trend-range-pill`, `alerts-time-range-pill`, `alerts-severity-pill`, `incidents-severity-pill`, `mitre-status-pill`, `topbar-theme-pill`) and wrap containers in `<MotionConfig>` without cross-tree collisions (or `<LayoutGroup>` if needed).

## Repo conventions to follow

- Exemplar component: `apps/web/src/components/common/AnimatedTabs.tsx:91-101` uses:
  ```tsx
  {isActive && (
    <motion.span
      layoutId={isReduced ? undefined : layoutId}
      transition={SPRINGS.tab}
      className="absolute inset-0 rounded-lg bg-primary z-0"
      aria-hidden="true"
    />
  )}
  <span className="relative z-10 inline-flex items-center gap-2">...</span>
  ```

## Steps

1. **`apps/web/src/components/landing/IntroductionSection.tsx:130-155`:**
   - Import `SPRINGS, useReducedMotionPreference` from `../../lib/motion`.
   - Give `'sentinelx'` `<motion.span layoutId={isReduced ? undefined : 'comparison-active-pill'} transition={SPRINGS.tab} className="absolute inset-0 rounded-lg bg-primary z-0" aria-hidden="true" />` and unify `'cloud'` to use the exact same `SPRINGS.tab` transition, padding, and `rounded-lg` radius (removing static `bg-primary` from button class when active; keeping `text-primary-foreground` / `text-foreground`). Wrap labels in `<span className="relative z-10">`.
2. **`apps/web/src/components/dashboard/ActiveIncidentsTable.tsx:84-102`:**
   - Add `<motion.span layoutId={isReduced ? undefined : 'dashboard-incidents-filter-pill'} transition={SPRINGS.tab} className="absolute inset-0 rounded-lg bg-primary z-0" aria-hidden="true" />` on `isActive` and `<span className="relative z-10">` around label; drop `bg-primary` from button class when active.
3. **`apps/web/src/components/dashboard/VolumeTrendChart.tsx:43-61`:**
   - Add `layoutId={isReduced ? undefined : 'volume-trend-range-pill'}` pill with `SPRINGS.tab` (`rounded-lg bg-primary z-0`) and `<span className="relative z-10">{r}</span>`.
4. **`apps/web/src/pages/AlertsPage.tsx:350-408`:**
   - Add `layoutId={isReduced ? undefined : 'alerts-time-range-pill'}` on the Time Range segmented group (`:350-377`) and `layoutId={isReduced ? undefined : 'alerts-severity-pill'}` on the Severity segmented group (`:387-408`), using `SPRINGS.tab` and `<span className="relative z-10">`.
5. **`apps/web/src/pages/IncidentsPage.tsx:382-403`:**
   - Add `layoutId={isReduced ? undefined : 'incidents-severity-pill'}` on the Severity segmented group using `SPRINGS.tab` and `<span className="relative z-10">`.
6. **`apps/web/src/pages/MitreAttackPage.tsx:197-229`:**
   - Add `layoutId={isReduced ? undefined : 'mitre-status-pill'}` pill preserving dynamic tone classes (`status === 'ALERTS_ACTIVE' ? 'bg-[var(--red)]' : status === 'COVERED' ? 'bg-emerald-600' : 'bg-primary'`) inside the sliding `<motion.span>` background (`SPRINGS.tab`).
7. **`apps/web/src/components/layout/TopBar.tsx:425-462`:**
   - Import `motion` and `SPRINGS, useReducedMotionPreference` from `../../lib/motion`.
   - Add `layoutId={isReduced ? undefined : 'topbar-theme-pill'}` (`SPRINGS.tab`, `rounded-md bg-primary z-0`) inside both Dark and Light buttons with `relative` button positioning and `relative z-10` content span.

## Boundaries

- Only upgrade these segmented filter/mode buttons; do NOT wrap dense table pagination numbers or 100+/day action toolbars in `layoutId`.
- Keep all active text contrast (`text-primary-foreground` / `text-white`) intact.

## Verification

- **Mechanical:** `npx tsc --noEmit` and `npx vite build` pass cleanly in `apps/web`.
- **Feel check:**
  - Click between SentinelX vs Cloud SIEMs on Landing page, `24h`/`7d`/`30d` in Volume Trend Chart, severity pills in Alerts & Incidents, status pills in MITRE ATT&CK, and Dark/Light in the topbar menu: confirm the active pill glides continuously between options without disappearing or stretching text.
  - Rapidly alternate clicks back and forth (`ALL` <-> `CRITICAL`): confirm `SPRINGS.tab` retargets mid-flight smoothly.
  - Toggle `prefers-reduced-motion: reduce`: confirm selection switches immediately without sliding across the screen.
- **Done when:** All 8 segmented controls render shared `layoutId` pills powered by `SPRINGS.tab` with distinct IDs and `isReduced` guards.
