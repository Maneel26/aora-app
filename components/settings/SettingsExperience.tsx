"use client";

import { ReactNode, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useOpportunityRecords } from "@/lib/applications/useOpportunityRecords";
import { clearRecords } from "@/lib/applications/storage";
import { clearPreferences } from "@/lib/search-preferences/storage";
import { Button } from "@/components/ui/Button";
import { AppearanceControl } from "./AppearanceControl";
import { experienceProfile } from "@/lib/experience/profile";
import { formatFullDate } from "@/components/applications/workspace/StageTag";
import { PAGE_TITLE } from "@/components/ui/Typography";

/**
 * The data statements, kept precise to the implementation: the experience is bundled with the app;
 * visitor activity is localStorage only; AI calls go server → OpenAI, and nothing about the visitor
 * is stored server-side. Tested in settings-copy.test.ts so they can't drift into overclaiming.
 */
export const SETTINGS_COPY = {
  demoExperience:
    "Emmanuel's Product Design projects and evidence are included with this demo so Aora can demonstrate evidence matching. They're the same for every visitor and can't be changed here.",
  yourActivity:
    "Changes to the Search brief, saved roles, application activity and saved answers are stored in this browser. They aren't synced between devices, and clearing this site's data in your browser removes them. Your Search brief's roles are sent to Aora's server to search employer job boards.",
  aiProcessing:
    "When Aora analyses a role or drafts an application answer, the relevant role, question and demo evidence are sent securely to Aora's AI provider, OpenAI, for processing — a draft also includes the interests from your Search brief. Aora doesn't store your questions, drafts or activity on its server or build a profile from them.",
  reset:
    "Restores the Search brief to its demo defaults and removes saved roles, application activity and saved answers from this browser. Demo experience is not affected.",
} as const;

const SURFACE = "divide-y divide-hairline rounded-card bg-paper-raised shadow-surface ring-1 ring-hairline";

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 px-1 text-heading text-ink">{children}</h2>;
}

/** A row that goes somewhere else in Aora — where that input is actually managed. */
function LinkRow({ href, label, help }: { href: string; label: string; help: string }) {
  return (
    <Link href={href} className="group flex items-center gap-4 px-6 py-5 motion-interactive hover:bg-row-hover">
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold text-ink">{label}</span>
        <span className="mt-1 block text-meta text-ink-secondary">{help}</span>
      </span>
      <ChevronRight aria-hidden="true" size={16} strokeWidth={1.75} className="motion-nudge shrink-0 text-ink-tertiary" />
    </Link>
  );
}

/** A read-only fact about the demo profile. */
function FactRow({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] items-baseline gap-x-4 px-6 py-3.5">
      <span className="text-meta text-ink-tertiary">{label}</span>
      <span className="min-w-0">
        <span className="block truncate text-body font-medium text-ink">{value}</span>
        {detail && <span className="block text-label text-ink-tertiary">{detail}</span>}
      </span>
    </div>
  );
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * Settings for the public demo: what's bundled (Emmanuel's experience), what's the visitor's
 * (browser-local activity), what's sent for AI processing, a guarded reset of the visitor's
 * activity, and what Aora is. Search preferences live in the Search brief; evidence in My experience.
 */
export function SettingsExperience() {
  const { records, hydrated } = useOpportunityRecords();
  const { cv, portfolios } = experienceProfile.sources;
  const pagesImported = portfolios.reduce((n, p) => n + p.pages.length, 0);
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);

  const stored = useMemo(() => {
    const all = Object.values(records);
    return {
      saved: all.filter((r) => r.saved).length,
      applications: all.filter((r) => r.status !== "none").length,
      answers: all.reduce((n, r) => n + r.preparation.answers.length, 0),
    };
  }, [records]);

  function reset() {
    const ok = clearPreferences() && clearRecords();
    if (!ok) {
      setFailed(true);
      return;
    }
    // A full reload so every open view re-reads the now-empty storage.
    window.location.reload();
  }

  return (
    <div className="mx-auto max-w-3xl">
      <header>
        <h1 className={PAGE_TITLE}>Settings</h1>
        <p className="mt-1.5 text-body text-ink-secondary">Appearance, what this demo includes, what stays in your browser, and what Aora sends for processing.</p>
      </header>

      <section className="mt-10">
        <SectionTitle>Appearance</SectionTitle>
        <div className={SURFACE}>
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 px-6 py-5">
            <div className="min-w-0">
              <p className="text-body font-semibold text-ink">Theme</p>
              <p className="mt-1 text-meta leading-5 text-ink-secondary">System follows your device. Saved in this browser only.</p>
            </div>
            <AppearanceControl />
          </div>
        </div>
      </section>

      <section className="mt-10">
        <SectionTitle>Demo experience</SectionTitle>
        <div className={SURFACE}>
          <div className="px-6 py-5">
            <p className="max-w-xl text-body text-ink-secondary">{SETTINGS_COPY.demoExperience}</p>
          </div>
          <FactRow label="CV" value={cv ? cv.label : "Not added"} detail={cv ? [`Version ${cv.version}`, cv.updatedAt && `Updated ${formatFullDate(cv.updatedAt)}`].filter(Boolean).join(" · ") : undefined} />
          <FactRow
            label={portfolios.length > 1 ? "Portfolios" : "Portfolio"}
            value={portfolios.length > 0 ? portfolios.map((p) => p.label ?? p.url.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "")).join(", ") : "Not added"}
            detail={portfolios.length > 0 ? (pagesImported > 0 ? `${pagesImported} page${pagesImported === 1 ? "" : "s"} imported` : "Reference only — not imported") : undefined}
          />
          <FactRow label="Projects" value={String(experienceProfile.projects.length)} detail={experienceProfile.updatedAt ? `Updated ${formatFullDate(experienceProfile.updatedAt)}` : undefined} />
          <LinkRow href="/evidence" label="Manage experience" help="Sources, projects, evidence and outcomes in My experience." />
        </div>
      </section>

      <section className="mt-10">
        <SectionTitle>Your activity</SectionTitle>
        <div className={SURFACE}>
          <div className="px-6 py-5">
            <p className="max-w-xl text-body text-ink-secondary">{SETTINGS_COPY.yourActivity}</p>
          </div>
          <LinkRow href="/profile" label="Search brief" help="The roles, work style, salary, sponsorship and interests Aora searches with." />
        </div>
      </section>

      <section className="mt-10">
        <SectionTitle>AI processing</SectionTitle>
        <div className={SURFACE}>
          <div className="px-6 py-5">
            <p className="max-w-xl text-body text-ink-secondary">{SETTINGS_COPY.aiProcessing}</p>
          </div>
        </div>
      </section>

      <section className="mt-10">
        <SectionTitle>Reset</SectionTitle>
        <div className={SURFACE}>
          <div className="px-6 py-5">
            <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
              <div className="min-w-0 max-w-xl">
                <p className="text-body font-semibold text-ink">Reset demo activity</p>
                <p className="mt-1 text-meta leading-5 text-ink-secondary">{SETTINGS_COPY.reset}</p>
              </div>
              {!confirming && (
                <Button variant="secondary" size="sm" onClick={() => setConfirming(true)} disabled={!hydrated} className="border-border shadow-control">
                  Reset demo activity…
                </Button>
              )}
            </div>

            {confirming && (
              <div role="alertdialog" aria-labelledby="reset-confirm-title" className="mt-4 rounded-control bg-danger-soft px-4 py-3 ring-1 ring-danger/15">
                <p id="reset-confirm-title" className="text-body font-semibold text-ink">
                  Reset your demo activity in this browser?
                </p>
                <p className="mt-1 text-meta leading-5 text-ink-secondary">
                  This removes {plural(stored.saved, "saved role")}, {plural(stored.applications, "application")} and{" "}
                  {stored.applications === 1 ? "its" : "their"} status history, and {plural(stored.answers, "saved answer")}, and restores the Search
                  brief to its demo defaults. The demo experience isn&apos;t affected. This can&apos;t be undone.
                </p>
                {failed && <p className="mt-2 text-meta text-danger">This browser didn&apos;t allow Aora to clear its storage. Nothing was removed.</p>}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button variant="danger" size="sm" onClick={reset}>
                    Reset activity
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => { setConfirming(false); setFailed(false); }} autoFocus>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="mt-10">
        <SectionTitle>About</SectionTitle>
        <div className={SURFACE}>
          <div className="px-6 py-5">
            <p className="text-body font-medium text-ink">
              Aora <span className="font-normal text-ink-tertiary">· Version 1</span>
            </p>
            <p className="mt-0.5 max-w-xl text-meta leading-5 text-ink-secondary">
              Aora helps Product Designers discover relevant roles, understand what companies are looking for, and prepare
              stronger applications using evidence from their own experience.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
