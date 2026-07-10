import { ConfigService } from '@nestjs/config';
import MockAdapter from 'axios-mock-adapter';
import axios from 'axios';
import { SpotifyProvider } from './spotify.provider';

describe('SpotifyProvider', () => {
  let provider: SpotifyProvider;
  let globalMock: MockAdapter;
  let httpMock: MockAdapter;

  beforeEach(() => {
    const config = new ConfigService({
      spotify: {
        clientId: 'client-id',
        clientSecret: 'client-secret',
        redirectUri: 'http://localhost:4000/auth/spotify/callback',
      },
    });
    provider = new SpotifyProvider(config);
    // Token exchange/refresh call the module-level `axios` directly; everything
    // else goes through the provider's own `axios.create()` instance, so both
    // need their own mock adapter.
    globalMock = new MockAdapter(axios);
    httpMock = new MockAdapter((provider as unknown as { http: typeof axios }).http);
  });

  afterEach(() => {
    globalMock.restore();
    httpMock.restore();
  });

  it('builds a PKCE auth URL with a code_challenge and returns the verifier', () => {
    const { url, pkceVerifier } = provider.getAuthUrl('state-123');
    expect(url).toContain('https://accounts.spotify.com/authorize');
    expect(url).toContain('state=state-123');
    expect(url).toContain('code_challenge_method=S256');
    expect(pkceVerifier).toBeTruthy();
    expect(pkceVerifier!.length).toBeGreaterThan(20);
  });

  it('exchanges an authorization code for tokens', async () => {
    globalMock.onPost('https://accounts.spotify.com/api/token').reply(200, {
      access_token: 'access-token',
      refresh_token: 'refresh-token',
      expires_in: 3600,
      scope: 'playlist-read-private',
    });

    const tokens = await provider.exchangeCode('auth-code', 'verifier');
    expect(tokens.accessToken).toBe('access-token');
    expect(tokens.refreshToken).toBe('refresh-token');
    expect(tokens.expiresAt).toBeInstanceOf(Date);
  });

  it('maps search results into ProviderTrack shape', async () => {
    httpMock.onGet(/\/search/).reply(200, {
      tracks: {
        items: [
          {
            id: 'track-1',
            name: 'Believer',
            artists: [{ name: 'Imagine Dragons' }],
            album: { name: 'Evolve' },
            duration_ms: 204000,
            external_ids: { isrc: 'US1234567890' },
          },
        ],
      },
    });

    const results = await provider.searchTrack(
      { accessToken: 'token' },
      { title: 'Believer', artist: 'Imagine Dragons' },
    );

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      providerTrackId: 'track-1',
      title: 'Believer',
      artist: 'Imagine Dragons',
      album: 'Evolve',
      durationMs: 204000,
    });
  });

  it('batches addTracks into chunks of 100 URIs', async () => {
    const trackIds = Array.from({ length: 150 }, (_, i) => `track-${i}`);
    let callCount = 0;
    httpMock.onPost(/\/playlists\/playlist-1\/tracks/).reply((config) => {
      callCount++;
      const body = JSON.parse(config.data);
      expect(body.uris.length).toBeLessThanOrEqual(100);
      return [200, {}];
    });

    await provider.addTracks({ accessToken: 'token' }, 'playlist-1', trackIds);
    expect(callCount).toBe(2);
  });
});
