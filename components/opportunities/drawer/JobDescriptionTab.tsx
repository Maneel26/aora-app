import { Opportunity } from "@/lib/types";
import { toDescriptionBlocks } from "@/lib/description-blocks";

/**
 * Aora's primary reading surface (Visual Pass 1): 15/25 body in full ink at a comfortable measure,
 * with real paragraphs and lists. The structure is a display-only reading of the stored text (see
 * lib/description-blocks.ts) — no words changed, no headings invented. A partial Adzuna excerpt is
 * named as partial, once, up front. The listing link and source sit in the surrounding header/rail.
 */
export function JobDescriptionTab({ opportunity }: { opportunity: Opportunity }) {
  const isSnippet = opportunity.descriptionType === "snippet";
  const blocks = toDescriptionBlocks(opportunity.description);

  return (
    <div className="max-w-[65ch]">
      {isSnippet && (
        <p className="mb-6 rounded-control border border-warning/20 bg-warning-soft px-3 py-2 text-meta text-warning">
          Partial listing from Adzuna — only an excerpt of the posting is available to Aora.
        </p>
      )}

      {blocks.length === 0 ? (
        <p className="text-body text-ink-tertiary">No description was provided for this listing.</p>
      ) : (
        <div className="text-reading text-ink-secondary [&_h3]:text-ink">
          {blocks.map((block, i) => {
            if (block.type === "heading") {
              return (
                <h3 key={i} className={`text-item font-semibold text-ink ${i === 0 ? "" : "mt-8"}`}>
                  {block.text}
                </h3>
              );
            }
            if (block.type === "list") {
              return (
                <ul key={i} className="mt-3 flex list-disc flex-col gap-1.5 pl-4 marker:text-border-strong">
                  {block.items.map((item, j) => (
                    <li key={j}>{item}</li>
                  ))}
                </ul>
              );
            }
            return (
              <p key={i} className={i === 0 ? "" : blocks[i - 1].type === "heading" ? "mt-2" : "mt-4"}>
                {block.text}
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}
