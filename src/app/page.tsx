"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Check,
  FileText,
  GitBranch,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { EvidenceHelix } from "@/components/EvidenceHelix";
import { listRubrics, roleLabel } from "@/lib/rubrics";
import { type SupportedRole, validateUsername } from "@/lib/schemas";
import {
  clearHistory,
  loadHistory,
  removeHistoryEntry,
  restoreHistory,
  type HistoryEntry,
} from "@/lib/storage";
import { formatRelativeDate, sanitizeUsernameInput } from "@/lib/utils";

const EXAMPLES: Array<{ username: string; role: SupportedRole; label: string }> = [
  { username: "tiangolo", role: "python_backend_developer", label: "tiangolo · Python Backend" },
  { username: "shadcn-ui", role: "frontend_react_developer", label: "shadcn-ui · React Frontend" },
  { username: "Gunjannnn30", role: "python_backend_developer", label: "Gunjannnn30 · Python Backend" },
];

const ROLE_NOTES: Record<SupportedRole, string> = {
  python_backend_developer: "APIs, pytest, database tooling, CI, containers",
  frontend_react_developer: "React (JSX/TSX), TypeScript, tests, styling",
  frontend_developer: "Any web framework (React, Vue, Svelte, Angular)",
  devops_engineer: "Containers, CI, IaC, observability, secrets",
};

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
  const inputRef = useRef<HTMLInputElement>(null);

  const [username, setUsername] = useState("");
  const [role, setRole] = useState<SupportedRole>("python_backend_developer");
  const [error, setError] = useState<string | null>(null);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [undoEntries, setUndoEntries] = useState<HistoryEntry[] | null>(null);

  const history = useSyncExternalStore(subscribeHistory, getHistorySnapshot, () => EMPTY_HISTORY);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeUsernameInput(username);
    const validationError = validateUsername(cleaned);
    if (validationError) {
      setError(`${validationError} Try a handle like octocat or a URL like github.com/octocat.`);
      inputRef.current?.focus();
      return;
    }
    setError(null);
    router.push(`/report?u=${encodeURIComponent(cleaned)}&role=${encodeURIComponent(role)}`);
  };

  const applyExample = (ex: { username: string; role: SupportedRole }) => {
    setUsername(ex.username);
    setRole(ex.role);
    setError(null);
    inputRef.current?.focus();
  };

  const handleRoleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIdx = (idx + 1) % rubrics.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIdx = (idx - 1 + rubrics.length) % rubrics.length;
    }
    if (nextIdx !== -1) {
      e.preventDefault();
      const nextRole = rubrics[nextIdx].role;
      setRole(nextRole);
      const nextEl = document.getElementById(`role-option-${nextRole}`);
      nextEl?.focus();
    }
  };

  const handleClearHistory = () => {
    setUndoEntries(history);
    clearHistory();
    notifyHistory();
  };

  const handleUndoClear = () => {
    if (!undoEntries) return;
    restoreHistory(undoEntries);
    setUndoEntries(null);
    notifyHistory();
  };

  const visibleHistory = showAllHistory ? history : history.slice(0, 4);

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Main analyzer grid */}
      <section className="grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-7">
          <h1 className="font-headline text-[30px] font-semibold tracking-[-0.5px] leading-[1.15] sm:text-[38px]">
            Analyze a GitHub profile
          </h1>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            Check which role requirements are supported by public repository files.
          </p>

          <form onSubmit={handleSubmit} noValidate className="surface-card mt-6 p-5 sm:p-6">
            <div>
              <label
                htmlFor="github-username-input"
                className="mb-1.5 block text-[14px] font-medium"
                style={{ color: "var(--ink)" }}
              >
                GitHub username or profile URL
              </label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  ref={inputRef}
                  id="github-username-input"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError(null);
                  }}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "username-error username-helper" : "username-helper"}
                  placeholder="e.g. octocat or github.com/octocat"
                  className="min-h-[44px] flex-1 rounded-lg border px-3.5 text-[14px] outline-none transition-colors"
                  style={{
                    background: "var(--bg)",
                    borderColor: error ? "var(--danger)" : "var(--border-strong)",
                    color: "var(--ink)",
                  }}
                />
                <button
                  type="submit"
                  className="btn-primary shrink-0 px-5 text-[14px] cursor-pointer"
                >
                  Analyze profile
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              {error && (
                <p
                  id="username-error"
                  role="alert"
                  className="mt-2 text-[13px] font-medium"
                  style={{ color: "var(--danger)" }}
                >
                  {error}
                </p>
              )}
              <p id="username-helper" className="mt-2 text-[12px]" style={{ color: "var(--ink-muted)" }}>
                Accepts a handle, @mention, or GitHub profile URL. Makes public GitHub requests from
                this browser.
              </p>
            </div>

            {/* Target role selector */}
            <fieldset className="mt-6">
              <legend className="text-[14px] font-medium" style={{ color: "var(--ink)" }}>
                Target role
              </legend>
              <p className="mt-0.5 text-[12px]" style={{ color: "var(--ink-muted)" }}>
                Choose the checklist to compare against.
              </p>
              <div
                role="radiogroup"
                aria-label="Target role"
                className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2"
              >
                {rubrics.map((r, idx) => {
                  const selected = role === r.role;
                  return (
                    <button
                      key={r.role}
                      id={`role-option-${r.role}`}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setRole(r.role)}
                      onKeyDown={(e) => handleRoleKeyDown(e, idx)}
                      className="flex min-h-[44px] items-start justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer"
                      style={{
                        borderColor: selected ? "var(--accent-border)" : "var(--border)",
                        background: selected ? "var(--accent-soft)" : "var(--surface-2)",
                        color: "var(--ink)",
                      }}
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold">{r.shortLabel}</div>
                        <div className="mt-0.5 text-[12px] leading-snug" style={{ color: "var(--ink-secondary)" }}>
                          {ROLE_NOTES[r.role]}
                        </div>
                      </div>
                      <span
                        className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border"
                        style={{
                          borderColor: selected ? "var(--accent)" : "var(--border-strong)",
                          background: selected ? "var(--accent)" : "transparent",
                          color: selected ? "#0b1018" : "transparent",
                        }}
                        aria-hidden="true"
                      >
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[12px]" style={{ color: "var(--ink-muted)" }}>
                React Frontend checks React-specific JSX/TSX files and dependencies; Frontend accepts
                React, Vue, Svelte, or Angular.
              </p>
            </fieldset>

            {/* Examples */}
            <div
              className="mt-5 flex flex-wrap items-center gap-2 border-t pt-4"
              style={{ borderColor: "var(--border)" }}
            >
              <span className="text-[12px] font-medium" style={{ color: "var(--ink-muted)" }}>
                Try an example
              </span>
              {EXAMPLES.map((ex) => (
                <button
                  key={ex.username}
                  type="button"
                  onClick={() => applyExample(ex)}
                  className="btn-secondary min-h-[34px] px-3 text-[12px] cursor-pointer"
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </form>

          <p className="mt-4 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
            Reviewing multiple candidates?{" "}
            <Link
              href="/recruiter"
              className="font-medium underline underline-offset-4"
              style={{ color: "var(--accent)" }}
            >
              Compare GitHub profiles in a batch
            </Link>
            .
          </p>
        </div>

        {/* Illustrative preview panel */}
        <div className="lg:col-span-5 lg:pt-[86px]">
          <EvidenceHelix role={role} />
        </div>
      </section>

      {/* Recent analyses on this device */}
      {(history.length > 0 || undoEntries) && (
        <section className="mt-12" aria-labelledby="recent-analyses-heading">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="recent-analyses-heading" className="text-[18px] font-semibold tracking-tight">
              Recent analyses on this device
            </h2>
            <div className="flex items-center gap-3">
              {history.length > 4 && (
                <button
                  type="button"
                  onClick={() => setShowAllHistory((v) => !v)}
                  className="text-[13px] font-medium underline underline-offset-4 cursor-pointer"
                  style={{ color: "var(--accent)" }}
                >
                  {showAllHistory ? "Show fewer" : `Show all (${history.length})`}
                </button>
              )}
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="text-[13px] font-medium underline underline-offset-4 cursor-pointer"
                  style={{ color: "var(--ink-muted)" }}
                >
                  Clear history
                </button>
              )}
            </div>
          </div>

          {undoEntries && history.length === 0 && (
            <div
              role="status"
              className="surface-inset flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px]"
            >
              <span style={{ color: "var(--ink-secondary)" }}>
                History cleared from this device.
              </span>
              <button
                type="button"
                onClick={handleUndoClear}
                className="btn-secondary min-h-[34px] px-3 text-[12px] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Undo
              </button>
            </div>
          )}

          {history.length > 0 && (
            <div className="surface-card divide-y overflow-hidden" style={{ borderColor: "var(--border)" }}>
              {visibleHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:flex-nowrap"
                >
                  <Link
                    href={`/report?u=${encodeURIComponent(item.github_username)}&role=${encodeURIComponent(item.target_role)}`}
                    className="flex min-w-0 flex-1 items-center gap-3 hover:underline underline-offset-4"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-mono text-[13px] font-semibold">
                        @{item.github_username}
                      </div>
                      <div className="truncate text-[12px]" style={{ color: "var(--ink-muted)" }}>
                        {roleLabel(item.target_role)} · {formatRelativeDate(item.analyzed_at)}
                      </div>
                    </div>
                  </Link>

                  <div className="flex shrink-0 items-center gap-3">
                    <span
                      className="font-mono text-[12px] font-medium tabular-nums"
                      style={{
                        color:
                          item.requirements_met === item.requirements_total
                            ? "var(--verified)"
                            : "var(--ink-secondary)",
                      }}
                    >
                      {item.requirements_met} of {item.requirements_total} evidenced
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        removeHistoryEntry(item.id);
                        notifyHistory();
                      }}
                      className="touch-target flex h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-[var(--surface-2)] cursor-pointer"
                      style={{ color: "var(--ink-muted)" }}
                      aria-label={`Remove ${item.github_username} (${roleLabel(item.target_role)}) from history`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* What you can do */}
      <section className="mt-14" aria-labelledby="what-you-can-do-heading">
        <h2 id="what-you-can-do-heading" className="text-[20px] font-semibold tracking-tight">
          What you can do
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div className="surface-card p-5">
            <GitBranch className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
            <h3 className="mt-3 text-[15px] font-semibold">Review evidence</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              See which role requirements match real files, browse direct GitHub links, and inspect
              recent commit activity in context.
            </p>
          </div>
          <div className="surface-card p-5">
            <Briefcase className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
            <h3 className="mt-3 text-[15px] font-semibold">Compare a job or CV</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              Paste a job description or check a PDF/DOCX resume directly inside your browser to see
              which skills have public proof.
            </p>
          </div>
          <div className="surface-card p-5">
            <FileText className="h-4 w-4" style={{ color: "var(--accent)" }} aria-hidden="true" />
            <h3 className="mt-3 text-[15px] font-semibold">Prepare a README or learning plan</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              Draft an accurate profile README from verified repositories and get concrete next
              steps for unverified requirements.
            </p>
          </div>
        </div>

        <p className="mt-6 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
          <strong style={{ color: "var(--ink)" }}>How evidence is used:</strong> GitDNA checks
          public repository files and dependencies only — never commit totals, streaks, stars, or
          followers.{" "}
          <Link
            href="/methodology"
            className="font-medium underline underline-offset-4"
            style={{ color: "var(--accent)" }}
          >
            Read how checks work
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
