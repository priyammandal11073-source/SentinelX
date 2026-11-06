# SentinelX — Reusable Component Guidelines & Specifications

## 1. Overview & Architectural Standards

All UI components in SentinelX are built on top of **Radix UI unstyled primitives** styled with **Tailwind CSS** following the **shadcn/ui** design system pattern. Components are strictly typed in TypeScript and encapsulated in `apps/web/src/components/ui/`.

### 1.1 State Matrix Standard
Every interactive component must implement five explicit visual states:
1. **Default:** Baseline resting appearance with compliant WCAG AA contrast.
2. **Hover:** Subtle background brightness change (`hover:bg-muted/80`), never aggressive color shifts.
3. **Active / Pressed:** Visual tactile depression (`active:scale-[0.98]`).
4. **Focus Visible:** High-contrast focus ring (`focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`).
5. **Disabled:** Reduced opacity (`opacity-50 cursor-not-allowed pointer-events-none`).

---

## 2. Primitive Components

### 2.1 Buttons (`<Button />`)
- **Base Style:** Inline-flex, items-center, justify-center, rounded-md, text-sm font-medium, transition-colors.
- **Variants:**
  - `default`: Primary action (e.g., "Escalate to Incident", "Create Rule"). Blue accent (`bg-primary text-primary-foreground hover:bg-primary/90`).
  - `secondary`: Secondary action (e.g., "Assign to Me", "Export"). Slate/Zinc surface (`bg-secondary text-secondary-foreground hover:bg-secondary/80`).
  - `outline`: Neutral action (e.g., "Filter", "Cancel"). Bordered (`border border-input bg-transparent hover:bg-accent hover:text-accent-foreground`).
  - `ghost`: Contextual row actions (e.g., table ellipsis, icon buttons). No border (`hover:bg-accent hover:text-accent-foreground`).
  - `destructive`: Irreversible actions (e.g., "Revoke Agent", "Delete Rule"). Crimson (`bg-destructive text-destructive-foreground hover:bg-destructive/90`).
- **Sizing Tokens:**
  - `sm`: `h-8 px-2.5 text-xs` (Table row inline actions).
  - `default`: `h-9 px-4 text-sm` (Standard forms and toolbar buttons).
  - `lg`: `h-10 px-6 text-sm` (Primary modal submit buttons).
  - `icon`: `h-8 w-8 p-0` (Square icon-only action button).

### 2.2 Text Inputs & Search Fields (`<Input />`)
- **Base Style:** Full width, rounded-md, border border-input, bg-background px-3 py-1.5 text-sm, placeholder:text-muted-foreground.
- **Variants:**
  - `standard`: Single-line text input for forms.
  - `search`: Prefix search icon (`w-4 h-4 text-muted-foreground`), suffix clear button (`Esc`), and quick shortcut badge (`Cmd+K`).
  - `monospace`: Code-oriented inputs (hashes, IP addresses, regex expressions) rendered in `font-mono text-xs`.
- **States:** Focus ring highlights in primary blue; error states render a crisp red border (`border-red-500 focus-visible:ring-red-500/30`).

### 2.3 Badges & Status Indicators (`<Badge />`)
- **Severity Badges:**
  - `CRITICAL`: `bg-red-500/10 text-red-400 border border-red-500/20 font-mono text-[11px] font-semibold tracking-wider`
  - `HIGH`: `bg-orange-500/10 text-orange-400 border border-orange-500/20 font-mono text-[11px] font-semibold tracking-wider`
  - `MEDIUM`: `bg-amber-500/10 text-amber-400 border border-amber-500/20 font-mono text-[11px] font-semibold tracking-wider`
  - `LOW`: `bg-blue-500/10 text-blue-400 border border-blue-500/20 font-mono text-[11px] font-semibold tracking-wider`
  - `INFORMATIONAL`: `bg-zinc-500/10 text-zinc-400 border border-zinc-500/20 font-mono text-[11px] font-semibold tracking-wider`
- **Agent Health Status Dot:**
  - `ONLINE`: Green pinging dot (`w-2 h-2 rounded-full bg-emerald-500`) with text "ONLINE".
  - `OFFLINE`: Red static dot (`w-2 h-2 rounded-full bg-rose-500`) with text "OFFLINE".
  - `DEGRADED`: Amber pulse dot (`w-2 h-2 rounded-full bg-amber-500`) with text "DEGRADED".
- **MITRE Technique Tag:**
  - Pill badge with technique ID in monospace and name in sans-serif: `[ T1110 | Brute Force ]`.

### 2.4 Tabs (`<Tabs />`)
- **Pill Tabs (Queue & Module Filter):** Minimal rounded container with animated indicator pill moving between active states (`NEW (12)`, `UNDER_INVESTIGATION (4)`, `CLOSED (140)`).
- **Underline Tabs (Incident Workspaces):** Clean bottom border with an animated 2px active indicator line.

---

## 3. Data Presentation & Tables

### 3.1 High-Density Telemetry Table (`<DataTable />`)
Designed specifically for high-throughput security event logs:
- **Sticky Header:** Locked `z-10 bg-surface border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted-foreground`.
- **Row Height:** Exact `32px` or `36px` to prevent layout shifts.
- **Monospace Alignment:** IP addresses, Event IDs, PIDs, and ISO timestamps are right-aligned or left-aligned using monospace tabular numbers (`font-mono tabular-nums`).
- **Row Hover & Selection:** Subtle background change (`hover:bg-muted/40`); selected rows feature a 2px left-border accent matching alert severity.
- **Virtualization:** Uses TanStack Virtual to handle 10,000+ rows smoothly at 60 FPS without DOM bloat.

### 3.2 Filter & Facet Toolbar (`<FilterBar />`)
- **Components:**
  - Date/Time Range Preset Picker (`Last 15m`, `Last 1h`, `Last 24h`, `Custom UTC`).
  - Active Filter Chips (e.g., `Event ID: 4625 [x]`, `Host: DESKTOP-WIN11 [x]`).
  - Clear All Filters button.
  - Live Ingestion Pause/Resume toggle button.

---

## 4. Drawers, Modals & Detail Sheets

### 4.1 Alert Triage Sheet (`<AlertDetailSheet />`)
- **Geometry:** Slides out from the right viewport boundary (`w-[540px]`), overlaying the screen without unmounting or re-rendering the underlying data table.
- **Header:** Severity badge, Alert ID (`alt_84b1f92a`), creation timestamp, and quick-action bar (Assign, Escalate, False Positive).
- **Body Tabs:**
  - **Overview:** Rule name, description, MITRE technique tags, affected asset summary.
  - **Triggering Events:** Compact list of raw event IDs that matched the rule condition.
  - **Forensic Context:** Host specifications, user identity, process lineage tree.
  - **Triage Notes:** Chronological list of analyst notes with markdown support.

### 4.2 Raw JSON / XML Inspector (`<CodeInspector />`)
- **Purpose:** Deep forensic examination of raw Windows/Linux event strings.
- **Features:**
  - Dark terminal theme (`bg-zinc-950 text-zinc-100 font-mono text-xs p-4 rounded-md`).
  - One-click "Copy JSON" button with temporary checkmark feedback.
  - Collapsible JSON nodes.
  - High-speed search input to highlight matching keys or regex terms.

---

## 5. Visualizations & Metric Cards

### 5.1 Metric Summary Card (`<MetricCard />`)
- **Structure:**
  - Top: Uppercase metadata label (`text-[11px] font-semibold text-muted-foreground tracking-wider`).
  - Middle: Primary metric value (`text-2xl font-bold font-mono tabular-nums`).
  - Bottom: Trend delta badge (`+14% vs yesterday` in green/red) or small inline sparkline.
- **Restraint:** No non-functional background gradients or 3D elevation. Clean 1px border.

### 5.2 Security Charts (`<Chart />`)
Built with Recharts or lightweight SVG paths:
- **Ingestion Velocity:** Smooth line chart showing events per second (EPS) over time.
- **MITRE Tactic Distribution:** Horizontal bar chart displaying detected techniques categorized by tactic.
- **Tooltips:** Compact, dark floating popover with exact timestamps and integer event counts (`bg-surface-elevated border border-border text-xs`).

---

## 6. Feedback & Loading States

### 6.1 Skeleton Loaders (`<Skeleton />`)
- **Design:** Neutral pulsing block (`bg-muted/60 animate-pulse rounded`).
- **Application:** Rendered as skeleton table rows (mimicking text columns) during initial API queries to prevent cumulative layout shift (CLS).

### 6.2 Toast Notifications (`<Toast />`)
- **Implementation:** Powered by Sonner.
- **Positioning:** Bottom-right viewport (`bottom-4 right-4`).
- **Variants:** Success (Green icon), Error (Red icon with error code), Warning, and Live Alert toast with one-click "View Alert" button.

