/**
 * The companies Aora watches directly through their own applicant-tracking system's documented,
 * public job-board API (UK V1, ATS-first). Every public ATS job-board API is company-scoped — none
 * of Greenhouse, Ashby or Lever offers a way to discover companies — so this list is the discovery
 * mechanism, maintained by hand.
 *
 * Adding a company: find its board identifier (the last path segment of its hosted careers page,
 * e.g. jobs.ashbyhq.com/<identifier>), then confirm BOTH that the documented endpoint returns 200
 * for it AND that the returned jobs actually belong to that company (e.g. its name appears in the
 * job content, or Greenhouse's own `company_name`) — never add a guessed identifier. A lookalike
 * board is a real risk: `ashby/primer`, for example, is a US school network, not the London
 * payments company, and was deliberately left out.
 *
 * Every entry below was verified live against its documented endpoint (original 29 on 2026-09-28;
 * the Stage 34 additions on 2026-09-29, each also identity-checked — the company's own name appears
 * in its board's job content):
 *   Greenhouse: GET https://boards-api.greenhouse.io/v1/boards/{identifier}/jobs
 *   Ashby:      GET https://api.ashbyhq.com/posting-api/job-board/{identifier}
 *   Lever:      GET https://api.lever.co/v0/postings/{identifier}?mode=json
 *               (EU-hosted accounts: https://api.eu.lever.co/… — marked `region: "eu"`)
 *   Workable:   GET https://apply.workable.com/api/v1/widget/accounts/{identifier}?details=true
 *
 * Identifiers are copied exactly as the provider uses them — some contain dots (`checkout.com`).
 */

export type AtsName = "greenhouse" | "ashby" | "lever" | "workable";

export interface AtsCompany {
  /** Display name Aora shows — the registry's own name, not the ATS's (a board's identifier can be a legacy name, e.g. Fin's board is still `intercom`). */
  name: string;
  ats: AtsName;
  identifier: string;
  website?: string;
  /** Lever only: the account is hosted on Lever's EU infrastructure (api.eu.lever.co). Verified per company — the main host 404s for these. */
  region?: "eu";
}

export const ATS_COMPANIES: AtsCompany[] = [
  // Greenhouse
  { name: "Monzo", ats: "greenhouse", identifier: "monzo" },
  { name: "Deliveroo", ats: "greenhouse", identifier: "deliveroo" },
  { name: "GoCardless", ats: "greenhouse", identifier: "gocardless" },
  { name: "Wayve", ats: "greenhouse", identifier: "wayve" },
  { name: "Isomorphic Labs", ats: "greenhouse", identifier: "isomorphiclabs" },
  { name: "Ocado Group", ats: "greenhouse", identifier: "ocadogroup" },
  { name: "Gymshark", ats: "greenhouse", identifier: "gymshark" },
  { name: "Figma", ats: "greenhouse", identifier: "figma" },
  // Formerly Intercom — Greenhouse's own company_name for this board is "Fin".
  { name: "Fin", ats: "greenhouse", identifier: "intercom" },
  { name: "Stripe", ats: "greenhouse", identifier: "stripe" },
  // Stage 34 — from the UK coverage benchmark (Stage 33), each with a live UK product design role.
  { name: "Prolific", ats: "greenhouse", identifier: "prolific" },
  { name: "Algolia", ats: "greenhouse", identifier: "algolia" },
  { name: "Scale AI", ats: "greenhouse", identifier: "scaleai" },
  { name: "Affirm", ats: "greenhouse", identifier: "affirm" },
  { name: "Eucalyptus", ats: "greenhouse", identifier: "eucalyptus" },
  { name: "Sotheby's", ats: "greenhouse", identifier: "sothebys" },
  { name: "Moniepoint", ats: "greenhouse", identifier: "moniepoint" },
  { name: "Mintel", ats: "greenhouse", identifier: "mintel" },
  { name: "Ebury", ats: "greenhouse", identifier: "ebury" },
  { name: "FanDuel", ats: "greenhouse", identifier: "fanduel" },
  { name: "SumUp", ats: "greenhouse", identifier: "sumup" },

  // Lever
  { name: "Palantir", ats: "lever", identifier: "palantir" },
  { name: "TrustedHousesitters", ats: "lever", identifier: "trustedhousesitters.com" },
  { name: "Fresha", ats: "lever", identifier: "fresha" },
  { name: "Numan", ats: "lever", identifier: "numan", region: "eu" },
  { name: "Thirdfort", ats: "lever", identifier: "thirdfort", region: "eu" },

  // Ashby
  { name: "Synthesia", ats: "ashby", identifier: "synthesia" },
  { name: "ElevenLabs", ats: "ashby", identifier: "elevenlabs" },
  { name: "Multiverse", ats: "ashby", identifier: "multiverse" },
  { name: "Marshmallow", ats: "ashby", identifier: "marshmallow" },
  { name: "Motorway", ats: "ashby", identifier: "motorway" },
  { name: "Perk", ats: "ashby", identifier: "perk" },
  { name: "9fin", ats: "ashby", identifier: "9fin" },
  { name: "incident.io", ats: "ashby", identifier: "incident" },
  { name: "Granola", ats: "ashby", identifier: "granola" },
  { name: "Wordsmith", ats: "ashby", identifier: "wordsmith" },
  { name: "Juro", ats: "ashby", identifier: "juro" },
  { name: "Tractable", ats: "ashby", identifier: "tractable" },
  { name: "StackOne", ats: "ashby", identifier: "stackone" },
  { name: "Paddle", ats: "ashby", identifier: "paddle" },
  { name: "Quantexa", ats: "ashby", identifier: "quantexa" },
  { name: "n8n", ats: "ashby", identifier: "n8n" },
  { name: "Attio", ats: "ashby", identifier: "attio" },
  { name: "Linear", ats: "ashby", identifier: "linear" },
  { name: "Checkout.com", ats: "ashby", identifier: "checkout.com" },
  { name: "Redgate", ats: "ashby", identifier: "red-gate" },
  { name: "Gen Digital", ats: "ashby", identifier: "gen-digital" },
  { name: "Metaview", ats: "ashby", identifier: "metaview" },
  { name: "Quantum", ats: "ashby", identifier: "quantum" },
  { name: "Funding Circle", ats: "ashby", identifier: "fundingcircle" },
  { name: "Healf", ats: "ashby", identifier: "healf" },
  { name: "Fyxer", ats: "ashby", identifier: "fyxer" },
  { name: "EverAI", ats: "ashby", identifier: "everai" },
  { name: "Pointr", ats: "ashby", identifier: "pointr" },
  { name: "Raft", ats: "ashby", identifier: "raft" },
  { name: "Carwow", ats: "ashby", identifier: "carwow" },
  { name: "Legora", ats: "ashby", identifier: "legora" },
  { name: "Street Group", ats: "ashby", identifier: "streetgroup" },
  { name: "Bumble", ats: "ashby", identifier: "bumbleinc" },
  { name: "Faculty", ats: "ashby", identifier: "faculty" },

  // Workable (Stage 34)
  { name: "Zoopla", ats: "workable", identifier: "zoopla" },
  { name: "Our Future Health", ats: "workable", identifier: "our-future-health" },
  { name: "Paired", ats: "workable", identifier: "paired" },
  { name: "PetLab Co.", ats: "workable", identifier: "petlab-co" },
];

/** The registry entry for a provider board, if Aora watches it. */
export function findCompany(ats: string, identifier: string): AtsCompany | null {
  return ATS_COMPANIES.find((c) => c.ats === ats && c.identifier === identifier) ?? null;
}

export function companiesFor(ats: AtsName): AtsCompany[] {
  return ATS_COMPANIES.filter((c) => c.ats === ats);
}
