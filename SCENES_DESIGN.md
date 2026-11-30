# SentinelX Design Specification

Visual rules for the SentinelX website and its scroll-driven background.

> **Source of truth:** `sentinelx-scenes.js` draws the background. This document describes it and defines how the page UI sits on top of it. Do not redraw the background from this document.

## 1. Design direction

- **Mood:** cyber security operations centre, shown as a heads-up display.
- **Palette:** red on near-black (dark) or red on soft white (light).
- **Hierarchy:** page content first, background second.
- **Red is for emphasis:** brand "X", active states, labels and alerts. Body text stays neutral.

## 2. Colour tokens

### Page UI

| Token | Dark | Light | Use |
|---|---|---|---|
| `--bg` | `#050305` | `#E8EAED` | Base colour on `<html>` |
| `--fg` | `#F4F5F8` | `#14161C` | Headings, primary text |
| `--muted` | `#B4BAC7` | `#4A505C` | Body and secondary text |
| `--card` | `rgba(12,8,11,.74)` | `rgba(255,255,255,.76)` | Panels, cards, buttons |
| `--line` | `rgba(255,36,62,.35)` | `rgba(222,40,58,.30)` | Panel borders |
| `--red` | `#FF2B45` | `#C91F35` | Accent |
| `--tag` | `#FF8A98` | `#B71C30` | Small section labels |

```css
:root {
  --bg:#050305; --fg:#F4F5F8; --muted:#B4BAC7;
  --card:rgba(12,8,11,.74); --line:rgba(255,36,62,.35);
  --red:#FF2B45; --tag:#FF8A98;
}
:root[data-theme="light"] {
  --bg:#E8EAED; --fg:#14161C; --muted:#4A505C;
  --card:rgba(255,255,255,.76); --line:rgba(222,40,58,.30);
  --red:#C91F35; --tag:#B71C30;
}
html { background: var(--bg); }
body { background: transparent; color: var(--fg); }
```

### Background canvas (built into the script, for reference)

| Role | Dark | Light |
|---|---|---|
| Gradient centre | `#0E0306` | `#FBFAFB` |
| Gradient edge | `#030204` | `#D5DADF` |
| Structure lines (RGB) | `205,135,150` | `82,86,98` |
| Soft detail (RGB) | `225,180,190` | `80,82,92` |
| Glow red (RGB) | `255,36,62` | `222,40,58` |
| Node fill | `#0A0507` | `#F4F4F6` |

## 3. Typography

| Style | Font | Size | Weight | Notes |
|---|---|---|---|---|
| Hero title | Inter | 34px or larger | 700 | Letter spacing `-0.03em` |
| Section title | Inter | 21px or larger | 700 | |
| Body | Inter | 16px | 400 | Line height 1.6 |
| Button | Inter | 13px | 600 | |
| Section label | JetBrains Mono | 12px | 700 | Uppercase, `0.14em` spacing |
| Data and code | JetBrains Mono | 12 to 14px | 500 | |

Fallbacks: `system-ui, sans-serif` and `ui-monospace, monospace`.

## 4. Components

| Component | Specification |
|---|---|
| Card / panel | `--card` fill, 1px `--line` border, 16px radius, 10px backdrop blur |
| Landing card | Padding 16px 24px, max width 380px, bottom centre, centred text |
| Button | Pill shape, minimum height 44px, `--card` fill, `--line` border |
| Header | Fixed, brand at left, theme button at right |
| Brand | "Sentinel" in `--fg`, "X" in `--red` |
| Tables and forms | Place on a card panel, never directly on the canvas |

On dashboard pages, keep the existing layout and apply only the colours and panel styles.

## 5. Background scenes

| `data-sx-scene` | Centre | Corner items | Suggested pages |
|---|---|---|---|
| `core` | Binary rain, circuits, shields | Globe, AI network, radar, fingerprint | Home, general pages |
| `monitor` | World attack map | Bar chart, warning, signal wave, gauge | Dashboard, Alerts |
| `investigate` | Host network, magnifier | Log stream, target, database, radar | Events, Endpoints, Log Sources, Threat Intelligence |
| `detect` | Hexagon threat grid | Attack chain, bug, heat map, dial | MITRE ATT&CK, Detection Rules |
| `respond` | Shield and lock | Playbook, key, checklist, cloud | Incidents, Playbooks |

Platform rings, side flares and floor streaks stay visible in every scene. All map, chart and log graphics are decoration, not live data.

## 6. Motion

| Event | Behaviour |
|---|---|
| Scene change | Tied to scroll position and reversible |
| Hold zone | First and last 18% between two section centres show a single scene |
| Outgoing items | Fade, centre grows to 1.7x, corners slide outward |
| Incoming items | Fade in, centre grows from 0.45x, corners slide inward |
| Between scenes | Red energy wave, strongest at the midpoint |
| Theme switch | Wave wipes left to right over 2.2s |
| UI theme colours | Change about 0.8s after the wave starts |
| Fast scrolling | Data streams move faster |

To sync page colours with the wave:

```js
window.addEventListener('sentinelx:theme', (e) => {
  setTimeout(() => {
    document.documentElement.setAttribute('data-theme', e.detail.theme);
  }, 800);
});
```

Register this listener before the script starts, so the first event is received.

## 7. Intensity

| Page type | `intensity` |
|---|---|
| Landing and marketing | `1` |
| Dashboard and data pages | `0.5` |

`intensity` is set at `init()`. Call `init()` again, with the current theme, when it needs to change.

## 8. Responsive behaviour

- Check layouts at **390px** and **1440px** wide.
- The script scales background items to the screen and shrinks corner items below 700px.
- Cards need at least 16px side space on phones, with no horizontal scrolling.

## 9. Accessibility

- Text contrast of at least **4.5:1** in both themes.
- Inside cards, use `--red` text only at 24px or larger. Use `--tag` for small red labels.
- Touch targets of at least **44px**.
- Visible keyboard focus: 2px `--red` outline.
- With **reduce motion** on, the background shows still frames that update on scroll.
- The canvas is decorative, hidden from screen readers, and never blocks clicks.

## 10. Do and do not

| Do | Do not |
|---|---|
| Run exactly one background canvas | Load older SentinelX background scripts |
| Keep full-page wrappers transparent | Cover the canvas with solid page backgrounds |
| Use red sparingly in the UI | Set long body text in red |
| Keep existing page text and features | Present background graphics as real metrics |
