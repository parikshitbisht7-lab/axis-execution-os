# AXIS 2026 — Personal Execution & Habit Operating System

An offline-first, installable PWA for ruthless daily execution, habit compounding, vice tracking, and honest self-review. Zero backend required — all data stays privately on your device via `IndexedDB` (with `localStorage` fallback).

**Live App:** https://axis-execution-os-355061509694.asia-southeast1.run.app

## Features

- **4-Layer Execution System**
  - **Layer 1 — North Star Goals:** Hard cap of 3 active 90-day goals with auto-computed execution rates and `If / Then` Pre-Mortem rescue protocols.
  - **Layer 2 — Habit & Discipline Engine:** Build habits (binary, quantitative, timed) + Quit Vices (clean clock, relapse trigger logging, 90s SOS breathing urge surfer), 2-minute Floor wins, flexible schedules, Never Miss Twice warnings, strict 1-per-14-day Streak Freezes, and Loop exponential-smoothing Habit Strength curves.
  - **Layer 3 — Daily Command Center (`Today`):** Live Execution Ring, Energy Calibration modes (`Peak / Steady / Low`), integrated Next Best Action bar, Top 3 MITs with rollover delay counters, Time-Block Planner, Focus Timer with offline Web Audio ambient soundscapes (`Brown`, `Rain`, `40Hz`), Quick Brain Dump Inbox, Time-Machine past-day backfill, and 2-minute Night Shutdown ritual.
  - **Layer 4 — Analytics & Weekly Review:** 365-day heatmap, smooth cubic Bézier strength curve, Coach Diagnostics (`Past · Present · Future`), Weakest Day Detector, Excuse & Relapse Trigger breakdown, searchable Execution Journal, Weekly Review comparison, **PNG Scorecard** generator, and **Markdown / JSON / CSV** exports.
- **2026 Spatial Obsidian & Liquid Glass UI:** Detached floating glass rail (desktop), iOS-style floating capsule dock (mobile), 4 accent themes × Dark/Light mode, high-contrast titanium CTAs, subtle film-grain depth, and global Undo (`⌘Z / Ctrl+Z`) + Command Palette (`⌘K / Ctrl+K`).
- **Offline-First PWA:** Auto-updating service worker (`no-store` entry headers + `controllerchange` refresh), manifest, and custom icons.

## Tech Stack

- **React 19** + **TypeScript** + **Tailwind CSS v4** + **Vite**
- **Lucide React** icons
- **IndexedDB** local persistence (with 62-day Demo Mode generator)
- **Web Audio API** (chimes + procedural soundscapes)
- **HTML5 Canvas** (1080×1350 Scorecard PNG export)
- Zero external backend or paid APIs

## Local Development

```bash
bun install
bun run dev      # Start dev server
bun run build    # Type-check & production build (dist/)
bun run lint     # Run oxlint
bun run start    # Serve dist/ via zero-dependency Node.js server.mjs
```

## Keyboard Shortcuts

- `⌘K / Ctrl+K` — Command Palette
- `⌘Z / Ctrl+Z` — Undo last delete action
- `N` — Quick Capture
- `Space` — Start / Pause Focus Timer
- `S` — Night Shutdown Ritual
- `1 – 5` — Switch Tabs (`Today`, `Habits`, `Plan`, `Analytics`, `Review`)

## License

Released under the [MIT License](LICENSE).
