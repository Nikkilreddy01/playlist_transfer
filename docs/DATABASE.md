# Database schema

PostgreSQL via Prisma. Full source of truth: `backend/prisma/schema.prisma`.

```mermaid
erDiagram
    User ||--o{ ConnectedAccount : owns
    User ||--o{ Transfer : starts
    User ||--o{ Log : generates
    ConnectedAccount ||--o{ Playlist : "caches"
    ConnectedAccount ||--o{ Transfer : "source of"
    ConnectedAccount ||--o{ Transfer : "destination of"
    Transfer ||--o{ TransferItem : contains
    Transfer ||--o| SyncConfig : "optionally has"

    User {
        string id PK
        string email UK
        string name
        string avatarUrl
    }
    ConnectedAccount {
        string id PK
        string userId FK
        Provider provider
        string providerAccountId
        string accessTokenEnc "AES-256-GCM"
        string refreshTokenEnc "AES-256-GCM, nullable"
        datetime expiresAt
    }
    Playlist {
        string id PK
        string connectedAccountId FK
        string providerPlaylistId
        string name
        int trackCount
        int totalDurationMs
    }
    Transfer {
        string id PK
        string userId FK
        string sourceAccountId FK
        string destinationAccountId FK
        string sourcePlaylistId
        string destinationPlaylistId "nullable until created"
        TransferStatus status
        int totalSongs
        int transferredSongs
        int failedSongs
        bool syncEnabled
    }
    TransferItem {
        string id PK
        string transferId FK
        int position
        json sourceTrack
        json matchedTrack "nullable"
        float confidenceScore "nullable"
        TransferItemStatus status
    }
    SyncConfig {
        string id PK
        string transferId FK "unique"
        int intervalMinutes
        bool active
        datetime lastSyncAt
    }
    Log {
        string id PK
        string userId FK "nullable"
        LogLevel level
        string message
        json context
    }
```

## Notes

- **Tokens are never stored in plaintext.** `accessTokenEnc`/`refreshTokenEnc` are
  AES-256-GCM ciphertext (`iv:authTag:ciphertext`, base64-encoded per segment) —
  see `backend/src/common/crypto/crypto.service.ts`. Decryption only happens
  in-memory inside `ConnectedAccountsService`, right before a provider API call.
- **`Playlist` is a cache**, refreshed on demand (`GET .../playlists?refresh=true`
  or whenever the cache is empty) — it exists so the playlist-picker UI doesn't
  need a live API round-trip on every keystroke of the search box.
- **`TransferItem.sourceTrack` / `matchedTrack` are JSON**, not normalized track
  tables, because they're an immutable snapshot of what a track looked like on
  each platform *at transfer time* — normalizing them would imply they update
  when the catalog does, which is exactly what would make transfer history
  reports misleading after the fact.
- **`Transfer.sourcePlaylistId` / `destinationPlaylistId`** hold the *provider's*
  playlist id (not a local `Playlist.id`), since the destination playlist doesn't
  have a cached `Playlist` row until sync mode or a future refresh creates one.

Run `npm run prisma:studio --workspace backend` for a GUI browser of live data,
or `npm run prisma:migrate --workspace backend` to create/apply a migration
after editing `schema.prisma`.
