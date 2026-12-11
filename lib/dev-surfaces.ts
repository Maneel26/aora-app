/**
 * Development-only surfaces: the /dev/* diagnostic pages, the /api/dev/* routes (including the
 * owner's experience-authoring tools) and the authoring UI on My experience. They run paid AI
 * calls, file uploads and disk writes, so they exist ONLY in local development:
 * - NODE_ENV must be "development" (`npm run dev`) — `next start` and every build are production;
 * - and the app must not be running on Vercel. Vercel sets VERCEL=1 in every deployment, Preview
 *   included, so no deployed environment can enable them, whatever its NODE_ENV.
 * `proxy.ts` answers 404 for these paths otherwise; the dev pages and routes also check themselves.
 */
export function isDevOnlyPath(pathname: string): boolean {
  return /^\/(api\/)?dev(\/|$)/.test(pathname);
}

export function devSurfacesEnabled(env: { nodeEnv?: string; vercel?: string } = { nodeEnv: process.env.NODE_ENV, vercel: process.env.VERCEL }): boolean {
  return env.nodeEnv === "development" && !env.vercel;
}
