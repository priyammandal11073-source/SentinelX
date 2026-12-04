# 010 — Animate modal tab panels, wizard step confirmations, copy swaps & pressable cards

- **Status**: DONE
- **Commit**: f44edc4
- **Severity**: MEDIUM
- **Category**: Missed Opportunities
- **Estimated scope**: 15 files (Detail modals, `UiAuditPage.tsx`, `AddSourceWizardModal.tsx`, `IntroductionSection.tsx`, Copy buttons, clickable cards/links/nodes)

## Problem

1. **Abrupt tab-panel & wizard-step teleports:**
   - `AlertDetailsModal.tsx:525`, `IncidentDetailsModal.tsx:594`, `EndpointDetailsModal.tsx:336`, `RuleDetailsDrawer.tsx:219`, `UiAuditPage.tsx:310-348`, and `IntroductionSection.tsx:397-460` all animate tab indicator pills/underlines cleanly, yet swap the panel body underneath instantaneously via `{activeTab === '...' && ...}`.
   - `AddSourceWizardModal.tsx:653-681` lands on Step 4 (`"Log Source Ready for Ingestion"`) with zero entrance reveal on the confirmation state or `CheckCircle2` badge.
2. **Abrupt Copy↔Check icon swaps instead of unified confirmation micro-feedback:**
   - Inline copy buttons in `AlertDetailsModal.tsx:581-587`, `QuickLookupCard.tsx:179-189`, `IocDetailsDrawer.tsx:183-193`, `IocInventoryTable.tsx:411-421`, `EndpointActionDialog.tsx:157-167`, and `AddSourceWizardModal.tsx:472-505` snap `<Copy>` to `<Check>` instantaneously instead of sharing crisp crossfade/scale (`0.92 -> 1`, `120ms`).
3. **Clickable containers/links/nodes lacking `:active` tactile press feedback:**
   - `GlassCard.tsx:53-58` (`isInteractive`), `StatsCard.tsx:36-40` (`onClick`), `LandingNavbar.tsx:111-118`, and `HostTopologyWidget.tsx:208-213` / `RelationshipGraphView.tsx:351-358` SVG node cards are clickable (`cursor-pointer`) with zero `:active` scale compression.

## Target

- **Tab-panel crossfade + 4px slide (`AnimatePresence mode="wait"`):** Wrap active tab body switches in `<AnimatePresence mode="wait" initial={false}>` with `<motion.div key={activeTab} variants={accessibleTabVars} initial="initial" animate="animate" exit="exit">` (`tabPanelVariants`: `150ms` enter / `120ms` exit, `EASING.enter`, opacity-only under `isReduced`).
- **Wizard Step 4 confirmation (`AddSourceWizardModal.tsx:653`):** Wrap wizard step panels cleanly and give Step 4 success badge + message a subtle `scale: 0.94 -> 1` + `y: 6 -> 0` entrance (`220ms EASING.enter`).
- **Inline Copy↔Check micro-feedback:** Either reuse `CopyButton.tsx` (for icon-only buttons like `QuickLookupCard`, `IocDetailsDrawer`, `IocInventoryTable`, `EndpointActionDialog`) or extract/use a compact `<CopyCheckIcon copied={...} />` using `<AnimatePresence mode="wait" initial={false}>` with `scale: 0.92 -> 1` (`>= 0.9` rule!) + `opacity`, `120ms EASING.enter`.
- **Tactile press on clickable surfaces:**
  - `GlassCard.tsx` (`isInteractive`) and `StatsCard.tsx` (`onClick`): add `active:scale-[0.985] transition-[box-shadow,background-color,transform] duration-[110ms] active:duration-[160ms] ease-[cubic-bezier(0.23,1,0.32,1)]`.
  - `LandingNavbar.tsx:111-118, 228-236`: add `active:scale-[0.97] transition-[transform,color,background-color] duration-[110ms] active:duration-[160ms] ease-[cubic-bezier(0.23,1,0.32,1)]`.
  - `HostTopologyWidget.tsx:208-213` / `RelationshipGraphView.tsx:351-358`: add `active:scale-[0.97] transition-transform duration-150 origin-center` (or inner `<g className="transition-transform duration-150 group-active:scale-[0.97]">` inside `<g transform="translate(...)">` so SVG `transform` attribute isn't overwritten!).

## Repo conventions to follow

- Exemplar tab panel variants: `tabPanelVariants` in `apps/web/src/lib/motion.ts:70-91` (`getAccessibleVariants(tabPanelVariants, isReduced)`).
- Exemplar icon swap: `apps/web/src/components/common/CopyButton.tsx:48-72` (updated to `scale: 0.92` in plan `002`).

## Steps

1. **Refine `tabPanelVariants` in `apps/web/src/lib/motion.ts:70-91`:**
   - Ensure `initial: { opacity: 0, y: 4 }`, `animate: { opacity: 1, y: 0, transition: { duration: DURATION.fast, ease: EASING.enter } }`, `exit: { opacity: 0, y: -3, transition: { duration: 0.12, ease: EASING.exit } }`.
2. **Wrap tab bodies with `AnimatePresence mode="wait"` + `tabPanelVariants`:**
   - `AlertDetailsModal.tsx:523-740` (wrap tab body conditional switch inside `<AnimatePresence mode="wait" initial={false}><motion.div key={activeTab} variants={accessibleTabVariants} initial="initial" animate="animate" exit="exit">...</motion.div></AnimatePresence>`).
   - Apply the same exact `AnimatePresence mode="wait"` pattern to:
     - `IncidentDetailsModal.tsx:592-880` (`key={activeTab}`)
     - `EndpointDetailsModal.tsx:334-820` (`key={activeTab}`)
     - `RuleDetailsDrawer.tsx:217-420` (`key={activeTab}`)
     - `UiAuditPage.tsx:309-349` (`key={activeTab}`)
     - `IntroductionSection.tsx:397-460` (`key={activeScenario}` on Stage A/B/C grid inside `AnimatePresence mode="wait"`)
3. **Add wizard confirmation entrance (`AddSourceWizardModal.tsx:652-682`):**
   - Wrap step body in `<AnimatePresence mode="wait" initial={false}>` and render Step 4 confirmation icon container with `initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}` -> `animate={{ opacity: 1, scale: 1 }}`, `transition={{ duration: 0.22, ease: EASING.enter }}` (`modal`/`celebration` seam).
4. **Upgrade manual Copy/Check buttons:**
   - Export a tiny reusable `<CopyStateIcon copied={copied} size="sm" | "md" />` from `CopyButton.tsx` (`scale: 0.92 -> 1`, `opacity: 0 -> 1`, `120ms EASING.enter`, respecting `isReduced`) and wire it into `CopyButton.tsx` itself plus the custom-label/inline buttons in `AlertDetailsModal.tsx:585`, `AddSourceWizardModal.tsx:477,503`, `QuickLookupCard.tsx:184`, `IocDetailsDrawer.tsx:188`, `IocInventoryTable.tsx:416`, and `EndpointActionDialog.tsx:157-167`.
5. **Add subtle `:active` press feedback to clickable cards/links/SVG nodes:**
   - `GlassCard.tsx:55-58` (`isInteractive`): add `active:scale-[0.985]` + asymmetric durations (`160ms` down, `110ms` release).
   - `StatsCard.tsx:37-40` (`onClick`): add `active:scale-[0.985] active:duration-[160ms] duration-[110ms] ease-[cubic-bezier(0.23,1,0.32,1)]`.
   - `LandingNavbar.tsx:115, 232`: add `active:scale-[0.97]` to nav links (`desktop` & `mobile`).
   - `HostTopologyWidget.tsx:208-213` and `RelationshipGraphView.tsx:351-358`: wrap SVG node inner geometry inside `<g className="transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-active:scale-[0.97]" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>` so the outer `<g transform="translate(x,y)">` stays intact.

## Boundaries

- Do NOT animate `table tbody tr` elements on click/hover scale (keeps dense tables rock-solid).
- Do NOT break scroll position preservation unnecessarily inside modal bodies (`overflow-y-auto` stays on outer container, `<AnimatePresence>` wraps the content block directly inside it).

## Verification

- **Mechanical:** `npx tsc --noEmit` and `npx vite build` pass cleanly in `apps/web`.
- **Feel check:**
  - Switch tabs inside Alert, Incident, Endpoint, Rule modals and UI Audit page: confirm content crossfades (`150ms`) with subtle `4px` settle synchronized to the sliding underline indicator.
  - Complete Add Log Source wizard: confirm Step 4 icon and confirmation text enter with a crisp `0.92 -> 1` reveal.
  - Click Copy buttons on IOC Quick Lookup, IOC table, Alert Evidence JSON, and Enrollment Command: confirm `<Copy>` <-> `<Check>` swaps identically to `CopyButton`.
  - Press down on `StatsCard`, `GlassCard` (`interactive`), `LandingNavbar` links, and topology SVG nodes: confirm subtle inward `0.97–0.985` response without shifting sibling SVG coordinates.
- **Done when:** All 6 tabbed panels, Step 4 wizard, 6 inline copy triggers, and 4 interactive surface types run shared reduced-motion-safe micro-transitions.
