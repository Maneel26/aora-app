/**
 * The only hosts the portfolio import will ever request: Emmanuel's own portfolio. A fixed
 * allowlist (not "any public URL") is what keeps this from being a server-side request forgery
 * surface — no user-chosen host is ever contacted, and redirects are followed only when they stay
 * on these hosts. The import route is also development-only (see lib/dev-surfaces.ts).
 */
export const PORTFOLIO_HOSTS = ["www.edokpa.com", "edokpa.com"] as const;

export type PortfolioUrlCheck = { ok: true; url: string } | { ok: false; reason: "invalid" | "not_https" | "not_allowlisted" };

export function checkPortfolioUrl(input: string): PortfolioUrlCheck {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (url.protocol !== "https:") return { ok: false, reason: "not_https" };
  if (url.username || url.password || url.port) return { ok: false, reason: "not_allowlisted" };
  if (!(PORTFOLIO_HOSTS as readonly string[]).includes(url.hostname.toLowerCase())) return { ok: false, reason: "not_allowlisted" };
  url.hash = "";
  return { ok: true, url: url.href };
}

