import { RoleContextAspect } from "@/lib/analysis/types";
import { RoleContextItemPayload } from "@/lib/opportunity-intelligence/types";
import { DefinitionRow } from "./DefinitionRow";

const ASPECT_ORDER: RoleContextAspect[] = ["product_domain", "company_context", "team_context", "working_environment"];
const ASPECT_LABEL: Record<RoleContextAspect, string> = {
  product_domain: "Product",
  company_context: "Company",
  team_context: "Team",
  working_environment: "Working style",
};

/**
 * Definition rows inside the Overview's `<dl>`, grouped purely by the `aspect` the analysis already
 * assigned — never candidate-matched, never turned into a requirement. A role being an AI product
 * must never imply an AI-experience requirement, which is why this stays separate from evidence.
 */
export function RoleContextSection({ items }: { items: RoleContextItemPayload[] }) {
  if (items.length === 0) return null;

  const grouped = ASPECT_ORDER.map((aspect) => ({ aspect, items: items.filter((item) => item.aspect === aspect) })).filter((g) => g.items.length > 0);

  return (
    <>
      {grouped.map((group) => (
        <DefinitionRow key={group.aspect} label={ASPECT_LABEL[group.aspect]}>
          {group.items.map((item, i) => (
            <span key={i} className={`block ${i > 0 ? "mt-1" : ""}`}>
              {item.summary}
            </span>
          ))}
        </DefinitionRow>
      ))}
    </>
  );
}
