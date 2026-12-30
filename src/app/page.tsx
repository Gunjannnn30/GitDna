"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Ban,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  GitBranch,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { EvidenceHelix } from "@/components/EvidenceHelix";
import { listRubrics, roleLabel } from "@/lib/rubrics";
import { type SupportedRole, validateUsername } from "@/lib/schemas";
import { clearHistory, loadHistory, removeHistoryEntry, type HistoryEntry } from "@/lib/storage";
import { formatRelativeDate, sanitizeUsernameInput } from "@/lib/utils";

const QUICK_EXAMPLES: Array<{ username: string; role: SupportedRole; tag: string }> = [
  { username: "Gunjannnn30", role: "python_backend_developer", tag: "AI / Backend" },
  { username: "dgexplores", role: "python_backend_developer", tag: "DevDNA author" },
  { username: "tiangolo", role: "python_backend_developer", tag: "FastAPI" },
  { username: "shadcn-ui", role: "frontend_react_developer", tag: "React / TS" },
];

const CAPABILITIES = [
  {
    icon: CheckCircle2,
    title: "Evidence Report",
    desc: "Every strength and gap links directly to the exact public repository file that proves — or fails to prove — the requirement.",
  },
  {
    icon: GitBranch,
    title: "Recent Impact",
    desc: "Commits classified deterministically into features, fixes, tests, and refactors. Merges, bots, and placeholder noise stripped.",
  },
  {
    icon: Briefcase,
    title: "JD Fit Check",
    desc: "Paste any job description to match demanded skills against saved repository evidence and generate a prioritized gap backlog.",
  },
  {
    icon: FileCheck2,
    title: "Private CV Alignment",
    desc: "Drop a PDF or DOCX CV parsed 100% in browser memory. Verified skills and CV-only claims stay strictly separated.",
  },
  {
    icon: FileText,
    title: "README Studio",
    desc: "Split-pane Markdown editor and live GitHub preview across Minimal, Badges, and Centered layouts — grounded strictly in proof.",
  },
  {
    icon: GraduationCap,
    title: "Learning Roadmap",
    desc: "Every missing requirement becomes concrete outcomes, a portfolio brief, publishable artifacts, and dated market signals.",
  },
];

const NON_GOALS = [
  "No commit-count or streak scoring",
  "No star or follower popularity weighting",
  "No private repository OAuth access",
  "No CV text stored on any server",
  "No autonomous hiring rejections",
];

const EMPTY_HISTORY: HistoryEntry[] = [];
let cachedRaw = "";
let cachedParsed: HistoryEntry[] = EMPTY_HISTORY;
function getHistorySnapshot(): HistoryEntry[] {
  if (typeof window === "undefined") return EMPTY_HISTORY;
  const raw = window.localStorage.getItem("gitdna:history:v1") ?? "";
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedParsed = loadHistory();
  }
  return cachedParsed;
}
const historyListeners = new Set<() => void>();
function subscribeHistory(cb: () => void) {
  historyListeners.add(cb);
  return () => {
    historyListeners.delete(cb);
  };
}
function notifyHistory() {
  cachedRaw = "__dirty__";
  for (const fn of historyListeners) fn();
}

export default function HomePage() {
  const router = useRouter();
  const rubrics = listRubrics();
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<SupportedRole>("python_backend_developer");
  const [error, setError] = useState<string | null>(null);
  const history = useSyncExternalStore(subscribeHistory, getHistorySnapshot, () => EMPTY_HISTORY);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeUsernameInput(username);
    const validationError = validateUsername(cleaned);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    router.push(`/report?u=${encodeURIComponent(cleaned)}&role=${encodeURIComponent(role)}`);
  };

  const launchExample = (u: string, r: SupportedRole) => {
    setUsername(u);
    setRole(r);
    setError(null);
    router.push(`/report?u=${encodeURIComponent(u.toLowerCase())}&role=${encodeURIComponent(r)}`);
  };

  return (
    <div className="relative flex-1">
      {/* Subtle architectural grid behind hero */}
      <div className="bg-grid-subtle pointer-events-none absolute inset-x-0 top-0 h-[560px]" aria-hidden="true" />

      {/* HERO */}
      <section className="relative mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-18 lg:pt-20">
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7 animate-fade-up">
            <div
              className="mb-5 inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px]"
              style={{
                borderColor: "var(--accent-border)",
                background: "var(--accent-soft)",
                color: "var(--accent)",
              }}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Evidence-based developer intelligence · zero vanity scores
            </div>

            <h1 className="text-4xl font-bold tracking-tight leading-[1.05] sm:text-5xl lg:text-[3.5rem]">
              Read the{" "}
              <span style={{ color: "var(--accent)" }}>proof</span> inside every GitHub profile.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed sm:text-[17px]" style={{ color: "var(--ink-secondary)" }}>
              GitDNA inspects public repositories for tests, CI pipelines, documentation, APIs,
              databases, and containers — turning raw codebases into explainable role-alignment
              reports, JD fit checks, CV verification, and README drafts.
            </p>

            {/* ANALYZER CARD */}
            <form onSubmit={handleSubmit} className="surface-card mt-8 p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <span
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    @
                  </span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="github username or profile URL"
                    aria-label="GitHub username or profile URL"
                    className="h-11 w-full rounded-xl border pl-8 pr-3.5 font-mono text-sm outline-none transition-colors focus:ring-2"
                    style={{
                      background: "var(--bg)",
                      borderColor: error ? "var(--danger)" : "var(--border-strong)",
                      color: "var(--ink)",
                    }}
                  />
                </div>
                <button
                  type="submit"
                  className="btn-primary flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold cursor-pointer"
                >
                  Analyze profile
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {error && (
                <p className="mt-2 text-xs font-medium" style={{ color: "var(--danger)" }}>
                  {error}
                </p>
              )}

              {/* Role selector pills */}
              <div className="mt-4">
                <p className="mb-2 font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  Target role rubric
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {rubrics.map((r) => {
                    const selected = role === r.role;
                    return (
                      <button
                        key={r.role}
                        type="button"
                        onClick={() => setRole(r.role)}
                        className="rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer"
                        style={{
                          borderColor: selected ? "var(--accent-border)" : "var(--border)",
                          background: selected ? "var(--accent-soft)" : "var(--surface-2)",
                          color: selected ? "var(--ink)" : "var(--ink-secondary)",
                        }}
                      >
                        <div className="text-xs font-semibold leading-tight">{r.shortLabel}</div>
                        <div className="mt-0.5 font-mono text-[11px]" style={{ color: selected ? "var(--accent)" : "var(--ink-muted)" }}>
                          {r.requirements.length} rules
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick preset handles */}
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3.5" style={{ borderColor: "var(--border)" }}>
                <span className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  Try:
                </span>
                {QUICK_EXAMPLES.map((ex) => (
                  <button
                    key={ex.username}
                    type="button"
                    onClick={() => launchExample(ex.username, ex.role)}
                    className="chip border transition-colors cursor-pointer hover:opacity-90"
                    style={{
                      borderColor: "var(--border-strong)",
                      background: "var(--surface-2)",
                      color: "var(--ink-secondary)",
                    }}
                  >
                    <span className="font-mono font-medium" style={{ color: "var(--ink)" }}>
                      @{ex.username}
                    </span>
                    <span style={{ color: "var(--ink-muted)" }}>· {ex.tag}</span>
                  </button>
                ))}
              </div>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-5 text-xs" style={{ color: "var(--ink-muted)" }}>
              <Link href="/recruiter" className="inline-flex items-center gap-1.5 hover:underline underline-offset-4" style={{ color: "var(--ink-secondary)" }}>
                <Users className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
                Compare a batch of candidates →
              </Link>
              <Link href="/methodology" className="inline-flex items-center gap-1.5 hover:underline underline-offset-4" style={{ color: "var(--ink-secondary)" }}>
                <BookOpen className="h-3.5 w-3.5" style={{ color: "var(--verified)" }} />
                Inspect rubric rules
              </Link>
            </div>
          </div>

          {/* RIGHT COLUMN: Signature Helix */}
          <div className="lg:col-span-5 lg:pt-6 animate-fade-up" style={{ animationDelay: "80ms" }}>
            <EvidenceHelix />
          </div>
        </div>
      </section>

      {/* SAVED HISTORY */}
      {history.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider font-mono" style={{ color: "var(--ink-muted)" }}>
              <Clock className="h-3.5 w-3.5" />
              Recent local analyses
            </h2>
            <button
              type="button"
              onClick={() => {
                clearHistory();
                notifyHistory();
              }}
              className="text-[11px] font-medium hover:underline cursor-pointer"
              style={{ color: "var(--ink-muted)" }}
            >
              Clear all
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {history.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="surface-card group flex items-center justify-between gap-3 p-3.5 transition-colors"
                style={{ borderColor: "var(--border)" }}
              >
                <Link
                  href={`/report?u=${encodeURIComponent(item.github_username)}&role=${encodeURIComponent(item.target_role)}`}
                  className="flex min-w-0 flex-1 items-center gap-3"
                >
                  {item.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.avatar_url}
                      alt={item.github_username}
                      className="h-9 w-9 shrink-0 rounded-full border"
                      style={{ borderColor: "var(--border-strong)" }}
                    />
                  ) : (
                    <div className="h-9 w-9 shrink-0 rounded-full" style={{ background: "var(--surface-3)" }} />
                  )}
                  <div className="min-w-0">
                    <div className="truncate font-mono text-xs font-semibold">@{item.github_username}</div>
                    <div className="truncate text-[11px]" style={{ color: "var(--ink-muted)" }}>
                      {roleLabel(item.target_role)} · {formatRelativeDate(item.analyzed_at)}
                    </div>
                  </div>
                </Link>
                <div className="flex items-center gap-2">
                  <span
                    className="font-mono text-xs font-semibold tabular-nums"
                    style={{
                      color:
                        item.requirements_met === item.requirements_total
                          ? "var(--verified)"
                          : "var(--accent)",
                    }}
                  >
                    {item.requirements_met}/{item.requirements_total}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      removeHistoryEntry(item.id);
                      notifyHistory();
                    }}
                    className="rounded p-1 opacity-50 transition-opacity hover:opacity-100 cursor-pointer"
                    style={{ color: "var(--ink-muted)" }}
                    aria-label={`Remove ${item.github_username}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-widest" style={{ color: "var(--accent)" }}>
              Complete Workbench
            </p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
              Six deterministic surfaces from one GitHub snapshot
            </h2>
          </div>
          <p className="max-w-sm text-sm" style={{ color: "var(--ink-secondary)" }}>
            Every claim traces straight back to inspected manifests, test suites, workflows, or commit diffs.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="surface-card p-5 transition-colors hover:border-[var(--border-strong)]">
              <div
                className="mb-3.5 inline-flex h-9 w-9 items-center justify-center rounded-lg border"
                style={{
                  borderColor: "var(--border-strong)",
                  background: "var(--surface-2)",
                  color: "var(--accent)",
                }}
              >
                <Icon className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                {desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* NON-GOALS / PRINCIPLES */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="surface-card p-6 sm:p-8">
          <div className="grid items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-widest" style={{ color: "var(--verified)" }}>
                <Sparkles className="h-3.5 w-3.5" />
                Evidence Contract
              </p>
              <h2 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">
                Built on what GitDNA refuses to do
              </h2>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                Activity graphs reward busywork and hype. GitDNA evaluates reproducible engineering
                artifacts only — so junior builders with strong tests beat noisy profiles.
              </p>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:col-span-7">
              {NON_GOALS.map((item) => (
                <div
                  key={item}
                  className="surface-inset flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  <Ban className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--warn)" }} />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
