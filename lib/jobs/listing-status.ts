import { AtsCompany, AtsName, findCompany } from "./ats/registry";
import { greenhouseListedJobs } from "./providers/greenhouse";
import { ashbyListedJobs } from "./providers/ashby";
import { leverListedJobs } from "./providers/lever";
import { workableListedJobs } from "./providers/workable";
import { ListingCheck } from "@/lib/applications/listing";

export type ListedJobs = Map<string, { applicationDeadline: string | null }>;
export type BoardLister = (company: AtsCompany) => Promise<ListedJobs>;

/** Every job currently published on a board, per provider — the same cached board fetch discovery uses. */
export const BOARD_LISTERS: Partial<Record<AtsName, BoardLister>> = {
  greenhouse: greenhouseListedJobs,
  ashby: ashbyListedJobs,
  lever: leverListedJobs,
  workable: workableListedJobs,
};

/** Aora ids are `${provider}:${boardIdentifier}:${providerJobId}`; identifiers may contain dots, never colons. */
export function parseAtsId(id: string): { ats: string; identifier: string; jobId: string } | null {
  const first = id.indexOf(":");
  const last = id.lastIndexOf(":");
  if (first <= 0 || last <= first) return null;
  return { ats: id.slice(0, first), identifier: id.slice(first + 1, last), jobId: id.slice(last + 1) };
}

/**
 * Revalidates known opportunities against each company's CURRENT feed (Stage 34). Per board:
 * a successful fetch → each id is "listed", "not_listed" (absent), or "deadline_passed"; a failed
 * fetch, an unknown board, or a non-ATS source (Adzuna) → "unknown", which never closes anything.
 */
export async function checkListings(ids: string[], { listers = BOARD_LISTERS, now = Date.now() }: { listers?: Partial<Record<string, BoardLister>>; now?: number } = {}): Promise<Record<string, ListingCheck>> {
  const result: Record<string, ListingCheck> = {};
  const boards = new Map<string, { company: AtsCompany; lister: BoardLister; items: { id: string; jobId: string }[] }>();

  for (const id of ids) {
    const parsed = parseAtsId(id);
    const company = parsed ? findCompany(parsed.ats, parsed.identifier) : null;
    const lister = parsed ? listers[parsed.ats] : undefined;
    if (!parsed || !company || !lister) {
      result[id] = "unknown";
      continue;
    }
    const key = `${parsed.ats}:${parsed.identifier}`;
    if (!boards.has(key)) boards.set(key, { company, lister, items: [] });
    boards.get(key)!.items.push({ id, jobId: parsed.jobId });
  }

  await Promise.all(
    [...boards.values()].map(async ({ company, lister, items }) => {
      let listed: ListedJobs;
      try {
        listed = await lister(company);
      } catch (error) {
        console.error(`[listing-status] ${company.ats}/${company.identifier} fetch failed — keeping previous states:`, error instanceof Error ? error.message : error);
        for (const item of items) result[item.id] = "unknown";
        return;
      }
      for (const item of items) {
        const job = listed.get(item.jobId);
        if (!job) result[item.id] = "not_listed";
        else if (job.applicationDeadline && new Date(job.applicationDeadline).getTime() < now) result[item.id] = "deadline_passed";
        else result[item.id] = "listed";
      }
    })
  );

  return result;
}
