"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Play,
  ShieldAlert,
  Sparkles,
  Upload,
  Users,
} from "lucide-react";
import { useAppContext } from "@/components/ThemeProvider";
import { parseDocumentInMemory } from "@/lib/file-parser";
import { analyzeGitHubUser } from "@/lib/github";
import { capabilityHighlightsFromKeys } from "@/lib/jd";
import {
  extractUsernamesFromCsv,
  extractUsernamesFromText,
  MAX_BATCH_CANDIDATES,
  rankCandidates,
} from "@/lib/recruiter";
import { listRubrics } from "@/lib/rubrics";
import type { RecruiterCandidateResult, SupportedRole } from "@/lib/schemas";

const SAMPLE_BATCH = `tiangolo
dgexplores
Gunjannnn30`;

export default function RecruiterPage() {
  const { githubToken } = useAppContext();
  const rubrics = listRubrics();
  const inputRef = useRef<HTMLInputElement>(null);

  const [role, setRole] = useState<SupportedRole>("python_backend_developer");
  const [pasteText, setPasteText] = useState("");
  const [dragging, setDragging] = useState(false);
  const [sourceName, setSourceName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<RecruiterCandidateResult[]>([]);
  const [completedCount, setCompletedCount] = useState(0);

  const detectedHandles = extractUsernamesFromText(pasteText, MAX_BATCH_CANDIDATES);

  const handleFile = async (file: File) => {
    setError(null);
    try {
      const parsed = await parseDocumentInMemory(file);
      const handles =
        parsed.extension === ".csv"
          ? extractUsernamesFromCsv(parsed.text, MAX_BATCH_CANDIDATES)
          : extractUsernamesFromText(parsed.text, MAX_BATCH_CANDIDATES);
      if (handles.length === 0) {
        setError("No valid GitHub usernames, github.com links, or @mentions were found in this file.");
        return;
      }
      setSourceName(parsed.filename);
      setPasteText(handles.join("\n"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read file.");
    }
  };

  const runBatch = async (handlesOverride?: string[]) => {
    const handles = handlesOverride ?? detectedHandles;
    if (handles.length === 0) {
      setError("Add at least one GitHub username, link, or upload a candidate CSV/DOCX/PDF.");
      return;
    }

    setError(null);
    setRunning(true);
    setCompletedCount(0);

    const initial: RecruiterCandidateResult[] = handles.map((u) => ({
      rank: null,
      github_username: u,
      status: "queued",
      requirements_met: null,
      requirements_total: null,
      alignment_label: null,
      strengths: [],
      gaps: [],
      capability_highlights: [],
    }));
    setResults(initial);

    let done = 0;
    const working = [...initial];
    let cursor = 0;
    const concurrency = 2;

    const worker = async () => {
      while (cursor < handles.length) {
        const idx = cursor++;
        const username = handles[idx];
        working[idx] = { ...working[idx], status: "running" };
        setResults(rankCandidates([...working]));

        try {
          const bundle = await analyzeGitHubUser(username, role, {
            token: githubToken || null,
          });
          const highlights = capabilityHighlightsFromKeys(
            bundle.evidence.items.map((item) => item.key),
            6,
          );
          working[idx] = {
            rank: null,
            github_username: bundle.github_username,
            status: bundle.status,
            requirements_met: bundle.report.requirements_met,
            requirements_total: bundle.report.requirements_total,
            alignment_label: bundle.report.alignment_label,
            strengths: bundle.report.strengths.map((s) => s.title),
            gaps: bundle.report.gaps.map((g) => g.title),
            capability_highlights: highlights,
            avatar_url: bundle.snapshot.profile.avatar_url,
            bundle,
          };
        } catch (err) {
          working[idx] = {
            ...working[idx],
            status: "failed",
            error_message: err instanceof Error ? err.message : "Failed to inspect",
          };
        } finally {
          done++;
          setCompletedCount(done);
          setResults(rankCandidates([...working]));
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(concurrency, handles.length) }, () => worker()));
    setRunning(false);
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest" style={{ color: "var(--accent)" }}>
            Hiring Teams
          </p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
            Recruiter batch comparison
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm" style={{ color: "var(--ink-secondary)" }}>
            Upload a CSV, DOCX, PDF, or paste free-form text containing{" "}
            <code className="font-mono text-xs">github.com/&lt;user&gt;</code> links or{" "}
            <code className="font-mono text-xs">@mentions</code>. Candidates rank strictly by
            verified rubric coverage — never stars, followers, or commit counts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setPasteText(SAMPLE_BATCH);
            setSourceName("sample-cohort.txt");
            void runBatch(SAMPLE_BATCH.split("\n"));
          }}
          disabled={running}
          className="btn-secondary inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
          Run sample cohort (3)
        </button>
      </div>

      {/* Human review governance banner */}
      <div
        className="mb-6 flex items-start gap-3 rounded-xl border p-4 text-xs"
        style={{
          borderColor: "var(--accent-border)",
          background: "var(--accent-soft)",
        }}
      >
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--accent)" }} />
        <p className="leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
          <strong style={{ color: "var(--ink)" }}>Human review required:</strong> GitDNA surfaces
          public engineering evidence to assist structured review. It never infers protected traits,
          never stores uploaded candidate files, and must never autonomously accept or reject any
          candidate.
        </p>
      </div>

      {/* Input Card */}
      <div className="surface-card p-5 sm:p-6">
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void handleFile(f);
              }}
              onClick={() => inputRef.current?.click()}
              className="flex h-full min-h-[160px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors"
              style={{
                borderColor: dragging ? "var(--accent)" : "var(--border-strong)",
                background: dragging ? "var(--accent-soft)" : "var(--bg)",
              }}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".csv,.docx,.pdf,.txt,.md"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFile(f);
                  e.target.value = "";
                }}
              />
              <Upload className="h-5 w-5" style={{ color: dragging ? "var(--accent)" : "var(--ink-muted)" }} />
              <p className="mt-2 text-xs font-semibold">
                Drop CSV, DOCX, PDF, or TXT
              </p>
              <p className="mt-1 text-[11px]" style={{ color: "var(--ink-muted)" }}>
                up to {MAX_BATCH_CANDIDATES} candidates · parsed in browser memory
              </p>
              {sourceName && (
                <span className="chip mt-2 font-mono text-[11px]" style={{ background: "var(--surface-2)", color: "var(--accent)" }}>
                  loaded: {sourceName}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3 lg:col-span-7">
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  GitHub handles, URLs, or @mentions
                </label>
                <span className="font-mono text-[11px]" style={{ color: detectedHandles.length ? "var(--verified)" : "var(--ink-muted)" }}>
                  {detectedHandles.length} detected
                </span>
              </div>
              <textarea
                value={pasteText}
                onChange={(e) => {
                  setPasteText(e.target.value);
                  if (error) setError(null);
                }}
                rows={4}
                placeholder={`octocat\nhttps://github.com/tiangolo\n@dgexplores`}
                className="w-full rounded-xl border p-3 font-mono text-xs outline-none focus:ring-2"
                style={{
                  background: "var(--bg)",
                  borderColor: "var(--border-strong)",
                  color: "var(--ink)",
                }}
              />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as SupportedRole)}
                className="h-9 self-start rounded-lg border px-3 py-0 text-xs font-medium leading-normal outline-none focus:ring-2"
                style={{
                  background: "var(--surface-2)",
                  borderColor: "var(--border-strong)",
                  color: "var(--ink)",
                }}
              >
                {rubrics.map((r) => (
                  <option key={r.role} value={r.role}>
                    {r.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={running || detectedHandles.length === 0}
                onClick={() => void runBatch()}
                className="btn-primary inline-flex h-9 items-center justify-center gap-2 rounded-lg px-4 text-xs font-semibold cursor-pointer"
              >
                {running ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Inspecting {completedCount}/{results.length}...
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    Compare candidates
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {error && (
          <p className="mt-3 text-xs font-medium" style={{ color: "var(--danger)" }}>
            {error}
          </p>
        )}
      </div>

      {/* Results Table */}
      {results.length > 0 && (
        <section className="surface-card mt-6 overflow-hidden animate-fade-up">
          <div className="flex items-center justify-between border-b px-5 py-3.5" style={{ borderColor: "var(--border)" }}>
            <h2 className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
              <Users className="h-3.5 w-3.5" />
              Evidence ranking ({completedCount}/{results.length} finished)
            </h2>
            <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
              pending candidates stay unranked
            </span>
          </div>

          <div className="divide-y" style={{ borderColor: "var(--border)" }}>
            {results.map((c) => {
              const ready = c.status === "completed" || c.status === "partial";
              return (
                <div
                  key={c.github_username}
                  className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold tabular-nums"
                      style={{
                        borderColor: c.rank === 1 ? "var(--verified-border)" : "var(--border-strong)",
                        background: c.rank === 1 ? "var(--verified-soft)" : "var(--surface-2)",
                        color: c.rank === 1 ? "var(--verified)" : "var(--ink-muted)",
                      }}
                    >
                      {c.rank ?? "—"}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {c.avatar_url && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={c.avatar_url}
                            alt={c.github_username}
                            className="h-5 w-5 rounded-full"
                          />
                        )}
                        <span className="font-mono text-sm font-semibold">@{c.github_username}</span>
                        {c.status === "running" && (
                          <span className="chip font-mono text-[11px]" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                            <Loader2 className="h-2.5 w-2.5 animate-spin" /> inspecting
                          </span>
                        )}
                        {c.status === "queued" && (
                          <span className="chip font-mono text-[11px]" style={{ background: "var(--surface-2)", color: "var(--ink-muted)" }}>
                            queued
                          </span>
                        )}
                        {c.status === "partial" && (
                          <span className="chip font-mono text-[11px]" style={{ background: "var(--warn-soft)", color: "var(--warn)" }}>
                            <AlertTriangle className="h-2.5 w-2.5" /> partial
                          </span>
                        )}
                        {c.status === "completed" && (
                          <span className="chip font-mono text-[11px]" style={{ background: "var(--verified-soft)", color: "var(--verified)" }}>
                            <CheckCircle2 className="h-2.5 w-2.5" /> verified
                          </span>
                        )}
                        {c.status === "failed" && (
                          <span className="chip font-mono text-[11px]" style={{ background: "var(--danger-soft)", color: "var(--danger)" }}>
                            error
                          </span>
                        )}
                      </div>

                      {ready && c.capability_highlights.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {c.capability_highlights.map((cap) => (
                            <span
                              key={cap}
                              className="rounded-md border px-2 py-0.5 font-mono text-[11px]"
                              style={{
                                borderColor: "var(--border)",
                                background: "var(--surface-2)",
                                color: "var(--ink-secondary)",
                              }}
                            >
                              {cap}
                            </span>
                          ))}
                        </div>
                      )}

                      {c.status === "failed" && c.error_message && (
                        <p className="mt-1 text-[11px]" style={{ color: "var(--danger)" }}>
                          {c.error_message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                    {ready && c.requirements_met !== null && c.requirements_total !== null && (
                      <div className="text-right">
                        <div className="font-mono text-base font-bold tabular-nums">
                          <span style={{ color: c.requirements_met === c.requirements_total ? "var(--verified)" : "var(--accent)" }}>
                            {c.requirements_met}
                          </span>
                          <span className="text-xs font-normal" style={{ color: "var(--ink-muted)" }}>
                            /{c.requirements_total}
                          </span>
                        </div>
                        <div className="font-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
                          evidenced
                        </div>
                      </div>
                    )}
                    {ready && (
                      <Link
                        href={`/report?u=${encodeURIComponent(c.github_username)}&role=${encodeURIComponent(role)}`}
                        className="btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium"
                      >
                        Report
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
