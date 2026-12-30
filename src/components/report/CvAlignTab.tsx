"use client";

import { useRef, useState } from "react";
import { CheckCircle2, CircleDashed, FileUp, Loader2, Trash2 } from "lucide-react";
import { EvidenceLink, SectionHeading, StatusNotice } from "@/components/ui/primitives";
import { alignCvToEvidence } from "@/lib/cv";
import { MAX_PDF_PAGES, parseDocumentInMemory } from "@/lib/file-parser";
import type { AnalysisBundle } from "@/lib/schemas";
import type { EphemeralDrafts } from "@/app/report/page";

const MIN_PASTE_CHARS = 15;

export function CvAlignTab({
  bundle,
  drafts,
  updateDrafts,
}: {
  bundle: AnalysisBundle;
  drafts: EphemeralDrafts;
  updateDrafts: (patch: Partial<EphemeralDrafts>) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pasteInput, setPasteInput] = useState(drafts.cvText);

  const processFile = async (file: File) => {
    setParsing(true);
    setError(null);
    try {
      const parsed = await parseDocumentInMemory(file);
      const aligned = alignCvToEvidence(
        bundle.github_username,
        parsed.filename,
        parsed.text,
        bundle.evidence,
      );
      setPasteInput("");
      updateDrafts({
        cvText: parsed.text,
        cvFilename: parsed.filename,
        cvResult: aligned,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read this file.");
    } finally {
      setParsing(false);
    }
  };

  const handlePasteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pasteInput.trim();
    if (cleaned.length < MIN_PASTE_CHARS) {
      setError(`Enter at least ${MIN_PASTE_CHARS} characters of CV or skills text.`);
      return;
    }
    setError(null);
    const aligned = alignCvToEvidence(
      bundle.github_username,
      "pasted-cv.txt",
      cleaned,
      bundle.evidence,
    );
    updateDrafts({
      cvText: cleaned,
      cvFilename: "pasted-cv.txt",
      cvResult: aligned,
    });
  };

  const handleClear = () => {
    setError(null);
    setPasteInput("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    updateDrafts({ cvText: "", cvFilename: null, cvResult: null });
  };

  // Recompute against current role evidence whenever the role switches!
  const currentResult =
    drafts.cvResult && drafts.cvText
      ? alignCvToEvidence(
          bundle.github_username,
          drafts.cvFilename ?? "pasted-cv.txt",
          drafts.cvText,
          bundle.evidence,
        )
      : null;

  const verified = currentResult?.skills.filter((s) => s.status === "verified") ?? [];
  const cvOnly = currentResult?.skills.filter((s) => s.status === "self_reported_unverified") ?? [];

  return (
    <div className="space-y-6 animate-fade-in">
      <SectionHeading
        title="Check a CV against public evidence"
        description="Files and text are processed in this browser only — never uploaded, stored, or included in shared links or JSON exports."
      />

      <div className="surface-card space-y-5 p-5 sm:p-6">
        <div className="grid gap-5 lg:grid-cols-2">
          {/* File picker & accessible dropzone */}
          <div>
            <p className="mb-2 text-[14px] font-medium">Choose a file</p>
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
                if (f) void processFile(f);
              }}
              className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-7 text-center transition-colors"
              style={{
                borderColor: dragging ? "var(--accent)" : "var(--border-strong)",
                background: dragging ? "var(--accent-soft)" : "var(--bg)",
              }}
            >
              <input
                ref={fileInputRef}
                id="cv-file-input"
                type="file"
                accept=".pdf,.docx,.txt,.md"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void processFile(f);
                  e.target.value = "";
                }}
              />
              {parsing ? (
                <Loader2 className="h-6 w-6 animate-spin" style={{ color: "var(--accent)" }} aria-hidden="true" />
              ) : (
                <FileUp className="h-6 w-6" style={{ color: "var(--ink-muted)" }} aria-hidden="true" />
              )}
              <button
                type="button"
                disabled={parsing}
                onClick={() => fileInputRef.current?.click()}
                className="btn-secondary mt-3 px-4 text-[13px] cursor-pointer"
              >
                {parsing ? "Reading file…" : drafts.cvFilename && drafts.cvFilename !== "pasted-cv.txt" ? "Replace file" : "Choose a file"}
              </button>
              <p className="mt-2 text-[12px]" style={{ color: "var(--ink-muted)" }}>
                PDF, DOCX, TXT, or MD · up to 8 MB · max {MAX_PDF_PAGES} PDF pages
              </p>
              {drafts.cvFilename && drafts.cvFilename !== "pasted-cv.txt" && (
                <p className="mt-1.5 font-mono text-[12px] break-all" style={{ color: "var(--ink)" }}>
                  Loaded: {drafts.cvFilename}
                </p>
              )}
            </div>
          </div>

          {/* Paste text */}
          <form onSubmit={handlePasteSubmit} className="flex flex-col">
            <label htmlFor="cv-paste-textarea" className="mb-2 text-[14px] font-medium">
              Paste text
            </label>
            <textarea
              id="cv-paste-textarea"
              rows={5}
              value={pasteInput}
              onChange={(e) => {
                setPasteInput(e.target.value);
                if (error) setError(null);
              }}
              aria-describedby="cv-paste-helper"
              placeholder="Paste a skills or experience section from your CV..."
              className="flex-1 rounded-lg border p-3 text-[14px] leading-relaxed outline-none"
              style={{
                background: "var(--bg)",
                borderColor: "var(--border-strong)",
                color: "var(--ink)",
              }}
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span id="cv-paste-helper" className="text-[12px]" style={{ color: "var(--ink-muted)" }}>
                Minimum {MIN_PASTE_CHARS} characters. Processed in this browser.
              </span>
              <button type="submit" className="btn-primary min-h-[40px] px-4 text-[13px] cursor-pointer">
                Check CV text
              </button>
            </div>
          </form>
        </div>

        {error && (
          <StatusNotice tone="error" role="alert">
            {error}
          </StatusNotice>
        )}

        {currentResult && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4" style={{ borderColor: "var(--border)" }}>
            <p className="text-[13px]" style={{ color: "var(--ink-secondary)" }}>
              Checked <strong style={{ color: "var(--ink)" }}>{currentResult.source_filename}</strong>{" "}
              against inspected public repositories for @{bundle.github_username}.
            </p>
            <button
              type="button"
              onClick={handleClear}
              className="btn-secondary min-h-[36px] px-3 text-[12px] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear CV data
            </button>
          </div>
        )}
      </div>

      {currentResult && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="surface-card p-5" aria-labelledby="cv-verified-heading">
            <h3 id="cv-verified-heading" className="text-[16px] font-semibold">
              Verified in public code ({verified.length})
            </h3>
            {verified.length === 0 ? (
              <p className="mt-2 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
                No recognized CV skills matched the inspected public repositories.
              </p>
            ) : (
              <ul className="mt-3 divide-y" style={{ borderColor: "var(--border)" }}>
                {verified.map((s) => (
                  <li key={s.skill} className="py-3 first:pt-1">
                    <span className="inline-flex items-center gap-2 text-[14px] font-medium">
                      <CheckCircle2 className="h-4 w-4" style={{ color: "var(--verified)" }} aria-hidden="true" />
                      {s.skill}
                    </span>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {s.evidence_sources.slice(0, 3).map((src) => (
                        <EvidenceLink key={`${src.repository}/${src.path}`} source={src} />
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="surface-card p-5" aria-labelledby="cv-only-heading">
            <h3 id="cv-only-heading" className="text-[16px] font-semibold">
              Mentioned in CV only ({cvOnly.length})
            </h3>
            <p className="mt-1 text-[12px]" style={{ color: "var(--ink-muted)" }}>
              No public evidence found in inspected repositories. This does not prove lack of ability.
            </p>
            {cvOnly.length === 0 ? (
              <p className="mt-3 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
                All recognized skills mentioned in this CV have matching public evidence.
              </p>
            ) : (
              <ul className="mt-3 divide-y" style={{ borderColor: "var(--border)" }}>
                {cvOnly.map((s) => (
                  <li key={s.skill} className="flex items-center gap-2 py-2.5 text-[14px] font-medium">
                    <CircleDashed className="h-4 w-4 shrink-0" style={{ color: "var(--ink-muted)" }} aria-hidden="true" />
                    {s.skill}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
