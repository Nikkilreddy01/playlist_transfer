import { Injectable } from '@nestjs/common';
import { Provider } from '@prisma/client';
import { MusicProvider } from './interfaces/music-provider.interface';
import { SpotifyProvider } from './spotify/spotify.provider';
import { YoutubeMusicProvider } from './youtube-music/youtube-music.provider';
import { AppleMusicProvider } from './apple-music/apple-music.provider';

/**
 * Central lookup from Provider enum -> adapter instance. To add a new
 * streaming service: implement MusicProvider, add it to the constructor
 * injection below and the `providers` map. Nothing else in the codebase
 * needs to change.
 */
@Injectable()
export class ProviderRegistry {
  private readonly providers: Map<Provider, MusicProvider>;

  constructor(
    spotify: SpotifyProvider,
    youtubeMusic: YoutubeMusicProvider,
    appleMusic: AppleMusicProvider,
  ) {
    this.providers = new Map<Provider, MusicProvider>([
      [Provider.SPOTIFY, spotify],
      [Provider.YOUTUBE_MUSIC, youtubeMusic],
      [Provider.APPLE_MUSIC, appleMusic],
    ]);
  }

  get(provider: Provider): MusicProvider {
    const adapter = this.providers.get(provider);
    if (!adapter) {
      throw new Error(`No MusicProvider adapter registered for "${provider}"`);
    }
    return adapter;
  }

  list(): Provider[] {
    return Array.from(this.providers.keys());
  }
}
