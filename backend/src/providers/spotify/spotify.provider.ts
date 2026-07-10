import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { createHash, randomBytes } from 'crypto';
import { Provider } from '@prisma/client';
import { MusicProvider } from '../interfaces/music-provider.interface';
import {
  CreatePlaylistMeta,
  ProviderPlaylist,
  ProviderProfile,
  ProviderTokens,
  ProviderTrack,
  TrackQuery,
} from '../interfaces/provider-types';

const AUTH_URL = 'https://accounts.spotify.com/authorize';
const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const API_BASE = 'https://api.spotify.com/v1';

const SCOPES = [
  'user-read-private',
  'user-read-email',
  'playlist-read-private',
  'playlist-read-collaborative',
  'playlist-modify-private',
  'playlist-modify-public',
].join(' ');

function base64UrlEncode(buffer: Buffer): string {
  return buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

@Injectable()
export class SpotifyProvider implements MusicProvider {
  readonly provider = Provider.SPOTIFY;
  private readonly logger = new Logger(SpotifyProvider.name);
  private readonly http: AxiosInstance;

  constructor(private readonly configService: ConfigService) {
    this.http = axios.create({ baseURL: API_BASE });
  }

  private get clientId() {
    return this.configService.get<string>('spotify.clientId')!;
  }
  private get clientSecret() {
    return this.configService.get<string>('spotify.clientSecret')!;
  }
  private get redirectUri() {
    return this.configService.get<string>('spotify.redirectUri')!;
  }

  getAuthUrl(state: string): { url: string; pkceVerifier?: string } {
    const pkceVerifier = base64UrlEncode(randomBytes(32));
    const codeChallenge = base64UrlEncode(createHash('sha256').update(pkceVerifier).digest());

    const params = new URLSearchParams({
      client_id: this.clientId,
      response_type: 'code',
      redirect_uri: this.redirectUri,
      state,
      scope: SCOPES,
      code_challenge_method: 'S256',
      code_challenge: codeChallenge,
    });

    return { url: `${AUTH_URL}?${params.toString()}`, pkceVerifier };
  }

  async exchangeCode(code: string, pkceVerifier?: string): Promise<ProviderTokens> {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: this.redirectUri,
      client_id: this.clientId,
      code_verifier: pkceVerifier ?? '',
    });

    const { data } = await axios.post(TOKEN_URL, body.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      auth: { username: this.clientId, password: this.clientSecret },
    });

    return this.toProviderTokens(data);
  }

  async refreshToken(tokens: ProviderTokens): Promise<ProviderTokens> {
    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: tokens.refreshToken ?? '',
      client_id: this.clientId,
    });

    const { data } = await axios.post(TOKEN_URL, body.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      auth: { username: this.clientId, password: this.clientSecret },
    });

    return this.toProviderTokens({
      ...data,
      refresh_token: data.refresh_token ?? tokens.refreshToken,
    });
  }

  private toProviderTokens(data: any): ProviderTokens {
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: new Date(Date.now() + data.expires_in * 1000),
      scope: data.scope,
    };
  }

  private authHeader(tokens: ProviderTokens) {
    return { Authorization: `Bearer ${tokens.accessToken}` };
  }

  async getProfile(tokens: ProviderTokens): Promise<ProviderProfile> {
    const { data } = await this.http.get('/me', { headers: this.authHeader(tokens) });
    return {
      providerAccountId: data.id,
      displayName: data.display_name ?? data.id,
      imageUrl: data.images?.[0]?.url,
      email: data.email,
    };
  }

  async fetchPlaylists(tokens: ProviderTokens): Promise<ProviderPlaylist[]> {
    const playlists: ProviderPlaylist[] = [];
    let url: string | null = '/me/playlists?limit=50';

    while (url) {
      const response: any = await this.http.get(url, { headers: this.authHeader(tokens) });
      const data = response.data;
      for (const item of data.items) {
        playlists.push({
          providerPlaylistId: item.id,
          name: item.name,
          description: item.description ?? undefined,
          coverImageUrl: item.images?.[0]?.url,
          ownerName: item.owner?.display_name,
          trackCount: item.tracks?.total ?? 0,
          totalDurationMs: 0, // Spotify doesn't return duration in the playlist list; computed on demand from tracks.
        });
      }
      url = data.next ? data.next.replace(API_BASE, '') : null;
    }

    return playlists;
  }

  async fetchPlaylistTracks(tokens: ProviderTokens, playlistId: string): Promise<ProviderTrack[]> {
    const tracks: ProviderTrack[] = [];
    let url: string | null = `/playlists/${playlistId}/tracks?limit=100`;

    while (url) {
      const response: any = await this.http.get(url, { headers: this.authHeader(tokens) });
      const data = response.data;
      for (const item of data.items) {
        const track = item.track;
        if (!track) continue;
        tracks.push({
          providerTrackId: track.id,
          title: track.name,
          artist: track.artists?.map((a: any) => a.name).join(', ') ?? '',
          album: track.album?.name,
          durationMs: track.duration_ms,
          isrc: track.external_ids?.isrc,
        });
      }
      url = data.next ? data.next.replace(API_BASE, '') : null;
    }

    return tracks;
  }

  async searchTrack(tokens: ProviderTokens, query: TrackQuery): Promise<ProviderTrack[]> {
    const q = `track:${query.title} artist:${query.artist}`;
    const { data } = await this.http.get('/search', {
      headers: this.authHeader(tokens),
      params: { q, type: 'track', limit: 10 },
    });

    return (data.tracks?.items ?? []).map((track: any) => ({
      providerTrackId: track.id,
      title: track.name,
      artist: track.artists?.map((a: any) => a.name).join(', ') ?? '',
      album: track.album?.name,
      durationMs: track.duration_ms,
      isrc: track.external_ids?.isrc,
    }));
  }

  async createPlaylist(tokens: ProviderTokens, meta: CreatePlaylistMeta): Promise<string> {
    const profile = await this.getProfile(tokens);
    const { data } = await this.http.post(
      `/users/${profile.providerAccountId}/playlists`,
      {
        name: meta.name,
        description: meta.description ?? '',
        public: meta.isPublic ?? false,
      },
      { headers: this.authHeader(tokens) },
    );
    return data.id;
  }

  async addTracks(
    tokens: ProviderTokens,
    playlistId: string,
    providerTrackIds: string[],
  ): Promise<void> {
    const uris = providerTrackIds.map((id) => `spotify:track:${id}`);
    const batchSize = 100;
    for (let i = 0; i < uris.length; i += batchSize) {
      const batch = uris.slice(i, i + batchSize);
      await this.http.post(
        `/playlists/${playlistId}/tracks`,
        { uris: batch },
        { headers: this.authHeader(tokens) },
      );
    }
  }

  async removeTracks(
    tokens: ProviderTokens,
    playlistId: string,
    providerTrackIds: string[],
  ): Promise<void> {
    const batchSize = 100;
    for (let i = 0; i < providerTrackIds.length; i += batchSize) {
      const batch = providerTrackIds.slice(i, i + batchSize);
      await this.http.delete(`/playlists/${playlistId}/tracks`, {
        headers: this.authHeader(tokens),
        data: { tracks: batch.map((id) => ({ uri: `spotify:track:${id}` })) },
      });
    }
  }
}
