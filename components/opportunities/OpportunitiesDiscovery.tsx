"use client";

import { AoraLoader } from "@/components/brand/AoraLoader";
import { ConnectionIllustration, EmptyState } from "@/components/brand/Illustrations";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Opportunity } from "@/lib/types";
import { useSearchPreferences } from "@/lib/search-preferences/useSearchPreferences";
import { OpportunitiesExperience } from "./OpportunitiesExperience";
import { PAGE_TITLE } from "@/components/ui/Typography";

interface SearchResult {
  opportunities: Opportunity[];
  failedProviders: { provider: string; message: string }[];
  fetchedAt: number;
}

type DiscoveryState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; result: SearchResult; updating: boolean };

// Debounces the *refetch*, not the Search Brief's own edits — those still save to localStorage
// immediately (cheap, local, no network). This only coalesces rapid successive query-relevant
// changes into one discovery request instead of one per change.
const REFETCH_DEBOUNCE_MS = 400;

/**
 * Owns the discovery fetch lifecycle: reads the persisted Search Brief, calls the discovery API
 * whenever the query-relevant fields actually change, and keeps the previous result visible
 * (marked `updating`) while a new one loads rather than flashing to an empty/loading state or
 * silently swapping in new results as if they were the old search.
 */
export function OpportunitiesDiscovery() {
  const { preferences, hydrated } = useSearchPreferences();
  const [state, setState] = useState<DiscoveryState>({ status: "loading" });
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Only roles change what gets searched (V1: UK-only, ATS boards matched on title). Salary, work
  // style, sponsorship and themes are feed-side preferences and never trigger a refetch.
  const queryKey = JSON.stringify({ roles: preferences.roles });

  useEffect(() => {
    if (!hydrated) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setState((prev) => (prev.status === "ready" ? { ...prev, updating: true } : { status: "loading" }));

      fetch("/api/opportunities/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferences }),
      })
        .then((res) => {
          if (!res.ok) throw new Error("request failed");
          return res.json() as Promise<SearchResult>;
        })
        .then((result) => setState({ status: "ready", result, updating: false }))
        .catch(() => setState({ status: "error" }));
    }, REFETCH_DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, queryKey]);

  if (state.status === "loading") {
    return <DiscoveryPlaceholder message="Checking 64 employer job boards for roles that match your search brief…" loading />;
  }

  if (state.status === "error") {
    return <DiscoveryPlaceholder message="This is usually temporary — try again in a moment." />;
  }

  const { result, updating } = state;
  const hasNotices = updating;

  return (
    <OpportunitiesExperience
      opportunities={result.opportunities}
      failedProviders={result.failedProviders}
      fetchedAt={result.fetchedAt}
      notices={
        hasNotices ? (
          <>
            {updating && (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 size={12} strokeWidth={2} className="animate-spin motion-reduce:animate-none" />
                Updating for your latest search brief
              </span>
            )}
          </>
        ) : null
      }
    />
  );
}

/** Loading shows the Aora mark with what's happening; a failed discovery shows a quiet illustrated state. */
function DiscoveryPlaceholder({ message, loading = false }: { message: string; loading?: boolean }) {
  return (
    <div className="px-5 pt-5 md:px-7 md:pt-6">
      <h1 className={PAGE_TITLE}>Opportunities</h1>
      {loading ? (
        <AoraLoader message={message} size={40} className="mt-24" />
      ) : (
        <EmptyState illustration={<ConnectionIllustration />} title="Aora couldn't reach the job boards just now" className="mt-10">
          {message}
        </EmptyState>
      )}
    </div>
  );
}
