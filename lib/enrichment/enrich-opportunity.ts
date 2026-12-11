import { Opportunity } from "@/lib/types";
import { JobSourceText } from "./types";
import { isAllowlistedDestination } from "./allowlist";
import { resolveRedirectDestination } from "./redirect-resolver";
import { findJobPostingDescription } from "./json-ld";
import { htmlDescriptionToText } from "./html-to-text";
import { isAcceptableStructuredText, looksLikeSameJob } from "./acceptance";
import { fetchHtml } from "./http";
import { getCachedEnrichment, setCachedEnrichment } from "./cache";

function adzunaFallback(opportunity: Opportunity): JobSourceText {
  return {
    text: opportunity.description ?? "",
    source: "adzuna",
    sourceUrl: opportunity.originalUrl,
    completeness: "partial",
    retrievedAt: new Date().toISOString(),
  };
}

/**
 * Opportunity -> best available source text, following the pipeline in the enrichment brief:
 * resolve Adzuna's redirect -> check the destination against the allowlist -> fetch it -> extract
 * schema.org JobPosting JSON-LD -> validate/accept it -> clean its HTML into plain text. Failure
 * at ANY step returns the Adzuna fallback — nothing here should ever throw or block analysis.
 * Successful and failed outcomes are both cached (see cache.ts) so reopening a drawer doesn't
 * repeat the redirect/fetch/parse work, and so a failing destination isn't re-hit on every reopen
 * within one session.
 */
export async function enrichOpportunity(opportunity: Opportunity): Promise<JobSourceText> {
  // A provider that already supplied the full posting (the ATS boards) needs no enrichment — its
  // own text is the best source there is, so the redirect/fetch/JSON-LD pipeline is skipped
  // entirely and nothing is fetched.
  if (opportunity.descriptionType === "full" && opportunity.description) {
    return {
      text: opportunity.description,
      source: "provider",
      sourceUrl: opportunity.originalUrl,
      completeness: "full",
      retrievedAt: new Date().toISOString(),
    };
  }

  // Everything below is Adzuna-specific (it resolves Adzuna's redirect_url land page). Any other
  // source without a full description is analysed from whatever text it gave, honestly marked partial.
  if (opportunity.source !== "adzuna") {
    return {
      text: opportunity.description ?? "",
      source: "provider",
      sourceUrl: opportunity.originalUrl,
      completeness: "partial",
      retrievedAt: new Date().toISOString(),
    };
  }

  const cached = getCachedEnrichment(opportunity.id);
  if (cached) return cached;

  const fallback = adzunaFallback(opportunity);

  try {
    if (!opportunity.originalUrl) {
      setCachedEnrichment(opportunity.id, fallback, "failure");
      return fallback;
    }

    const destination = await resolveRedirectDestination(opportunity.originalUrl);
    if (!destination || !isAllowlistedDestination(destination)) {
      setCachedEnrichment(opportunity.id, fallback, "failure");
      return fallback;
    }

    const html = await fetchHtml(destination);
    if (!html) {
      setCachedEnrichment(opportunity.id, fallback, "failure");
      return fallback;
    }

    const candidate = findJobPostingDescription(html);
    if (!candidate) {
      setCachedEnrichment(opportunity.id, fallback, "failure");
      return fallback;
    }

    const cleanedText = htmlDescriptionToText(candidate.description);
    const accepted = looksLikeSameJob(opportunity.title, candidate.title) && isAcceptableStructuredText(cleanedText, opportunity.description);

    if (!accepted) {
      setCachedEnrichment(opportunity.id, fallback, "failure");
      return fallback;
    }

    const enriched: JobSourceText = {
      text: cleanedText,
      source: "structured_listing",
      sourceUrl: destination,
      completeness: "full",
      retrievedAt: new Date().toISOString(),
    };
    setCachedEnrichment(opportunity.id, enriched, "success");
    return enriched;
  } catch (error) {
    console.error(`[enrichment] failed for ${opportunity.id}:`, error);
    setCachedEnrichment(opportunity.id, fallback, "failure");
    return fallback;
  }
}
