# SentinelX Sidebar: "Kill-Chain Spine" Design Spec

> **For the implementing agent:** This is a visual and structural redesign of the existing sidebar only. Before writing code, inspect the repo, find the current sidebar component, and note the framework, styling approach (Tailwind, CSS modules, styled-components or plain CSS), icon library and router. Implement in the existing stack and follow its conventions. Do not add new frameworks. CSS in this file is a spec to translate, not code to paste blindly. Do not touch anything outside the sidebar (and the layout offsets that depend on its width).

---

## 1. Goals

| # | Goal | Why |
|---|------|-----|
| 1 | Replace 7 chevron-headed sections with 3 quiet groups | Current headers take as much space as the pages |
| 2 | Show where the user is in the investigation flow | A vertical "spine" lights up to the active page |
| 3 | Make live counts and engine status glanceable | SOC analysts need signal at a glance |
| 4 | Keep a clean collapsed icon rail | Same grouping, labels on hover |

## 2. Hard constraints

- Keep **every existing route, link target, permission check and role gate**. Only presentation and grouping change.
- The active item comes from the **current route**, never hard-coded. (The mockups show MITRE ATT&CK active only as an example.)
- Badge numbers (Alerts, Incidents) come from **existing live data**. The values 3 and 1 in the mockups are samples.
- Engine status and EPS come from the **existing pipeline/status source** used by the top bar. Do not invent a data source.
- Reuse the existing collapse-state mechanism, including persistence if present.
- Only **one** collapse toggle: in the header. Remove the duplicate one from the footer.
- Do not remove the top bar's "Pipeline: EPS" chip without asking.

---

## 3. Information architecture

| Group label | Items (in order) |
|---|---|
| **MONITOR** | Dashboard, Alerts `[badge]`, Incidents `[badge]` |
| **INVESTIGATE** | Events, Endpoints, Log Sources, Threat Intelligence, MITRE ATT&CK, Detection Rules |
| **OPERATE** | Playbooks, Reports |
| *System cluster (pinned bottom, no spine)* | Administration, UI Audit & Repair, Settings |

Old to new: *Overview* -> Monitor. *Security Operations* -> Monitor (Alerts, Incidents). *Endpoints*, *Log Sources*, *Threat Intelligence*, *Investigation* -> Investigate. *Automation* and *Reports* -> Operate. *Administration* group -> system cluster.

If the sidebar is driven by a config array, change the **config shape** (groups + items) instead of hand-writing markup.

---

## 4. Design tokens

Map to the existing theme where tokens already match.

```css
:root {
  --sx-sidebar-bg:   #080A0F;
  --sx-border:       #1B1F29;
  --sx-node-bg:      #0B0E14;
  --sx-node-ring:    #2A303C;
  --sx-card-bg:      rgba(17, 21, 28, 0.85);

  --sx-text:         #A3ACBA;   /* item text and icons */
  --sx-text-strong:  #F2F4F8;   /* active item, wordmark, numbers */
  --sx-text-label:   #7E889A;   /* group labels, secondary */
  --sx-text-system:  #98A2B3;   /* system cluster */

  --sx-accent:       #F2455A;   /* use the app's existing red if present */
  --sx-amber:        #F5B73B;
  --sx-red-text:     #FF8A98;
  --sx-green:        #2BD48D;

  --sx-spine-base:   #232834;

  --sx-w-expanded:   264px;
  --sx-w-collapsed:  72px;
  --sx-header-h:     68px;
}
```

**Accent-derived colors** (compute from `--sx-accent` so theme changes propagate):

| Use | Value |
|---|---|
| Logo tile fill / border | accent @ 12% / accent @ 35% |
| Active row background (expanded) | horizontal gradient, accent @ 18% -> accent @ 6% |
| Active node halo | `0 0 0 4px accent@20%, 0 0 22px accent` |
| Ambient glow on sidebar | radial gradients: accent @ 15% top-right, accent @ 10% bottom-left |
| Spine lit gradient | accent @ 12% (top) -> accent (at active item) |

**Typography:** Inter for UI, JetBrains Mono for group labels, badges and numbers. If the app already ships other fonts, use those.

| Role | Spec |
|---|---|
| Wordmark | 17px / 700, tracking -0.01em; the "X" in accent |
| Item label | 14px / 500 (active: 600) |
| System item label | 13px / 500 |
| Group label | mono 10.5px / 600, uppercase, letter-spacing 0.12em |
| Badge | mono 11px / 600 |
| EPS value | mono 15px / 600 (collapsed: 11px) |

All text on the sidebar must stay at least **4.5:1** contrast. These values already do; do not dim them.

---

## 5. Expanded sidebar (264px wide)

### 5.1 Layout

```
┌─────────────────────────────┐
│ Header (68px)               │  logo tile · SentinelX · SOC pill · collapse button
├─────────────────────────────┤
│ MONITOR                     │  group label (30px tall, first group)
│  ●  Dashboard               │  row 40px
│  ●  Alerts            [3]   │
│  ●  Incidents         [1]   │
│ INVESTIGATE                 │  group label (34px tall)
│  ●  Events                  │
│  ●  Endpoints               │
│  ●  Log Sources             │
│  ●  Threat Intelligence     │
│  ◉  MITRE ATT&CK            │  active
│  ●  Detection Rules         │
│ OPERATE                     │
│  ●  Playbooks               │
│  ●  Reports                 │
│            (flex spacer)    │
│ ───────────────             │
│  Administration             │  system rows 34px, no spine
│  UI Audit & Repair          │
│  Settings                   │
│ ┌─────────────────────────┐ │
│ │ ● SOC Engine     14.5   │ │  status card
│ │   Online          EPS   │ │
│ │ ~~~~ sparkline ~~~~     │ │
│ └─────────────────────────┘ │
└─────────────────────────────┘
```

Sidebar: full viewport height, `display:flex; flex-direction:column`, bg `--sx-sidebar-bg`, 1px right border `--sx-border`, plus the ambient glow. The nav area scrolls if the viewport is short; the system cluster and status card stay pinned.

### 5.2 Header (68px)

- Logo tile 36x36, radius 10, accent-tinted fill and border. Use the **existing logo asset** (the mockup shows a placeholder shield).
- Wordmark "SentinelX" (X in accent) and a **SOC pill**: mono 10px, 1px border `--sx-node-ring`, fully rounded, padding 4px 7px.
- Collapse button 32x32, radius 8, icon color `--sx-text-label`.
- 1px bottom border `--sx-border`.

### 5.3 Nav row

| Property | Value |
|---|---|
| Height | 40px, full width, radius 20px (pill) |
| Layout | flex, `align-items:center`, gap 12px, padding-right 10px |
| Node | 30x30 circle, bg `--sx-node-bg`, inset 1px ring `--sx-node-ring`, icon 15px, stroke 1.85, centered |
| Label | 14px / 500, `--sx-text`, `flex:1` |
| Hover | slight brightness lift, no layout shift |
| Focus-visible | 2px accent outline, offset 2px |

**Active row** (`aria-current="page"`):

- Row background: horizontal gradient accent@18% -> accent@6%
- Node: solid accent fill, dark icon `#1A0509`, stroke 2, halo `0 0 0 4px accent@20%, 0 0 22px accent`
- Label: `--sx-text-strong`, weight 600

### 5.4 Group label

Mono uppercase, `--sx-text-label`, left padding **42px** (aligns with the text column: node 30 + gap 12). Height 30px for the first group, 34px for the others. No chevron, no collapse behavior.

### 5.5 Badges

Pill: min-width 22, height 20, radius 10, padding 0 6, centered, mono 11/600.

| Badge | Background | Text |
|---|---|---|
| Alerts | amber @ 14% | `--sx-amber` |
| Incidents | `#F2455A` @ 18% | `--sx-red-text` |

Hide at 0. Show `99+` above 99.

### 5.6 The spine (signature element)

A 2px vertical line runs through the node centers **from Dashboard to Reports**, drawn **behind** the nodes (nodes have opaque backgrounds) and alongside the group labels.

- **Base line:** `--sx-spine-base`.
- **Lit segment:** from the first node down to the **active** node's center, gradient accent@12% -> accent. Below the active node the line stays base color.
- X position: center of the node column. Expanded: nav has 12px side padding and nodes are 30px, so `left = 12 + 15 - 1 = 26px` from the sidebar edge.

**Implementation (important):** do **not** hard-code a pixel height for the lit segment. Draw the spine **per item**: each row renders a 2px connector from its top edge to its node center, and from its node center to its bottom edge. Segments for items at or before the active item use the lit style; later ones use the base style. The first item has no upward segment; the last has no downward segment. Group-label elements draw the same segment in their gap, lit or base by the same rule. This stays correct when badges, labels or item counts change and needs no JS measurement.

### 5.7 System cluster

Separated by a 1px `--sx-border` divider (inset 12px). Rows: height 34, radius 9, padding 0 12px, gap 12, icon 16px / stroke 1.75, label 13px/500 in `--sx-text-system`. **No spine, no nodes.** Same hover and focus. Active state: `--sx-text-strong` label, accent icon, accent@10% background.

### 5.8 Status card

Margin 12px, padding 12px, radius 12, bg `--sx-card-bg`, 1px border `--sx-border`.

- Left: green dot (8px, `--sx-green`, ring `0 0 0 3px green@18%`), "SOC Engine" (13/600, `#E4E8EF`) over the status word (11/500, `--sx-text-label`).
- Right: EPS number (mono 15/600) over "EPS" caption (mono 9.5/600, tracking 0.1em, `--sx-text-label`).
- Below: 24px-tall sparkline, 1.5px stroke `--sx-green`, non-scaling stroke, no fill.
- **Variants:** Online (green dot), Degraded (amber dot), Offline (red dot, EPS shows an em dash). Use whatever status values the app already exposes.

---

## 6. Collapsed rail (72px wide)

Same data and grouping, labels hidden.

| Part | Spec |
|---|---|
| Header | 68px tall, logo tile centered, same bottom border |
| Item wrapper | 44x44, centered, `position:relative` |
| Node (button) | 36x36 circle, same colors as expanded, icon 16px |
| Group separation | 16px vertical gap between groups (spine continues through) |
| Spine | 2px, `left = 35px`, same per-item segment technique and lit/base rule |
| Badge | 16px-high pill at the node's top-right (`top:0; right:-2px`). Alerts: amber bg, `#1A1200` text. Incidents: `#F2455A` bg, `#1A0509` text. Mono 10px/600 |
| Active node | solid accent fill, dark icon, same halo |
| System cluster | 3 icon buttons 40x38, radius 10, icon 18px, under a 24px divider |
| Status chip | 48px wide: green dot over EPS number (mono 11px), radius 10, `--sx-card-bg` |
| Expand button | 32x32, bottom of the rail |

### 6.1 Hover and focus label

On hover **or keyboard focus** of any node, show a label to the right: height 34, radius 17, bg `#171B24`, 1px border `--sx-node-ring`, shadow `0 8px 24px rgba(0,0,0,.5)`, text 13px/600 `--sx-text-strong`, `white-space:nowrap`, vertically centered on the node, 10px from the rail edge. It must not be clipped: avoid `overflow:hidden` on the rail axis the label extends into, or render it in a portal. Add a small mono shortcut chip only if the app has real shortcuts (the "G M" in the mockup is a placeholder).

Every icon-only control needs an `aria-label` that includes its badge count (for example "Alerts, 3 open").

---

## 7. Icons

Use the app's existing icons for these items where they exist. Otherwise, with Lucide (or equivalent), stroke-based, 1.75 to 2 width, round caps and joins:

| Item | Lucide name |
|---|---|
| Dashboard | `layout-grid` |
| Alerts | `triangle-alert` |
| Incidents | `shield-alert` |
| Events | `activity` |
| Endpoints | `server` |
| Log Sources | `database` |
| Threat Intelligence | `globe` |
| MITRE ATT&CK | `layers` |
| Detection Rules | `cpu` |
| Playbooks | `workflow` |
| Reports | `file-text` |
| Administration | `users` |
| UI Audit & Repair | `shield-check` |
| Settings | `settings` |
| Collapse / expand | `panel-left-close` / `panel-left-open` |

---

## 8. Behavior and accessibility

- Expanded <-> collapsed: animate width 180-220ms ease-out; fade labels and badges. The spine follows the rows, so it needs no separate animation.
- Tooltip: fade plus at most 4px translate over 120ms.
- Honor `prefers-reduced-motion` (no width animation).
- Nav items are real links (or the app's existing link component). Tab order follows visual order; the tooltip also appears on focus.
- Wrap in `<nav aria-label="Primary">`. The active link has `aria-current="page"`. Spine and halos are `aria-hidden`.
- Below the app's existing small-screen breakpoint, keep the **existing** mobile/drawer behavior and use the expanded layout inside it.
- Update only the page offsets tied to sidebar width (264px expanded, 72px collapsed).

---

## 9. Acceptance checklist

- [ ] All 14 original destinations still work, with the same routes and permission rules.
- [ ] Items sit in the 3 groups plus system cluster exactly as in section 3.
- [ ] The active item follows the route; the spine is lit from the top down to it and dim below.
- [ ] The spine uses per-item segments with no hard-coded heights; adding or removing an item does not break it.
- [ ] Alerts and Incidents badges show live data, hide at 0 and cap at `99+`.
- [ ] The status card shows real engine state and EPS, including degraded and offline variants.
- [ ] Only one collapse toggle exists.
- [ ] The collapsed rail shows unclipped labels on hover and keyboard focus.
- [ ] All icon-only buttons have `aria-label`s that include badge counts.
- [ ] Text contrast is at least 4.5:1; focus rings are visible.
- [ ] `prefers-reduced-motion` is honored.
- [ ] No unrelated files or components were changed. List the touched files at the end.
