"use client";

import { ReactNode } from "react";
import { Check } from "lucide-react";
import { SearchPreferences } from "@/lib/profile-types";
import { WorkArrangement } from "@/lib/types";
import { useSearchPreferences } from "@/lib/search-preferences/useSearchPreferences";
import { formatGbp, generatePreferenceSummary } from "@/lib/profile-summary";
import { TagList } from "./TagList";
import { PAGE_TITLE } from "@/components/ui/Typography";

const WORK_STYLES: { value: WorkArrangement; label: string }[] = [
  { value: "Remote", label: "Remote" },
  { value: "Hybrid", label: "Hybrid" },
  { value: "Onsite", label: "On-site" },
];

/** One settings row: label + short helper on the left, the control on the right (stacks when narrow). */
function Row({ label, help, children }: { label: string; help: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-x-8 gap-y-3 px-6 py-5 md:grid-cols-[220px_minmax(0,1fr)]">
      <div>
        <p className="text-body font-semibold text-ink">{label}</p>
        <p className="mt-1 text-meta text-ink-secondary">{help}</p>
      </div>
      <div className="min-w-0 self-center">{children}</div>
    </div>
  );
}

/**
 * The Search Brief (Stage 32, Aora V1): UK-only is a product constraint, so there is no location
 * field. Roles define the search; work style, salary, sponsorship and interests are preferences.
 * Backed by the shared, localStorage-persisted `useSearchPreferences` — every edit saves at once,
 * and Opportunities reads the same brief.
 */
export function ProfileExperience() {
  const { preferences: prefs, setPreferences: setPrefs } = useSearchPreferences();

  function update<K extends keyof SearchPreferences>(key: K, value: SearchPreferences[K]) {
    setPrefs((prev) => ({ ...prev, [key]: value }));
  }

  function toggleWorkStyle(style: WorkArrangement) {
    setPrefs((prev) => ({
      ...prev,
      workArrangements: prev.workArrangements.includes(style) ? prev.workArrangements.filter((a) => a !== style) : [...prev.workArrangements, style],
    }));
  }

  const salaryOff = prefs.salary.notImportant;
  const summary = generatePreferenceSummary(prefs);

  return (
    <div className="mx-auto max-w-3xl">
      <header>
        <h1 className={PAGE_TITLE}>Search brief</h1>
        <p className="mt-1.5 text-body text-ink-secondary">Tell Aora what you&apos;re looking for. We&apos;ll use this to find and prioritise relevant UK product design roles.</p>
      </header>

      {/* A compact, contextual mirror of the brief — supports the controls, doesn't compete with them. */}
      <div className="mt-6 text-meta leading-5">
        <p className="text-ink-secondary">
          <span className="font-medium text-ink-tertiary">How Aora reads this · </span>
          <span className="text-ink">{summary.line}</span>
        </p>
        {summary.interests && <p className="text-meta text-ink-tertiary">{summary.interests}</p>}
      </div>

      <div className="mt-5 divide-y divide-hairline rounded-card bg-paper-raised shadow-surface ring-1 ring-hairline">
        <Row label="Roles" help="Aora searches for these roles.">
          <TagList items={prefs.roles} onChange={(v) => update("roles", v)} placeholder="Add a role" />
        </Row>

        <Row label="Work style" help="A preference. Roles with another or no stated work style still appear.">
          <div className="flex flex-wrap gap-1.5">
            {WORK_STYLES.map(({ value, label }) => {
              const on = prefs.workArrangements.includes(value);
              return (
                <button
                  key={value}
                  onClick={() => toggleWorkStyle(value)}
                  aria-pressed={on}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-control border px-3 text-meta font-medium motion-interactive motion-press cursor-pointer ${
                    on ? "border-accent/35 bg-accent-subtle text-accent-strong" : "border-border bg-paper-raised text-ink-secondary hover:border-border-strong hover:text-ink"
                  }`}
                >
                  {on && <Check size={13} strokeWidth={2.25} />}
                  {label}
                </button>
              );
            })}
          </div>
        </Row>

        <Row label="Minimum salary" help="Annual. A preference. Roles without a stated salary still appear.">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              inputMode="numeric"
              value={prefs.salary.minimum != null ? formatGbp(prefs.salary.minimum) : ""}
              onChange={(e) => {
                // Shown as "£55,000"; stored as the plain number.
                const digits = e.target.value.replace(/\D/g, "");
                update("salary", { ...prefs.salary, minimum: digits ? Number(digits) : null });
              }}
              disabled={salaryOff}
              placeholder="e.g. £60,000"
              aria-label="Minimum salary in GBP"
              className="h-9 w-36 rounded-control border border-border bg-paper-raised px-3 text-body text-ink tabular-nums motion-interactive placeholder:text-ink-tertiary hover:border-border-strong focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/15 disabled:cursor-not-allowed disabled:opacity-40"
            />
            <label className="inline-flex cursor-pointer items-center gap-2 text-meta font-medium text-ink-secondary">
              <input
                type="checkbox"
                checked={salaryOff}
                onChange={(e) => update("salary", { ...prefs.salary, notImportant: e.target.checked })}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className={`flex h-4 w-4 items-center justify-center rounded-[4px] border motion-interactive peer-focus-visible:ring-2 peer-focus-visible:ring-focus-ring peer-focus-visible:ring-offset-1 ${
                  salaryOff ? "border-accent bg-accent" : "border-border-strong bg-paper-raised"
                }`}
              >
                <Check size={11} strokeWidth={3} className={`motion-interactive text-on-accent ${salaryOff ? "opacity-100" : "scale-75 opacity-0"}`} />
              </span>
              Not important
            </label>
          </div>
        </Row>

        <Row
          label="Visa sponsorship"
          help="Roles that explicitly rule out UK sponsorship are never shown. Roles that don't mention it always are."
        >
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              role="switch"
              checked={prefs.sponsorship.prioritiseOffered}
              onChange={(e) => update("sponsorship", { prioritiseOffered: e.target.checked })}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full motion-interactive peer-focus-visible:ring-2 peer-focus-visible:ring-focus-ring peer-focus-visible:ring-offset-2 ${
                prefs.sponsorship.prioritiseOffered ? "bg-accent" : "bg-border-strong"
              }`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-on-accent shadow-control transition-transform duration-(--motion-default) ease-standard motion-reduce:transition-none ${
                  prefs.sponsorship.prioritiseOffered ? "translate-x-[18px]" : "translate-x-0.5"
                }`}
              />
            </span>
            <span>
              <span className="block text-body font-medium text-ink">Prioritise roles that offer sponsorship</span>
              <span className="mt-0.5 block text-meta text-ink-secondary">
                Roles that offer UK sponsorship appear first.
              </span>
            </span>
          </label>
        </Row>

        <Row label="I'm particularly interested in" help="Themes that make a role stand out. Never used to exclude anything.">
          <TagList items={prefs.interestedThemes} onChange={(v) => update("interestedThemes", v)} placeholder="Add a theme" />
        </Row>
      </div>

      <p className="mt-3 text-meta text-ink-tertiary">Changes save automatically.</p>
    </div>
  );
}
