# Architecture

## System overview

```mermaid
flowchart LR
    subgraph Browser
        UI[Next.js App Router UI]
    end

    subgraph Backend[NestJS API]
        Auth[Auth + Session]
        Providers[Provider Adapters\nSpotify / YouTube Music / Apple Music]
        Matching[Matching Engine]
        Transfers[Transfers Service]
        Queue[BullMQ Workers\ntransfer-processing / sync-check]
        WS[Socket.IO Gateway]
    end

    DB[(PostgreSQL\nvia Prisma)]
    Redis[(Redis)]
    Spotify[Spotify Web API]
    YT[YouTube Data API v3]
    Apple[Apple Music API]

    UI -- REST (cookies) --> Auth
    UI -- REST --> Transfers
    UI <-- WebSocket --> WS
    Auth --> DB
    Transfers --> DB
    Transfers --> Queue
    Queue --> DB
    Queue -- EventEmitter2 --> WS
    Queue --> Redis
    Providers --> Spotify
    Providers --> YT
    Providers --> Apple
    Transfers --> Providers
    Queue --> Providers
    Transfers --> Matching
    Queue --> Matching
```

## Request flow: starting a transfer

1. The frontend wizard collects `sourceAccountId`, `sourcePlaylistId` (a locally
   cached `Playlist.id`), and `destinationAccountId`, then `POST /transfers`.
2. `TransfersService.create` verifies both accounts belong to the caller, fetches
   the live track list from the source provider, and writes a `Transfer` row plus
   one `TransferItem` per source track (all `PENDING`).
3. The job is enqueued on the `transfer-processing` BullMQ queue and the HTTP
   response returns immediately with the new `Transfer`.
4. The frontend navigates to `/transfer/:id`, which both polls
   `GET /transfers/:id` (while the transfer is active) and subscribes to
   `transfer:{id}` over Socket.IO for live per-song updates.
5. `TransferProcessingProcessor` (a BullMQ `Worker`) creates the destination
   playlist (once), then for each source track: searches the destination
   catalog, scores candidates with `MatchingService`, and either queues the
   best match for batch-adding (confidence ≥ 90) or marks the item
   `NEEDS_REVIEW`. Progress events are emitted via `EventEmitter2` and
   rebroadcast to the browser by `TransfersGateway`.
6. On completion the `Transfer.status` becomes `COMPLETED` or
   `COMPLETED_WITH_ERRORS`, and a `transfer.completed` event fires.

## Module responsibilities (backend)

| Module | Responsibility |
|---|---|
| `common` | Config loading, Prisma client, AES-256-GCM token encryption, global exception filter, rate limiting |
| `session` | App-level session cookie (JWT), OAuth `state`/PKCE cookie signing — deliberately separate from `auth` to avoid a circular module dependency, since almost every other module needs its guards |
| `users` | The app-level `User` record that ties multiple connected provider accounts together |
| `providers` | `MusicProvider` interface, one adapter per platform, `ProviderRegistry` lookup |
| `connected-accounts` | Encrypted token storage/refresh, CRUD for a user's linked accounts |
| `playlists` | Cached playlist metadata + on-demand track fetching from the live provider |
| `matching` | Title/artist/duration/album normalization + weighted confidence scoring |
| `transfers` | Orchestrates transfer creation, item retry/skip/manual-match, sync toggling |
| `queue` | BullMQ queue wiring, the `transfer-processing` and `sync-check` workers, rate-limit-aware retry |
| `websockets` | Socket.IO gateway rebroadcasting `EventEmitter2` events to per-transfer rooms |
| `history` | Past transfers + CSV/JSON report generation |
| `dashboard` | Aggregate stats for the dashboard (totals, success rate, 30-day chart) |

## Why these design choices

- **Backend owns every provider token.** The browser never sees a Spotify/Google
  access token or an Apple Music User Token after the initial connect — it only
  ever holds an httpOnly session cookie issued by the backend. This keeps token
  refresh, encryption, and revocation entirely server-side.
- **`MusicProvider` is the only platform-specific surface.** `TransfersService`,
  the matching engine, and the queue processors are written entirely against the
  interface in `providers/interfaces/music-provider.interface.ts`. Adding Deezer,
  TIDAL, or Amazon Music is: implement that interface, register it in
  `ProviderRegistry`, add a slug in `provider-slug.ts` — no changes anywhere else.
- **Apple Music doesn't fit the OAuth-redirect model**, so it's handled
  differently end-to-end: the backend signs a MusicKit *developer* token (JWT,
  ES256, from a `.p8` key), the frontend loads MusicKit JS and calls
  `authorize()` to get a *Music User* token client-side, and that token is
  POSTed to the backend to complete the connection. Apple's public API also has
  no track-removal endpoint for library playlists, so sync mode degrades to
  additions-only there — `MusicProvider.removeTracks` is optional for exactly
  this reason.
- **BullMQ instead of doing transfers inline** because playlists can have
  hundreds of tracks and each one is a network round-trip (search) plus
  rate-limit-aware retries; running that inside an HTTP request would time out
  and blocks nothing else from happening concurrently.
