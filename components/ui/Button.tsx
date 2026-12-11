import { ButtonHTMLAttributes, forwardRef } from "react";

export type ButtonVariant = "accent" | "primary" | "secondary" | "ghost" | "danger" | "danger-ghost";
export type ButtonSize = "sm" | "md";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Square, icon-only button (e.g. Save) — adjusts padding so the icon sits centered rather than stretched. */
  iconOnly?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  // The one indigo button — the commit action on a surface (Stage 31 shell/Opportunities/drawers).
  accent: "bg-accent text-on-accent shadow-control hover:bg-accent-hover",
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "bg-paper-raised text-ink border border-border-strong hover:bg-paper",
  ghost: "bg-transparent text-ink-secondary hover:text-ink hover:bg-paper",
  // Destructive: its own variants (not a text colour layered over another variant, which is order-dependent).
  danger: "bg-paper-raised text-danger border border-danger/35 shadow-control hover:bg-danger-soft",
  "danger-ghost": "bg-transparent text-danger hover:bg-danger-soft",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 text-[13px] px-3 gap-1.5",
  md: "h-9 text-sm px-3.5 gap-1.5",
};

const ICON_ONLY_PADDING: Record<ButtonSize, string> = {
  sm: "h-8 w-8",
  md: "h-9 w-9",
};

/**
 * Stage 46B: every button presses (0.98; the accent/primary commit actions 0.975; icon-only 0.94) and
 * eases its colours on the shared motion tokens — no bounce, no added shadows.
 *
 * Aora's button system (accent added Stage 31) (Stage 12 visual audit): Primary for commit actions, Secondary
 * for supporting actions, Ghost for tertiary/dismissive actions. Replaces per-component
 * hand-rolled button classes — adopted incrementally as each screen is restyled, not
 * retrofitted everywhere at once.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "secondary", size = "md", iconOnly = false, className = "", children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={`motion-interactive inline-flex items-center justify-center rounded-control font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          iconOnly ? "motion-press-icon" : variant === "accent" || variant === "primary" ? "motion-press-strong" : "motion-press"
        } ${
          iconOnly ? ICON_ONLY_PADDING[size] : SIZE_CLASSES[size]
        } ${VARIANT_CLASSES[variant]} ${className}`}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
