/** The subset of schema.org JobPosting we actually read — everything else in a real payload is ignored. */
export interface JobPostingCandidate {
  title?: string;
  description: string;
}

interface RawNode {
  "@type"?: string | string[];
  "@graph"?: unknown;
  title?: unknown;
  description?: unknown;
  [key: string]: unknown;
}

function hasJobPostingType(type: unknown): boolean {
  if (typeof type === "string") return type === "JobPosting";
  if (Array.isArray(type)) return type.includes("JobPosting");
  return false;
}

/**
 * Walks one parsed JSON-LD payload looking for JobPosting nodes. Handles every shape real pages
 * use: a single object, an array of objects, an `@graph` wrapper, and @type as either a string or
 * an array of strings — never assumes the first node in a script block is the one we want.
 */
function collectJobPostingNodes(node: unknown, out: RawNode[]): void {
  if (Array.isArray(node)) {
    for (const item of node) collectJobPostingNodes(item, out);
    return;
  }
  if (node && typeof node === "object") {
    const obj = node as RawNode;
    if (hasJobPostingType(obj["@type"])) out.push(obj);
    if (obj["@graph"] !== undefined) collectJobPostingNodes(obj["@graph"], out);
  }
}

/**
 * Parses every `<script type="application/ld+json">` block on a page and returns the JobPosting
 * nodes found across all of them. A malformed block is skipped, not fatal — one broken script
 * shouldn't take down extraction from the rest of the page.
 */
export function extractJobPostingNodes(html: string): RawNode[] {
  const scripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const nodes: RawNode[] = [];

  for (const match of scripts) {
    try {
      const parsed = JSON.parse(match[1].trim());
      collectJobPostingNodes(parsed, nodes);
    } catch {
      continue;
    }
  }

  return nodes;
}

/**
 * Returns the first JobPosting node on the page that actually has a non-empty description —
 * the only field V1 needs. Returns null when no page script contains a usable JobPosting at all.
 */
export function findJobPostingDescription(html: string): JobPostingCandidate | null {
  const nodes = extractJobPostingNodes(html);

  for (const node of nodes) {
    if (typeof node.description === "string" && node.description.trim().length > 0) {
      return {
        title: typeof node.title === "string" ? node.title : undefined,
        description: node.description,
      };
    }
  }

  return null;
}
