import { MatchingService, MATCH_CONFIDENCE_THRESHOLD } from './matching.service';
import { ProviderTrack, TrackQuery } from '../providers/interfaces/provider-types';

describe('MatchingService', () => {
  let service: MatchingService;

  const source: TrackQuery = {
    title: 'Believer',
    artist: 'Imagine Dragons',
    album: 'Evolve',
    durationMs: 204_000,
  };

  const candidate = (overrides: Partial<ProviderTrack>): ProviderTrack => ({
    providerTrackId: 'x',
    title: source.title,
    artist: source.artist,
    album: source.album,
    durationMs: source.durationMs,
    ...overrides,
  });

  beforeEach(() => {
    service = new MatchingService();
  });

  it('scores an exact match near 100', () => {
    const score = service.score(source, candidate({}));
    expect(score).toBeGreaterThanOrEqual(95);
    expect(service.needsReview(score)).toBe(false);
  });

  it('scores a "(Remastered)" variant highly despite the title suffix', () => {
    const score = service.score(source, candidate({ title: 'Believer (Remastered 2020)' }));
    expect(score).toBeGreaterThanOrEqual(MATCH_CONFIDENCE_THRESHOLD);
  });

  it('scores a "- Live" version lower due to duration mismatch, but still matches the title', () => {
    const score = service.score(
      source,
      candidate({ title: 'Believer - Live', durationMs: 260_000 }),
    );
    expect(score).toBeGreaterThan(60);
    expect(score).toBeLessThan(95);
  });

  it('scores a featuring-artist variant highly', () => {
    const score = service.score(
      { ...source, artist: 'Imagine Dragons' },
      candidate({ title: 'Believer (feat. Someone)', artist: 'Imagine Dragons feat. Someone' }),
    );
    expect(score).toBeGreaterThanOrEqual(MATCH_CONFIDENCE_THRESHOLD);
  });

  it('flags an unrelated song as needing review', () => {
    const score = service.score(
      source,
      candidate({ title: 'Thunder', artist: 'Imagine Dragons', durationMs: 187_000 }),
    );
    expect(service.needsReview(score)).toBe(true);
  });

  it('findBestMatch picks the highest-scoring candidate', () => {
    const result = service.findBestMatch(source, [
      candidate({ providerTrackId: 'unrelated', title: 'Thunder' }),
      candidate({ providerTrackId: 'exact', title: 'Believer' }),
      candidate({ providerTrackId: 'remaster', title: 'Believer (Remastered)' }),
    ]);
    expect(result?.track.providerTrackId).toBe('exact');
  });

  it('findBestMatch returns null for an empty candidate list', () => {
    expect(service.findBestMatch(source, [])).toBeNull();
  });

  it('does not penalize missing duration/album metadata to zero', () => {
    const score = service.score(source, candidate({ durationMs: undefined, album: undefined }));
    expect(score).toBeGreaterThanOrEqual(MATCH_CONFIDENCE_THRESHOLD);
  });
});
