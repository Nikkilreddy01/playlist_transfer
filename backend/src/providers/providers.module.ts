import { Module } from '@nestjs/common';
import { SpotifyProvider } from './spotify/spotify.provider';
import { YoutubeMusicProvider } from './youtube-music/youtube-music.provider';
import { AppleMusicProvider } from './apple-music/apple-music.provider';
import { AppleDeveloperTokenService } from './apple-music/apple-developer-token.service';
import { ProviderRegistry } from './provider-registry.service';

@Module({
  providers: [
    SpotifyProvider,
    YoutubeMusicProvider,
    AppleMusicProvider,
    AppleDeveloperTokenService,
    ProviderRegistry,
  ],
  exports: [ProviderRegistry, AppleDeveloperTokenService],
})
export class ProvidersModule {}
