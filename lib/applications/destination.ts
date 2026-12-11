import { OpportunityRecord, OpportunitySnapshot } from "./types";

/**
 * Where "Continue to application" goes, stated only from data Aora already has — the stored
 * application URL's own host and the listing's source. Nothing is fetched to produce this, and it
 * never claims anything about the destination (e.g. whether an account is needed) that the data
 * doesn't represent.
 */
const ATS_HOSTS: { suffix: string; name: string }[] = [
  { suffix: "greenhouse.io", name: "Greenhouse" },
  { suffix: "ashbyhq.com", name: "Ashby" },
  { suffix: "lever.co", name: "Lever" },
  { suffix: "workable.com", name: "Workable" },
];

const ATS_SOURCES = new Set(["greenhouse", "ashby", "lever", "workable"]);

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function applicationDestinationLine(snapshot: OpportunitySnapshot): string | null {
  if (!snapshot.applicationUrl) return null;
  const host = hostOf(snapshot.applicationUrl);
  if (!host) return null;

  const ats = ATS_HOSTS.find((a) => host === a.suffix || host.endsWith(`.${a.suffix}`));
  if (ats) return `Opens application on ${ats.name}`;

  // An ATS board's own job URL pointing off the ATS domain is the employer's careers site
  // (e.g. Stripe's Greenhouse board links to stripe.com). For any other source, say nothing.
  if (ATS_SOURCES.has(snapshot.source)) return "Opens the employer's application page";
  return null;
}

export type ApplicationStage = "interested" | "application_opened" | "applied";

/** Display stage only — derived from the existing status plus applicationOpenedAt, never stored. */
export function applicationStage(record: Pick<OpportunityRecord, "status" | "applicationOpenedAt">): ApplicationStage | null {
  if (record.status === "applied") return "applied";
  if (record.status !== "interested") return null;
  return record.applicationOpenedAt ? "application_opened" : "interested";
}

export const APPLICATION_STAGE_LABEL: Record<ApplicationStage, string> = {
  interested: "Interested",
  application_opened: "Application opened",
  applied: "Applied",
};
