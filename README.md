# Playlist Transfer

Migrate playlists between Spotify, Apple Music, and YouTube Music with intelligent,
confidence-scored song matching, live progress over WebSockets, transfer history,
and optional playlist sync.

![status](https://img.shields.io/badge/status-scaffold--complete-blue) ![license](https://img.shields.io/badge/license-MIT-informational)

## What's here

- **`backend/`** — NestJS API: OAuth for every platform, a provider-adapter layer,
  a fuzzy song-matching engine, BullMQ-backed transfer/sync workers, a Socket.IO
  gateway for live progress, and Prisma/PostgreSQL persistence.
- **`frontend/`** — Next.js 14 (App Router) app: dark, glassmorphic UI built on
  Tailwind + shadcn/ui + Framer Motion, a step-by-step transfer wizard, a live
  progress screen, dashboard with charts, history, and settings.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for how the pieces fit together,
[`docs/SETUP.md`](docs/SETUP.md) for getting real API credentials from each
platform, and [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) for the day-to-day
workflow.

## Quick start

```bash
# 1. Install dependencies (root workspace covers both packages)
npm install

# 2. Configure environment variables
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
# Fill in backend/.env — see docs/SETUP.md for how to get each credential.
# The app boots and the UI is fully browsable without them; connecting a
# real account requires that platform's credentials to be configured.

# 3. Start Postgres + Redis
docker compose up -d postgres redis

# 4. Run database migrations
npm run prisma:migrate --workspace backend

# 5. Start both apps in dev mode (in two terminals)
npm run dev:backend
npm run dev:frontend
```

Then open http://localhost:3000.

Alternatively, run the whole stack (frontend, backend, Postgres, Redis) in Docker:

```bash
docker compose up --build
```

## Supported platforms

| Platform | Status | Auth mechanism |
|---|---|---|
| Spotify | ✅ implemented | OAuth 2.0 Authorization Code + PKCE |
| YouTube Music | ✅ implemented | Google OAuth 2.0 (YouTube Data API v3 — see note below) |
| Apple Music | ✅ implemented | MusicKit JS (client-side) + signed developer token |
| Deezer, TIDAL, Amazon Music | 🗺️ architected, not implemented | — |

> **Note on YouTube Music:** there is no official public "YouTube Music" API.
> This adapter uses the YouTube Data API v3 against the same Google account,
> which is Google's documented, sanctioned way to manage playlists
> programmatically — playlists created this way appear in YouTube Music too.

Adding a new platform is one class: implement `MusicProvider`
(`backend/src/providers/interfaces/music-provider.interface.ts`) and register it
in `ProviderRegistry`. Nothing else in the app needs to change.

## Core features

- **Multi-account OAuth** — connect several platforms (and multiple accounts per
  platform) simultaneously; tokens are AES-256-GCM encrypted at rest.
- **Intelligent matching** — normalizes "(Remastered)", "- Live", "(feat. X)"
  noise and scores title/artist/duration/album similarity into a single
  confidence score; anything under 90% is flagged for manual review.
- **Live progress** — a BullMQ worker processes each transfer and streams
  per-song progress to the browser over Socket.IO.
- **Review workflow** — retry, manually search, skip, or replace any
  low-confidence or failed match.
- **Sync mode** — optionally keep a destination playlist mirrored to its
  source (checked on an interval), adding new tracks and — where the
  platform's API allows track removal — removing dropped ones.
- **History & reports** — every transfer is recorded with a per-song outcome,
  downloadable as CSV or JSON.
- **Dashboard** — connected platforms, totals, success rate, and a 30-day
  activity chart.

## What's intentionally not built yet

This is a complete, working core system, not a 1:1 implementation of every
"bonus" idea in the original spec (lyrics-similarity matching, mood analysis,
playlist merging, public share links, collaborative playlists, scheduling, CSV
*import*, etc.). Those are natural follow-ups — the provider-adapter and
matching-service interfaces are designed to accommodate them — but building
all of them alongside the core system would have meant a lot of half-finished
surface area instead of a solid foundation. Treat the list above as a roadmap.

## Tech stack

Next.js 14 · TypeScript · Tailwind CSS · shadcn/ui · Framer Motion · Recharts ·
TanStack Query · Zustand · NestJS · Prisma · PostgreSQL · BullMQ · Redis ·
Socket.IO · Docker · GitHub Actions

## License

MIT
