# 002 — Fix press physics and remove global hover scaling bloat

- **Status**: DONE
- **Commit**: f44edc4
- **Severity**: HIGH
- **Category**: Physicality, Interruptibility & Purpose/Frequency
- **Estimated scope**: 7 files (`index.css`, `motion.ts`, `MotionSwitch.tsx`, `CopyButton.tsx`, `MotionButton.tsx`, `GlassButton.tsx`, `GlassSurface.tsx`)

## Problem

1. **Inverted and sub-100ms/overscaled press physics:**
   - `apps/web/src/index.css:789-793`: `.lg.lg-pressed, .lg.lg-pressable.lg-pressed` scales **upward** (`transform: scale(1.035)`) on pointer down instead of compressing inward (`0.95–0.98`).
   - `apps/web/src/index.css:1209-1255`: base release duration is `145ms` while `:active` overrides `transition-duration: 95ms` (sub-`100ms` floor and inverted asymmetry—press is faster than release), and switches/checkboxes scale down to `0.945` (outside `0.95–0.98`).
   - `apps/web/src/lib/motion.ts:94-113` (`BUTTON_MOTION`): uses `tap: { scale: 0.94 }` on icon buttons (outside `0.95–0.98`) and a single symmetric spring transition across press and release.
   - `apps/web/src/components/common/MotionSwitch.tsx:87`: `whileTap={{ scale: 0.9 }}` (too extreme) + symmetric spring.
   - `apps/web/src/components/common/CopyButton.tsx:43`: `active:scale-[0.94]` (outside `0.95–0.98`, plus compounds with global `scale: 0.972` in `index.css:1245`).
   - `apps/web/src/components/common/MotionButton.tsx:74`, `apps/web/src/components/glass/GlassButton.tsx:62`, `apps/web/src/components/glass/GlassSurface.tsx:58`: symmetric `duration-150` across press and release, and `GlassSurface` uses `active:scale-[0.99]`.
2. **Global high-frequency hover bloat (`100+/day`):**
   - `apps/web/src/index.css:1218-1236` scales **every** `<button>`, SVG inside `<button>` (`1.08`), `[role="switch"]`, `checkbox`, and `radio` (`1.045`) across the entire app on hover (`scale: 1.016`), adding visual noise to controls analysts hit hundreds of times a day.

```css
/* apps/web/src/index.css:789-793 & 1218-1255 — current */
.lg.lg-pressed,
.lg.lg-pressable.lg-pressed {
  transform: scale(1.035);
}
...
@media (hover: hover) and (pointer: fine) {
  button:not(:disabled):not([role="tab"]):not([role="switch"]):not(.lg-pressed):hover, ... {
    scale: 1.016;
  }
  button:not(:disabled):hover svg:not(.animate-spin), ... {
    scale: 1.08;
  }
  [role="switch"]:not(:disabled):hover, ... {
    scale: 1.045;
  }
}
...
button:not(:disabled):...:active {
  scale: 0.972;
  transition-duration: 95ms;
}
```

## Target

- **Zero global decorative hover scaling** on generic buttons, icons, checkboxes, radios, or switches. Hover feedback uses subtle color/surface/border changes (`140–150ms var(--motion-ease-out)`), gated under `@media (hover: hover) and (pointer: fine)` where hover styles could stick on touch.
- **Inward, subtle, asymmetric press (`scale(0.97)` baseline, bounded within `0.95–0.98`):**
  - Pointer down (`:active` / `.lg-pressed`): deliberate compression (`160ms var(--motion-ease-out)`), `scale: 0.97` (`0.96` on compact switches/icon controls).
  - Release (returning to default rule): crisper snap back (`110ms var(--motion-ease-out)`).
  - Double-scaling prevented: components using Tailwind `active:scale-[...]` set `scale: 1` or rely strictly on the CSS `:active` rule without stacking CSS `scale` + `transform: scale()`.
- In Motion components (`MotionSwitch`, `BUTTON_MOTION`): split press/release or use `scale: 0.96` (`>= 0.95`) with responsive release and asymmetric press/release feeling.

## Repo conventions to follow

- Press scale CSS rule in `apps/web/src/index.css` already uses standalone CSS `scale` property (`:1245`), which avoids overwriting inline `translate` transforms; keep using standalone `scale` (not `transform: scale(...)`) consistently in global selectors and align `.lg.lg-pressed` + Tailwind `active:scale-[...]` so they never stack.

## Steps

1. **Clean up `apps/web/src/index.css` (`429-496`, `789-793`, `910-940`, `1209-1255`):**
   - Remove the duplicate universal hover scaling block (`1218-1236`) and SVG `scale: 1.08` rule (`438-441`, `1226-1229`) completely. Keep hover transitions solely on `background-color`, `color`, `border-color`, `opacity` under `@media (hover: hover) and (pointer: fine)`.
   - Change `.lg.lg-pressed, .lg.lg-pressable.lg-pressed` (`789-793`) from `transform: scale(1.035)` to `scale: 0.97; transition-duration: 160ms; transition-timing-function: var(--motion-ease-out);`.
   - Fix `.glass-interactive:active` (`918-920`) and `.glass-pill:active` (`938-940`) so they don't stack `transform: scale(...)` with `scale: 0.972`: remove redundant `transform: scale(...)` on `:active`, letting standalone `scale: 0.97` handle press cleanly.
   - Update global press timing in `index.css:1209` and `:1245-1255`: base release `scale 110ms var(--motion-ease-out)`, and on `:active` apply `scale: 0.97; transition-duration: 160ms;` for buttons/pills and `scale: 0.955; transition-duration: 160ms;` for switches/checkboxes/radios. (Keep `[role="tab"]:not(:disabled):active` at `scale: 0.97`).
2. **Update `apps/web/src/lib/motion.ts` (`94-113`):**
   - Set `BUTTON_MOTION`: remove `hover` scaling (`hover: undefined` or remove decorative `1.015`/`1.03` scale); clamp `icon.tap` to `{ scale: 0.955, transition: { duration: 0.16, ease: EASING.enter } }` and `standard.tap` / `tab.tap` to `scale: 0.97` (`transition: { duration: 0.16, ease: EASING.enter }`), with crisp release `transition: { duration: 0.11, ease: EASING.enter }`.
   - Search and remove any remaining `whileHover={{ scale: ... }}` / `group-hover:scale-110` / `group-hover:rotate-*` on frequent SOC buttons (`VisualQueryBuilder.tsx`, `ActiveIncidentsTable.tsx`, `UserDirectoryTab.tsx`, `AuditLogExplorerTab.tsx`, `SystemSettingsRetentionTab.tsx`, `RolesPermissionsTab.tsx`, `SettingsPage.tsx:1120` gradient sweep, etc.), leaving only color/opacity feedback.
3. **Update `apps/web/src/components/common/MotionSwitch.tsx` (`73-93`):**
   - Replace `active:scale-[0.97]` (which stacked with global `[role="switch"]:active`) and `whileTap={{ scale: 0.9 }}` with `whileTap={isReduced || disabled ? undefined : { scale: 0.955 }}` on the knob and rely on CSS `scale: 0.955` on `[role="switch"]:active` (excluding double scaling).
4. **Update `apps/web/src/components/common/CopyButton.tsx` (`43`) & modal close buttons (`active:scale-[0.94]` / `active:scale-[0.92]`):**
   - Remove Tailwind `active:scale-[0.94]` from `CopyButton.tsx:43` and modal/drawer icon buttons (e.g., `IncidentDetailsModal.tsx:498,809`, `AlertDetailsModal.tsx:230,357,583`, `EndpointDetailsModal.tsx:264,...`, etc.) so they inherit the single global `button:active { scale: 0.97 }` cleanly without double-scaling or dropping below `0.95`.
5. **Update `MotionButton.tsx:74`, `GlassButton.tsx:62`, `GlassSurface.tsx:55-58`:**
   - Replace `active:scale-[0.98]` / `active:scale-[0.99]` (`duration-150`) with `MotionButton`/`GlassButton` inheriting CSS `scale: 0.97` (160ms down / 110ms release) and `GlassSurface` interactive class using `active:scale-[0.97] active:duration-[160ms] duration-[110ms] ease-[cubic-bezier(0.23,1,0.32,1)]`.

## Boundaries

- Do NOT modify `ToastContext.tsx` (plan `003`), `<motion.tr>` rows (plan `004`), or chart animations (plans `005` / `007`).
- Keep `cursor-pointer` and focus-visible rings untouched.

## Verification

- **Mechanical:** `npx tsc --noEmit` and `npx vite build` pass cleanly in `apps/web`.
- **Feel check:**
  - Hover across the topbar, filter buttons, and table toolbar icons: confirm icons and buttons do not pop or inflate (`scale: 1`), only changing background/border/text color cleanly.
  - Click and hold a Liquid Glass button (`LoginPage` primary button), `MotionButton`, `MotionSwitch`, and `CopyButton`, then release: confirm every button compresses subtly *inward* (`~0.97` / `0.955`, never growing larger on press) and snaps back crisply on release.
  - Set Chrome DevTools -> Animations -> 10% speed and verify press-in runs slightly more deliberately (`160ms`) than snap release (`110ms`), and `Scale` never stacks CSS `scale` + `transform: scale()` doubly.
- **Done when:** Zero `scale` < `0.95` or > `1.0` on press exists in `index.css` or shared button/switch primitives, and no global hover rule inflates icons (`1.08`) on pointer hover.
