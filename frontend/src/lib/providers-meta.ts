import { Provider } from './types';

export interface ProviderMeta {
  slug: string;
  name: string;
  color: string;
  implemented: boolean;
  authMode: 'redirect' | 'musickit';
}

export const PROVIDERS: Record<Provider, ProviderMeta> = {
  SPOTIFY: { slug: 'spotify', name: 'Spotify', color: '#1DB954', implemented: true, authMode: 'redirect' },
  YOUTUBE_MUSIC: {
    slug: 'youtube-music',
    name: 'YouTube Music',
    color: '#FF0000',
    implemented: true,
    authMode: 'redirect',
  },
  APPLE_MUSIC: {
    slug: 'apple-music',
    name: 'Apple Music',
    color: '#FA243C',
    implemented: true,
    authMode: 'musickit',
  },
  DEEZER: { slug: 'deezer', name: 'Deezer', color: '#A238FF', implemented: false, authMode: 'redirect' },
  TIDAL: { slug: 'tidal', name: 'TIDAL', color: '#000000', implemented: false, authMode: 'redirect' },
  AMAZON_MUSIC: {
    slug: 'amazon-music',
    name: 'Amazon Music',
    color: '#00A8E1',
    implemented: false,
    authMode: 'redirect',
  },
};

export const IMPLEMENTED_PROVIDERS = (Object.keys(PROVIDERS) as Provider[]).filter(
  (p) => PROVIDERS[p].implemented,
);
