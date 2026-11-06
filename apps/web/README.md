# SentinelX Web Frontend

Modern React application shell and user interface for the SentinelX SOC & Threat Intelligence platform.

## Architecture

- **Framework**: React 18 with Vite
- **Language**: TypeScript
- **Styling**: Tailwind CSS with dark-first SOC theme tokens
- **Icons**: Lucide React
- **Animations**: Motion for React
- **Typography**: Inter (UI) & JetBrains Mono (Telemetry/Metrics)

## Features Included in Scaffolding

- **Collapsible Sidebar**: Compact 64px collapsed mode, 240px expanded mode with 12 core SOC modules.
- **Top Bar**: Module breadcrumbs, global search (`Ctrl+K` / `⌘K`), real-time EPS ingestion indicator, theme toggle, alerts indicator, and analyst avatar.
- **Theme Foundation**: Dark mode by default with dynamic light mode switching via CSS custom variables.
- **Information-Dense Dashboard**: Skeletons and cards for 24h event counts, active alert triage queue, incident counters, and endpoint inventory.

## Local Development

```bash
cd apps/web
npm install
npm run dev
```

Build and typecheck:
```bash
npm run build
npm run typecheck
```
