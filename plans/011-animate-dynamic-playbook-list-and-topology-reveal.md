# 011 — Animate dynamic playbook step reordering and topology container reveal

- **Status**: DONE
- **Commit**: f44edc4
- **Severity**: MEDIUM
- **Category**: Missed Opportunities / Performance
- **Estimated scope**: 2 files (`CreateEditPlaybookModal.tsx`, `DashboardPage.tsx`)

## Problem

1. **Abrupt step reordering / addition / deletion (`apps/web/src/components/playbooks/CreateEditPlaybookModal.tsx:363-437`):**
   Adding, removing, or clicking `ArrowUp` / `ArrowDown` on playbook steps swaps array positions instantaneously (`key={act.action_id || idx}` inside plain `<div>`), making it hard for the operator to tell which action moved up or down—especially when reordered keys fall back to `idx` or lack `layout` transition.
2. **Height-snapping topology reveal (`apps/web/src/pages/DashboardPage.tsx:492-510`):**
   Clicking `Expand Topology` / `Collapse Topology` in Dashboard toggles `<motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}>`, causing the parent `soc-card` container to snap abruptly from collapsed header height to full `360px` SVG height before/after the fade.

```tsx
// apps/web/src/components/playbooks/CreateEditPlaybookModal.tsx:363-373 — current
actions.map((act, idx) => {
  return (
    <div
      key={act.action_id || idx}
      className={`p-3 rounded-lg border flex items-center justify-between gap-3 ...`}
    >
```

```tsx
// apps/web/src/pages/DashboardPage.tsx:492-509 — current
<AnimatePresence initial={false}>
  {isTopologyExpanded && (
    <motion.div
      initial={isReduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={isReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="pt-2"
    >
      <HostTopologyWidget ... />
    </motion.div>
  )}
</AnimatePresence>
```

## Target

- **Playbook action list (`CreateEditPlaybookModal.tsx`):**
  - Guarantee stable unique keys per action (preserve `act.action_id` or assign a stable client key when newly appended so `idx` is never used as a reorder key!).
  - Wrap rows in `<AnimatePresence initial={false}>` and render `<motion.div layout={isReduced ? false : 'position'} initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: -4 }} transition={{ duration: 0.2, ease: EASING.inOut }}>` (`EASING.inOut = [0.77, 0, 0.175, 1]`) so reordering glides steps smoothly into their new slots while additions/deletions enter cleanly.
- **Dashboard topology reveal (`DashboardPage.tsx`):**
  - Wrap `<HostTopologyWidget>` inside a CSS Grid row expander (`grid transition-[grid-template-rows,opacity] duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)]`, `isTopologyExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'`) paired with inner `clipPath` / subtle fade so container height expands physically in sync with the clipped reveal (composited inner reveal + smooth container flow without instant snap).

## Repo conventions to follow

- Exemplar dynamic rule-clause reorder list: `apps/web/src/components/hunting/VisualQueryBuilder.tsx:216-226` (renders dynamic filter clauses with `<AnimatePresence>` + `<motion.div layout>`).

## Steps

1. **`apps/web/src/components/playbooks/CreateEditPlaybookModal.tsx` (`360-438` + action creation handler):**
   - Import `AnimatePresence, motion` from `motion/react` and `EASING, DURATION, useReducedMotionPreference` from `../../lib/motion`.
   - Ensure newly added action items include a stable `action_id` (e.g., `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`) so keys never fall back to array index `idx` during `ArrowUp`/`ArrowDown` swaps (strip or normalize only if backend API rejects client temp IDs—or track via stable `_uiKey` field not sent in payload, or preserve `action_id`). Using a non-serialized client key or ensuring `action_id` is expected is safest—prefer keeping a parallel `Map` or `_clientKey` omitted on submit so backend schema stays untouched!
   - Wrap `{actions.map(...)}` in `<AnimatePresence initial={false}>` and convert the row `<div>` (`:367`) to `<motion.div key={...} layout={isReduced ? false : 'position'} initial={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={isReduced ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: -4 }} transition={{ duration: DURATION.standard, ease: EASING.inOut }} ...>`.
2. **`apps/web/src/pages/DashboardPage.tsx` (`492-510`):**
   - Replace abrupt `<AnimatePresence initial={false}>{isTopologyExpanded && (<motion.div ...>)}` with:
     ```tsx
     <div
       aria-hidden={!isTopologyExpanded}
       className={cn(
         'grid transition-[grid-template-rows,opacity] duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)]',
         isTopologyExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
       )}
     >
       <div className="overflow-hidden min-h-0">
         <div
           className={cn(
             'pt-2 transition-[clip-path] duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)]',
             isTopologyExpanded
               ? '[clip-path:inset(0%_0%_0%_0%)]'
               : '[clip-path:inset(0%_0%_100%_0%)]'
           )}
         >
           <HostTopologyWidget
             onSelectHost={(hostId) => {
               if (onNavigate) {
                 onNavigate(hostId ? `endpoints?search=${encodeURIComponent(hostId)}` : 'endpoints');
               }
             }}
           />
         </div>
       </div>
     </div>
     ```
   - Ensure `isTopologyExpanded` button states stay accessible (`aria-expanded={isTopologyExpanded}` on toggle button at `:485`).

## Boundaries

- Do NOT serialize temporary UI keys (`_uiKey`) into playbook save API payloads.
- Do NOT re-enable continuous ambient loops inside `HostTopologyWidget` (only container reveal transitions).

## Verification

- **Mechanical:** `npx tsc --noEmit` and `npx vite build` pass cleanly in `apps/web`.
- **Feel check:**
  - Open Playbooks -> Create/Edit Playbook, add 3 actions, click `ArrowUp` / `ArrowDown` repeatedly, then delete the middle step: confirm steps swap smoothly along `[0.77, 0, 0.175, 1]` and remaining steps close the gap without teleporting.
  - On Dashboard, toggle `Expand Topology` / `Collapse Topology` quickly twice mid-transition: confirm the container height and clip reveal reverse cleanly from the current progress without snapping.
- **Done when:** Dynamic playbook step reordering glides visually with stable keys and Dashboard topology expands smoothly without height snap.
