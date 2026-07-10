import { Injectable } from '@nestjs/common';
import * as stringSimilarity from 'string-similarity';
import { ProviderTrack, TrackQuery } from '../providers/interfaces/provider-types';
import { normalizeAlbum, normalizeArtist, normalizeTitle } from './normalize';

export interface MatchResult {
  track: ProviderTrack;
  confidence: number;
}

export const MATCH_CONFIDENCE_THRESHOLD = 90;

const WEIGHTS = { title: 0.5, artist: 0.3, duration: 0.15, album: 0.05 };
const DURATION_FULL_CREDIT_MS = 3_000;
const DURATION_ZERO_CREDIT_MS = 15_000;

@Injectable()
export class MatchingService {
  /** Scores a single candidate against the source track, 0-100. */
  score(source: TrackQuery, candidate: ProviderTrack): number {
    const titleScore = this.textSimilarity(
      normalizeTitle(source.title),
      normalizeTitle(candidate.title),
    );
    const artistScore = this.textSimilarity(
      normalizeArtist(source.artist),
      normalizeArtist(candidate.artist),
    );
    const durationScore = this.durationSimilarity(source.durationMs, candidate.durationMs);
    const albumScore =
      source.album && candidate.album
        ? this.textSimilarity(normalizeAlbum(source.album), normalizeAlbum(candidate.album))
        : 70; // Neutral score when either side lacks album metadata.

    const composite =
      titleScore * WEIGHTS.title +
      artistScore * WEIGHTS.artist +
      durationScore * WEIGHTS.duration +
      albumScore * WEIGHTS.album;

    return Math.round(composite);
  }

  /** Scores every candidate and returns the best one, or null if there are no candidates. */
  findBestMatch(source: TrackQuery, candidates: ProviderTrack[]): MatchResult | null {
    if (candidates.length === 0) return null;

    let best: MatchResult | null = null;
    for (const candidate of candidates) {
      const confidence = this.score(source, candidate);
      if (!best || confidence > best.confidence) {
        best = { track: candidate, confidence };
      }
    }
    return best;
  }

  needsReview(confidence: number): boolean {
    return confidence < MATCH_CONFIDENCE_THRESHOLD;
  }

  private textSimilarity(a: string, b: string): number {
    if (!a && !b) return 100;
    if (!a || !b) return 0;
    if (a === b) return 100;
    return Math.round(stringSimilarity.compareTwoStrings(a, b) * 100);
  }

  private durationSimilarity(aMs?: number, bMs?: number): number {
    if (!aMs || !bMs) return 70; // Neutral when duration isn't available from one side.
    const diff = Math.abs(aMs - bMs);
    if (diff <= DURATION_FULL_CREDIT_MS) return 100;
    if (diff >= DURATION_ZERO_CREDIT_MS) return 0;
    const range = DURATION_ZERO_CREDIT_MS - DURATION_FULL_CREDIT_MS;
    return Math.round(100 * (1 - (diff - DURATION_FULL_CREDIT_MS) / range));
  }
}
