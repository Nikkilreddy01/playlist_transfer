# Getting real credentials for each platform

The app runs and is fully browsable without any of these — you just won't be
able to complete a real OAuth connection until they're filled into
`backend/.env`. All secrets referenced below go in `backend/.env`
(`cp backend/.env.example backend/.env` first).

## Security secrets (needed no matter which platforms you use)

Generate three random 32-byte hex values:

```bash
openssl rand -hex 32   # ENCRYPTION_KEY
openssl rand -hex 32   # SESSION_JWT_SECRET
openssl rand -hex 32   # OAUTH_STATE_SECRET
```

`ENCRYPTION_KEY` must be exactly 64 hex characters — the app refuses to start
otherwise (`CryptoService` validates this on boot).

## Spotify

1. Go to the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
   and create an app.
2. In the app's settings, add a Redirect URI:
   `http://localhost:4000/auth/spotify/callback` (match `SPOTIFY_REDIRECT_URI`
   exactly, including trailing slashes — Spotify checks this strictly).
3. Copy the **Client ID** and **Client Secret** into `SPOTIFY_CLIENT_ID` /
   `SPOTIFY_CLIENT_SECRET`.
4. No special API access request is needed — the scopes this app requests
   (`playlist-read-private`, `playlist-modify-private`, `playlist-modify-public`,
   `user-read-private`, `user-read-email`) are available to any app in
   development mode for accounts you add as testers in the dashboard.

## YouTube Music (via the YouTube Data API)

1. Create a project in the [Google Cloud Console](https://console.cloud.google.com/).
2. Under **APIs & Services → Library**, enable the **YouTube Data API v3**.
3. Under **APIs & Services → OAuth consent screen**, configure an external
   consent screen (testing mode is fine for development) and add the scopes
   `.../auth/youtube`, `openid`, `email`, `profile`.
4. Under **APIs & Services → Credentials**, create an **OAuth client ID** of
   type "Web application" with an authorized redirect URI of
   `http://localhost:4000/auth/youtube-music/callback`.
5. Copy the **Client ID** and **Client Secret** into `GOOGLE_CLIENT_ID` /
   `GOOGLE_CLIENT_SECRET`.
6. While the consent screen is in "Testing" mode, add your own Google account
   as a test user or you'll be blocked at the consent screen.

## Apple Music

This is the most involved because it requires a **paid Apple Developer Program
membership** ($99/year) — there's no free tier for MusicKit.

1. In [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/certificates/list),
   create a **MusicKit** key (Keys → `+` → check "MusicKit").
2. Download the generated `AuthKey_<KEY_ID>.p8` file — **you can only download
   it once**.
3. Set:
   - `APPLE_TEAM_ID` — your 10-character Team ID, visible on the Membership
     page.
   - `APPLE_KEY_ID` — the Key ID shown when you created the key.
   - `APPLE_PRIVATE_KEY` — the full contents of the `.p8` file, with actual
     newlines replaced by the two characters `\n` (the app un-escapes them on
     boot). Example:
     ```
     APPLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIGTAgEAMBM...\n-----END PRIVATE KEY-----"
     ```
4. Unlike Spotify/Google, there's no redirect URI to configure — the backend
   only signs the *developer* token; the *user* token is obtained client-side
   by MusicKit JS calling `authorize()`, which opens Apple's own sign-in UI.

## Verifying it worked

Start the backend, then:

```bash
curl http://localhost:4000/auth/apple-music/developer-token
```

should return `{ "token": "eyJ..." }` once Apple credentials are set (500 with a
clear message otherwise). For Spotify/YouTube Music, visiting
`http://localhost:4000/auth/spotify/connect` (or `/auth/youtube-music/connect`)
in a browser should redirect to that platform's real consent screen.
