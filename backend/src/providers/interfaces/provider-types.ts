import { Provider } from '@prisma/client';

export interface ProviderTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: Date;
  scope?: string;
}

export interface ProviderProfile {
  providerAccountId: string;
  displayName: string;
  imageUrl?: string;
  email?: string;
}

export interface ProviderPlaylist {
  providerPlaylistId: string;
  name: string;
  description?: string;
  coverImageUrl?: string;
  ownerName?: string;
  trackCount: number;
  totalDurationMs: number;
}

export interface ProviderTrack {
  providerTrackId: string;
  title: string;
  artist: string;
  album?: string;
  durationMs?: number;
  isrc?: string;
}

export interface TrackQuery {
  title: string;
  artist: string;
  album?: string;
  durationMs?: number;
}

export interface CreatePlaylistMeta {
  name: string;
  description?: string;
  isPublic?: boolean;
}

/** Marker for adapters whose provider identity isn't wired up yet (Deezer/TIDAL/Amazon Music). */
export const UNIMPLEMENTED_PROVIDERS: Provider[] = ['DEEZER', 'TIDAL', 'AMAZON_MUSIC'];
