# 001 — Unify motion tokens and fix reduced-motion rules

- **Status**: DONE
- **Commit**: f44edc4
- **Severity**: CRITICAL
- **Category**: Cohesion, Easing & Accessibility
- **Estimated scope**: 5+ core files (`motion.ts`, `index.css`, `tailwind.config.ts`, `SettingsPage.tsx`, SOC page `sectionVariants`)

## Problem

1. **Reduced motion destroys all opacity and color feedback:**
   - `apps/web/src/index.css:482-496` sets `transition: none !important;` on buttons, switches, checkboxes, and selects.
   - `apps/web/src/index.css:1318-1362` sets `animation-duration: 0.01ms !important;` and `transition-duration: 0.01ms !important;` across `*`, `::before`, `::after` for both `@media (prefers-reduced-motion: reduce)` and `html[data-motion="reduced"]`, which kills all hover color/opacity state feedback alongside transforms.
   - `apps/web/src/lib/motion.ts:424-441` (`getAccessibleVariants`) replaces non-`visible`/`animate` transition objects with `{ duration: 0.01 }`, cutting opacity fade feedback instead of retaining an `opacity` transition.

```css
/* apps/web/src/index.css:1318-1327 — current */
@media (prefers-reduced-motion: reduce) {
  *,
  ::before,
  ::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
```

```ts
// apps/web/src/lib/motion.ts:429-435 — current
if (isReduced) {
  const accessible: Variants = {};
  for (const key in variants) {
    accessible[key] = {
      opacity: key === 'initial' || key === 'hidden' || key === 'exit' ? 0 : 1,
      transition: { duration: 0.01 },
    };
  }
```

2. **Token drift, missing `--ease-in-out` / `--ease-drawer`, weak built-in `ease-out`, and >300ms duplicated `sectionVariants`:**
   - `apps/web/src/lib/motion.ts:16-38`: all 4 `EASING` keys resolve identically to `[0.22, 1, 0.36, 1]`, and CSS tokens in `apps/web/src/index.css:135-144` (`instant: 150ms`, `standard: 220ms`, `page: 220ms`, `max: 250ms`) disagree with JS `DURATION` (`0.08`, `0.25`, `0.35`, `0.50`) and `tailwind.config.ts:124-135`.
   - `apps/web/src/index.css:433-476` (and `:688-930`) falls back to weak built-in CSS `ease-out` on color/background/opacity transitions.
   - `apps/web/src/pages/SettingsPage.tsx:338-344` (plus lines `481, 739, 858, 976, 1098, 1220`) uses `transition={{ duration: 0.2 }}` with no `ease`, defaulting to Motion's symmetrical `easeInOut` for entering/exiting panels.
   - `apps/web/src/pages/AlertsPage.tsx:38-48` (and sibling SOC pages) duplicates a local `0.48s` (`480ms`) `sectionVariants` instead of importing shared `socSectionVariants` (`220ms`) from `apps/web/src/lib/motion.ts:51-65`.

## Target

- Canonical cubic-bezier tokens exposed identically in CSS (`index.css`), Tailwind (`tailwind.config.ts`), and Motion (`motion.ts`):
  - `--motion-ease-out`: `cubic-bezier(0.23, 1, 0.32, 1)` (`EASING.enter = [0.23, 1, 0.32, 1]`) — entrances & exits
  - `--motion-ease-in-out`: `cubic-bezier(0.77, 0, 0.175, 1)` (`EASING.inOut = [0.77, 0, 0.175, 1]`) — on-screen movement / morphing
  - `--motion-ease-drawer`: `cubic-bezier(0.32, 0.72, 0, 1)` (`EASING.drawer = [0.32, 0.72, 0, 1]`) — drawers, sheets, nav panes
  - Durations aligned across CSS/Tailwind/JS: `instant: 100ms (0.10s)`, `fast: 150ms (0.15s)`, `standard: 220ms (0.22s)`, `page: 260ms (0.26s)`, `maxFunctional: 290ms (0.29s)` (UI transitions `< 300ms`; drawers/modals `200–300ms` via `drawer`/`modal` tokens).
- Reduced motion (`@media (prefers-reduced-motion: reduce)` and `html[data-motion="reduced"]`):
  - Disable spatial transforms (`transform: none !important; scale: 1 !important;`), scroll smoothing (`scroll-behavior: auto !important;`), and continuous loops (`animation: none !important;` for `.animate-spin`, `.animate-pulse`, shimmer, radar).
  - **Preserve** opacity and color feedback with `transition-duration: 150ms` / `transition: opacity 150ms ease, background-color 150ms ease, color 150ms ease, border-color 150ms ease` (JS `getAccessibleVariants` uses `transition: { duration: 0.15, ease: [0.23, 1, 0.32, 1] }`).
  - Also honor `prefersReducedMotionMedia() || document.documentElement.dataset.motion === 'reduced'` in CSS / utilities.

## Repo conventions to follow

- Shared Motion primitives live in `apps/web/src/lib/motion.ts` (e.g., `socSectionVariants` at `:51-65` and `tabPanelVariants` at `:70-91`).
- `DashboardPage.tsx:60` already uses `getAccessibleVariants(socSectionVariants, isReduced)` rather than a local 480ms duplicate.

## Steps

1. **Update `apps/web/src/lib/motion.ts`:**
   - Replace `DURATION` (`16-22`) with:
     ```ts
     export const DURATION = {
       instant: 0.10,
       fast: 0.15,
       standard: 0.22,
       page: 0.26,
       maxFunctional: 0.29,
       modal: 0.24,
       drawer: 0.28,
     } as const;
     ```
   - Replace `EASING` (`25-38`) with:
     ```ts
     export const EASING = {
       enter: [0.23, 1, 0.32, 1] as const,
       exit: [0.23, 1, 0.32, 1] as const,
       standard: [0.23, 1, 0.32, 1] as const,
       snappy: [0.23, 1, 0.32, 1] as const,
       inOut: [0.77, 0, 0.175, 1] as const,
       drawer: [0.32, 0.72, 0, 1] as const,
     } as const;
     ```
   - Update `getAccessibleVariants` (`424-441`) so reduced-motion variants retain a crisp opacity fade:
     ```ts
     export function getAccessibleVariants(variants: Variants, isReduced: boolean): Variants {
       if (isReduced) {
         const accessible: Variants = {};
         for (const key in variants) {
           accessible[key] = {
             opacity: key === 'initial' || key === 'hidden' || key === 'exit' ? 0 : 1,
             transition: { duration: 0.15, ease: EASING.enter },
           };
         }
         return accessible;
       }
       return variants;
     }
     ```
2. **Update CSS tokens and reduced-motion blocks in `apps/web/src/index.css`:**
   - Update `:root` tokens (`135-144`) to expose `--motion-duration-instant: 100ms`, `--motion-duration-fast: 150ms`, `--motion-duration-standard: 220ms`, `--motion-duration-page: 260ms`, `--motion-duration-max: 290ms`, `--motion-ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--motion-ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`, `--motion-ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`, keeping backward-compatible aliases (`--motion-ease-enter: var(--motion-ease-out)`, etc.).
   - Replace built-in `ease-out` in `index.css:433-476` and `:688-930` with `var(--motion-ease-out)`.
   - Replace `transition: none !important;` at `index.css:482-496` and the blanket `0.01ms !important` rule at `index.css:1318-1362` with transform/scroll/keyframe suppression that preserves `opacity` and color transitions (`transition-property: opacity, background-color, color, border-color; transition-duration: 150ms !important; transition-timing-function: var(--motion-ease-out) !important; transform: none !important; scale: 1 !important;`) plus `animation: none !important` for decorative infinite animations (`.animate-spin`, `.animate-pulse`, `.skeleton-box::after`, etc.).
3. **Sync `apps/web/tailwind.config.ts` (`123-135`):**
   - Align `transitionDuration` (`instant: '100ms'`, `fast: '150ms'`, `standard: '220ms'`, `page: '260ms'`, `max: '290ms'`) and `transitionTimingFunction` (`enter`/`exit`/`standard`/`snappy`: `'cubic-bezier(0.23, 1, 0.32, 1)'`, `'in-out-quint': 'cubic-bezier(0.77, 0, 0.175, 1)'`, `drawer: 'cubic-bezier(0.32, 0.72, 0, 1)'`).
4. **Fix `apps/web/src/pages/SettingsPage.tsx` panel entrances (`343, 481, 739, 858, 976, 1098, 1220`):**
   - Replace the 7 bare `transition={{ duration: 0.2 }}` props with `transition={{ duration: DURATION.fast, ease: EASING.enter }}` (importing `DURATION, EASING` from `../lib/motion`).
5. **Remove `480ms` duplicated `sectionVariants` across SOC pages:**
   - In `AlertsPage.tsx:38-48`, `IncidentsPage.tsx:54-64`, `EventsPage.tsx:152-162`, `EndpointsPage.tsx:93-103`, `DetectionRulesPage.tsx:109-119`, `LogSourcesPage.tsx:52-62`, `MitreAttackPage.tsx:67-77`, `PlaybooksPage.tsx:115-125`, `ReportsCompliancePage.tsx:244-252`, `SystemAdminPage.tsx:224-231`, `ThreatIntelPage.tsx:161-171`, `UiAuditPage.tsx:48-58`, and `ThreatIntelOverview.tsx:30-40`, remove local `0.42s–0.48s` `sectionVariants` definitions and import `socSectionVariants` + `getAccessibleVariants` from `motion.ts` (`220ms`, `--motion-ease-out`), just like `DashboardPage.tsx:60`.

## Boundaries

- Do NOT alter button scale values or global `:hover` rules yet (handled in `002`).
- Do NOT remove `<motion.tr>` rows yet (handled in `004`).
- Do NOT add new npm packages.

## Verification

- **Mechanical:** Run `npx tsc --noEmit` and `npx vite build` inside `apps/web`; both succeed with zero new errors.
- **Feel check:**
  - Toggle `Emulate CSS media feature prefers-reduced-motion: reduce` in DevTools Rendering panel and switch settings tabs or hover buttons: confirm elements no longer translate or scale, while color/opacity fades (`~150ms`) remain visible instead of snapping harshly.
  - Toggle the in-app Preferences -> Reduced Motion setting (`data-motion="reduced"`) and verify the exact same opacity/color preservation without spatial jump.
  - Navigate to Alerts, Incidents, and Settings and confirm sections settle in under `250ms` rather than sluggish `480ms` drift.
- **Done when:** All CSS/Tailwind/JS easing tokens match, zero SOC page defines a local `0.48s` `sectionVariants`, and `prefers-reduced-motion` preserves opacity feedback cleanly.
