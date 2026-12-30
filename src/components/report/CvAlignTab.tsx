"use client";

import { useRef, useState } from "react";
import { AlertCircle, CheckCircle2, ExternalLink, FileCheck2, Lock, Upload } from "lucide-react";
import { alignCvToEvidence } from "@/lib/cv";
import { parseDocumentInMemory } from "@/lib/file-parser";
import type { AnalysisBundle, CvAlignment } from "@/lib/schemas";

export function CvAlignTab({ bundle }: { bundle: AnalysisBundle }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CvAlignment | null>(null);
  const [pasteText, setPasteText] = useState("");

  const processFile = async (file: File) => {
    setLoading(true);
    setError(null);
    try {
      const parsed = await parseDocumentInMemory(file);
      const aligned = alignCvToEvidence(
        bundle.github_username,
        parsed.filename,
        parsed.text,
        bundle.evidence,
      );
      setResult(aligned);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read file.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const handlePasteAnalyze = () => {
    if (pasteText.trim().length < 15) {
      setError("Paste at least a short skills or experience section from your CV.");
      return;
    }
    setError(null);
    setResult(
      alignCvToEvidence(bundle.github_username, "pasted-cv.txt", pasteText, bundle.evidence),
    );
  };

  const verified = result?.skills.filter((s) => s.status === "verified") ?? [];
  const unverified = result?.skills.filter((s) => s.status === "self_reported_unverified") ?? [];

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="surface-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <FileCheck2 className="h-4 w-4" style={{ color: "var(--accent)" }} />
              Private CV alignment
            </h3>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              Compare claimed skills in a resume against public GitHub evidence for{" "}
              <strong>@{bundle.github_username}</strong>. CV-only claims never enter verified summaries.
            </p>
          </div>
          <span
            className="chip font-mono text-[11px]"
            style={{
              background: "var(--verified-soft)",
              color: "var(--verified)",
              border: "1px solid var(--verified-border)",
            }}
          >
            <Lock className="h-3 w-3" /> parsed locally · never uploaded
          </span>
        </div>

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-9 text-center transition-colors"
          style={{
            borderColor: dragging ? "var(--accent)" : "var(--border-strong)",
            background: dragging ? "var(--accent-soft)" : "var(--bg)",
          }}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void processFile(file);
              e.target.value = "";
            }}
          />
          <Upload className="h-6 w-6" style={{ color: dragging ? "var(--accent)" : "var(--ink-muted)" }} />
          <p className="mt-2.5 text-xs font-semibold">
            {loading ? "Extracting text in browser memory..." : "Drop a PDF, DOCX, TXT, or MD resume"}
          </p>
          <p className="mt-1 text-[11px]" style={{ color: "var(--ink-muted)" }}>
            or click to browse · max 8 MB · processed exclusively in your browser
          </p>
        </div>

        <div className="mt-4">
          <p className="mb-1.5 font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
            Or paste CV text directly
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={2}
              placeholder="e.g. Built FastAPI microservices with PostgreSQL, pytest, Docker, and GitHub Actions..."
              className="flex-1 rounded-lg border px-3 py-2 text-xs outline-none focus:ring-2"
              style={{
                background: "var(--bg)",
                borderColor: "var(--border-strong)",
                color: "var(--ink)",
              }}
            />
            <button
              type="button"
              onClick={handlePasteAnalyze}
              className="btn-secondary shrink-0 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Verify text
            </button>
          </div>
        </div>

        {error && (
          <p className="mt-3 text-xs font-medium" style={{ color: "var(--danger)" }}>
            {error}
          </p>
        )}
      </div>

      {result && (
        <div className="space-y-4 animate-fade-up">
          <div className="surface-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  source: {result.source_filename}
                </span>
                <p className="mt-1 text-sm font-semibold">{result.suggested_summary}</p>
              </div>
              <div className="flex gap-3 font-mono text-xs tabular-nums">
                <span style={{ color: "var(--verified)" }}>{verified.length} verified</span>
                <span style={{ color: "var(--warn)" }}>{unverified.length} CV-only</span>
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* VERIFIED */}
            <section className="surface-card p-5">
              <h4 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider font-mono" style={{ color: "var(--verified)" }}>
                <CheckCircle2 className="h-4 w-4" />
                Verified by public code ({verified.length})
              </h4>
              {verified.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  No skills mentioned in the CV matched inspected repository evidence.
                </p>
              ) : (
                <div className="space-y-3">
                  {verified.map((s) => (
                    <div key={s.skill} className="surface-inset p-3">
                      <div className="text-xs font-semibold">{s.skill}</div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {s.evidence_sources.slice(0, 4).map((src) => (
                          <a
                            key={`${src.repository}/${src.path}`}
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[11px] hover:underline"
                            style={{ background: "var(--surface)", color: "var(--accent)" }}
                          >
                            {src.repository.split("/")[1]}/{src.path}
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* CV-ONLY */}
            <section className="surface-card p-5">
              <h4 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider font-mono" style={{ color: "var(--warn)" }}>
                <AlertCircle className="h-4 w-4" />
                Self-reported / CV-only ({unverified.length})
              </h4>
              {unverified.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  Every recognized skill mentioned in this CV has matching public repository evidence.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {unverified.map((s) => (
                    <div key={s.skill} className="surface-inset flex items-center justify-between p-3">
                      <span className="text-xs font-semibold">{s.skill}</span>
                      <span
                        className="chip font-mono text-[11px]"
                        style={{ background: "var(--warn-soft)", color: "var(--warn)" }}
                      >
                        no public proof
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
