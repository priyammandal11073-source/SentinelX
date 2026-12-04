# 004 — Eliminate motion on 100+/day shortcuts, navigation, and table rows

- **Status**: DONE
- **Commit**: f44edc4
- **Severity**: HIGH
- **Category**: Purpose & Frequency / Performance
- **Estimated scope**: 10 files (`Sidebar.tsx`, `AppShell.tsx`, `motion.ts`, `AlertsPage.tsx`, `IncidentsPage.tsx`, `EventsPage.tsx`, `EndpointsPage.tsx`, `IocInventoryTable.tsx`, `UserDirectoryTab.tsx`, `AuditLogExplorerTab.tsx`)

## Problem

High-frequency operational flows executed 100+ times per day in the SOC console animate on every trigger and force main-thread layout work:

1. **Keyboard shortcut sidebar collapse animates `width` (`AppShell.tsx:288-296`, `Sidebar.tsx:254-263`):**
   ```tsx
   // apps/web/src/components/layout/Sidebar.tsx:254-263 — current
   <motion.aside
     ref={asideRef}
     data-lg-adaptive="true"
     initial={false}
     animate={{ width: collapsed ? 72 : 264 }}
     transition={
       isReduced
         ? { duration: 0 }
         : { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
     }
   ```
   Toggling via `Ctrl+B` or collapse icon animates layout `width` every frames on CPU, delaying the workspace resize.

2. **Keyboard module switching (`G+D`, `G+A`, etc.) and route changes animate the entire page (`AppShell.tsx:514-520`):**
   Every module swap remounts `<motion.div key={activeModule} variants={accessiblePageVariants} initial="initial" animate="animate">`, making `100+/day` navigation feel sluggish.

3. **Dense operational table rows animate and measure `layout="position"` (`AlertsPage.tsx:615-620`, `IncidentsPage.tsx:636-641`, `EventsPage.tsx:323-328`, `EndpointsPage.tsx:492-497`, `IocInventoryTable.tsx:383-388`, `UserDirectoryTab.tsx:179-184`, `AuditLogExplorerTab.tsx:130-135`):**
   ```tsx
   <motion.tr
     key={al.alert_id}
     layout="position"
     initial={{ opacity: 0, y: 3 }}
     animate={{ opacity: 1, y: 0 }}
     transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
   ```
   Every filter toggle, poll refresh, sort, or page change triggers simultaneous `layout="position"` FLIP measurement + main-thread `y: 3` transforms across dozens of rows, ignoring reduced motion too.

4. **Dead `commandPaletteVariants` token in `apps/web/src/lib/motion.ts:256-280`:** `CommandPalette.tsx` already opens instantaneously (correct!), leaving `commandPaletteVariants` as an unused footgun inviting `0.08s` palette animation.

## Target

- **Instant `Ctrl+B` / sidebar toggle:** `<aside>` snaps width cleanly (`className={cn(..., collapsed ? 'w-[72px]' : 'w-[264px]')}`) with zero `width` animation loop.
- **Instant `100+/day` module switching:** Remove `pageVariants` entrance transform on `AppShell.tsx` module container so keyboard chords (`G+D`, `G+A`, etc.) and sidebar clicks render the destination view immediately.
- **Instant operational table rows:** Replace `<motion.tr layout="position" initial={{ opacity: 0, y: 3 }} ...>` with standard semantic `<tr>` across all 7 tables while keeping `transition-colors duration-150` on hover background.
- **Clean up `motion.ts`:** Remove unused `commandPaletteVariants` and `tableRowVariants` (or deprecate/mark removed so nothing reintroduces `motion.tr`).

## Repo conventions to follow

- `CommandPalette.tsx` already mounts/unmounts instantaneously (`if (!isOpen) return null`) for zero latency on `Ctrl+K`.

## Steps

1. **`apps/web/src/components/layout/Sidebar.tsx` (`254-269`):**
   - Replace `<motion.aside ... initial={false} animate={{ width: collapsed ? 72 : 264 }} transition={...}>` with `<aside ref={asideRef} data-lg-adaptive="true" className={cn(collapsed ? 'w-[72px]' : 'w-[264px]', 'lg lg-chrome relative hidden md:flex flex-col select-none z-30 shrink-0 h-full overflow-hidden rounded-2xl glass-sidebar text-[var(--sx-text)]')} aria-label="SOC Navigation Sidebar">` (closing tag `</aside>` at `:770`). Keep mobile off-canvas drawer (`:786`) animated since mobile drawer navigation is explicit overlay chrome, not `Ctrl+B`.
2. **`apps/web/src/components/layout/AppShell.tsx` (`514-520`):**
   - Replace `<motion.div key={activeModule} variants={accessiblePageVariants} initial={...} animate="animate" ...>` with `<div key={activeModule} className="min-h-full max-w-[1536px] mx-auto w-full">` so module switches are immediate. Remove `SocPageHeader.tsx:33-37` header entrance transform if still gated behind page mount (`<div className={...}>` wrapping header directly).
3. **Replace `<motion.tr>` with plain `<tr>` in all 7 operational tables:**
   - `apps/web/src/pages/AlertsPage.tsx:615-620` (change closing `</motion.tr>` to `</tr>`, retain `key`, `tabIndex`, `onClick`, `onKeyDown`, `className`).
   - `apps/web/src/pages/IncidentsPage.tsx:636-641` (`<motion.tr>` -> `<tr key={inc.incident_id} ...>`).
   - `apps/web/src/pages/EventsPage.tsx:323-328` (`<motion.tr>` -> `<tr key={ev._id || idx} ...>`).
   - `apps/web/src/pages/EndpointsPage.tsx:492-497` (`<motion.tr>` -> `<tr key={ep._id || ep.endpoint_id} ...>`).
   - `apps/web/src/components/threat-intel/IocInventoryTable.tsx:383-388` (`<motion.tr>` -> `<tr key={ioc._id} ...>`).
   - `apps/web/src/components/admin/UserDirectoryTab.tsx:179-184` (`<motion.tr>` -> `<tr key={u._id} ...>`).
   - `apps/web/src/components/admin/AuditLogExplorerTab.tsx:130-135` (`<motion.tr>` -> `<tr key={log._id} ...>`).
   - Clean up unused `motion` imports in any file where `<motion.tr>` was the only Motion usage.
4. **Update `apps/web/src/lib/motion.ts`:**
   - Remove unused `commandPaletteVariants` (`:256-280`) and `tableRowVariants` (`:348-367`).

## Boundaries

- Do NOT modify `DashboardPage` initial KPI card reveals, modals, drawers, or mobile off-canvas drawer.
- Preserve every `className`, `key`, keyboard handler, click handler, and hover highlight color on table rows.

## Verification

- **Mechanical:** `npx tsc --noEmit` and `npx vite build` pass cleanly in `apps/web`.
- **Feel check:**
  - Press `Ctrl+B` repeatedly: confirm the sidebar snaps between `72px` and `264px` immediately with zero main-thread layout lag.
  - Press `G+A`, `G+I`, `G+E`, `G+D` rapidly: confirm views switch instantaneously without fading/sliding lag.
  - Change severity filters or paginate in Alerts / Incidents / Events tables: confirm table rows update immediately without synchronous `layout="position"` jitter, while row hover background highlights remain crisp.
- **Done when:** Zero `animate={{ width }}` on desktop sidebar, zero `pageVariants` on `AppShell` module swaps, and zero `<motion.tr>` elements across operational tables.
