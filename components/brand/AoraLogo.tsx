import { useId } from "react";

/**
 * Aora's brand mark: a gradient ribbon folding through an "A". Redrawn as vector from the supplied
 * logo so it stays crisp at every size. The gradients are part of the brand mark only — the product
 * UI itself stays flat.
 */
export function AoraMark({ size = 24, className = "" }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  const g = (name: string) => `${name}-${id}`;
  const body = "M18 43 L35.5 12.5 C39 6.5 45.5 3 52.5 3 C59 3 64.5 6.5 67.5 12 L87 49.5 C80 50.5 73 45.5 67 41 C60 36 53 31.5 44 31 C36 30.8 30 34 25.7 38.6 Z";
  return (
    <svg viewBox="0 0 100 78" width={size * (100 / 78)} height={size} className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={g("body")} x1="22" y1="40" x2="66" y2="6" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4a2fe0" />
          <stop offset="0.35" stopColor="#7a5cef" />
          <stop offset="0.7" stopColor="#c3b2f8" />
          <stop offset="1" stopColor="#eee8ff" />
        </linearGradient>
        <linearGradient id={g("blue")} x1="60" y1="20" x2="90" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#6f9df5" stopOpacity="0" />
          <stop offset="1" stopColor="#6f9df5" />
        </linearGradient>
        <linearGradient id={g("ribbon")} x1="28" y1="34" x2="92" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#e3d8fb" />
          <stop offset="0.45" stopColor="#f1ecfd" />
          <stop offset="0.75" stopColor="#d3e1fb" />
          <stop offset="1" stopColor="#eef4ff" />
        </linearGradient>
        <linearGradient id={g("leg")} x1="40" y1="38" x2="8" y2="68" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1d0f63" />
          <stop offset="1" stopColor="#6247e6" />
        </linearGradient>
      </defs>
      <path d={body} fill={`url(#${g("body")})`} />
      <path d={body} fill={`url(#${g("blue")})`} />
      <path
        d="M25.7 38.6 C30 34 36 30.8 44 31 C53 31.5 60 36 67 41 C73 45.5 80 50.5 87 49.5 L95.5 65.5 C92.5 70.5 87 74 80.5 74 C74 74 70 71 67 66 L55 47 C52 43 48 40 44 39 C38 38 30 40 22 44 Z"
        fill={`url(#${g("ribbon")})`}
      />
      <path
        d="M4.5 66.5 L18 43 C22 38 28 35.5 34 35.5 C40.5 35.5 45 38.5 48.6 42.6 C46 43.4 44.5 45 43 47.5 L34.5 61 C32.5 64.5 29.5 66.8 25.5 66.8 L5.5 66.8 Z"
        fill={`url(#${g("leg")})`}
      />
    </svg>
  );
}

/** "AORA" — geometric capitals with open, bar-less A's, drawn as strokes so it matches the logo exactly. */
export function AoraWordmark({ height = 14, className = "" }: { height?: number; className?: string }) {
  return (
    <svg viewBox="0 0 92 22" height={height} width={height * (92 / 22)} className={className} fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true" focusable="false">
      <path d="M1.2 21 L10.25 1.3 L19.3 21" strokeLinejoin="miter" />
      <circle cx="34.2" cy="11.1" r="9.6" />
      <path d="M52.2 21 V1.25 H58.6 C62.9 1.25 65.6 3.9 65.6 7.6 C65.6 11.3 62.9 13.9 58.6 13.9 H52.2 M59.6 13.9 L65.9 21" strokeLinejoin="round" />
      <path d="M72.7 21 L81.65 1.3 L90.6 21" strokeLinejoin="miter" />
    </svg>
  );
}

/** Mark + wordmark, as in the brand lockup. */
export function AoraLogo({ size = 22, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-ink ${className}`} role="img" aria-label="Aora">
      <AoraMark size={size} />
      <AoraWordmark height={Math.round(size * 0.56)} />
    </span>
  );
}
