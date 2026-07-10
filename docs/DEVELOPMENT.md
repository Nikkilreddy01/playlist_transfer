# Development guide

## Folder structure

```
playlist_transfer/
├── backend/
│   ├── prisma/schema.prisma      # DB schema — see docs/DATABASE.md
│   ├── src/
│   │   ├── common/                # config, Prisma client, crypto, exception filter
│   │   ├── session/                # session cookie + OAuth state/PKCE signing, guards
│   │   ├── users/
│   │   ├── providers/               # MusicProvider interface + Spotify/YouTube/Apple adapters
│   │   ├── connected-accounts/
│   │   ├── playlists/
│   │   ├── matching/                # fuzzy matching + confidence scoring
│   │   ├── transfers/
│   │   ├── queue/                    # BullMQ workers (transfer-processing, sync-check)
│   │   ├── websockets/               # Socket.IO gateway
│   │   ├── history/
│   │   └── dashboard/
│   └── test/                     # e2e (Supertest)
└── frontend/
    ├── src/app/                  # Next.js App Router pages
    ├── src/components/           # ui/ (primitives), dashboard/, transfer/, layout/, shared/
    ├── src/lib/                  # api client, socket hook, types, utils
    ├── src/store/                # Zustand (transfer wizard state)
    └── e2e/                      # Playwright
```

## Day-to-day workflow

```bash
npm install                              # once, from the repo root (npm workspaces)
docker compose up -d postgres redis      # infra the backend needs
npm run prisma:migrate --workspace backend  # after pulling schema changes
npm run dev:backend                      # terminal 1 — http://localhost:4000
npm run dev:frontend                     # terminal 2 — http://localhost:3000
```

## Tests

```bash
# Backend unit tests (matching engine, provider adapters, transfer orchestration)
npm test --workspace backend

# Backend e2e tests — requires Postgres + Redis running and backend/.env configured
docker compose up -d postgres redis
npm run test:e2e --workspace backend

# Frontend component tests (Vitest + React Testing Library)
npm test --workspace frontend

# Frontend E2E smoke test (Playwright) — builds and serves the app itself
npm run build --workspace frontend
npm run test:e2e --workspace frontend
```

What's covered vs. not: the matching engine has thorough unit coverage
(exact match, "(Remastered)", "- Live", "feat." variants, unrelated songs).
Provider adapters are tested against a mocked HTTP layer, not the real
Spotify/Google/Apple APIs. The Playwright suite covers the marketing/connect
pages that don't require a live session; the transfer wizard, dashboard, and
history pages need a real authenticated session backed by Postgres and are
best verified manually against `docker compose up` once you've configured at
least one platform's credentials (see `docs/SETUP.md`).

## Linting & type-checking

```bash
npm run lint --workspace backend
npm run lint --workspace frontend
npx tsc --noEmit --workspace frontend
```

## Adding a new streaming platform

1. Add the enum value to `Provider` in `backend/prisma/schema.prisma` and run
   a migration.
2. Implement `MusicProvider` (`backend/src/providers/interfaces/music-provider.interface.ts`)
   in a new `backend/src/providers/<platform>/` folder.
3. Register the adapter in `ProviderRegistry` and add its slug to
   `provider-slug.ts`.
4. Add the platform to `frontend/src/lib/providers-meta.ts` (`implemented: true`,
   name, brand color, `authMode`).
5. If it uses standard OAuth, no controller changes are needed — `AuthController`
   is generic over any adapter with `getAuthUrl`/`exchangeCode`. If it needs a
   bespoke flow (like Apple Music), add a small dedicated route the way
   `/auth/apple-music/connect` does.

## Database changes

Edit `backend/prisma/schema.prisma`, then:

```bash
npm run prisma:migrate --workspace backend -- --name describe_your_change
```

This updates the generated client and creates a migration file under
`backend/prisma/migrations/`. Commit the migration folder.
