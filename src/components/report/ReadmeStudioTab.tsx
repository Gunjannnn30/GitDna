"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy, Download, RotateCcw } from "lucide-react";
import { SectionHeading, StatusNotice } from "@/components/ui/primitives";
import { generateProfileReadme, README_STYLES } from "@/lib/readme";
import type { AnalysisBundle, ReadmeStyle } from "@/lib/schemas";
import type { EphemeralDrafts } from "@/app/report/page";
import { copyToClipboard, downloadTextFile } from "@/lib/utils";

const STYLE_LABELS: Record<ReadmeStyle, string> = {
  minimal: "Minimal",
  badges: "Badges",
  centered: "Centered",
};

export function ReadmeStudioTab({
  bundle,
  drafts,
  updateDrafts,
}: {
  bundle: AnalysisBundle;
  drafts: EphemeralDrafts;
  updateDrafts: (patch: Partial<EphemeralDrafts>) => void;
}) {
  const [pendingAction, setPendingAction] = useState<
    | { kind: "style"; style: ReadmeStyle }
    | { kind: "reset" }
    | null
  >(null);
  const [mobilePane, setMobilePane] = useState<"source" | "preview">("source");
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  const generated = generateProfileReadme(
    bundle.github_username,
    bundle.report,
    drafts.readmeStyle,
  ).markdown;

  const activeMarkdown = drafts.readmeMarkdown ?? generated;
  const isRoleMismatch = Boolean(
    drafts.readmeEdited && drafts.readmeRole && drafts.readmeRole !== bundle.target_role,
  );

  const applyGenerated = (nextStyle: ReadmeStyle) => {
    const nextMd = generateProfileReadme(bundle.github_username, bundle.report, nextStyle).markdown;
    updateDrafts({
      readmeStyle: nextStyle,
      readmeMarkdown: nextMd,
      readmeEdited: false,
      readmeRole: bundle.target_role,
    });
    setPendingAction(null);
  };

  const requestStyle = (nextStyle: ReadmeStyle) => {
    if (nextStyle === drafts.readmeStyle && !drafts.readmeEdited) return;
    if (drafts.readmeEdited) {
      setPendingAction({ kind: "style", style: nextStyle });
      return;
    }
    applyGenerated(nextStyle);
  };

  const requestReset = () => {
    if (drafts.readmeEdited) {
      setPendingAction({ kind: "reset" });
      return;
    }
    applyGenerated(drafts.readmeStyle);
  };

  const handleCopy = async () => {
    const ok = await copyToClipboard(activeMarkdown);
    setCopyState(ok ? "copied" : "failed");
    window.setTimeout(() => setCopyState("idle"), 2000);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <SectionHeading
        title="README editor"
        description="Draft grounded in verified public evidence. Changing layout regenerates the draft — edited text is never replaced without asking."
      />

      {isRoleMismatch && (
        <StatusNotice
          tone="warning"
          title="Draft was edited for a different target role"
          actions={
            <button
              type="button"
              onClick={() => applyGenerated(drafts.readmeStyle)}
              className="btn-secondary min-h-[34px] px-3 text-[12px] cursor-pointer"
            >
              Regenerate for current role
            </button>
          }
        >
          Your saved edits were kept intact when you switched target roles.
        </StatusNotice>
      )}

      {/* Controls */}
      <div className="surface-card flex flex-col justify-between gap-4 p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-medium" style={{ color: "var(--ink-secondary)" }}>
              Layout
            </span>
            <div
              role="group"
              aria-label="README layout"
              className="inline-flex rounded-lg border p-0.5"
              style={{ borderColor: "var(--border-strong)", background: "var(--surface-2)" }}
            >
              {README_STYLES.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={drafts.readmeStyle === s}
                  onClick={() => requestStyle(s)}
                  className="min-h-[34px] rounded-md px-3 text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer"
                  style={{
                    background: drafts.readmeStyle === s ? "var(--ink)" : "transparent",
                    color: drafts.readmeStyle === s ? "var(--bg)" : "var(--ink-secondary)",
                  }}
                >
                  {STYLE_LABELS[s]}
                </button>
              ))}
            </div>
          </div>

          <span
            className="chip border"
            style={{
              background: drafts.readmeEdited ? "var(--warn-soft)" : "var(--surface-2)",
              color: drafts.readmeEdited ? "var(--warn)" : "var(--ink-secondary)",
              borderColor: drafts.readmeEdited ? "var(--warn-border)" : "var(--border)",
            }}
          >
            {drafts.readmeEdited ? "Edited" : "Generated draft"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={requestReset}
            className="btn-ghost min-h-[38px] px-3 text-[13px] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset to generated draft
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="btn-secondary min-h-[38px] px-3.5 text-[13px] cursor-pointer"
          >
            {copyState === "copied" ? (
              <>
                <Check className="h-4 w-4" style={{ color: "var(--verified)" }} aria-hidden="true" />
                Copied
              </>
            ) : copyState === "failed" ? (
              "Copy failed"
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Markdown
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => downloadTextFile("README.md", activeMarkdown)}
            className="btn-primary min-h-[38px] px-4 text-[13px] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download README.md
          </button>
        </div>
      </div>

      {/* Inline overwrite confirmation */}
      {pendingAction && (
        <StatusNotice
          tone="warning"
          role="alert"
          title="Replace your edited draft?"
          actions={
            <>
              <button
                type="button"
                onClick={() =>
                  applyGenerated(
                    pendingAction.kind === "style" ? pendingAction.style : drafts.readmeStyle,
                  )
                }
                className="btn-primary min-h-[34px] px-3.5 text-[12px] cursor-pointer"
              >
                Replace draft
              </button>
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="btn-secondary min-h-[34px] px-3.5 text-[12px] cursor-pointer"
              >
                Cancel
              </button>
            </>
          }
        >
          {pendingAction.kind === "style"
            ? `Switching to ${STYLE_LABELS[pendingAction.style]} will regenerate the draft and overwrite your edits.`
            : "Resetting will overwrite your edits with the freshly generated draft."}
        </StatusNotice>
      )}

      {/* Mobile Source / Preview toggle */}
      <div
        role="group"
        aria-label="Editor view"
        className="flex rounded-lg border p-0.5 lg:hidden"
        style={{ borderColor: "var(--border-strong)", background: "var(--surface-2)" }}
      >
        <button
          type="button"
          aria-pressed={mobilePane === "source"}
          onClick={() => setMobilePane("source")}
          className="min-h-[38px] flex-1 rounded-md text-[13px] font-medium cursor-pointer"
          style={{
            background: mobilePane === "source" ? "var(--ink)" : "transparent",
            color: mobilePane === "source" ? "var(--bg)" : "var(--ink-secondary)",
          }}
        >
          Markdown source
        </button>
        <button
          type="button"
          aria-pressed={mobilePane === "preview"}
          onClick={() => setMobilePane("preview")}
          className="min-h-[38px] flex-1 rounded-md text-[13px] font-medium cursor-pointer"
          style={{
            background: mobilePane === "preview" ? "var(--ink)" : "transparent",
            color: mobilePane === "preview" ? "var(--bg)" : "var(--ink-secondary)",
          }}
        >
          Preview
        </button>
      </div>

      {/* Equal-height desktop split panes */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div
          className={`surface-card flex flex-col overflow-hidden ${
            mobilePane === "preview" ? "hidden lg:flex" : "flex"
          }`}
        >
          <div
            className="flex items-center justify-between border-b px-4 py-2.5 text-[12px] font-medium"
            style={{ borderColor: "var(--border)", color: "var(--ink-secondary)" }}
          >
            <label htmlFor="readme-source-textarea">Markdown source</label>
            <span className="font-mono tabular-nums" style={{ color: "var(--ink-muted)" }}>
              {activeMarkdown.length} chars
            </span>
          </div>
          <textarea
            id="readme-source-textarea"
            value={activeMarkdown}
            onChange={(e) =>
              updateDrafts({
                readmeMarkdown: e.target.value,
                readmeEdited: true,
                readmeRole: bundle.target_role,
              })
            }
            spellCheck={false}
            className="h-[460px] w-full resize-none overflow-y-auto p-4 font-mono text-[13px] leading-relaxed outline-none"
            style={{ background: "var(--bg)", color: "var(--ink)" }}
          />
        </div>

        <div
          className={`surface-card flex flex-col overflow-hidden ${
            mobilePane === "source" ? "hidden lg:flex" : "flex"
          }`}
        >
          <div
            className="flex items-center justify-between border-b px-4 py-2.5 text-[12px] font-medium"
            style={{ borderColor: "var(--border)", color: "var(--ink-secondary)" }}
          >
            <span>Preview</span>
            <span style={{ color: "var(--ink-muted)" }}>Approximation of GitHub</span>
          </div>
          <div className="readme-preview h-[460px] overflow-y-auto p-5">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {activeMarkdown
                .replace(/<!--[\s\S]*?-->/g, "")
                .replace(/<\/?div[^>]*>/gi, "")}
            </ReactMarkdown>
          </div>
        </div>
      </div>

      <p className="text-[12px]" style={{ color: "var(--ink-muted)" }}>
        Note: Badge and image layouts load external images (such as shields.io) when previewed.
        Review Markdown before publishing to your GitHub profile repository.
      </p>
    </div>
  );
}
