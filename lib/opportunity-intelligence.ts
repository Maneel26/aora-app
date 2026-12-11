export type EvidenceStrength = "strong" | "some" | "limited";

export interface EvidenceBlock {
  strength: EvidenceStrength;
  requirement: string;
  narrative: string;
  project?: string;
}

/**
 * What AI matching will eventually attach to an Opportunity. Nothing produces this yet —
 * it exists so the UI's "no analysis yet" states have a concrete shape to wait for, instead
 * of the app quietly inventing a lighter version of it in the meantime.
 */
export interface OpportunityIntelligence {
  reasons: string[];
  cardReason: string;
  whySurfaced: string;
  evidence: EvidenceBlock[];
}
