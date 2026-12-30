"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy, Download, Eye, FileCode2, FileText } from "lucide-react";
import { generateProfileReadme, README_STYLES } from "@/lib/readme";
import type { AnalysisBundle, ReadmeStyle } from "@/lib/schemas";
import { copyToClipboard, downloadTextFile } from "@/lib/utils";

const STYLE_LABELS: Record<ReadmeStyle, string> = {
  minimal: "Minimal",
  badges: "Badges",
  centered: "Centered",
};

export function ReadmeStudioTab({ bundle }: { bundle: AnalysisBundle }) {
  const [style, setStyle] = useState<ReadmeStyle>("badges");
  const [markdown, setMarkdown] = useState(() =>
    generateProfileReadme(bundle.github_username, bundle.report, "badges").markdown,
  );
  const [copied, setCopied] = useState(false);

  const handleStyleChange = (nextStyle: ReadmeStyle) => {
    setStyle(nextStyle);
    setMarkdown(generateProfileReadme(bundle.github_username, bundle.report, nextStyle).markdown);
  };

  const handleCopy = async () => {
    const ok = await copyToClipboard(markdown);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="surface-card flex flex-col justify-between gap-3 p-4 lg:flex-row lg:items-center">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <FileText className="h-4 w-4 shrink-0" style={{ color: "var(--accent)" }} />
            Evidence-constrained README Studio
          </h3>
          <p className="mt-0.5 text-xs" style={{ color: "var(--ink-secondary)" }}>
            Every repository and claim is backed by saved evidence. Improvements are labeled aspirational.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
          {/* Style switcher */}
          <div
            className="inline-flex shrink-0 rounded-lg border p-0.5"
            style={{ borderColor: "var(--border-strong)", background: "var(--surface-2)" }}
          >
            {README_STYLES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => handleStyleChange(s)}
                className="rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer"
                style={{
                  background: style === s ? "var(--ink)" : "transparent",
                  color: style === s ? "var(--bg)" : "var(--ink-secondary)",
                }}
              >
                {STYLE_LABELS[s]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="btn-secondary inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" style={{ color: "var(--verified)" }} />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => downloadTextFile("README.md", markdown)}
            className="btn-primary inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download README.md
          </button>
        </div>
      </div>

      {/* Split-pane editor + preview */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card flex flex-col overflow-hidden">
          <div
            className="flex items-center justify-between border-b px-4 py-2.5 font-mono text-[10px] uppercase tracking-wider"
            style={{ borderColor: "var(--border)", color: "var(--ink-muted)" }}
          >
            <span className="inline-flex items-center gap-1.5">
              <FileCode2 className="h-3.5 w-3.5" />
              Markdown source (editable)
            </span>
            <span>{markdown.length} chars</span>
          </div>
          <textarea
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            spellCheck={false}
            className="min-h-[420px] flex-1 resize-y p-4 font-mono text-xs leading-relaxed outline-none"
            style={{ background: "var(--bg)", color: "var(--ink)" }}
          />
        </div>

        <div className="surface-card flex flex-col overflow-hidden">
          <div
            className="flex items-center justify-between border-b px-4 py-2.5 font-mono text-[10px] uppercase tracking-wider"
            style={{ borderColor: "var(--border)", color: "var(--ink-muted)" }}
          >
            <span className="inline-flex items-center gap-1.5">
              <Eye className="h-3.5 w-3.5" />
              GitHub preview
            </span>
            <span>{STYLE_LABELS[style]}</span>
          </div>
          <div className="readme-preview flex-1 overflow-auto p-5">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {markdown
                .replace(/<!--[\s\S]*?-->/g, "")
                .replace(/<\/?div[^>]*>/gi, "")}
            </ReactMarkdown>
          </div>
        </div>
      </div>
    </div>
  );
}
