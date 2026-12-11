import { EvidenceSourceType, EvidenceStatement, OutcomeStatement } from "@/lib/experience-types";

const TYPE_LABEL: Record<EvidenceSourceType, string> = { user_provided: "Manual", cv: "CV", portfolio: "Portfolio" };

/** "Manual", "CV · Enyata", "Portfolio · Ledger+ case study" — where a trusted statement came from. */
export function statementSourceLabel(s: Pick<EvidenceStatement | OutcomeStatement, "sourceType" | "sourceDetail">): string {
  const type = TYPE_LABEL[s.sourceType] ?? "Manual";
  return s.sourceDetail ? `${type} · ${s.sourceDetail}` : type;
}

/** The distinct source types a project's statements came from, in a fixed order — e.g. "Manual · CV". */
export function projectSourceTypes(statements: Pick<EvidenceStatement, "sourceType">[]): string {
  const order: EvidenceSourceType[] = ["cv", "portfolio", "user_provided"];
  return order.filter((t) => statements.some((s) => s.sourceType === t)).map((t) => TYPE_LABEL[t]).join(" · ");
}
