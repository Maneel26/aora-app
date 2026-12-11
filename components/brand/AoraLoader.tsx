import { ReactNode } from "react";
import { AoraMark } from "./AoraLogo";

/**
 * Aora's loading state: the brand mark breathing gently — or, for the longer waits, an animated
 * illustration of what's happening — with an honest line of text. Static under reduced motion.
 * `role="status"` so screen readers announce the message.
 */
export function AoraLoader({ message, size = 28, illustration, className = "" }: { message?: string; size?: number; illustration?: ReactNode; className?: string }) {
  return (
    <div role="status" className={`aora-fade-in flex flex-col items-center justify-center gap-3 text-center ${className}`}>
      {illustration ?? (
        <span className="aora-breathe inline-flex">
          <AoraMark size={size} />
        </span>
      )}
      {message && <p className="max-w-sm text-meta text-ink-tertiary">{message}</p>}
    </div>
  );
}
