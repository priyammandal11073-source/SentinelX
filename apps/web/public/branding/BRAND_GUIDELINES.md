# SentinelX Brand Guidelines — Apex Vulpine Identity

**Version:** 2.0  
**Approved Concept:** Concept C — *Apex Vulpine*  
**Asset Directory:** `apps/web/public/branding/`

---

## 1. Brand Essence

SentinelX is a full-stack Security Operations Center (SOC), SIEM, and Threat Intelligence platform. The **Apex Vulpine** emblem distills the Guardian Fox motif into three sharp, architectural facets: two symmetrical obsidian/slate outer planes framing a deep dark-red focal diamond (`#B91C1C`). It communicates **vigilance, precision, and containment** without illustration clutter.

---

## 2. Color Palette

| Role | Name | HEX | RGB | Usage |
|---|---|---|---|---|
| **Primary Brand Accent** | Deep Sentinel Red | `#B91C1C` | `185, 28, 28` | Focal diamond core, `X` in wordmark, active telemetry & alert accents (dark mode: `#DC2626`) |
| **Primary Dark Surface** | Deep Obsidian | `#080A0F` | `8, 10, 15` | Sidebar, app icon tile, dark-mode hero & OG surfaces |
| **Primary Dark Ink** | Midnight Slate | `#0B0E14` | `11, 14, 20` | Emblem facets and `SENTINEL` wordmark on light backgrounds |
| **Primary Light Ink** | Crisp Alabaster | `#F8FAFC` | `248, 250, 252` | Emblem facets and `SENTINEL` wordmark on dark backgrounds |
| **Card / Secondary Dark** | Graphite Panel | `#11151C` | `17, 21, 28` | Elevated dark surfaces, borders `#1B1F29` |
| **Monochrome** | Pure Black / Pure White | `#000000` / `#FFFFFF` | — | Single-color print, embossing, high-contrast stencils |

---

## 3. Typography

- **Primary Logotype:** Custom geometric sans-serif `SENTINELX` constructed as pure SVG paths (uniform stroke weight, 60° diagonal `N` and `X` terminals).
- **UI & Product Headings:** `Inter` (weights 500, 600, 700; tight tracking `-0.01em` to `-0.02em` on headings).
- **Telemetry, Badges & Code:** `JetBrains Mono` (weights 500, 600; uppercase group labels with `0.12em` tracking).

---

## 4. Logo Suite & File Map

| Asset | Light Surface | Dark Surface | Monochrome |
|---|---|---|---|
| **Standalone Emblem** | `logo-icon.svg` / `.png` | `logo-icon-light.svg` / `.png` | `logo-icon-mono-black.svg`, `logo-icon-mono-white.svg` |
| **Horizontal Lockup** | `logo-horizontal-dark.svg` / `.png` | `logo-horizontal-light.svg` / `.png` | `logo-horizontal-mono.svg` |
| **Stacked Square Lockup** | `logo-dark.svg` / `.png` | `logo-light.svg` / `.png` | `logo-monochrome.svg`, `logo-monochrome-white.svg` |
| **Wordmark Only** | `logo-wordmark.svg` | `logo-wordmark-light.svg` | `logo-wordmark-mono.svg` |
| **Favicons & App Icons** | `favicon.ico` (16/32/48px), `favicon-16x16.png`, `favicon-32x32.png`, `favicon-48x48.png`, `app-icon.svg`, `apple-touch-icon.png` (180px), `android-chrome-192x192.png`, `android-chrome-512x512.png`, `icon-1024x1024.png` |
| **Social / OpenGraph** | `og-image.png` (`1200×630`) |

---

## 5. Clear Space, Proportions & Minimum Sizes

- **Clear Space:** Maintain a minimum clear-space buffer around all sides of the emblem or lockup equal to **0.25× the emblem height** (approx. the width of the central diamond core).
- **Proportions:** Never stretch, skew, or alter the `1:1` aspect ratio of the emblem/stacked lockup or `2.96:1` aspect ratio of the horizontal lockup.
- **Minimum Display Sizes:**
  - **Standalone Emblem:** `16px × 16px` (digital) / `8 mm` (print).
  - **Horizontal Lockup:** `120px` wide (digital) / `30 mm` (print).
  - **Stacked Lockup:** `64px × 64px` (digital) / `20 mm` (print).

---

## 6. Background & Usage Rules

- **Light Backgrounds (`#FFFFFF`, `#F8FAFC`, `#F1F5F9`):** Use `logo-icon.svg`, `logo-dark.svg`, or `logo-horizontal-dark.svg` (`#0B0E14` + `#B91C1C`).
- **Dark Backgrounds (`#080A0F`, `#0B0E14`, `#11151C`):** Use `logo-icon-light.svg`, `logo-light.svg`, or `logo-horizontal-light.svg` (`#F8FAFC` + `#B91C1C`).
- **Interactive Mascots:** The `CyberFoxGuardian` (authentication handshake) and `AegisCharacter` (empty states/loaders) remain distinct interactive character illustrations and must not be used as the primary product mark.

### Misuse — Do Not:
- Recolor the crimson diamond to arbitrary gradients or off-brand hues.
- Place the dark-ink emblem (`logo-icon.svg`) directly on dark obsidian (`#080A0F`) without switching to `logo-icon-light.svg`.
- Add drop shadows, outer glows, bevels, or distortion effects to the vector mark.
- Recreate the wordmark in a different font.
