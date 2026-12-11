import { ButtonHTMLAttributes, ReactNode } from "react";

/**
 * Shared type roles for the redesigned surfaces (Visual Pass 1). Hierarchy is carried here — by
 * size and weight — rather than by boxes around content.
 */

/** Every page's H1 — the same size, weight and tracking on every screen. */
export const PAGE_TITLE = "text-page tracking-[-0.02em] text-ink";

export function SectionHeading({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <h2 className={`text-section font-semibold text-ink ${className}`}>{children}</h2>;
}

export function SubHeading({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <h3 className={`text-item font-semibold text-ink ${className}`}>{children}</h3>;
}

/** Standard class for quiet inline links (e.g. "View original listing ↗"). */
export const TEXT_LINK = "inline-flex items-center gap-1 text-meta text-ink-secondary hover:text-ink underline-offset-4 hover:underline motion-interactive";

/**
 * The one tertiary text-button style — expand/collapse ("Show all 24"), "Dismiss", "Undo", etc.
 * Visually a link, semantically a button.
 */
export function TextButton({ className = "", children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`inline-flex items-center gap-1 text-meta text-ink-secondary hover:text-ink underline-offset-4 hover:underline motion-interactive cursor-pointer ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
