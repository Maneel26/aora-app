import { Opportunity } from "@/lib/types";
import { AtsCompany, findCompany } from "./ats/registry";
import { parseAtsId } from "./listing-status";
import { withSponsorshipRead } from "./job-service";
import { greenhouseBoardOpportunities } from "./providers/greenhouse";
import { ashbyBoardOpportunities } from "./providers/ashby";
import { leverBoardOpportunities } from "./providers/lever";
import { workableBoardOpportunities } from "./providers/workable";

export type BoardOpportunities = (company: AtsCompany) => Promise<Opportunity[]>;

const BOARD_OPPORTUNITIES: Record<string, BoardOpportunities> = {
  greenhouse: greenhouseBoardOpportunities,
  ashby: ashbyBoardOpportunities,
  lever: leverBoardOpportunities,
  workable: workableBoardOpportunities,
};

export type ListedOpportunityLookup =
  | { status: "found"; opportunity: Opportunity }
  /** Not an id from one of Aora's supported job boards / registry companies — never fetched. */
  | { status: "unsupported" }
  /** The board answered, and this role isn't on it any more. */
  | { status: "not_listed" }
  /** The board couldn't be reached — says nothing about the role. */
  | { status: "unavailable" };

/**
 * Finds a role on its employer's board by Aora id, using the same cached board fetch as discovery.
 * Only registry companies on the four supported providers are ever fetched, and only through each
 * adapter's own fixed endpoint — a client can't make the server request an arbitrary URL.
 */
export async function findListedOpportunity(id: string, loaders: Record<string, BoardOpportunities> = BOARD_OPPORTUNITIES): Promise<ListedOpportunityLookup> {
  const parsed = parseAtsId(id);
  const loader = parsed ? loaders[parsed.ats] : undefined;
  const company = parsed && loader ? findCompany(parsed.ats, parsed.identifier) : null;
  if (!parsed || !loader || !company) return { status: "unsupported" };

  let opportunities: Opportunity[];
  try {
    opportunities = await loader(company);
  } catch (error) {
    console.error(`[listed-opportunity] ${company.ats}/${company.identifier} fetch failed:`, error instanceof Error ? error.message : error);
    return { status: "unavailable" };
  }
  const opportunity = opportunities.find((o) => o.id === id);
  return opportunity ? { status: "found", opportunity: withSponsorshipRead(opportunity) } : { status: "not_listed" };
}
