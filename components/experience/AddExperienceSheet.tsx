"use client";

import { useState } from "react";
import { Loader2, Plus, X } from "lucide-react";
import { ExperienceProfile } from "@/lib/experience/types";
import { ApprovedStatement, ReviewDecision, ReviewTarget } from "@/lib/experience/apply-review";
import { ExtractionResponse, ProposedProject, StatementIssue } from "@/lib/experience-extraction/types";
import { checkPortfolioUrl } from "@/lib/experience-extraction/portfolio-url";
import { statementSourceLabel } from "@/lib/experience/source-label";
import { Button } from "@/components/ui/Button";
import { WorkspaceDrawer } from "@/components/applications/workspace/WorkspaceDrawer";

export type AddMode = "cv" | "portfolio" | "manual" | "edit";

const FIELD =
  "w-full rounded-control border border-border bg-paper-raised px-3 py-2 text-body text-ink motion-interactive placeholder:text-ink-tertiary hover:border-border-strong focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/15";
const LABEL = "text-caption font-semibold uppercase tracking-[0.06em] text-ink-tertiary";
const MAX_PDF_BYTES = 5 * 1024 * 1024;

const ISSUE_COPY: Record<StatementIssue, string> = {
  excerpt_not_found: "The quoted source text wasn't found in the original — check before approving.",
  figure_not_in_excerpt: "Contains a figure that isn't in the quoted source text — check before approving.",
};

interface SheetProps {
  mode: AddMode;
  /** Edit mode: the project being edited. */
  projectId?: string;
  /** Portfolio: a page address typed on the My experience card. */
  initialUrl?: string;
  profile: ExperienceProfile;
  onClose: () => void;
  onSaved: (profile: ExperienceProfile) => void;
}

async function postApply(body: unknown): Promise<ExperienceProfile> {
  const res = await fetch("/api/dev/experience/apply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? "Aora couldn't save these changes.");
  return data.profile as ExperienceProfile;
}

/** Local authoring sheet: CV / portfolio page → proposals → review → approve; or manual entry. */
export function AddExperienceSheet({ mode, projectId, initialUrl, profile, onClose, onSaved }: SheetProps) {
  const [extraction, setExtraction] = useState<ExtractionResponse | null>(null);
  const [cvVersion, setCvVersion] = useState("");
  const editing = mode === "edit" ? profile.projects.find((p) => p.id === projectId) : undefined;
  const title = extraction ? "Review before adding" : mode === "cv" ? "Upload CV" : mode === "portfolio" ? "Portfolio" : editing ? `Edit ${editing.name}` : "Add manually";
  const subtitle = extraction
    ? `${extraction.sourceType === "cv" ? "CV" : "Portfolio"} · ${extraction.sourceTitle ?? extraction.sourceRef} — nothing is added until you approve it`
    : "Emmanuel's demo profile";

  return (
    <WorkspaceDrawer open onClose={onClose} title={title} subtitle={subtitle}>
      <div className="pt-4">
        {extraction ? (
          <Review extraction={extraction} cvVersion={cvVersion} profile={profile} onSaved={onSaved} onBack={() => setExtraction(null)} />
        ) : mode === "cv" ? (
          <CvStep
            version={cvVersion || defaultCvVersion(profile)}
            onExtracted={(e, version) => {
              setCvVersion(version);
              setExtraction(e);
            }}
          />
        ) : mode === "portfolio" ? (
          <PortfolioStep profile={profile} initialUrl={initialUrl} onExtracted={setExtraction} onSaved={onSaved} />
        ) : (
          editing ? <EditStep project={editing} onSaved={onSaved} /> : <ManualStep profile={profile} onSaved={onSaved} />
        )}
      </div>
    </WorkspaceDrawer>
  );
}

function ErrorLine({ message }: { message: string | null }) {
  return message ? <p className="mt-3 text-meta text-danger">{message}</p> : null;
}

/** Suggested CV version label: this month, e.g. "October 2026". */
function defaultCvVersion(profile: ExperienceProfile): string {
  const now = new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  return profile.sources.cv?.version === now ? `${now} (2)` : now;
}

function CvStep({ version: initialVersion, onExtracted }: { version: string; onExtracted: (e: ExtractionResponse, version: string) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [version, setVersion] = useState(initialVersion);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function choose(f: File | null) {
    setError(null);
    if (f && f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) return setError("Only PDF CVs are supported.");
    if (f && f.size > MAX_PDF_BYTES) return setError("PDFs must be 5 MB or smaller.");
    setFile(f);
  }

  async function read() {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/dev/experience/extract-cv", { method: "POST", body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "Aora couldn't read this CV just now.");
      if ((data as ExtractionResponse).proposals.length === 0) throw new Error("Aora didn't find any projects or evidence in this CV.");
      onExtracted(data, version.trim() || initialVersion);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Aora couldn't read this CV just now.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <label className="flex cursor-pointer flex-col items-center gap-1.5 rounded-card border border-dashed border-border-strong px-4 py-8 text-center motion-interactive hover:bg-paper-hover">
        <span className="text-body font-medium text-ink">{file ? file.name : "Choose a PDF"}</span>
        <span className="text-label text-ink-tertiary">PDF only · up to 5 MB · up to 12 pages</span>
        <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => choose(e.target.files?.[0] ?? null)} />
      </label>
      <label htmlFor="cv-version" className="mt-4 block text-meta font-medium text-ink">
        Version
      </label>
      <input id="cv-version" value={version} onChange={(e) => setVersion(e.target.value)} maxLength={80} className={`mt-1.5 ${FIELD}`} />
      <p className="mt-3 text-meta leading-5 text-ink-secondary">
        Aora reads the text in memory and proposes projects, evidence and outcomes, each quoting the CV line it came from. You review everything
        before it&apos;s used. The PDF itself isn&apos;t kept.
      </p>
      <ErrorLine message={error} />
      <div className="mt-5 flex items-center gap-3">
        <Button variant="accent" onClick={read} disabled={!file || busy}>
          {busy && <Loader2 size={14} className="animate-spin motion-reduce:animate-none" />} {busy ? "Reading CV…" : "Read CV"}
        </Button>
        {busy && <span className="text-label text-ink-tertiary">This can take up to a minute.</span>}
      </div>
    </div>
  );
}

function PortfolioStep({ profile, initialUrl, onExtracted, onSaved }: { profile: ExperienceProfile; initialUrl?: string; onExtracted: (e: ExtractionResponse) => void; onSaved: (p: ExperienceProfile) => void }) {
  const [url, setUrl] = useState(initialUrl ?? profile.sources.portfolios[0]?.url ?? "https://www.edokpa.com");
  const [busy, setBusy] = useState<null | "save" | "import">(null);
  const [error, setError] = useState<string | null>(null);
  const importable = checkPortfolioUrl(url).ok;
  const isHttps = /^https:\/\/\S+$/.test(url.trim());

  async function saveReference() {
    setBusy("save");
    setError(null);
    try {
      onSaved(await postApply({ decisions: [], portfolio: { url: url.trim() } }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save.");
    } finally {
      setBusy(null);
    }
  }

  async function importPage() {
    setBusy("import");
    setError(null);
    try {
      const res = await fetch("/api/dev/experience/import-portfolio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: url.trim() }) });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "Aora couldn't import that page.");
      if ((data as ExtractionResponse).proposals.length === 0) throw new Error("Aora didn't find project evidence on that page.");
      onExtracted(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Aora couldn't import that page.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <label htmlFor="portfolio-url" className="text-meta font-medium text-ink">
        Portfolio page
      </label>
      <input id="portfolio-url" value={url} onChange={(e) => setUrl(e.target.value)} className={`mt-1.5 ${FIELD}`} placeholder="https://www.edokpa.com/ledger-case-study" />
      <p className="mt-2 text-meta leading-5 text-ink-secondary">
        Aora imports one page at a time — the home page or a case study — and only from edokpa.com. It proposes evidence quoting the page, for you
        to review. Saving the address alone keeps it as a reference; nothing is read from it.
      </p>
      {!importable && isHttps && <p className="mt-2 text-meta text-ink-tertiary">This address can be saved as a reference, but not imported.</p>}
      <ErrorLine message={error} />
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button variant="accent" onClick={importPage} disabled={!importable || busy !== null}>
          {busy === "import" && <Loader2 size={14} className="animate-spin motion-reduce:animate-none" />} {busy === "import" ? "Importing…" : "Import page"}
        </Button>
        <Button variant="secondary" onClick={saveReference} disabled={!isHttps || busy !== null} className="border-border shadow-control">
          {busy === "save" ? "Saving…" : "Save as reference"}
        </Button>
      </div>
    </div>
  );
}

/** Where approved statements go: the suggested project, a new one, another existing one, or nowhere. */
function TargetPicker({ value, onChange, profile, suggestedId, allowIgnore = true }: { value: string; onChange: (v: string) => void; profile: ExperienceProfile; suggestedId: string | null; allowIgnore?: boolean }) {
  const suggested = profile.projects.find((p) => p.id === suggestedId);
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={`${FIELD} h-9 py-0`} aria-label="Where this goes">
      {suggested && <option value={`existing:${suggested.id}`}>Add to {suggested.name} (possible match)</option>}
      <option value="new">Create as new project</option>
      {profile.projects
        .filter((p) => p.id !== suggestedId)
        .map((p) => (
          <option key={p.id} value={`existing:${p.id}`}>
            Add to {p.name}
          </option>
        ))}
      {allowIgnore && <option value="ignore">Ignore</option>}
    </select>
  );
}

function toTarget(value: string, name: string, product: string): ReviewTarget {
  if (value === "ignore") return { kind: "ignore" };
  if (value === "new") return { kind: "new", name, product };
  return { kind: "existing", projectId: value.slice("existing:".length) };
}

interface ReviewState {
  target: string;
  name: string;
  product: string;
  statements: Record<string, { text: string; approved: boolean }>;
}

function Review({ extraction, cvVersion, profile, onSaved, onBack }: { extraction: ExtractionResponse; cvVersion: string; profile: ExperienceProfile; onSaved: (p: ExperienceProfile) => void; onBack: () => void }) {
  const [state, setState] = useState<Record<string, ReviewState>>(() =>
    Object.fromEntries(
      extraction.proposals.map((p) => [
        p.key,
        {
          target: p.suggestedProjectId ? `existing:${p.suggestedProjectId}` : "new",
          name: p.name,
          product: p.context,
          statements: Object.fromEntries(p.statements.map((s) => [s.key, { text: s.text, approved: s.issues.length === 0 }])),
        },
      ])
    )
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const patch = (key: string, next: Partial<ReviewState>) => setState((s) => ({ ...s, [key]: { ...s[key], ...next } }));
  const approvedCount = extraction.proposals.reduce(
    (n, p) => n + (state[p.key].target === "ignore" ? 0 : p.statements.filter((s) => state[p.key].statements[s.key].approved && state[p.key].statements[s.key].text.trim()).length),
    0
  );

  function detailFor(p: ProposedProject): string | undefined {
    if (extraction.sourceType === "portfolio") return extraction.sourceTitle ?? undefined;
    return p.organisation ?? undefined;
  }

  async function approve() {
    setBusy(true);
    setError(null);
    const decisions: ReviewDecision[] = extraction.proposals.map((p) => {
      const s = state[p.key];
      const statements: ApprovedStatement[] = p.statements
        .filter((st) => s.statements[st.key].approved)
        .map((st) => ({ kind: st.kind, text: s.statements[st.key].text, sourceExcerpt: st.sourceExcerpt }));
      return { target: toTarget(s.target, s.name, s.product), sourceType: extraction.sourceType, sourceDetail: detailFor(p), statements };
    });
    try {
      onSaved(
        await postApply({
          decisions,
          ...(extraction.sourceType === "cv"
            ? { cv: { label: extraction.sourceTitle ?? extraction.sourceRef, fileName: extraction.sourceRef, version: cvVersion || defaultCvVersion(profile) } }
            : {
                portfolio: {
                  // The imported page belongs to the configured portfolio on the same site, or becomes a new one.
                  url: profile.sources.portfolios.find((pf) => new URL(pf.url).origin === new URL(extraction.sourceRef).origin)?.url ?? `${new URL(extraction.sourceRef).origin}/`,
                  importedPage: { url: extraction.sourceRef, title: extraction.sourceTitle ?? "Portfolio page" },
                },
              }),
        })
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Aora couldn't save these changes.");
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="text-meta leading-5 text-ink-secondary">
        Aora proposed these from the {extraction.sourceType === "cv" ? "CV" : "page"}. Edit or untick anything that isn&apos;t right. Statements with a
        warning start unticked.
      </p>

      {extraction.proposals.map((p) => {
        const s = state[p.key];
        const ignored = s.target === "ignore";
        return (
          <section key={p.key} className="mt-6 border-t border-border pt-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-item font-semibold text-ink">{p.name}</p>
                <p className="text-label text-ink-tertiary">{[p.role, p.organisation].filter(Boolean).join(" · ") || "Proposed project"}</p>
              </div>
              <div className="w-full max-w-[260px]">
                <TargetPicker value={s.target} onChange={(v) => patch(p.key, { target: v })} profile={profile} suggestedId={p.suggestedProjectId} />
              </div>
            </div>
            {p.suggestedProjectId && s.target === `existing:${p.suggestedProjectId}` && (
              <p className="mt-2 text-meta text-ink-tertiary">Possible existing project — approved statements will be added to it; nothing already there changes.</p>
            )}
            {s.target === "new" && (
              <div className="mt-3 grid gap-2">
                <input value={s.name} onChange={(e) => patch(p.key, { name: e.target.value })} className={FIELD} aria-label="Project name" />
                <input value={s.product} onChange={(e) => patch(p.key, { product: e.target.value })} className={FIELD} aria-label="Short description" />
              </div>
            )}

            {!ignored && (
              <ul className="mt-3 flex flex-col gap-3">
                {p.statements.map((st) => {
                  const cur = s.statements[st.key];
                  return (
                    <li key={st.key} className={`rounded-control px-3 py-2.5 ring-1 ring-hairline ${cur.approved ? "bg-paper-raised" : "bg-paper opacity-70"}`}>
                      <div className="flex items-center justify-between gap-3">
                        <label className="inline-flex cursor-pointer items-center gap-2 text-label font-medium text-ink-secondary">
                          <input
                            type="checkbox"
                            checked={cur.approved}
                            onChange={(e) => patch(p.key, { statements: { ...s.statements, [st.key]: { ...cur, approved: e.target.checked } } })}
                            className="h-3.5 w-3.5 accent-[var(--color-accent)]"
                          />
                          {st.kind === "evidence" ? "Evidence" : "Outcome"}
                        </label>
                        <span className="text-label text-ink-tertiary">
                          {extraction.sourceType === "cv" ? "CV" : "Portfolio"}
                          {detailFor(p) ? ` · ${detailFor(p)}` : ""}
                        </span>
                      </div>
                      <textarea
                        value={cur.text}
                        rows={2}
                        onChange={(e) => patch(p.key, { statements: { ...s.statements, [st.key]: { ...cur, text: e.target.value } } })}
                        className={`mt-1.5 resize-y ${FIELD}`}
                        aria-label="Statement"
                      />
                      <p className="mt-1.5 text-label leading-4 text-ink-tertiary">Source: &ldquo;{st.sourceExcerpt}&rdquo;</p>
                      {st.issues.map((i) => (
                        <p key={i} className="mt-1 text-label text-warning">
                          {ISSUE_COPY[i]}
                        </p>
                      ))}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}

      <ErrorLine message={error} />
      <div className="sticky bottom-0 mt-6 flex flex-wrap items-center gap-3 border-t border-border bg-paper-raised py-4">
        <Button variant="accent" onClick={approve} disabled={busy || approvedCount === 0}>
          {busy && <Loader2 size={14} className="animate-spin motion-reduce:animate-none" />}
          {busy ? "Saving and analysing…" : `Approve ${approvedCount} statement${approvedCount === 1 ? "" : "s"}`}
        </Button>
        <Button variant="ghost" onClick={onBack} disabled={busy}>
          Back
        </Button>
        {busy && <span className="text-label text-ink-tertiary">Aora re-analyses the projects that changed.</span>}
      </div>
    </div>
  );
}

function StatementList({ label, items, onChange, placeholder }: { label: string; items: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  return (
    <div className="mt-5">
      <p className={LABEL}>{label}</p>
      <div className="mt-2 flex flex-col gap-2">
        {items.map((text, i) => (
          <div key={i} className="flex items-start gap-2">
            <textarea value={text} rows={2} placeholder={placeholder} onChange={(e) => onChange(items.map((t, j) => (j === i ? e.target.value : t)))} className={`resize-y ${FIELD}`} aria-label={`${label} ${i + 1}`} />
            {items.length > 1 && (
              <button onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Remove" className="mt-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-ink-tertiary hover:bg-paper-hover hover:text-ink cursor-pointer">
                <X size={14} />
              </button>
            )}
          </div>
        ))}
      </div>
      <button onClick={() => onChange([...items, ""])} className="mt-2 inline-flex items-center gap-1 text-meta font-medium text-accent-strong hover:underline underline-offset-4 cursor-pointer">
        <Plus size={13} /> Add another
      </button>
    </div>
  );
}

function ManualStep({ profile, onSaved }: { profile: ExperienceProfile; onSaved: (p: ExperienceProfile) => void }) {
  const [target, setTarget] = useState("new");
  const [name, setName] = useState("");
  const [product, setProduct] = useState("");
  const [evidence, setEvidence] = useState([""]);
  const [outcomes, setOutcomes] = useState([""]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filledEvidence = evidence.map((t) => t.trim()).filter(Boolean);
  const filledOutcomes = outcomes.map((t) => t.trim()).filter(Boolean);
  const canSave = target === "new" ? name.trim().length > 0 && filledEvidence.length > 0 : filledEvidence.length + filledOutcomes.length > 0;

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const decision: ReviewDecision = {
        target: toTarget(target, name, product),
        sourceType: "user_provided",
        statements: [...filledEvidence.map((text) => ({ kind: "evidence" as const, text })), ...filledOutcomes.map((text) => ({ kind: "outcome" as const, text }))],
      };
      onSaved(await postApply({ decisions: [decision] }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save.");
      setBusy(false);
    }
  }

  return (
    <div>
      <p className={LABEL}>Project</p>
      <div className="mt-2 max-w-[320px]">
        <TargetPicker value={target} onChange={setTarget} profile={profile} suggestedId={null} allowIgnore={false} />
      </div>
      {target === "new" && (
        <div className="mt-3 grid gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Project name" className={FIELD} aria-label="Project name" />
          <input value={product} onChange={(e) => setProduct(e.target.value)} placeholder="Short description or context" className={FIELD} aria-label="Short description" />
        </div>
      )}
      <StatementList label="What I did" items={evidence} onChange={setEvidence} placeholder="e.g. Redesigned onboarding after identifying drop-off." />
      <StatementList label="Outcomes" items={outcomes} onChange={setOutcomes} placeholder="Optional — a result, ideally with a number." />
      <p className="mt-4 text-meta text-ink-tertiary">Saved as written. Aora then re-analyses this project to derive its interpretations — no themes or skills needed.</p>
      <ErrorLine message={error} />
      <div className="mt-5 flex items-center gap-3">
        <Button variant="accent" onClick={save} disabled={!canSave || busy}>
          {busy && <Loader2 size={14} className="animate-spin motion-reduce:animate-none" />} {busy ? "Saving and analysing…" : "Save to experience"}
        </Button>
      </div>
    </div>
  );
}

/** Local owner edit of one project: statements keep their source when edited; removing anything is explicit. */
function EditStep({ project, onSaved }: { project: ExperienceProfile["projects"][number]; onSaved: (p: ExperienceProfile) => void }) {
  const [name, setName] = useState(project.name);
  const [product, setProduct] = useState(project.product);
  const [evidence, setEvidence] = useState(project.evidence.map((s) => ({ id: s.id as string | undefined, text: s.text, source: statementSourceLabel(s) })));
  const [outcomes, setOutcomes] = useState(project.outcomes.map((s) => ({ id: s.id as string | undefined, text: s.text, source: statementSourceLabel(s) })));
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(remove = false) {
    setBusy(true);
    setError(null);
    try {
      const edit = remove
        ? { projectId: project.id, remove: true }
        : { projectId: project.id, name, product, evidence: evidence.map(({ id, text }) => ({ id, text })), outcomes: outcomes.map(({ id, text }) => ({ id, text })) };
      onSaved(await postApply({ decisions: [], edits: [edit] }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save.");
      setBusy(false);
    }
  }

  const list = (label: string, items: typeof evidence, set: (v: typeof evidence) => void) => (
    <div className="mt-5">
      <p className={LABEL}>{label}</p>
      <div className="mt-2 flex flex-col gap-2">
        {items.map((item, i) => (
          <div key={item.id ?? `new-${i}`} className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <textarea value={item.text} rows={2} onChange={(e) => set(items.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} className={`resize-y ${FIELD}`} aria-label={`${label} ${i + 1}`} />
              <p className="mt-0.5 text-label text-ink-tertiary">{item.source}</p>
            </div>
            <button onClick={() => set(items.filter((_, j) => j !== i))} aria-label="Remove statement" className="mt-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-ink-tertiary hover:bg-paper-hover hover:text-ink cursor-pointer">
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
      <button onClick={() => set([...items, { id: undefined, text: "", source: "Manual" }])} className="mt-2 inline-flex items-center gap-1 text-meta font-medium text-accent-strong hover:underline underline-offset-4 cursor-pointer">
        <Plus size={13} /> Add statement
      </button>
    </div>
  );

  return (
    <div>
      <div className="grid gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} className={FIELD} aria-label="Project name" />
        <input value={product} onChange={(e) => setProduct(e.target.value)} className={FIELD} aria-label="Short description" />
      </div>
      {list("Evidence", evidence, setEvidence)}
      {list("Outcomes", outcomes, setOutcomes)}
      <p className="mt-4 text-meta text-ink-tertiary">Edited statements keep their source. Saving re-analyses this project; nothing else changes.</p>
      <ErrorLine message={error} />
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button variant="accent" onClick={() => save()} disabled={busy || !name.trim() || !evidence.some((e) => e.text.trim())}>
          {busy && <Loader2 size={14} className="animate-spin motion-reduce:animate-none" />} {busy ? "Saving and analysing…" : "Save changes"}
        </Button>
        {!confirmRemove ? (
          <Button variant="danger-ghost" onClick={() => setConfirmRemove(true)} disabled={busy}>
            Remove project…
          </Button>
        ) : (
          <>
            <Button variant="danger" onClick={() => save(true)} disabled={busy}>
              Remove {project.name}
            </Button>
            <Button variant="ghost" onClick={() => setConfirmRemove(false)} disabled={busy}>
              Cancel
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
