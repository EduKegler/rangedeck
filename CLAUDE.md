# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

RangeDeck is a free poker range builder web app for creating, visualizing, and studying Texas Hold'em hand ranges. Fully client-side — no backend, no database. Data persists in localStorage, settings in cookies. Deployed at rangedeck.kegler.dev.

## Commands

```bash
pnpm dev          # Start dev server
pnpm build        # Production build
pnpm lint         # ESLint (flat config, next core-web-vitals + typescript)
pnpm test         # node:test on Node 24, no extra packages (run pnpm build first)
```

The tests in `tests/` cover the move from rangedeck.app: redirects by host (`next.config.ts`) and the hand-over of saved ranges (`public/move/`). `paint.test.mjs` covers the stroke rules in `app/utils/pokerHands.ts`, `drawing.test.mjs` the shapes and colors, `export-file.test.mjs` what counts as an exported file, `untouched.test.mjs` the rule for a deck nobody changed, and `first-screen.test.mjs` the script in the home page that uses it.

## Tech Stack

- **Next.js 16** (App Router, React 19, React Compiler enabled)
- **TypeScript** (strict mode, path alias `@/*` → project root)
- **Tailwind CSS 4** (via @tailwindcss/postcss, theme in globals.css)
- **Zustand 5** — state management with localStorage/cookie persistence
- **@dnd-kit** — drag and drop for ranges, categories, and labels
- **Lucide React** — icons

## Architecture

```
app/
├── page.tsx                    → Home: FirstScreen, Deck (charts by category), how-to and questions
├── edit/[rangeId]/page.tsx     → RangeEditor (13×13 interactive grid)
├── stage.css, deck.css, first.css → Layout of the paint screen, the deck and the first screen
├── components/                 → React components
│   └── ui/                     → Button, Dialog, Menu, Message
├── stores/                     → Zustand stores
│   ├── rangesStore.ts          → Ranges, labels, categories
│   ├── firstChartStore.ts      → Paint on the first screen (memory only)
│   ├── settingsStore.ts        → Hand names, chart size (cookie persist)
│   └── toastStore.ts           → Messages at the bottom of the page
├── types/                      → TypeScript type definitions
├── utils/                      → Poker hands, colors, chart shapes, label initials
├── hooks/                      → useColorMode
└── lib/                        → Settings, site data, check of imported files
```

### Key Patterns

- **State**: All application state lives in Zustand stores with persistence middleware. `rangesStore` uses localStorage (`rangedeck-ranges`), `settingsStore` uses cookies (`rangedeck-settings`).
- **Undo/Redo**: `RangeEditor` keeps a history stack for hand edits. It isn't saved.
- **Export/Import**: Ranges can be exported/imported as compressed JSON files (lz-string).
- **Dialogs**: `ui/Dialog` wraps the browser's `<dialog>`. `Deck` and `RangeEditor` own the ones they open.
- **Words**: A saved item is a "chart" on screen and a "range" in the code and in the saved data.
- **First visit**: A script in `page.tsx` runs before the first paint and puts `data-returning` on `<html>` when the person has charts of their own (`app/lib/untouched.ts`). CSS shows the first screen or the deck. The HTML is the same for everyone.
- **Colors**: Saved label colors never change. `soften()` makes the version that's drawn, for light or dark.
- **Poker Grid**: 13×13 grid representing all 169 starting hands. Each cell can have multiple labels. Combos: pairs=6, suited=4, offsuit=12.

### Core Types

- `Label` — `{id, name, color}` — up to 6 per range
- `RangeData` — `{labels[], hands{}, customName?}` — the range content
- `RangeDefinition` — `{id, name, categoryId}` — range metadata
- `Category` — `{id, name}` — groups ranges (Opens, Responses, Blinds, 3Bet, custom)

## UI Components

Use `app/components/ui/` for buttons, dialogs, menus and messages. `buttonLook()` styles a link like a button. Always check existing components in `app/components/` before creating new ones.

Colors are tokens in `globals.css` (`paper`, `ink`, `quiet`, `faint`, `pop`, `accent`, `tile`) and follow the system's light or dark. There are four text sizes (`text-title`, `text-heading`, `text-body`, `text-small`) and two weights.

### Tailwind CSS 4 — Custom Classes

Custom CSS classes with `:hover` or other pseudo-classes **must** be wrapped in `@layer components { }` in `globals.css`, otherwise Tailwind v4 tree-shakes them from the output.
