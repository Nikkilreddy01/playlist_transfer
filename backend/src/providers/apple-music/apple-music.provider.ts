import { Injectable } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import { createHash } from 'crypto';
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
import { AppleDeveloperTokenService } from './apple-developer-token.service';

const API_BASE = 'https://api.music.apple.com/v1';

/**
 * Apple Music has no server-side OAuth code flow: the frontend obtains a
 * "Music User Token" directly from MusicKit JS (`MusicKit.getInstance().authorize()`)
 * and hands it to the backend. We store that token as `accessToken`. There is
 * no refresh grant — if it's revoked the user re-authorizes via MusicKit JS.
 * Apple also doesn't expose account email/name, so the profile is synthetic,
 * keyed by a stable hash of the user token.
 */
@Injectable()
export class AppleMusicProvider implements MusicProvider {
  readonly provider = Provider.APPLE_MUSIC;
  private readonly http: AxiosInstance;
  private storefrontCache = new Map<string, string>();

  constructor(private readonly developerTokenService: AppleDeveloperTokenService) {
    this.http = axios.create({ baseURL: API_BASE });
  }

  private headers(tokens: ProviderTokens) {
    return {
      Authorization: `Bearer ${this.developerTokenService.getToken()}`,
      'Music-User-Token': tokens.accessToken,
    };
  }

  async refreshToken(tokens: ProviderTokens): Promise<ProviderTokens> {
    // No refresh grant exists for Music User Tokens; pass through unchanged.
    return tokens;
  }

  async getProfile(tokens: ProviderTokens): Promise<ProviderProfile> {
    const providerAccountId = createHash('sha256')
      .update(tokens.accessToken)
      .digest('hex')
      .slice(0, 32);
    return {
      providerAccountId,
      displayName: 'Apple Music Listener',
    };
  }

  private async getStorefront(tokens: ProviderTokens): Promise<string> {
    const cached = this.storefrontCache.get(tokens.accessToken);
    if (cached) return cached;
    const { data } = await this.http.get('/me/storefront', { headers: this.headers(tokens) });
    const storefront = data.data[0].id;
    this.storefrontCache.set(tokens.accessToken, storefront);
    return storefront;
  }

  async fetchPlaylists(tokens: ProviderTokens): Promise<ProviderPlaylist[]> {
    const playlists: ProviderPlaylist[] = [];
    let url: string | null = '/me/library/playlists?limit=100&include=tracks';

    while (url) {
      const response: any = await this.http.get(url, { headers: this.headers(tokens) });
      const data = response.data;
      for (const item of data.data) {
        const trackCount = item.relationships?.tracks?.data?.length ?? 0;
        playlists.push({
          providerPlaylistId: item.id,
          name: item.attributes?.name,
          description: item.attributes?.description?.standard,
          coverImageUrl: item.attributes?.artwork
            ? formatArtworkUrl(item.attributes.artwork, 300)
            : undefined,
          ownerName: undefined,
          trackCount,
          totalDurationMs: 0,
        });
      }
      url = data.next ? data.next.replace('/v1', '') : null;
    }

    return playlists;
  }

  async fetchPlaylistTracks(tokens: ProviderTokens, playlistId: string): Promise<ProviderTrack[]> {
    const tracks: ProviderTrack[] = [];
    let url: string | null = `/me/library/playlists/${playlistId}/tracks?limit=100`;

    while (url) {
      const response: any = await this.http.get(url, { headers: this.headers(tokens) });
      const data = response.data;
      for (const item of data.data) {
        tracks.push({
          providerTrackId: item.id,
          title: item.attributes?.name,
          artist: item.attributes?.artistName,
          album: item.attributes?.albumName,
          durationMs: item.attributes?.durationInMillis,
        });
      }
      url = data.next ? data.next.replace('/v1', '') : null;
    }

    return tracks;
  }

  async searchTrack(tokens: ProviderTokens, query: TrackQuery): Promise<ProviderTrack[]> {
    const storefront = await this.getStorefront(tokens);
    const { data } = await this.http.get(`/catalog/${storefront}/search`, {
      headers: this.headers(tokens),
      params: { term: `${query.artist} ${query.title}`, types: 'songs', limit: 10 },
    });

    const songs = data.results?.songs?.data ?? [];
    return songs.map((song: any) => ({
      providerTrackId: song.id,
      title: song.attributes?.name,
      artist: song.attributes?.artistName,
      album: song.attributes?.albumName,
      durationMs: song.attributes?.durationInMillis,
      isrc: song.attributes?.isrc,
    }));
  }

  async createPlaylist(tokens: ProviderTokens, meta: CreatePlaylistMeta): Promise<string> {
    const { data } = await this.http.post(
      '/me/library/playlists',
      { attributes: { name: meta.name, description: meta.description } },
      { headers: this.headers(tokens) },
    );
    return data.data[0].id;
  }

  async addTracks(
    tokens: ProviderTokens,
    playlistId: string,
    providerTrackIds: string[],
  ): Promise<void> {
    const batchSize = 100;
    for (let i = 0; i < providerTrackIds.length; i += batchSize) {
      const batch = providerTrackIds.slice(i, i + batchSize);
      await this.http.post(
        `/me/library/playlists/${playlistId}/tracks`,
        { data: batch.map((id) => ({ id, type: 'songs' })) },
        { headers: this.headers(tokens) },
      );
    }
  }
}

function formatArtworkUrl(artwork: { url: string }, size: number): string {
  return artwork.url.replace('{w}', String(size)).replace('{h}', String(size));
}
