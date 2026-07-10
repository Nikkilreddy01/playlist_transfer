import { BadRequestException } from '@nestjs/common';
import { Provider } from '@prisma/client';

const SLUG_TO_PROVIDER: Record<string, Provider> = {
  spotify: Provider.SPOTIFY,
  'apple-music': Provider.APPLE_MUSIC,
  'youtube-music': Provider.YOUTUBE_MUSIC,
  deezer: Provider.DEEZER,
  tidal: Provider.TIDAL,
  'amazon-music': Provider.AMAZON_MUSIC,
};

const PROVIDER_TO_SLUG: Record<Provider, string> = Object.fromEntries(
  Object.entries(SLUG_TO_PROVIDER).map(([slug, provider]) => [provider, slug]),
) as Record<Provider, string>;

export function slugToProvider(slug: string): Provider {
  const provider = SLUG_TO_PROVIDER[slug];
  if (!provider) {
    throw new BadRequestException(`Unknown provider "${slug}"`);
  }
  return provider;
}

export function providerToSlug(provider: Provider): string {
  return PROVIDER_TO_SLUG[provider];
}
