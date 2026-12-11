/**
 * Whose experience this demo uses — a static label, not an account menu. Aora V1 has no sign-in;
 * the bundled experience is Emmanuel's, and each visitor's own activity stays in their browser.
 * Settings is the nav item just above this.
 */
export function AccountControl({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div
      className={`flex items-center ${collapsed ? "justify-center p-1.5" : "gap-2.5 px-2.5 py-2"}`}
      title={collapsed ? "Emmanuel · Demo profile" : undefined}
    >
      <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] bg-accent-soft text-[12px] font-semibold text-accent-strong">
        E
      </span>
      {collapsed ? (
        <span className="sr-only">Emmanuel · Demo profile</span>
      ) : (
        <span className="min-w-0 flex-1">
          <span className="block truncate text-meta font-medium leading-4 text-ink">Emmanuel</span>
          <span className="block truncate text-caption text-ink-tertiary">Demo profile</span>
        </span>
      )}
    </div>
  );
}
