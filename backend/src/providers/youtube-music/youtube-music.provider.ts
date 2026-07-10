import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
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

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API_BASE = 'https://www.googleapis.com/youtube/v3';
const USERINFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo';

const SCOPES = ['openid', 'email', 'profile', 'https://www.googleapis.com/auth/youtube'].join(' ');

/**
 * There is no official "YouTube Music" public API — this adapter uses the
 * YouTube Data API v3 against the same Google account, which is Google's
 * documented, sanctioned way to manage playlists programmatically. Playlists
 * created here show up in YouTube Music for the same account.
 */
@Injectable()
export class YoutubeMusicProvider implements MusicProvider {
  readonly provider = Provider.YOUTUBE_MUSIC;
  private readonly http: AxiosInstance;

  constructor(private readonly configService: ConfigService) {
    this.http = axios.create({ baseURL: API_BASE });
  }

  private get clientId() {
    return this.configService.get<string>('google.clientId')!;
  }
  private get clientSecret() {
    return this.configService.get<string>('google.clientSecret')!;
  }
  private get redirectUri() {
    return this.configService.get<string>('google.redirectUri')!;
  }

  getAuthUrl(state: string): { url: string } {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      access_type: 'offline',
      prompt: 'consent',
      scope: SCOPES,
      state,
    });
    return { url: `${AUTH_URL}?${params.toString()}` };
  }

  async exchangeCode(code: string): Promise<ProviderTokens> {
    const { data } = await axios.post(TOKEN_URL, {
      code,
      client_id: this.clientId,
      client_secret: this.clientSecret,
      redirect_uri: this.redirectUri,
      grant_type: 'authorization_code',
    });
    return this.toProviderTokens(data);
  }

  async refreshToken(tokens: ProviderTokens): Promise<ProviderTokens> {
    const { data } = await axios.post(TOKEN_URL, {
      refresh_token: tokens.refreshToken,
      client_id: this.clientId,
      client_secret: this.clientSecret,
      grant_type: 'refresh_token',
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
    const { data } = await axios.get(USERINFO_URL, { headers: this.authHeader(tokens) });
    return {
      providerAccountId: data.id,
      displayName: data.name ?? data.email,
      imageUrl: data.picture,
      email: data.email,
    };
  }

  async fetchPlaylists(tokens: ProviderTokens): Promise<ProviderPlaylist[]> {
    const playlists: ProviderPlaylist[] = [];
    let pageToken: string | undefined;

    do {
      const { data } = await this.http.get('/playlists', {
        headers: this.authHeader(tokens),
        params: { part: 'snippet,contentDetails', mine: true, maxResults: 50, pageToken },
      });
      for (const item of data.items) {
        playlists.push({
          providerPlaylistId: item.id,
          name: item.snippet.title,
          description: item.snippet.description,
          coverImageUrl:
            item.snippet.thumbnails?.high?.url ?? item.snippet.thumbnails?.default?.url,
          ownerName: item.snippet.channelTitle,
          trackCount: item.contentDetails?.itemCount ?? 0,
          totalDurationMs: 0, // Not exposed by the Data API without fetching every video's duration.
        });
      }
      pageToken = data.nextPageToken;
    } while (pageToken);

    return playlists;
  }

  async fetchPlaylistTracks(tokens: ProviderTokens, playlistId: string): Promise<ProviderTrack[]> {
    const items: { videoId: string; title: string; artist: string }[] = [];
    let pageToken: string | undefined;

    do {
      const { data } = await this.http.get('/playlistItems', {
        headers: this.authHeader(tokens),
        params: { part: 'snippet,contentDetails', playlistId, maxResults: 50, pageToken },
      });
      for (const item of data.items) {
        const videoId = item.contentDetails?.videoId;
        if (!videoId) continue;
        // YouTube titles are usually "Artist - Title"; best-effort split.
        const rawTitle: string = item.snippet.title ?? '';
        const [maybeArtist, ...rest] = rawTitle.split(' - ');
        items.push({
          videoId,
          artist: rest.length ? maybeArtist.trim() : (item.snippet.videoOwnerChannelTitle ?? ''),
          title: rest.length ? rest.join(' - ').trim() : rawTitle,
        });
      }
      pageToken = data.nextPageToken;
    } while (pageToken);

    return this.hydrateDurations(tokens, items);
  }

  private async hydrateDurations(
    tokens: ProviderTokens,
    items: { videoId: string; title: string; artist: string }[],
  ): Promise<ProviderTrack[]> {
    const tracks: ProviderTrack[] = [];
    const batchSize = 50;

    for (let i = 0; i < items.length; i += batchSize) {
      const batch = items.slice(i, i + batchSize);
      const { data } = await this.http.get('/videos', {
        headers: this.authHeader(tokens),
        params: { part: 'contentDetails', id: batch.map((b) => b.videoId).join(',') },
      });
      const durationById = new Map<string, number>(
        data.items.map((v: any) => [v.id, parseIsoDurationMs(v.contentDetails.duration)]),
      );
      for (const item of batch) {
        tracks.push({
          providerTrackId: item.videoId,
          title: item.title,
          artist: item.artist,
          durationMs: durationById.get(item.videoId),
        });
      }
    }

    return tracks;
  }

  async searchTrack(tokens: ProviderTokens, query: TrackQuery): Promise<ProviderTrack[]> {
    const { data } = await this.http.get('/search', {
      headers: this.authHeader(tokens),
      params: {
        part: 'snippet',
        q: `${query.artist} ${query.title}`,
        type: 'video',
        videoCategoryId: '10', // Music
        maxResults: 10,
      },
    });

    const items = (data.items ?? []).map((item: any) => ({
      videoId: item.id.videoId,
      title: item.snippet.title,
      artist: item.snippet.channelTitle,
    }));

    return this.hydrateDurations(tokens, items);
  }

  async createPlaylist(tokens: ProviderTokens, meta: CreatePlaylistMeta): Promise<string> {
    const { data } = await this.http.post(
      '/playlists',
      {
        snippet: { title: meta.name, description: meta.description ?? '' },
        status: { privacyStatus: meta.isPublic ? 'public' : 'private' },
      },
      { headers: this.authHeader(tokens), params: { part: 'snippet,status' } },
    );
    return data.id;
  }

  async addTracks(
    tokens: ProviderTokens,
    playlistId: string,
    providerTrackIds: string[],
  ): Promise<void> {
    for (const videoId of providerTrackIds) {
      await this.http.post(
        '/playlistItems',
        { snippet: { playlistId, resourceId: { kind: 'youtube#video', videoId } } },
        { headers: this.authHeader(tokens), params: { part: 'snippet' } },
      );
    }
  }
}

function parseIsoDurationMs(iso: string): number {
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!match) return 0;
  const [, h, m, s] = match;
  return (
    ((parseInt(h ?? '0', 10) * 60 + parseInt(m ?? '0', 10)) * 60 + parseInt(s ?? '0', 10)) * 1000
  );
}
