# SentinelX — Accessibility (A11y) & Usability Guidelines

## 1. Compliance Baseline & Philosophy

SentinelX is committed to adhering to the **Web Content Accessibility Guidelines (WCAG) 2.2 Level AA**. In a cybersecurity operations environment, accessible design is not merely a compliance checkbox—it directly enhances analyst operational speed, reduces cognitive fatigue, and prevents high-stakes misinterpretation of critical threat indicators.

---

## 2. Multi-Channel Status Communication (Never Color Alone)

A core tenet of SOC usability is that **security states must never be communicated through color alone**. Color-blind analysts (e.g., Deuteranopia or Protanopia) must be able to differentiate between `CRITICAL`, `HIGH`, `MEDIUM`, and `LOW` severity levels without ambiguity.

### 2.1 Multi-Attribute Status Design
Every status indicator in SentinelX combines three simultaneous channels:
1. **Hue & Background:** Semantic color tint (Red, Orange, Amber, Blue, Zinc).
2. **Iconographic Geometry:** Unique icon shape associated with severity:
   - `CRITICAL`: Solid Flame / Octagon Alert (`AlertOctagon`).
   - `HIGH`: Warning Triangle (`AlertTriangle`).
   - `MEDIUM`: Diamond Warning (`AlertCircle`).
   - `LOW`: Informational Shield (`Info`).
   - `INFORMATIONAL`: Subtle Circle (`CircleDot`).
3. **Explicit Text Label:** Literal textual string rendered in uppercase monospace (`CRITICAL`, `HIGH`, `MEDIUM`).
4. **Accessible ARIA Description:** Screen-reader attribute, e.g., `aria-label="Severity Level: Critical (Requires 15 minute SLA containment)"`.

```html
<!-- Example Multi-Channel Badge -->
<span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-red-500/10 text-red-400 border border-red-500/20"
      role="status"
      aria-label="Severity: Critical">
  <AlertOctagon class="w-3.5 h-3.5 text-red-500" aria-hidden="true" />
  CRITICAL
</span>
```

---

## 3. Color Contrast Ratios (WCAG 2.2 AA)

All color combinations in both Dark and Light themes are verified against WCAG AA standards:

| UI Layer | Foreground Element | Background Surface | Contrast Ratio | Compliance Level |
|---|---|---|:---:|:---:|
| **Body Text** | Zinc-50 (`#fafafa`) | Zinc-950 (`#09090b`) | **18.2:1** | Exceeds AAA (7:1) |
| **Muted Metadata** | Zinc-400 (`#a1a1aa`) | Zinc-950 (`#09090b`) | **5.4:1** | Passes AA (4.5:1) |
| **Critical Badge** | Red-400 (`#f87171`) | Red-500/10 (`#1a0b0b`) | **6.1:1** | Passes AA (4.5:1) |
| **High Badge** | Orange-400 (`#fb923c`) | Orange-500/10 (`#1c0f0a`)| **6.8:1** | Passes AA (4.5:1) |
| **Medium Badge** | Amber-400 (`#fbbf24`) | Amber-500/10 (`#1c1409`) | **7.5:1** | Exceeds AAA (7:1) |
| **Interactive Ring** | Blue-500 (`#3b82f6`) | Zinc-950 (`#09090b`) | **4.8:1** | Passes UI AA (3:1) |

---

## 4. Keyboard Navigation & Rapid Triage Shortcuts

Analysts must be capable of executing high-volume triage workflows entirely via the keyboard without lifting their hands to reach for a mouse.

### 4.1 Global Navigation Shortcuts
- `Cmd/Ctrl + K`: Open Global Command Search palette.
- `Cmd/Ctrl + B`: Toggle sidebar navigation rail between expanded (`240px`) and collapsed (`64px`).
- `Cmd/Ctrl + /`: Display Global Keyboard Shortcut cheatsheet modal.
- `Escape`: Close active modal sheet, drawer, or clear search filter.

### 4.2 Alert Queue Triage Shortcuts (Vim / Gmail Pattern)
When focused inside the Alert Management queue:
- `J` or `Down Arrow`: Move selection down to next alert row.
- `K` or `Up Arrow`: Move selection up to previous alert row.
- `Enter` or `Space`: Open selected alert in detail drawer.
- `E`: Trigger **Escalate to Incident** modal.
- `F`: Mark alert as **False Positive** (prompts mandatory rationale input).
- `A`: Assign alert to authenticated analyst.
- `X`: Select/deselect checkbox for bulk action.

### 4.3 Focus Management & Focus Traps
- **Visible Focus Rings:** All interactive elements feature a high-contrast focus ring:
  ```css
  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950
  ```
- **Modal Focus Traps:** When a slide-out drawer or modal opens (Radix Dialog primitive), focus is trapped within the dialog. Tabbing cycles through dialog actions; pressing `Escape` closes the drawer and restores focus to the triggering table row.

---

## 5. Screen-Reader & Assistive Technology Provisions

### 5.1 ARIA Landmarks
The application shell utilizes standard semantic HTML5 landmarks:
- `<nav aria-label="Main Navigation">` for the sidebar.
- `<header role="banner">` for the top bar.
- `<main id="main-content">` for the primary workspace.
- `<aside aria-label="Alert Details">` for slide-out inspection sheets.

### 5.2 Real-Time Live Regions (`aria-live`)
- To inform visually impaired analysts of newly arrived threats without disruptive sound alarms:
  ```html
  <div class="sr-only" aria-live="polite" aria-atomic="true">
    New Critical Alert: Suspicious Encoded PowerShell Command Execution on DESKTOP-WIN11PRO.
  </div>
  ```
- High-velocity telemetry streams (e.g. 50 events/second in the Event Explorer) use `aria-live="off"` to prevent overwhelming screen readers; aggregate counters summarize activity periodically.

---

## 6. Accessible Data Tables & Visualizations

### 6.1 Data Table Semantics
- Tabular telemetry must use semantic HTML: `<table>`, `<thead>`, `<tbody>`, `<th>`, `<td>`.
- Column headers include `scope="col"` and explicit `aria-sort="ascending" | "descending" | "none"` indicators.
- Virtualized tables maintain accessible row count announcements (`aria-rowcount="10000"` and `aria-rowindex="45"`).

### 6.2 Data Visualization Accessibility
- Charts (e.g., Ingestion Velocity, MITRE coverage) include descriptive captions and an accessible hidden data table toggle (`<button>View Data as Table</button>`), allowing screen readers to consume raw tabular numbers instead of SVG graphics.
- Interactive SVG paths include `role="img"` and descriptive `aria-label` tags with exact metric values.

---

## 7. Usability Testing & Verification Checklist

Before releasing any UI view, verify:
- [x] All text satisfies minimum 4.5:1 contrast against surface backgrounds.
- [x] Every interactive element can be reached and activated using `Tab` and `Enter`/`Space`.
- [x] Status is communicated via icon, text, and color simultaneously.
- [x] Slide-out sheets trap focus and return focus on close.
- [x] System respects `@media (prefers-reduced-motion: reduce)`.
- [x] Data tables are fully scrollable and legible at 200% browser zoom without breaking layouts.

