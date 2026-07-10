/**
 * Strips the kind of title noise that causes exact-match search to fail
 * across platforms: "Believer (Remastered)" / "Believer - Live" / "Believer
 * (feat. Someone)" should all normalize toward "believer".
 */
const NOISE_PARENS =
  /[([][^)\]]*(?:remaster\w*|live|version|edit|mono|stereo|explicit|clean|feat\.?|ft\.?|bonus track|deluxe|anniversary|single|album version)[^)\]]*[)\]]/gi;
const NOISE_SUFFIX = /\s[-–—]\s.*(remaster\w*|live|edit|version|mono|stereo|acoustic|session).*/i;
const FEAT_CLAUSE = /\b(feat\.?|featuring|ft\.?)\b.*$/i;
const PUNCTUATION = /[^\p{L}\p{N}\s]/gu;
const WHITESPACE = /\s+/g;

export function normalizeTitle(raw: string): string {
  return raw
    .replace(NOISE_PARENS, '')
    .replace(NOISE_SUFFIX, '')
    .replace(FEAT_CLAUSE, '')
    .replace(PUNCTUATION, ' ')
    .toLowerCase()
    .replace(WHITESPACE, ' ')
    .trim();
}

export function normalizeArtist(raw: string): string {
  return raw
    .replace(FEAT_CLAUSE, '')
    .split(/[,&/]|\bx\b|\bvs\.?\b/i)[0]
    .replace(PUNCTUATION, ' ')
    .toLowerCase()
    .replace(WHITESPACE, ' ')
    .trim();
}

export function normalizeAlbum(raw: string): string {
  return raw
    .replace(NOISE_PARENS, '')
    .replace(PUNCTUATION, ' ')
    .toLowerCase()
    .replace(WHITESPACE, ' ')
    .trim();
}
