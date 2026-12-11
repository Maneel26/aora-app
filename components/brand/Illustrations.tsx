import { ReactNode, useId } from "react";

/**
 * Aora's illustrations — drawn in the brand mark's palette (indigo, lavender, soft blue) with soft
 * depth: a gradient glow behind, raised white cards, and small elements that drift. They support a
 * state's message, never replace it, so they're hidden from assistive tech. All motion is CSS
 * (globals.css "Motion") and switches off for reduced motion.
 */

const INK = "var(--illus-line)";
const INDIGO = "#5b45e6";
const LAVENDER = "var(--illus-lavender)";
const LAVENDER_MID = "var(--illus-lavender-mid)";
const BLUE = "#6f9df5";

function useIds() {
  const id = useId().replace(/:/g, "");
  return (name: string) => `${name}-${id}`;
}

/** Shared defs: brand gradient, backdrop glow, card shadow. */
function Defs({ g }: { g: (n: string) => string }) {
  return (
    <defs>
      <linearGradient id={g("brand")} x1="0" y1="1" x2="1" y2="0">
        <stop offset="0" stopColor="#4a2fe0" />
        <stop offset="0.55" stopColor="#8b72f2" />
        <stop offset="1" stopColor="#8fb4f8" />
      </linearGradient>
      <linearGradient id={g("soft")} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" style={{ stopColor: "var(--illus-soft-1)" }} />
        <stop offset="1" style={{ stopColor: "var(--illus-soft-2)" }} />
      </linearGradient>
      <radialGradient id={g("glow")} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopOpacity="0.9" style={{ stopColor: "var(--illus-glow-1)" }} />
        <stop offset="0.6" stopOpacity="0.5" style={{ stopColor: "var(--illus-glow-2)" }} />
        <stop offset="1" stopOpacity="0" style={{ stopColor: "var(--illus-glow-2)" }} />
      </radialGradient>
      <filter id={g("shadow")} x="-20%" y="-20%" width="140%" height="150%">
        <feDropShadow dx="0" dy="3" stdDeviation="3.5" style={{ floodColor: "var(--illus-shadow)" }} />
      </filter>
    </defs>
  );
}

function Frame({ children, width = 180, g }: { children: ReactNode; width?: number; g: (n: string) => string }) {
  return (
    <svg viewBox="0 0 180 130" width={width} height={width * (130 / 180)} fill="none" aria-hidden="true" focusable="false" className="overflow-visible">
      <Defs g={g} />
      <ellipse cx="90" cy="66" rx="78" ry="58" fill={`url(#${g("glow")})`} />
      {children}
    </svg>
  );
}

/** Small drifting accents — used sparingly around each scene. */
function Orb({ cx, cy, r, fill, slow = false }: { cx: number; cy: number; r: number; fill: string; slow?: boolean }) {
  return <circle cx={cx} cy={cy} r={r} fill={fill} className={slow ? "aora-float-slow" : "aora-float"} />;
}

function Lines({ x, y, widths, strong = 0 }: { x: number; y: number; widths: number[]; strong?: number }) {
  return (
    <>
      {widths.map((w, i) => (
        <rect key={i} x={x} y={y + i * 9} width={w} height={i < strong ? 5 : 4} rx={2} style={{ fill: INK }} fillOpacity={i < strong ? 0.78 : 0.14} />
      ))}
    </>
  );
}

/** Nothing in Applications yet: a role card, bookmarked, with a prepared note behind it. */
export function ApplicationsIllustration({ width }: { width?: number }) {
  const g = useIds();
  return (
    <Frame width={width} g={g}>
      <rect x="58" y="24" width="76" height="86" rx="10" transform="rotate(-9 58 24)" fill={`url(#${g("soft")})`} />
      <g filter={`url(#${g("shadow")})`}>
        <rect x="54" y="26" width="76" height="86" rx="10" style={{ fill: "var(--illus-card)" }} />
      </g>
      <Lines x={65} y={42} widths={[36, 52, 44]} strong={1} />
      <rect x="65" y="78" width="30" height="11" rx="5.5" style={{ fill: LAVENDER }} />
      <circle cx="71" cy="83.5" r="2.5" fill={INDIGO} fillOpacity="0.7" />
      <path d="M110 26 h12 v22 l-6 -5 l-6 5 z" fill={`url(#${g("brand")})`} className="aora-float-slow" />
      <g className="aora-float">
        <circle cx="140" cy="92" r="11" style={{ fill: "var(--illus-card)" }} filter={`url(#${g("shadow")})`} />
        <path d="M135 92 l3.5 3.5 l6.5 -7" stroke={INDIGO} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <Orb cx={40} cy={50} r={3} fill={BLUE} />
      <Orb cx={150} cy={34} r={2.5} fill={INDIGO} slow />
    </Frame>
  );
}

/** No roles match: a listing under a magnifying glass. */
export function SearchIllustration({ width }: { width?: number }) {
  const g = useIds();
  return (
    <Frame width={width} g={g}>
      <rect x="36" y="30" width="84" height="66" rx="10" transform="rotate(5 36 30)" fill={`url(#${g("soft")})`} />
      <g filter={`url(#${g("shadow")})`}>
        <rect x="34" y="28" width="84" height="66" rx="10" style={{ fill: "var(--illus-card)" }} />
      </g>
      <Lines x={46} y={42} widths={[34, 56, 44]} strong={1} />
      <rect x="46" y="74" width="20" height="9" rx="4.5" style={{ fill: LAVENDER }} />
      <g className="aora-float">
        <circle cx="116" cy="74" r="20" style={{ fill: "var(--illus-card)" }} fillOpacity="0.55" stroke={`url(#${g("brand")})`} strokeWidth="5" />
        <path d="M107 67 a11 11 0 0 1 11 -4" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
        <path d="M130 89 L144 103" stroke={`url(#${g("brand")})`} strokeWidth="7" strokeLinecap="round" />
      </g>
      <Orb cx={28} cy={40} r={2.5} fill={BLUE} slow />
      <Orb cx={150} cy={44} r={3} fill={INDIGO} />
    </Frame>
  );
}

/** A source couldn't be reached: Aora and a job board, the link between them broken. */
export function ConnectionIllustration({ width }: { width?: number }) {
  const g = useIds();
  return (
    <Frame width={width} g={g}>
      <g filter={`url(#${g("shadow")})`}>
        <rect x="24" y="44" width="46" height="46" rx="12" style={{ fill: "var(--illus-card)" }} />
        <rect x="110" y="44" width="46" height="46" rx="12" style={{ fill: "var(--illus-card)" }} />
      </g>
      <path d="M37 78 L47 56 L57 78" stroke={`url(#${g("brand")})`} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <Lines x={120} y={57} widths={[26, 20, 24]} strong={1} />
      <path d="M72 67 H84" style={{ stroke: LAVENDER_MID }} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M96 67 H108" style={{ stroke: LAVENDER_MID }} strokeWidth="3.5" strokeLinecap="round" />
      <g className="aora-glow">
        <path d="M86 58 L90 66 L86 67 L91 76" stroke={INDIGO} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <Orb cx={90} cy={36} r={3} fill={BLUE} />
      <Orb cx={40} cy={30} r={2.5} fill={INDIGO} slow />
    </Frame>
  );
}

/** No saved answers yet: an answer being written. */
export function AnswersIllustration({ width }: { width?: number }) {
  const g = useIds();
  return (
    <Frame width={width} g={g}>
      <g filter={`url(#${g("shadow")})`}>
        <path d="M38 28 h86 a10 10 0 0 1 10 10 v40 a10 10 0 0 1 -10 10 h-56 l-14 13 v-13 h-16 a10 10 0 0 1 -10 -10 v-40 a10 10 0 0 1 10 -10 z" style={{ fill: "var(--illus-card)" }} />
      </g>
      <Lines x={46} y={42} widths={[56, 70, 44]} strong={1} />
      <g>
        <circle cx="106" cy="72" r="2.8" fill={INDIGO} className="aora-glow" />
        <circle cx="115" cy="72" r="2.8" fill={INDIGO} className="aora-glow" style={{ animationDelay: "0.3s" }} />
        <circle cx="124" cy="72" r="2.8" fill={INDIGO} className="aora-glow" style={{ animationDelay: "0.6s" }} />
      </g>
      <g className="aora-float-slow">
        <path d="M128 104 L154 70 L163 77 L137 111 L126 114 Z" fill={`url(#${g("brand")})`} />
        <path d="M149 76 L158 83" stroke="#fff" strokeOpacity="0.7" strokeWidth="2" />
      </g>
      <Orb cx={30} cy={44} r={2.5} fill={BLUE} />
    </Frame>
  );
}

/** Loading — analysing a role: the listing is read line by line and linked to evidence. */
export function AnalysingIllustration({ width = 200 }: { width?: number }) {
  const g = useIds();
  return (
    <svg viewBox="0 0 200 130" width={width} height={width * 0.65} fill="none" aria-hidden="true" focusable="false" className="overflow-visible">
      <Defs g={g} />
      <ellipse cx="100" cy="66" rx="94" ry="60" fill={`url(#${g("glow")})`} />
      <g filter={`url(#${g("shadow")})`}>
        <rect x="26" y="20" width="76" height="92" rx="10" style={{ fill: "var(--illus-card)" }} />
      </g>
      <Lines x={38} y={34} widths={[40, 54, 48, 56, 40, 50]} strong={1} />
      <rect x="32" y="30" width="64" height="10" rx="4" fill={INDIGO} fillOpacity="0.12" className="aora-scan" />
      <path d="M104 50 C122 50 122 40 138 40" style={{ stroke: LAVENDER_MID }} strokeWidth="2" strokeDasharray="3 4" />
      <path d="M104 66 C122 66 122 74 138 74" style={{ stroke: LAVENDER_MID }} strokeWidth="2" strokeDasharray="3 4" />
      {[40, 74].map((y, i) => (
        <g key={y}>
          <g filter={`url(#${g("shadow")})`}>
            <rect x="138" y={y - 12} width="44" height="24" rx="7" style={{ fill: "var(--illus-card)" }} />
          </g>
          <circle cx="148" cy={y} r="4" fill={`url(#${g("brand")})`} className="aora-glow" style={{ animationDelay: `${i * 0.7}s` }} />
          <rect x="156" y={y - 4} width="20" height="3.5" rx="1.75" style={{ fill: INK }} fillOpacity="0.6" />
          <rect x="156" y={y + 2} width="14" height="3" rx="1.5" style={{ fill: INK }} fillOpacity="0.15" />
        </g>
      ))}
      <Orb cx={176} cy={108} r={3} fill={BLUE} />
      <Orb cx={16} cy={40} r={2.5} fill={INDIGO} slow />
    </svg>
  );
}

interface EmptyStateProps {
  illustration: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** Illustration, one clear sentence, optional detail and action — centred and quiet. */
export function EmptyState({ illustration, title, children, action, className = "" }: EmptyStateProps) {
  return (
    <div className={`aora-fade-in flex flex-col items-center px-6 py-10 text-center ${className}`}>
      {illustration}
      <p className="mt-4 text-body font-medium text-ink">{title}</p>
      {children && <div className="mt-1 max-w-md text-meta leading-5 text-ink-tertiary">{children}</div>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
