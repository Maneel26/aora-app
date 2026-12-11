// "Substantially longer" — the structured text must clear both a relative margin over the Adzuna
// excerpt and an absolute floor, so a near-empty excerpt can't trivially pass on ratio alone.
const MIN_LENGTH_RATIO = 1.3;
const MIN_ABSOLUTE_LENGTH = 200;

// Conservative, deterministic red flags for "this isn't actually the job description" — an
// interstitial, login wall, or consent page that slipped past a 200 response. Not exhaustive by
// design: when in doubt, acceptance fails closed and V1 falls back to Adzuna rather than guessing.
const INTERSTITIAL_PATTERNS = [
  /access denied/i,
  /verify you are human/i,
  /enable javascript to continue/i,
  /please log in/i,
  /sign in to continue/i,
  /accept cookies/i,
  /captcha/i,
];

/** Non-empty, substantially longer than the provider excerpt, and free of obvious interstitial content. */
export function isAcceptableStructuredText(candidateText: string, providerExcerpt: string | null): boolean {
  const trimmed = candidateText.trim();
  if (trimmed.length < MIN_ABSOLUTE_LENGTH) return false;

  const excerptLength = (providerExcerpt ?? "").trim().length;
  if (excerptLength > 0 && trimmed.length < excerptLength * MIN_LENGTH_RATIO) return false;

  if (INTERSTITIAL_PATTERNS.some((pattern) => pattern.test(trimmed))) return false;

  return true;
}

function significantWords(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 2)
  );
}

/**
 * A conservative, deterministic check that the fetched listing is plausibly the same job Adzuna
 * pointed us at — not a fuzzy-match confidence score, just "do the titles share any real word."
 * Missing a candidate title isn't treated as a mismatch (other acceptance checks still apply):
 * schema.org doesn't require every page to repeat the job title in the exact same field shape.
 */
export function looksLikeSameJob(opportunityTitle: string, candidateTitle: string | undefined): boolean {
  if (!candidateTitle) return true;

  const opportunityWords = significantWords(opportunityTitle);
  const candidateWords = significantWords(candidateTitle);
  if (opportunityWords.size === 0 || candidateWords.size === 0) return true;

  return [...opportunityWords].some((word) => candidateWords.has(word));
}
