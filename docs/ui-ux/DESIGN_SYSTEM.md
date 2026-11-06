# SentinelX — Visual Design System & Design Tokens

## 1. Brand Identity & Visual Direction

### 1.1 The "Professional Security Operations" Aesthetic
SentinelX is engineered specifically for cyber defense practitioners—Tier 1–3 SOC Analysts, Incident Responders, and Detection Engineers. Analysts operate in sustained, high-tempo, cognitively demanding environments for shifts lasting up to 12 hours. Consequently, the user interface rejects consumer dashboard ornamentation in favor of:

1. **High Information Density Without Visual Noise:** Maximize usable screen real estate. Use compact, well-proportioned typography and compact data tables rather than oversized cards and gratuitous whitespace.
2. **Deterministic Visual Hierarchy:** Use contrast, subtle borders, and precise font weights to immediately draw the analyst's eye to high-severity threats.
3. **Dark-First Architecture:** The primary interface environment is a calibrated dark mode built on neutral slate and zinc tones (`#09090b` / `#121215`) rather than pitch black `#000000`, eliminating high-contrast optical glare and eye fatigue. Light mode is fully supported with identical contrast ratios.
4. **Rejection of Generic AI Dashboard Tropes:**
   - **No** giant floating pastel gradient blobs or rainbow backgrounds.
   - **No** non-functional glassmorphism or heavy backdrop blurs that obscure telemetry.
   - **No** slow, theatrical animations that delay alert triage or incident escalation.
   - **No** decorative 3D illustrations; all visual elements represent actionable security telemetry.

---

## 2. Color Palette & Design Tokens

### 2.1 CSS Custom Properties (Theme Tokens)

SentinelX uses a CSS variable architecture compatible with Tailwind CSS and shadcn/ui:

```css
:root {
  /* --- Light Theme Base --- */
  --background: 210 40% 98%;          /* #f8fafc (Slate-50) */
  --foreground: 222 47% 11%;          /* #0f172a (Slate-900) */
  --surface: 0 0% 100%;               /* #ffffff */
  --surface-elevated: 210 40% 96%;    /* #f1f5f9 (Slate-100) */
  --muted: 210 40% 96%;               /* #f1f5f9 (Slate-100) */
  --muted-foreground: 215 16% 47%;    /* #64748b (Slate-500) */
  --border: 214 32% 91%;              /* #e2e8f0 (Slate-200) */
  --input: 214 32% 91%;               /* #e2e8f0 (Slate-200) */
  --ring: 221 83% 53%;                /* #2563eb (Blue-600) */

  /* --- Brand & Primary Accent --- */
  --primary: 221 83% 53%;             /* #2563eb (Electric Blue) */
  --primary-foreground: 210 40% 98%;
  --secondary: 210 40% 96%;
  --secondary-foreground: 222 47% 11%;

  /* --- Semantic Severity Tokens --- */
  --severity-critical: 0 84% 60%;     /* #ef4444 (Red-500) */
  --severity-high: 25 95% 53%;        /* #f97316 (Orange-500) */
  --severity-medium: 38 92% 50%;      /* #f59e0b (Amber-500) */
  --severity-low: 217 91% 60%;        /* #3b82f6 (Blue-500) */
  --severity-info: 240 5% 65%;        /* #71717a (Zinc-500) */

  /* --- Operational Status Tokens --- */
  --status-online: 142 71% 45%;       /* #22c55e (Green-500) */
  --status-offline: 0 84% 60%;        /* #ef4444 (Red-500) */
  --status-degraded: 38 92% 50%;      /* #f59e0b (Amber-500) */
}

.dark {
  /* --- Dark Theme Base (Default SOC Center) --- */
  --background: 240 10% 4%;           /* #09090b (Zinc-950) */
  --foreground: 0 0% 98%;             /* #fafafa (Zinc-50) */
  --surface: 240 10% 7%;              /* #121215 (Elevated Zinc) */
  --surface-elevated: 240 10% 10%;   /* #18181b (Zinc-900) */
  --muted: 240 4% 16%;                /* #27272a (Zinc-800) */
  --muted-foreground: 240 5% 65%;     /* #a1a1aa (Zinc-400) */
  --border: 240 4% 16%;               /* #27272a (Zinc-800) */
  --input: 240 4% 16%;                /* #27272a (Zinc-800) */
  --ring: 217 91% 60%;                /* #3b82f6 (Blue-500) */

  /* --- Brand & Primary Accent --- */
  --primary: 217 91% 60%;             /* #3b82f6 (Bright Cobalt) */
  --primary-foreground: 240 10% 4%;
  --secondary: 240 4% 16%;
  --secondary-foreground: 0 0% 98%;

  /* --- Semantic Severity Tokens (Dark Tuned) --- */
  --severity-critical: 0 84% 60%;     /* #ef4444 */
  --severity-high: 25 95% 53%;        /* #f97316 */
  --severity-medium: 38 92% 50%;      /* #f59e0b */
  --severity-low: 217 91% 60%;        /* #3b82f6 */
  --severity-info: 240 5% 65%;        /* #a1a1aa */
}
```

### 2.2 Semantic Severity Matrix

| Severity Level | Dark Theme Badge Surface | Dark Theme Text & Border | Operational SLA & Meaning |
|---|---|---|---|
| **CRITICAL** | `rgba(239, 68, 68, 0.12)` | `#f87171` / `rgba(239, 68, 68, 0.3)` | Active intrusion, ransomware execution, root credential dump (15 min SLA). |
| **HIGH** | `rgba(249, 115, 22, 0.12)` | `#fb923c` / `rgba(249, 115, 22, 0.3)` | Credential brute force threshold exceeded, LOLBin network execution (30 min SLA). |
| **MEDIUM** | `rgba(245, 158, 11, 0.12)` | `#fbbf24` / `rgba(245, 158, 11, 0.3)` | Abnormal logon bursts, unclassified service installation (2 hr SLA). |
| **LOW** | `rgba(59, 130, 246, 0.12)` | `#60a5fa` / `rgba(59, 130, 246, 0.3)` | Elevated privilege token assigned, port reconnaissance probe (8 hr SLA). |
| **INFORMATIONAL** | `rgba(161, 161, 170, 0.12)` | `#a1a1aa` / `rgba(161, 161, 170, 0.25)` | Routine interactive logon, baseline audit telemetry (No SLA). |

---

## 3. Typography & Font Hierarchy

### 3.1 Font Families
- **Primary Interface Font:** `Inter` or `Geist Sans` (high legibility at 11px–14px sizes, proportional layout, tabular numbers support via `tabular-nums`).
- **Telemetry & Monospace Font:** `JetBrains Mono` or `Geist Mono` (strictly applied to Windows Event IDs, timestamps, IP addresses, hashes, command-line arguments, and raw JSON payloads).

### 3.2 Typographic Hierarchy Scale

| Token | Size | Line Height | Weight | Letter Spacing | Purpose & Usage |
|---|---|---|---|---|---|
| `text-2xl` | 24px (1.5rem) | 32px | 600 (SemiBold) | -0.02em | Page titles (e.g., "SOC Dashboard", "Incidents"). |
| `text-xl` | 20px (1.25rem) | 28px | 600 (SemiBold) | -0.015em | Major section headings, drawer drawer headers. |
| `text-lg` | 16px (1.0rem) | 24px | 600 (SemiBold) | -0.01em | Modal titles, card category headers. |
| `text-sm` | 13px (0.8125rem) | 20px | 500 (Medium) | normal | Primary table headers, form labels, button labels. |
| `text-xs` | 12px (0.75rem) | 16px | 400 (Regular) | normal | Table body rows, event descriptions, timeline text. |
| `text-[11px]` | 11px (0.6875rem) | 14px | 500 (Medium) | +0.02em | Status badges, timestamps, micro-tags, uppercase labels. |
| `font-mono text-xs` | 12px (0.75rem) | 16px | 400 (Regular) | normal | Command lines, IP addresses, hash strings, ports. |

---

## 4. Spacing, Sizing & Layout Grid

SentinelX utilizes an **8-point base spatial grid** complemented by a **4-point micro-grid**:
- `$spacing-1`: `4px` (micro-padding, icon gaps)
- `$spacing-2`: `8px` (button internal gap, badge padding)
- `$spacing-3`: `12px` (dense table cell padding, compact form gap)
- `$spacing-4`: `16px` (card content padding, toolbar spacing)
- `$spacing-6`: `24px` (page header margins, section dividers)
- `$spacing-8`: `32px` (major container gutters)

### High-Density Log Table Geometry
- Row Height: `32px` (compact) to `36px` (standard).
- Table Cell Padding: `py-1.5 px-3` (6px top/bottom, 12px left/right).
- Enables viewing **18–22 log events above the fold** on a 1080p display without scrolling.

---

## 5. Surface Elevation, Borders, Radii & Shadows

### 5.1 Border Radius Tokens
To maintain a technical, utilitarian aesthetic, border radii are kept restrained:
- `rounded-sm`: `4px` (badges, tags, table inline buttons)
- `rounded-md`: `6px` (standard buttons, text inputs, dropdown menus)
- `rounded-lg`: `8px` (cards, panels, modal sheets)
- `rounded-none`: Lock for dense nested table rows and terminal inspectors.

### 5.2 Borders & Dividers
- Border Width: Strictly `1px`.
- Border Token: `border border-border` (`#27272a` in dark mode, `#e2e8f0` in light mode).
- Heavy drop shadows are omitted in dark mode; surface separation is achieved via `1px` border lines and subtle surface lightness stepping:
  - Base: `#09090b`
  - Card/Panel: `#121215`
  - Floating/Modal: `#18181b`

---

## 6. Iconography Standards

- **Icon Family:** `Lucide React` (crisp, consistent 24x24 vector grid).
- **Default Sizing:**
  - Standard action icons (toolbar, buttons): `16px` (`w-4 h-4`).
  - Section/Module navigation icons: `18px` (`w-[18px] h-[18px]`).
  - Metric card indicator icons: `20px` (`w-5 h-5`).
- **Stroke Width:** Uniform `1.75px` or `1.5px` (never thick 2.5px+ strokes).
- **Coloring:** Inherits contextual text color (`currentColor`) or matches semantic severity.

---

## 7. Responsive Breakpoint Strategy

| Breakpoint | Minimum Width | Primary Target Devices | Operational Layout Mode |
|---|---|---|---|
| `sm` | 640px | Large Mobile / Handheld | Single-column stacked triage list. |
| `md` | 768px | Tablets / Small Laptops | Collapsed icon-only sidebar; side drawers overlay full width. |
| `lg` | 1024px | Standard Laptops | Full 240px sidebar; split-pane event inspection drawer. |
| `xl` | 1280px | Enterprise Monitors | Multi-column dashboard; persistent event timeline + filter bar. |
| `2xl` | 1536px | Ultra-wide SOC Displays | Maximum density; simultaneous Event Explorer + Incident Timeline. |

