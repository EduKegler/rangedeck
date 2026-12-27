# RangeDeck

A free poker range builder for creating, visualizing, and studying Texas Hold'em starting hand ranges.

**[Open RangeDeck →](https://rangedeck.kegler.dev)**

![The RangeDeck deck with painted charts in the Opens and Responses categories](docs/screenshot.webp)

## About

RangeDeck runs in the browser, with no backend and no sign-up. Ranges are saved to localStorage and settings to a cookie. The site uses Google Analytics, and its events include chart and label names.

## Features

- 13×13 grid with all 169 starting hands and combo counts (pairs=6, suited=4, offsuit=12). Paint with the mouse, a finger or the keyboard.
- Up to 6 labels per chart, each with its own color
- Categories to group charts (Opens, Responses, Blinds, 3Bet, or your own)
- Drag and drop to reorder charts and categories
- Undo and redo for painting and clearing hands
- Export and import everything as one JSON file
- Light and dark, following the system
- Auto-save as you edit

## Tech Stack

- [Next.js 16](https://nextjs.org/) (App Router, React 19, React Compiler)
- [TypeScript](https://www.typescriptlang.org/) (strict mode)
- [Tailwind CSS 4](https://tailwindcss.com/)
- [Zustand 5](https://zustand.docs.pmnd.rs/) (state management)
- [@dnd-kit](https://dndkit.com/) (drag and drop)
- [Lucide React](https://lucide.dev/) (icons)

## Getting Started

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to see the app.

## Commands

| Command      | Description      |
| ------------ | ---------------- |
| `pnpm dev`   | Start dev server |
| `pnpm build` | Production build |
| `pnpm lint`  | Run ESLint       |
| `pnpm test`  | Run the tests (needs Node 24 and a build) |
