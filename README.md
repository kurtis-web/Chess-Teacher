# OpeningCoach

A chess opening trainer, coach, and game analyzer — runs fully in the browser with no accounts required.

## Features

- **Openings Library** — Browse 60+ major openings (ECO A00-E99), search by name/ECO/family
- **Trainer** — Guided mode, Quiz mode, and Spaced Repetition Drills (SM-2 scheduler)
- **Play vs Coach** — Play against an engine-powered opponent with instant move critique
- **Game Analysis** — Import PGN, detect openings, find key moments, export annotated PGN
- **Progress Tracking** — Accuracy by opening family, streaks, common mistakes
- **Local Persistence** — All data stored in IndexedDB (Dexie), survives page refresh
- **Data Export/Import** — Backup and restore all training data as JSON

## Setup

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Open http://localhost:3000
```

## Environment Variables

Create a `.env.local` file (one is included with defaults):

| Variable | Default | Description |
|----------|---------|-------------|
| `ENGINE_API_BASE_URL` | `https://lichess.org` | Base URL for the cloud evaluation API |
| `ENGINE_API_TOKEN` | (empty) | Optional Bearer token for the engine API |

The app uses the Lichess Cloud Eval API by default. No token is required for basic usage, but Lichess may rate-limit unauthenticated requests.

## How Evaluation Works

1. The app calls `GET {ENGINE_API_BASE_URL}/api/cloud-eval?fen=...&multiPv=...`
2. Results are cached locally in IndexedDB (keyed by normalized FEN + multiPv)
3. Requests go through a concurrency-limited queue (max 2 simultaneous, 300ms debounce)
4. If the API is unavailable, the app degrades gracefully — critique is skipped, UI remains functional

### Adding a Custom Engine Provider

Implement the `EngineProvider` interface in `/src/lib/engine/EngineProvider.ts`:

```typescript
interface EngineProvider {
  evaluatePosition(fen: string, opts?: EvalOptions): Promise<EngineEval>;
  suggestMoves(fen: string, k?: number): Promise<EngineCandidate[]>;
}
```

## How to Add Openings / Repertoire

### Major Openings Index (`/src/data/openings-major.json`)

JSON array of `{ eco, name, family, pgn, fen }` entries. Add new entries to expand the opening library.

### Curated Repertoire (`/src/data/repertoire-1100.json`)

A tree of `OpeningLineNode` objects. Each node includes:
- `fen` — position after this move
- `moveSan` — the move that led here
- `recommendedMoves` — best moves from this position
- `explanation` — strict, tactical explanation
- `commonMistakes` — known errors with refutation lines
- `planBullets` / `tacticalIdeas` — coaching content

## Scripts

```bash
npm run dev        # Start dev server
npm run build      # Production build
npm run start      # Start production server
npm run lint       # ESLint
npm run format     # Prettier
npm run test       # Run unit tests (Vitest)
npm run test:watch # Watch mode tests
```

## Tech Stack

- **Framework**: Next.js 14 (App Router) + React + TypeScript
- **Styling**: Tailwind CSS
- **Chess Logic**: chess.js
- **Board UI**: react-chessboard
- **Storage**: Dexie (IndexedDB)
- **Testing**: Vitest
- **Code Quality**: ESLint + Prettier

## Troubleshooting

### Rate Limits
The Lichess API may rate-limit requests. The app caches evaluations locally to minimize API calls. Use "Critical positions only" mode in game analysis to reduce calls further.

### Offline Mode
The app works offline for training and browsing openings. Engine evaluation requires network access — when unavailable, critique is gracefully skipped.

### Data Reset
To reset all data, clear IndexedDB in your browser's developer tools (Application > Storage > IndexedDB > OpeningCoachDB).
