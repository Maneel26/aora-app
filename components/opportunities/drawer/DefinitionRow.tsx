import { ReactNode } from "react";

/** A label/value row for the Overview's compact `<dl>` — label column fixed, value wraps. */
export function DefinitionRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[112px_minmax(0,1fr)] gap-3 py-2">
      <dt className="text-meta font-medium text-ink-tertiary">{label}</dt>
      <dd className="text-meta leading-5 text-ink-secondary">{children}</dd>
    </div>
  );
}
