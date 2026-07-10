import { Provider } from '@prisma/client';
import {
  CreatePlaylistMeta,
  ProviderPlaylist,
  ProviderProfile,
  ProviderTokens,
  ProviderTrack,
  TrackQuery,
} from './provider-types';

/**
 * Common contract every streaming-service adapter must implement. Adding a new
 * platform (Deezer, TIDAL, Amazon Music, ...) means writing one class that
 * implements this interface and registering it in ProviderRegistry — nothing
 * else in the app needs to change.
 */
export interface MusicProvider {
  readonly provider: Provider;

  /**
   * Build the URL the user is redirected to in order to grant access. Not used by
   * providers (like Apple Music) that authenticate client-side. `pkceVerifier` is
   * returned for providers using PKCE (Spotify) so the caller can persist it
   * (short-lived signed cookie) and hand it back to exchangeCode.
   */
  getAuthUrl?(state: string): { url: string; pkceVerifier?: string };

  /** Exchange an OAuth authorization code for tokens. */
  exchangeCode?(code: string, pkceVerifier?: string): Promise<ProviderTokens>;

  /** Refresh an expired access token. */
  refreshToken(tokens: ProviderTokens): Promise<ProviderTokens>;

  /** Fetch the identity of the connected account. */
  getProfile(tokens: ProviderTokens): Promise<ProviderProfile>;

  /** List every playlist owned by / visible to the connected account. */
  fetchPlaylists(tokens: ProviderTokens): Promise<ProviderPlaylist[]>;

  /** List every track in a given playlist, in order. */
  fetchPlaylistTracks(tokens: ProviderTokens, playlistId: string): Promise<ProviderTrack[]>;

  /** Search the catalog for candidate matches for a track from another platform. */
  searchTrack(tokens: ProviderTokens, query: TrackQuery): Promise<ProviderTrack[]>;

  /** Create a new (empty) playlist and return its provider-native id. */
  createPlaylist(tokens: ProviderTokens, meta: CreatePlaylistMeta): Promise<string>;

  /** Append tracks to a playlist, preserving order. */
  addTracks(tokens: ProviderTokens, playlistId: string, providerTrackIds: string[]): Promise<void>;

  /**
   * Remove tracks from a playlist — used by sync mode when a track drops out
   * of the source playlist. Optional because not every platform's public API
   * supports removing tracks from a library playlist (notably Apple Music);
   * sync mode degrades to additions-only for adapters that omit this.
   */
  removeTracks?(
    tokens: ProviderTokens,
    playlistId: string,
    providerTrackIds: string[],
  ): Promise<void>;
}
