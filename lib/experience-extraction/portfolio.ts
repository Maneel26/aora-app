import { EXTRACTION_LIMITS, ExtractionInputError } from "./limits";

import { checkPortfolioUrl } from "./portfolio-url";

export { PORTFOLIO_HOSTS, checkPortfolioUrl } from "./portfolio-url";

async function readCapped(res: Response): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > EXTRACTION_LIMITS.portfolioBytes) {
      await reader.cancel();
      throw new ExtractionInputError("That page is too large to import.");
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

/** Fetches one allowlisted page: https only, manual redirects re-checked against the allowlist, time and size capped. */
export async function fetchPortfolioPage(input: string, fetchImpl: typeof fetch = fetch): Promise<{ url: string; html: string }> {
  let check = checkPortfolioUrl(input);
  for (let hop = 0; hop <= EXTRACTION_LIMITS.portfolioRedirects; hop++) {
    if (!check.ok) throw new ExtractionInputError(check.reason === "not_allowlisted" ? "Aora can only import pages from edokpa.com." : "Enter a full https:// address.");
    const res = await fetchImpl(check.url, {
      redirect: "manual",
      signal: AbortSignal.timeout(EXTRACTION_LIMITS.portfolioTimeoutMs),
      headers: { "User-Agent": "Aora portfolio import", Accept: "text/html" },
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) throw new ExtractionInputError("That page redirected without a destination.");
      check = checkPortfolioUrl(new URL(location, check.url).href);
      continue;
    }
    if (!res.ok) throw new ExtractionInputError(`That page returned ${res.status}.`);
    if (!(res.headers.get("content-type") ?? "").includes("text/html")) throw new ExtractionInputError("That address isn't a web page.");
    return { url: check.url, html: await readCapped(res) };
  }
  throw new ExtractionInputError("That page redirected too many times.");
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };

/**
 * Readable text from a portfolio page, deterministically: scripts/styles/svg removed, block tags
 * become line breaks, and repeated lines dropped (site builders like Framer render the same copy
 * once per breakpoint). Nothing is summarised or rewritten.
 */
export function portfolioHtmlToText(html: string): { title: string; text: string } {
  const rawTitle = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
  const decode = (s: string) => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
  const body = html
    .replace(/<(script|style|svg|noscript|template|head)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(br|\/p|\/div|\/h[1-6]|\/li|\/section|\/article|\/header|\/footer|\/a)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const raw of decode(body).split("\n")) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (!line || seen.has(line)) continue;
    seen.add(line);
    lines.push(line);
  }
  const title = decode(rawTitle).split(/\s[–—|-]\s/)[0].trim() || "Portfolio page";
  return { title, text: lines.join("\n") };
}
