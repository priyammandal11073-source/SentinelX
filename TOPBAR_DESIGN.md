# SentinelX Top Bar: Design Spec

> **For the implementing agent:** This is a visual and structural redesign of the existing top bar and its account menu only. Before writing code, inspect the repo, find the current top bar component and the account dropdown, and note the framework, styling approach, icon library and router. Implement in the existing stack and conventions. Do not add frameworks. CSS here is a spec to translate, not code to paste blindly. Do not change anything outside the top bar and account menu. This pairs with the sidebar redesign (`DESIGN.md`) and shares its tokens. If those tokens are not defined yet, define them as described in section 3.

---

## 1. Goals

| # | Goal | Why |
|---|------|-----|
| 1 | Remove redundant controls | The theme icon and the account dropdown's theme item do the same job |
| 2 | Match the new sidebar's visual language | Same surfaces, accent and rounded-rectangle shapes |
| 3 | Make the two key account actions unmistakable | Account chip and Logout are solid red; nothing else competes with them |
| 4 | Clean up the account menu | Merge duplicate photo actions, turn the theme item into a toggle |

## 2. Hard constraints

- Keep all existing behavior and handlers: search/command palette (`Ctrl+K`), notifications panel, theme switching, profile photo upload, sign out. Only presentation and arrangement change.
- Data sources are unchanged: pipeline EPS and status, unread notifications, user name, role and email all come from the existing sources.
- Role tag text comes from the user's real role (the mockup shows `ADMIN`).
- The **Logout button stays in the top bar**, outside the account menu. "Sign out session" also stays in the menu. Both call the same existing sign-out function.
- Do not add a glow or drop shadow to the account chip or the Logout button.
- Do not hard-code dark-only colors if the app supports a light theme. Map the values below to existing theme tokens and provide light equivalents.

---

## 3. Design tokens (shared with the sidebar spec)

```css
:root {
  --sx-bg-bar-top:     rgba(10, 12, 17, 0.92);
  --sx-bg-bar-bottom:  rgba(10, 12, 17, 0.66);
  --sx-border:         #1B1F29;
  --sx-field-bg:       #0B0E14;   /* search, bell, toggle container */
  --sx-field-ring:     #232834;   /* search ring, toggle container ring */
  --sx-node-ring:      #2A303C;   /* bell ring, kbd border, menu node ring */
  --sx-kbd-bg:         #151922;

  --sx-text:           #A3ACBA;
  --sx-text-strong:    #F2F4F8;
  --sx-text-label:     #7E889A;
  --sx-text-muted:     #98A2B3;
  --sx-crumb-sep:      #3A4252;

  --sx-accent:         #F2455A;   /* use the app's existing red if present */
  --sx-on-accent:      #1A0509;   /* text and icons on solid accent */
  --sx-on-accent-tint: rgba(26, 5, 9, 0.22);  /* chips/tiles inside solid accent */
  --sx-red-text:       #FF8A98;
  --sx-green:          #2BD48D;

  --sx-menu-bg:        rgba(15, 18, 25, 0.96);
  --sx-menu-border:    #232834;
  --sx-menu-active:    #1D222D;   /* selected segment */

  --sx-topbar-h:       64px;
  --sx-radius:         12px;      /* rectangular controls */
}
```

**Fonts:** Inter for UI text, JetBrains Mono for breadcrumb root, numbers, kbd chips and tags. Use the app's existing fonts if they differ.

**Shape rule:** controls are **rounded rectangles** (radius 12px), not pills. Avatars are circles. Small chips/tags use radius 6 to 7px. Do not use fully rounded (pill) buttons.

**Contrast:** the dark text `--sx-on-accent` on solid accent is intentional. White on this red is below 4.5:1 at 14px. Keep dark text.

---

## 4. Top bar

### 4.1 Layout

```
┌──────────────────────────────────────────────────────────────────────────────────────┐
│ Monitor / Dashboard      [ 🔍 Search or jump to…        Ctrl K ]     ● 14.5 EPS │ 🔔 [■ SA SentinelX ADMIN ⌄] [■ Logout] │
└──────────────────────────────────────────────────────────────────────────────────────┘
   left (220px)                    center (flex, max 560)                      right cluster (gap 14)
```

| Property | Value |
|---|---|
| Height | 64px, full width of the content area (sticky/fixed as it is today) |
| Padding | `0 24px 0 32px` |
| Layout | flex row, `align-items:center`, gap 24px |
| Background | vertical gradient `--sx-bg-bar-top` -> `--sx-bg-bar-bottom` (keep a backdrop blur if the app already uses one) |
| Bottom border | 1px `--sx-border` |
| Bottom accent line | 1px, absolute at the bottom, `linear-gradient(90deg, transparent 0%, accent@0 40%, accent@55% 85%, accent@0 100%)` |

### 4.2 Breadcrumb (left)

- Fixed width 220px, `white-space:nowrap`.
- Root segment: mono 13px/500, `--sx-text-label`. Separator `/`: `--sx-crumb-sep`. Current page: Inter 14px/600, `--sx-text-strong`, `aria-current="page"`.
- The root segment is the **sidebar group name** of the current route (Monitor, Investigate, Operate). For Administration, UI Audit & Repair and Settings use `System`. Derive it from the same nav config as the sidebar so they cannot drift.
- Wrap in `<nav aria-label="Breadcrumb">`. Make the root segment a link only if it already was one.

### 4.3 Search (center)

- A button/field that opens the existing search or command palette. Centered, `width:100%; max-width:560px`.
- Height 42px, radius 12px, background `--sx-field-bg`, inset 1px ring `--sx-field-ring`, padding `0 8px 0 16px`, gap 12px.
- Search icon 16px (stroke 1.9), `--sx-text-label`. Placeholder "Search or jump to…" Inter 14px/500, `--sx-text-label`.
- Right: kbd chip. Mono 11px/600, letter-spacing 0.04em, text `--sx-text-muted`, bg `--sx-kbd-bg`, 1px border `--sx-node-ring`, radius 7px, padding `6px 9px`. Text is `Ctrl K` (use the platform's modifier, for example `⌘ K` on macOS).
- Focus-visible: ring changes to accent@45% plus a 2px accent outline offset 2px.

### 4.4 Right cluster (gap 14px)

**a) Pipeline status**, an inline stat with no box: 8px green dot (`--sx-green`, ring `0 0 0 3px green@18%`), EPS number (mono 13px/600, `--sx-text-strong`), "EPS" (mono 10px/600, tracking 0.1em, `--sx-text-label`). `role="status"`, with an `aria-label` such as "Pipeline healthy, 14.5 events per second". Variants: Degraded (amber dot), Offline (red dot, number replaced by an em dash). Use whatever status values exist today.

**b) Divider:** 1px x 24px, `--sx-border`.

**c) Notifications (bell):** 40x40, radius 12px, bg `--sx-field-bg`, inset 1px ring `--sx-node-ring`, icon 17px (stroke 1.85) `--sx-text`. Unread indicator: 9px accent dot at `top:8px; right:9px` with a 2px ring in `--sx-field-bg`. `aria-label` reflects state ("Notifications, unread"). Opens the existing notifications UI. Hover: slight brightness lift.

**d) Account chip (solid red):**

| Property | Value |
|---|---|
| Size | height 44px, radius 12px, padding `0 12px 0 6px`, gap 10px |
| Background | **solid `--sx-accent`**, `box-shadow:none` (no glow, no ring) |
| Text | Inter 14px/600, `--sx-on-accent` |
| Avatar | 32px circle, bg `--sx-on-accent-tint`, initials mono 12px/600 `--sx-on-accent` (or the user's photo if set, same 32px circle) |
| Name | the user's short display name (mockup: "SentinelX") |
| Role tag | mono 9.5px/600, tracking 0.1em, bg `--sx-on-accent-tint`, text `--sx-on-accent`, radius 6px, padding `4px 6px` |
| Chevron | 14px, stroke 2, `--sx-on-accent`; rotates 180 degrees while the menu is open |
| ARIA | `aria-haspopup="menu"`, `aria-expanded` |

**e) Logout button (solid red):**

| Property | Value |
|---|---|
| Size | height 44px, radius 12px, padding `0 16px 0 6px`, gap 10px |
| Background | **solid `--sx-accent`**, `box-shadow:none` |
| Text | "Logout", Inter 14px/600, `--sx-on-accent` |
| Icon tile | 32x32, radius 9px, bg `--sx-on-accent-tint`, log-out icon 15px (stroke 1.9) `--sx-on-accent` |
| Action | the existing sign-out function |

**Interaction states for d) and e):** hover `filter:brightness(1.08)`, active `brightness(0.95)`, focus-visible a 2px `--sx-text-strong` outline at 2px offset (the default accent outline would be invisible on red). No glow in any state.

### 4.5 Removed from the bar

- The separate sun/moon **theme icon button** (now in the account menu).
- The boxed **"Pipeline:" chip** (replaced by the inline stat in 4.4a).

---

## 5. Account menu

Anchored to the account chip, **aligned to the chip's right edge**, 10px below the bar (do not use a fixed pixel offset, because the Logout button sits to the right of the chip). Width 328px. Use the app's existing popover mechanism where possible.

| Property | Value |
|---|---|
| Container | radius 18px, bg `--sx-menu-bg`, 1px border `--sx-menu-border`, shadow `0 24px 60px rgba(0,0,0,.6)`, `overflow:hidden`, `role="menu"` |
| Open/close | click chip to toggle; close on outside click and `Esc`; focus returns to the chip |
| Keyboard | arrow keys move between items; `Home`/`End` jump; `Enter`/`Space` activate |

### 5.1 Header (padding `18px 18px 16px`, gap 14px)

- **Avatar button** 56px circle (bg accent@15%, inset 1px ring accent@40%, initials mono 18px/600 `--sx-red-text`, or the user photo). A **camera badge** sits at its bottom-right: 22px circle, solid accent, dark camera icon 12px, 3px ring in the menu bg color, offset `-3px`. Clicking the avatar opens the **existing profile-photo upload**. `aria-label="Change profile picture"`.
- Name: 16px/700, `--sx-text-strong`, single line, truncate with ellipsis. Role tag next to it: mono 9.5px/600, text `--sx-red-text`, bg accent@12%, radius 6px.
- Email: mono 12px/500, `--sx-text-muted`, ellipsis on overflow.
- The old **"Upload Profile Photo" row and the "Change profile picture" link are removed**. The avatar is the single entry point.

Divider: 1px `--sx-border`.

### 5.2 Actions (padding 8px, gap 2px)

Each row: height 44px, radius 12px. Leading **icon tile** 30x30, radius 9px, bg `--sx-field-bg`, inset 1px ring `--sx-node-ring`, icon 15px (stroke 1.85) `--sx-text`. Label Inter 14px/500, `--sx-text`.

1. **Appearance:** a row with a **segmented control** on the right: container padding 3px, radius 10px, bg `--sx-field-bg`, inset 1px ring `--sx-field-ring`. Two options, **Dark** (moon icon) and **Light** (sun icon): height 26px, padding `0 10px`, radius 8px, Inter 12px/600, icons 13px. Selected: bg `--sx-menu-active`, text `--sx-text-strong`. Unselected: transparent, `--sx-text-muted`. Each is a button with `aria-pressed`; use the **existing theme switch** function. This row is not a `menuitem`; the two buttons are.
2. **Command palette:** a `menuitem`. Right side shows the same kbd chip as in 4.3. Opens the existing palette.

Divider: 1px `--sx-border`.

### 5.3 Sign out (padding 8px)

A `menuitem` row, height 44px, radius 12px, bg accent@8%, label Inter 14px/600 `--sx-red-text`. Icon tile: 30x30, radius 9px, bg accent@15%, inset 1px ring accent@30%, log-out icon 15px. Calls the same sign-out function as the Logout button.

---

## 6. Icons

Use the app's existing icons where they exist. Otherwise, with Lucide (or equivalent), stroke style, round caps and joins:

| Use | Lucide name |
|---|---|
| Search | `search` |
| Notifications | `bell` |
| Chevron | `chevron-down` |
| Camera badge | `camera` |
| Appearance dark / light | `moon` / `sun` |
| Command palette | `terminal` |
| Logout / Sign out | `log-out` |

---

## 7. Responsive

| Width | Behavior |
|---|---|
| Below about 1200px | Hide the "EPS" caption; keep the dot and number. Shrink the breadcrumb width to fit |
| Below about 1000px | Search collapses to a 42px icon button (opens the palette). The account chip shows the avatar only (hide name and role tag). Logout becomes icon-only, 44x44, still solid red |
| Mobile (existing breakpoint) | Follow the app's existing mobile header pattern. Do not invent a new one |

---

## 8. Accessibility

- Contrast of at least 4.5:1 for all text (the token values are chosen for this).
- Everything is keyboard reachable in visual order: breadcrumb, search, notifications, account chip, Logout.
- Icon-only controls have `aria-label`s. The menu uses `role="menu"` and `menuitem`.
- Respect `prefers-reduced-motion`: no transition on menu open beyond opacity.

---

## 9. Acceptance checklist

- [ ] Search, notifications, theme switching, photo upload and sign-out all behave as before.
- [ ] Bar layout matches section 4: breadcrumb, centered search, inline EPS stat, bell, account chip, Logout.
- [ ] The breadcrumb root comes from the sidebar's nav config and is correct for every route.
- [ ] Account chip and Logout are **solid red with dark text and no glow or shadow** in every state.
- [ ] No pill-shaped buttons: controls are 12px rounded rectangles; only avatars are circles.
- [ ] The standalone theme icon and the boxed "Pipeline:" chip are gone; nothing else was lost.
- [ ] The menu is anchored to the right edge of the account chip and does not overlap Logout.
- [ ] The avatar is the only profile-photo entry point, with a working camera badge.
- [ ] The Appearance toggle reflects and changes the real theme. Both themes still look right.
- [ ] Menu keyboard behavior: `Esc` closes, arrow keys navigate, focus returns to the chip.
- [ ] Responsive behavior matches section 7.
- [ ] No unrelated files or components changed. List the touched files at the end.

## 10. Visual reference

The design canvas **"SentinelX Sidebar Redesign"** has the board **"Top bar redesign with account menu open"**. If screenshots of it are attached, treat them as the visual source of truth.
