export const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";

const DEFAULT_TIMEOUT_MS = 8000;

/**
 * Fetches a URL as text with a real browser User-Agent and a hard timeout. Returns null on any
 * failure (network error, timeout, non-2xx) instead of throwing — every enrichment caller needs
 * "couldn't get the page" to be a plain, checkable outcome, never an exception that could escape
 * and block analysis. Confirmed live (Stage 20/21 investigation): Adzuna's own land page and both
 * allowlisted destinations serve normally to a plain server-side fetch carrying this header — no
 * bot-detection block was observed once a browser-like User-Agent was sent.
 */
export async function fetchHtml(url: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<string | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      redirect: "follow",
      headers: {
        "User-Agent": BROWSER_USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
