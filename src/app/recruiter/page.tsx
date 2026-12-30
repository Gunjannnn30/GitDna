"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  CircleDashed,
  FileUp,
  Loader2,
  RotateCcw,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { useAppContext } from "@/components/ThemeProvider";
import { EmptyState, StatusNotice } from "@/components/ui/primitives";
import { MAX_PDF_PAGES, parseDocumentInMemory } from "@/lib/file-parser";
import { analyzeGitHubUser } from "@/lib/github";
import { capabilityHighlightsFromKeys } from "@/lib/jd";
import {
  extractUsernamesDetailedFromCsv,
  extractUsernamesDetailedFromText,
  MAX_BATCH_CANDIDATES,
  rankCandidates,
  type ExtractionReport,
} from "@/lib/recruiter";
import { listRubrics } from "@/lib/rubrics";
import type { RecruiterCandidateResult, SupportedRole } from "@/lib/schemas";

const SAMPLE_COHORT = `tiangolo\nshadcn-ui\nGunjannnn30`;

export default function RecruiterPage() {
  const { githubToken } = useAppContext();
  const rubrics = listRubrics();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [role, setRole] = useState<SupportedRole>("python_backend_developer");
  const [pasteText, setPasteText] = useState("");
  const [dragging, setDragging] = useState(false);
  const [sourceName, setSourceName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<RecruiterCandidateResult[]>([]);
  const [completedCount, setCompletedCount] = useState(0);
  const [liveStatus, setLiveStatus] = useState("");

  const extraction: ExtractionReport = extractUsernamesDetailedFromText(
    pasteText,
    MAX_BATCH_CANDIDATES,
  );
  const detected = extraction.usernames;

  const handleFile = async (file: File) => {
    setFileError(null);
    try {
      const parsed = await parseDocumentInMemory(file);
      const report =
        parsed.extension === ".csv"
          ? extractUsernamesDetailedFromCsv(parsed.text, MAX_BATCH_CANDIDATES)
          : extractUsernamesDetailedFromText(parsed.text, MAX_BATCH_CANDIDATES);
      if (report.usernames.length === 0 && report.invalid.length === 0) {
        setFileError("No GitHub usernames, github.com links, or @mentions were found in this file.");
        return;
      }
      setSourceName(parsed.filename);
      setPasteText(report.usernames.join("\n"));
      setLiveStatus(`Loaded ${report.usernames.length} profiles from ${parsed.filename}.`);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : "Could not read this file.");
    }
  };

  const removeDetected = (handle: string) => {
    const remaining = detected.filter((u) => u !== handle);
    setPasteText(remaining.join("\n"));
  };

  const inspectOne = async (
    username: string,
    targetRole: SupportedRole,
    signal: AbortSignal,
  ): Promise<RecruiterCandidateResult> => {
    try {
      const bundle = await analyzeGitHubUser(username, targetRole, {
        token: githubToken || null,
        signal,
      });
      return {
        rank: null,
        github_username: bundle.github_username,
        status: bundle.status,
        requirements_met: bundle.report.requirements_met,
        requirements_total: bundle.report.requirements_total,
        alignment_label: bundle.report.alignment_label,
        strengths: bundle.report.strengths.map((s) => s.title),
        gaps: bundle.report.gaps.map((g) => g.title),
        capability_highlights: capabilityHighlightsFromKeys(
          bundle.evidence.items.map((item) => item.key),
          4,
        ),
        avatar_url: bundle.snapshot.profile.avatar_url,
        bundle,
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") throw err;
      return {
        rank: null,
        github_username: username,
        status: "failed",
        requirements_met: null,
        requirements_total: null,
        alignment_label: null,
        strengths: [],
        gaps: [],
        capability_highlights: [],
        error_message: err instanceof Error ? err.message : "Could not inspect profile",
      };
    }
  };

  const runBatch = async () => {
    if (detected.length === 0) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setCompletedCount(0);
    setFileError(null);

    const working: RecruiterCandidateResult[] = detected.map((u) => ({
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
    setResults([...working]);
    setLiveStatus(`Starting comparison of ${detected.length} profiles.`);

    let done = 0;
    let cursor = 0;

    const worker = async () => {
      while (cursor < detected.length && !controller.signal.aborted) {
        const idx = cursor++;
        const username = detected[idx];
        working[idx] = { ...working[idx], status: "running" };
        setResults(rankCandidates([...working]));

        try {
          const outcome = await inspectOne(username, role, controller.signal);
          working[idx] = outcome;
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") return;
        } finally {
          if (!controller.signal.aborted) {
            done++;
            setCompletedCount(done);
            setResults(rankCandidates([...working]));
            setLiveStatus(`${done} of ${detected.length} profiles checked.`);
          }
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(2, detected.length) }, () => worker()));
    setRunning(false);
    abortRef.current = null;
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    setRunning(false);
    setLiveStatus("Comparison canceled.");
    setResults((prev) =>
      rankCandidates(
        prev.map((c) =>
          c.status === "running" || c.status === "queued"
            ? { ...c, status: "failed", error_message: "Canceled before finishing." }
            : c,
        ),
      ),
    );
  };

  const handleRetryOne = async (username: string) => {
    const controller = new AbortController();
    setResults((prev) =>
      rankCandidates(prev.map((c) => (c.github_username === username ? { ...c, status: "running", error_message: undefined } : c))),
    );
    try {
      const outcome = await inspectOne(username, role, controller.signal);
      setResults((prev) =>
        rankCandidates(prev.map((c) => (c.github_username === username ? outcome : c))),
      );
      setLiveStatus(`Retried @${username}.`);
    } catch {
      // Ignore abort
    }
  };

  const handleReset = () => {
    abortRef.current?.abort();
    setRunning(false);
    setResults([]);
    setPasteText("");
    setSourceName(null);
    setFileError(null);
    setCompletedCount(0);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 max-w-3xl">
        <h1 className="font-headline text-[28px] font-semibold tracking-[-0.5px] sm:text-[34px]">
          Compare GitHub evidence
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
          Review public repository evidence for a group of candidates.
        </p>
      </div>

      <StatusNotice tone="info" title="Human review required" className="mb-6">
        Public repository evidence is incomplete and cannot establish a person’s overall ability.
        GitDNA supports structured human review — never automatic acceptance or rejection.
        Uploaded candidate files stay in this browser and are never saved or sent to any server.
      </StatusNotice>

      <p className="sr-only" role="status" aria-live="polite">
        {liveStatus}
      </p>

      {/* Setup Card */}
      <section className="surface-card space-y-6 p-5 sm:p-6">
        {/* Step 1 */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold">1. Add GitHub profiles</h2>
            <button
              type="button"
              disabled={running}
              onClick={() => {
                setPasteText(SAMPLE_COHORT);
                setSourceName(null);
                setFileError(null);
              }}
              className="btn-secondary min-h-[34px] px-3 text-[12px] cursor-pointer"
            >
              Load sample cohort
            </button>
          </div>
          <p className="mt-1 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
            Paste usernames, <code className="font-mono text-[12px]">github.com/&lt;user&gt;</code> links,
            or <code className="font-mono text-[12px]">@mentions</code> — or choose a file (up to{" "}
            {MAX_BATCH_CANDIDATES} profiles).
          </p>

          <div className="mt-4 grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <label htmlFor="recruiter-textarea" className="mb-1.5 block text-[13px] font-medium">
                Paste usernames or links
              </label>
              <textarea
                id="recruiter-textarea"
                rows={5}
                disabled={running}
                value={pasteText}
                onChange={(e) => {
                  setPasteText(e.target.value);
                  if (fileError) setFileError(null);
                }}
                placeholder={`octocat\nhttps://github.com/tiangolo\n@shadcn-ui`}
                className="w-full rounded-lg border p-3 font-mono text-[13px] outline-none disabled:opacity-60"
                style={{
                  background: "var(--bg)",
                  borderColor: "var(--border-strong)",
                  color: "var(--ink)",
                }}
              />
            </div>

            <div className="lg:col-span-5">
              <p className="mb-1.5 text-[13px] font-medium">Or upload a candidate list</p>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!running) setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  if (running) return;
                  const f = e.dataTransfer.files?.[0];
                  if (f) void handleFile(f);
                }}
                className="flex h-[132px] flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 text-center"
                style={{
                  borderColor: dragging ? "var(--accent)" : "var(--border-strong)",
                  background: dragging ? "var(--accent-soft)" : "var(--bg)",
                }}
              >
                <input
                  ref={fileInputRef}
                  id="recruiter-file-input"
                  type="file"
                  accept=".csv,.docx,.pdf,.txt,.md"
                  className="sr-only"
                  disabled={running}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFile(f);
                    e.target.value = "";
                  }}
                />
                <FileUp className="h-5 w-5" style={{ color: "var(--ink-muted)" }} aria-hidden="true" />
                <button
                  type="button"
                  disabled={running}
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-secondary mt-2 min-h-[36px] px-3.5 text-[13px] cursor-pointer"
                >
                  Choose a file
                </button>
                <p className="mt-1.5 text-[12px]" style={{ color: "var(--ink-muted)" }}>
                  CSV, DOCX, PDF (max {MAX_PDF_PAGES} pages), TXT, or MD
                </p>
              </div>
              <p className="mt-1.5 text-[12px]" style={{ color: "var(--ink-muted)" }}>
                CSV headers recognized: <code className="font-mono">github</code>,{" "}
                <code className="font-mono">github_username</code>,{" "}
                <code className="font-mono">username</code>, <code className="font-mono">handle</code>.
              </p>
            </div>
          </div>

          {fileError && (
            <StatusNotice tone="error" role="alert" className="mt-3">
              {fileError}
            </StatusNotice>
          )}

          {/* Warnings for duplicates / invalid / excess */}
          {(extraction.duplicates.length > 0 ||
            extraction.invalid.length > 0 ||
            extraction.excessCount > 0) && (
            <div className="mt-3 space-y-1 text-[12px]" style={{ color: "var(--warn)" }}>
              {extraction.duplicates.length > 0 && (
                <p>
                  Duplicates removed ({extraction.duplicates.length}):{" "}
                  {extraction.duplicates.slice(0, 5).join(", ")}
                  {extraction.duplicates.length > 5 ? "…" : ""}
                </p>
              )}
              {extraction.invalid.length > 0 && (
                <p>
                  Invalid entries skipped ({extraction.invalid.length}):{" "}
                  {extraction.invalid.slice(0, 5).join(", ")}
                  {extraction.invalid.length > 5 ? "…" : ""}
                </p>
              )}
              {extraction.excessCount > 0 && (
                <p>
                  Maximum {MAX_BATCH_CANDIDATES} profiles per batch — {extraction.excessCount} extra{" "}
                  {extraction.excessCount === 1 ? "entry" : "entries"} not included.
                </p>
              )}
            </div>
          )}

          {/* Detected removable chips */}
          {detected.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-[12px] font-medium" style={{ color: "var(--ink-secondary)" }}>
                {detected.length} {detected.length === 1 ? "profile" : "profiles"} ready
                {sourceName ? ` (from ${sourceName})` : ""}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {detected.map((u) => (
                  <span
                    key={u}
                    className="chip border font-mono"
                    style={{
                      borderColor: "var(--border)",
                      background: "var(--surface-2)",
                      color: "var(--ink)",
                    }}
                  >
                    @{u}
                    {!running && (
                      <button
                        type="button"
                        onClick={() => removeDetected(u)}
                        className="ml-0.5 rounded-full p-0.5 hover:bg-[var(--surface-3)] cursor-pointer"
                        aria-label={`Remove ${u}`}
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Step 2 & Step 3 */}
        <div
          className="flex flex-col gap-4 border-t pt-5 sm:flex-row sm:items-end sm:justify-between"
          style={{ borderColor: "var(--border)" }}
        >
          <div>
            <label htmlFor="recruiter-role-select" className="mb-1.5 block text-[14px] font-semibold">
              2. Choose a target role
            </label>
            <select
              id="recruiter-role-select"
              disabled={running}
              value={role}
              onChange={(e) => setRole(e.target.value as SupportedRole)}
              className="min-h-[42px] w-full rounded-lg border px-3 text-[13px] font-medium sm:w-64 disabled:opacity-60"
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
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(results.length > 0 || pasteText) && !running && (
              <button
                type="button"
                onClick={handleReset}
                className="btn-secondary min-h-[44px] px-4 text-[13px] cursor-pointer"
              >
                Reset
              </button>
            )}
            {running ? (
              <button
                type="button"
                onClick={handleCancel}
                className="btn-secondary min-h-[44px] px-5 text-[14px] cursor-pointer"
              >
                Cancel ({completedCount} of {results.length} checked)
              </button>
            ) : (
              <button
                type="button"
                disabled={detected.length === 0}
                onClick={runBatch}
                className="btn-primary px-5 text-[14px] cursor-pointer"
              >
                3. Compare profiles ({detected.length})
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Results */}
      <section className="mt-8" aria-labelledby="batch-results-heading">
        {results.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No profiles compared yet"
            description="Add GitHub usernames above and choose Compare profiles to inspect public repository evidence side by side."
          />
        ) : (
          <div className="surface-card overflow-hidden">
            <div
              className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5"
              style={{ borderColor: "var(--border)" }}
            >
              <h2 id="batch-results-heading" className="text-[16px] font-semibold">
                {running
                  ? `${completedCount} of ${results.length} profiles checked`
                  : `Comparison results (${results.length})`}
              </h2>
              <p className="text-[12px]" style={{ color: "var(--ink-muted)" }}>
                Ordered by requirements evidenced, then alphabetically. Pending and failed rows are
                unranked.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b text-[12px]" style={{ borderColor: "var(--border)", color: "var(--ink-muted)" }}>
                    <th className="px-4 py-3 font-medium">Order</th>
                    <th className="px-4 py-3 font-medium">Profile</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Evidence</th>
                    <th className="px-4 py-3 font-medium">Highlights</th>
                    <th className="px-4 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: "var(--border)" }}>
                  {results.map((c) => {
                    const ready = c.status === "completed" || c.status === "partial";
                    const repoCount = c.bundle?.evidence.repositories_analyzed ?? 0;

                    return (
                      <tr key={c.github_username}>
                        <td className="px-4 py-3.5 font-mono tabular-nums" style={{ color: "var(--ink-muted)" }}>
                          {c.rank ?? "—"}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="font-mono font-semibold break-all">@{c.github_username}</span>
                          {c.status === "failed" && c.error_message && (
                            <p className="mt-0.5 text-[12px]" style={{ color: "var(--danger)" }}>
                              {c.error_message}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {c.status === "completed" && (
                            <span className="chip border" style={{ background: "var(--verified-soft)", color: "var(--verified)", borderColor: "var(--verified-border)" }}>
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Complete
                            </span>
                          )}
                          {c.status === "partial" && (
                            <span className="chip border" style={{ background: "var(--warn-soft)", color: "var(--warn)", borderColor: "var(--warn-border)" }}>
                              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                              {c.bundle?.snapshot.data_origin === "snapshot" ? "Snapshot" : "Partial"}
                            </span>
                          )}
                          {c.status === "running" && (
                            <span className="chip border" style={{ background: "var(--accent-soft)", color: "var(--accent)", borderColor: "var(--accent-border)" }}>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                              Checking
                            </span>
                          )}
                          {c.status === "queued" && (
                            <span className="chip border" style={{ background: "var(--surface-2)", color: "var(--ink-muted)", borderColor: "var(--border)" }}>
                              <CircleDashed className="h-3.5 w-3.5" aria-hidden="true" />
                              Queued
                            </span>
                          )}
                          {c.status === "failed" && (
                            <span className="chip border" style={{ background: "var(--danger-soft)", color: "var(--danger)", borderColor: "var(--danger-border)" }}>
                              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              Failed
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums">
                          {ready && c.requirements_met !== null && c.requirements_total !== null ? (
                            <div>
                              <span className="font-mono font-semibold">
                                {c.requirements_met} of {c.requirements_total}
                              </span>
                              <div className="text-[12px]" style={{ color: "var(--ink-muted)" }}>
                                {repoCount} {repoCount === 1 ? "repository" : "repositories"}
                              </div>
                            </div>
                          ) : (
                            <span style={{ color: "var(--ink-muted)" }}>—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {c.capability_highlights.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {c.capability_highlights.map((h) => (
                                <span
                                  key={h}
                                  className="chip border"
                                  style={{
                                    borderColor: "var(--border)",
                                    background: "var(--surface-2)",
                                    color: "var(--ink-secondary)",
                                  }}
                                >
                                  {h}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span style={{ color: "var(--ink-muted)" }}>—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {ready ? (
                            <Link
                              href={`/report?u=${encodeURIComponent(c.github_username)}&role=${encodeURIComponent(role)}`}
                              className="btn-secondary min-h-[34px] px-3 text-[12px]"
                            >
                              Report
                              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          ) : c.status === "failed" && !running ? (
                            <button
                              type="button"
                              onClick={() => void handleRetryOne(c.github_username)}
                              className="btn-secondary min-h-[34px] px-3 text-[12px] cursor-pointer"
                            >
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                              Retry
                            </button>
                          ) : (
                            <span style={{ color: "var(--ink-muted)" }}>—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
