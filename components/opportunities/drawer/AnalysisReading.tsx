import { AoraMark } from "@/components/brand/AoraLogo";

const ROW_WIDTHS = ["78%", "64%", "71%", "56%", "68%", "60%"];

function Bar({ width, height = 8, className = "" }: { width: string; height?: number; className?: string }) {
  return <span aria-hidden="true" className={`block rounded-full bg-wash ${className}`} style={{ width, height }} />;
}

/**
 * Stage 46D: what the drawer shows while Aora reads a listing. A skeleton shaped like the result it
 * will become (headline, summary, numbered requirement rows), with one restrained line passing over
 * it. No spinner and no step-by-step progress text — the server doesn't report steps, so the copy
 * only says what is genuinely happening. The whole state fades in after a beat so a fast reply
 * never flashes it. Static under reduced motion.
 */
export function AnalysisReading({ rows = 4, framed = false }: { rows?: number; framed?: boolean }) {
  const skeleton = (
    <div className="relative overflow-hidden">
      <Bar width="62%" height={12} className="mt-1" />
      <Bar width="40%" height={8} className="mt-2.5" />
      <ul className="mt-4 flex flex-col" aria-hidden="true">
        {ROW_WIDTHS.slice(0, rows).map((w, i) => (
          <li key={i} className="flex items-center gap-3 border-t border-hairline py-3">
            <Bar width="14px" height={6} className="shrink-0" />
            <span className="min-w-0 flex-1">
              <Bar width={w} height={8} />
            </span>
            <Bar width="52px" height={14} className="shrink-0" />
          </li>
        ))}
      </ul>
      <span aria-hidden="true" className="aora-reading-sweep pointer-events-none absolute inset-0">
        <span className="block h-px w-full bg-accent opacity-40" />
      </span>
    </div>
  );

  return (
    <div role="status" className="motion-reading-in">
      <div className="mt-2 flex items-start gap-2">
        <span className="aora-breathe mt-0.5 inline-flex shrink-0">
          <AoraMark size={14} />
        </span>
        <div className="min-w-0">
          <p className="text-meta font-medium text-ink-secondary">Aora is reading this opportunity</p>
          <p className="mt-0.5 text-label text-ink-tertiary">Matching its stated requirements to the demo experience. This can take up to a minute.</p>
        </div>
      </div>
      <div className={framed ? "mt-4 rounded-card bg-paper px-4 py-3.5 ring-1 ring-hairline" : "mt-4 pb-2"}>{skeleton}</div>
    </div>
  );
}
