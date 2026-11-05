# SentinelX — UI/UX Design Guidelines & Motion Strategy

## 1. Design Philosophy: The Professional SOC Aesthetic

The SentinelX user interface is engineered specifically for cybersecurity practitioners. SOC analysts and incident responders spend up to 12 hours a day monitoring telemetry, triaging alerts, and parsing complex logs. Consequently, the interface must prioritize **information density, visual clarity, low cognitive strain, and purposeful interactivity** over decorative ornamentation.

### 1.1 Core Tenets
1. **High Information Density Without Visual Clutter:** Maximize usable screen real estate. Use compact, well-proportioned typography and dense data grids rather than excessive whitespace.
2. **Deterministic Visual Hierarchy:** Use contrast, subtle borders, and precise font weights to guide the analyst's eye to high-severity threats immediately.
3. **Dark-First, Full Light-Mode Support:** Dark mode is the primary working environment for low-light SOC centers, utilizing neutral slate/zinc tones rather than pitch black `#000000` to prevent eye strain. Light mode is cleanly supported with identical contrast ratios.
4. **Anti-Template / Anti-Generic AI Aesthetics:** Strictly avoid generic AI-generated dashboard tropes: no gigantic floating gradient cards, no non-functional decorative glassmorphism, no rainbow charts, and no slow, distracting animations that delay triage decisions.
5. **Radix Primitives & shadcn/ui Foundation:** Build upon unstyled, accessible primitives ensuring full WAI-ARIA compliance, robust focus traps, and resilient keyboard navigation.

---

## 2. Emil Kowalski's Design Skills Alignment

The design and motion engineering in SentinelX directly incorporate the principles established in **Emil Kowalski's Design Skills** (`https://github.com/emilkowalski/skills.git`):

```
+-----------------------------------------------------------------------------------+
|               Emil Kowalski's Design Skills Applied in SentinelX                  |
+---------------------+-----------------------+-------------------------------------+
| GPU-Only Properties | Custom Easing Curves  | Restraint & Intentionality          |
| - opacity           | - ease-out-expo       | - No motion for motion's sake       |
| - transform:        | - physics springs     | - Instant feedback for triage       |
|   scale, translate  | - 120ms to 250ms      | - Strictly respect reduced-motion   |
+---------------------+-----------------------+-------------------------------------+
```

### 2.1 GPU-Accelerated Animation Enforcement
- **The Golden Rule:** Never animate layout-triggering properties (`width`, `height`, `top`, `left`, `margin`, `padding`). Doing so forces browser re-layout and re-paint cycles, dropping frames on data-heavy tables.
- **The Solution:** Strictly animate compositor-only properties:
  - `transform: translate3d(x, y, 0)`
  - `transform: scale(x, y)`
  - `opacity`
- When animating drawers or collapsing elements, use `Motion for React` layout animations or CSS clipping masks rather than animating CSS `height`.

### 2.2 Precise Easing Curves & Timing
- Avoid linear easings or generic `ease-in-out` which feel floaty and sluggish.
- **Micro-interactions (Buttons, tooltips, badges):** 100ms – 150ms using crisp ease-out:
  `cubic-bezier(0.16, 1, 0.3, 1)` (ease-out-expo).
- **Entrances (Alert dialogs, command palettes, sheets):** 180ms – 240ms with a slight spring or damped curve.
- **Exits:** Faster than entrances (100ms – 150ms) to clear the screen without delaying the user.

### 2.3 Motion Restraint & Interruptibility
- Animations must be **interruptible**. If an analyst rapidly switches tabs or closes an alert modal, the animation must immediately cancel or reverse without visual lag.
- Animations must **inform, not entertain**. A subtle pulse on a new critical alert communicates urgency; a spinning 3D logo wastes cognitive energy.

### 2.4 Respecting Reduced-Motion Preferences
All Motion components and CSS transitions must strictly adhere to `prefers-reduced-motion: reduce`:
```tsx
import { useReducedMotion } from "motion/react";

const shouldReduceMotion = useReducedMotion();
const transition = shouldReduceMotion 
  ? { duration: 0 } 
  : { type: "spring", stiffness: 350, damping: 25 };
```

---

## 3. Typography & Spacing System

### 3.1 Font Families
- **Primary Interface Font:** `Inter` or `Geist Sans` (High legibility at 11px–14px sizes, excellent tabular numeral support).
- **Monospace Telemetry Font:** `JetBrains Mono` or `Geist Mono` (Used for Event IDs, timestamps, IP addresses, command lines, hashes, and JSON inspect views).

### 3.2 Typographic Hierarchy
| Role | Size | Weight | Tracking | Usage |
|---|---|---|---|---|
| **Display** | 24px (1.5rem) | 600 SemiBold | -0.02em | Main module headings |
| **Section Title** | 18px (1.125rem) | 600 SemiBold | -0.015em | Panel headings, Modal titles |
| **Body Default** | 13px (0.8125rem)| 400 Regular | normal | General descriptions, analyst notes |
| **Compact Table** | 12px (0.75rem) | 400 / 500 | normal | Event log rows, table cell data |
| **Micro / Metadata**| 11px (0.6875rem)| 500 Medium | +0.02em | Badges, timestamps, status tags |
| **Code / Monospace**| 12px (0.75rem) | 400 Regular | normal | Command lines, IPs, hashes, JSON |

### 3.3 Spacing & Grid System
- Based on an 8pt base grid with a 4pt micro-grid (`0.25rem = 4px`).
- **Dense Table Padding:** `py-1.5 px-3` (6px vertical, 12px horizontal) to allow at least 15–20 log rows visible above the fold on a standard 1080p display.
- **Card Padding:** `p-4` or `p-5` with crisp `border border-border`.

---

## 4. Color Palette & Theming Strategy

SentinelX employs a balanced slate/zinc neutral foundation paired with high-contrast, universally recognizable SOC severity colors conforming to WCAG AA/AAA contrast ratios:

### 4.1 Neutral Foundations
- **Dark Theme (Default):**
  - Background Base: `#09090b` (Zinc-950)
  - Card & Panel Surface: `#121215` (Slightly elevated neutral)
  - Border & Dividers: `#27272a` (Zinc-800)
  - Subtle Muted Text: `#a1a1aa` (Zinc-400)
  - Foreground High Contrast: `#fafafa` (Zinc-50)
- **Light Theme:**
  - Background Base: `#f8fafc` (Slate-50)
  - Card & Panel Surface: `#ffffff`
  - Border & Dividers: `#e2e8f0` (Slate-200)
  - Subtle Muted Text: `#64748b` (Slate-500)
  - Foreground High Contrast: `#0f172a` (Slate-900)

### 4.2 Semantic SOC Severity Palette
| Severity | Dark Background Badge | Dark Text / Border | Meaning & SLA Context |
|---|---|---|---|
| **CRITICAL** | `bg-red-500/10` | `text-red-400 border-red-500/20` | Active compromise, ransomware, root privilege abuse (15 min SLA). |
| **HIGH** | `bg-orange-500/10` | `text-orange-400 border-orange-500/20`| Brute-force success, suspicious process spawning, IOC hit (30 min SLA). |
| **MEDIUM** | `bg-amber-500/10` | `text-amber-400 border-amber-500/20` | Failed logon bursts, abnormal service installation (2 hr SLA). |
| **LOW** | `bg-blue-500/10` | `text-blue-400 border-blue-500/20` | Routine privilege assignment, network share probe (8 hr SLA). |
| **INFORMATIONAL**| `bg-zinc-500/10` | `text-zinc-400 border-zinc-500/20` | Normal interactive logon, baseline audit telemetry (No SLA). |

---

## 5. Component Design Standards

### 5.1 Tables & Log Grids
- **Sticky Headers:** Always lock column headers during vertical scrolling.
- **Monospace Alignment:** Align numeric columns (Event ID, Port, Count) to the right using tabular figures (`font-mono tabular-nums`).
- **Row Highlighting:** Subtle hover state (`hover:bg-muted/40`); selected rows feature a 2px left border accent matching alert severity.
- **Inline Actions:** Triage buttons (Assign, Escalate, Dismiss) appear on hover or remain accessible via keyboard shortcut.

### 5.2 Modal Dialogs & Side Drawers (Sheets)
- **Alert & Event Inspection Drawers:** Slide out from the right viewport (`w-[520px]`) without displacing the main data table, allowing side-by-side comparison.
- **Backdrop:** Light blur (`backdrop-blur-sm bg-black/40`) to maintain focus without fully hiding context.

### 5.3 Metric Cards
- Standard layout: Label (11px uppercase tracking-wider), Current Metric (24px tabular-nums), Trend Sparkline/Delta (12px green/red indicator).
- Zero decorative gradients; clean borders with subtle hover elevation.

---

## 6. Motion Specification (Motion for React)

| Interaction | Trigger | Animation Parameters | Purpose |
|---|---|---|---|
| **Incoming Alert** | Socket.IO `alert:new` | `initial: { opacity: 0, y: -8, scale: 0.98 }`<br/>`animate: { opacity: 1, y: 0, scale: 1 }`<br/>`transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] }` | Instantly flags new incoming alert at top of list. |
| **Detail Drawer** | Row Click / Keyboard 'Enter' | `initial: { x: "100%" }`<br/>`animate: { x: 0 }`<br/>`exit: { x: "100%" }`<br/>`transition: { type: "spring", damping: 30, stiffness: 350 }` | Smooth sliding inspection sheet. |
| **Status Badge Transition** | Analyst updates status | `layout transition`<br/>`transition: { duration: 0.15 }` | Seamless badge morphing between `NEW` and `INVESTIGATING`. |
| **Skeletons & Loading** | Initial data fetch | Subtle CSS pulse on opacity (0.4 to 0.8 over 1.5s). No jarring shimmering waves. | Indicates loading state without distracting motion. |
| **Toast Notifications** | Action confirmation | Sonner-style spring entry from bottom-right (200ms). | Unobtrusive notification of background operations. |

---

## 7. Accessibility & Keyboard Navigation (WAI-ARIA)

1. **Global Quick Actions:** `Cmd/Ctrl + K` triggers the Global Command Palette (Jump to Incident, Search IP, Switch Theme, Navigate Module).
2. **Alert Queue Triage Keys:**
   - `J` / `K` or `Down` / `Up`: Navigate through alerts.
   - `Enter`: Open detail drawer.
   - `E`: Escalate to incident.
   - `F`: Mark as False Positive.
   - `Escape`: Close detail drawer or modal.
3. **Focus Indicators:** High-visibility focus rings (`focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`).
4. **Contrast Compliance:** All text elements meet or exceed WCAG 2.1 AA (minimum 4.5:1 for normal text, 3:1 for large text and UI components).

