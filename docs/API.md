# API Reference

Base URL: `http://localhost:4000` in development. All endpoints (except the OAuth
redirect endpoints, which are top-level browser navigations) are JSON over HTTPS
in production. Authenticated endpoints read a session from the `pt_session`
httpOnly cookie set by the auth endpoints — send requests with credentials
included (`fetch(url, { credentials: 'include' })`).

## Auth

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/auth/apple-music/developer-token` | none | Returns `{ token }` — the signed MusicKit developer token for `MusicKit.configure()` |
| GET | `/auth/:provider/connect` | optional session | `provider` is `spotify` or `youtube-music`. Redirects the browser to that platform's OAuth consent screen |
| GET | `/auth/:provider/callback` | — | OAuth redirect target; exchanges the code, links/creates the app user, sets the session cookie, redirects to `FRONTEND_URL/dashboard` |
| POST | `/auth/apple-music/connect` | optional session | Body `{ musicUserToken }` (obtained via MusicKit JS `authorize()` in the browser). Sets the session cookie |
| GET | `/auth/me` | required | Returns `{ user, connectedAccounts }` for the current session |
| POST | `/auth/logout` | required | Clears the session cookie |

## Connected accounts

| Method | Path | Description |
|---|---|---|
| GET | `/connected-accounts` | List the current user's connected accounts (no tokens included) |
| DELETE | `/connected-accounts/:id` | Disconnect an account |

## Playlists

| Method | Path | Description |
|---|---|---|
| GET | `/connected-accounts/:accountId/playlists?search=&refresh=true` | List playlists for a connected account. Serves the local cache unless `refresh=true` or the cache is empty. `search` filters by name (case-insensitive substring) |
| GET | `/connected-accounts/:accountId/playlists/:playlistId/tracks` | Live track list for a cached playlist (`:playlistId` is the local `Playlist.id`) |

## Transfers

| Method | Path | Description |
|---|---|---|
| POST | `/transfers` | Body: `{ sourceAccountId, sourcePlaylistId, destinationAccountId, syncEnabled?, syncIntervalMinutes? }`. Creates the transfer, snapshots the source tracks as `TransferItem`s, and enqueues background processing |
| GET | `/transfers` | List the current user's transfers |
| GET | `/transfers/:id` | A transfer with all its items |
| POST | `/transfers/:id/cancel` | Marks a transfer cancelled; the worker checks this between songs and stops |
| POST | `/transfers/:id/items/:itemId/retry` | Re-runs search + matching for one item; adds it to the destination playlist if the new match is confident |
| POST | `/transfers/:id/items/:itemId/skip` | Marks an item `SKIPPED` |
| GET | `/transfers/:id/search?q=Artist - Title` | Proxies a manual search to the destination platform's catalog |
| POST | `/transfers/:id/items/:itemId/manual-match` | Body: `{ providerTrackId, title, artist, album?, durationMs? }`. Adds the chosen track to the destination playlist and marks the item `ADDED` |
| POST | `/transfers/:id/sync` | Body: `{ enabled, intervalMinutes? }`. Enables/disables sync mode for this transfer's playlist pair |

## History

| Method | Path | Description |
|---|---|---|
| GET | `/history` | All transfers for the current user, most recent first |
| GET | `/history/:id/export?format=csv\|json` | Downloads a per-song report for one transfer |

## Dashboard

| Method | Path | Description |
|---|---|---|
| GET | `/dashboard` | `{ connectedAccounts, totalTransfers, totalSongsTransferred, successRate, activeTransfers, recentActivity, chartData }` |

## WebSocket events (Socket.IO, same origin as the API)

Client → server:

- `subscribe:transfer` `(transferId: string)` — join the room for live updates
- `unsubscribe:transfer` `(transferId: string)` — leave it

Server → client (broadcast to room `transfer:{transferId}`):

- `transfer:progress` — `{ transferId, status, totalSongs, transferredSongs, failedSongs, percent, currentSong }`
- `transfer:completed` — `{ transferId, status }`
- `sync:updated` — `{ transferId, added, removed, skippedRemovals }`

## Error format

Errors are JSON: `{ statusCode, path, timestamp, message }` (`message` is a
string or, for validation errors, an array of strings from `class-validator`).
