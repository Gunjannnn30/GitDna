"use client";

import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  ExternalLink,
  FolderGit2,
  Layers,
} from "lucide-react";
import { CoverageRing } from "@/components/CoverageRing";
import type { AnalysisBundle } from "@/lib/schemas";
import { copyToClipboard, formatRelativeDate, languageColor } from "@/lib/utils";

function computeLanguageTotals(bundle: AnalysisBundle): Array<{ lang: string; bytes: number; pct: number }> {
  const totals = new Map<string, number>();
  for (const repo of bundle.snapshot.repositories) {
    for (const [lang, bytes] of Object.entries(repo.languages ?? {})) {
      totals.set(lang, (totals.get(lang) ?? 0) + bytes);
    }
  }
  const sum = Array.from(totals.values()).reduce((a, b) => a + b, 0);
  if (sum === 0) return [];
  return Array.from(totals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([lang, bytes]) => ({ lang, bytes, pct: Math.max(1, Math.round((bytes * 100) / sum)) }));
}

export function OverviewTab({ bundle }: { bundle: AnalysisBundle }) {
  const { report, evidence, snapshot } = bundle;
  const [expandedTemplates, setExpandedTemplates] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const languages = computeLanguageTotals(bundle);
  const toggleTemplate = (key: string) =>
    setExpandedTemplates((prev) => ({ ...prev, [key]: !prev[key] }));

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Warning banner for partial collection */}
      {report.collection_status === "partial" && report.warning && (
        <div
          className="flex items-start gap-3 rounded-xl border p-4 text-xs"
          style={{
            borderColor: "var(--warn-border)",
            background: "var(--warn-soft)",
            color: "var(--ink)",
          }}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--warn)" }} />
          <div>
            <p className="font-semibold" style={{ color: "var(--warn)" }}>
              Partial inspection notice
            </p>
            <p className="mt-0.5 leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              {report.warning} Unverified requirements mean no proof was found in the available
              data — never that the developer lacks the skill.
            </p>
          </div>
        </div>
      )}

      {/* Summary Grid */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="surface-card flex flex-col items-center gap-5 p-6 sm:flex-row lg:col-span-7">
          <CoverageRing met={report.requirements_met} total={report.requirements_total} />
          <div className="min-w-0 text-center sm:text-left">
            <span
              className="chip font-mono text-[11px] uppercase tracking-wider"
              style={{
                background:
                  report.requirements_met === report.requirements_total
                    ? "var(--verified-soft)"
                    : "var(--accent-soft)",
                color:
                  report.requirements_met === report.requirements_total
                    ? "var(--verified)"
                    : "var(--accent)",
                border: `1px solid ${
                  report.requirements_met === report.requirements_total
                    ? "var(--verified-border)"
                    : "var(--accent-border)"
                }`,
              }}
            >
              {report.alignment_label}
            </span>
            <h2 className="mt-2.5 text-xl font-bold tracking-tight">
              {report.requirements_met} of {report.requirements_total} rubric requirements evidenced
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              Transparent coverage count derived solely from {evidence.repositories_analyzed}{" "}
              inspected public {evidence.repositories_analyzed === 1 ? "repository" : "repositories"}.
              Not a universal developer score.
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-2 font-mono text-[11px] sm:justify-start" style={{ color: "var(--ink-muted)" }}>
              <span className="rounded px-1.5 py-0.5" style={{ background: "var(--surface-2)" }}>
                rubric: {report.rubric_version}
              </span>
              <span className="rounded px-1.5 py-0.5" style={{ background: "var(--surface-2)" }}>
                analyzer: {report.analyzer_version}
              </span>
            </div>
          </div>
        </div>

        {/* Context card: Tech stack + Languages + Orgs */}
        <div className="surface-card flex flex-col justify-between gap-4 p-5 lg:col-span-5">
          <div>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider font-mono" style={{ color: "var(--ink-muted)" }}>
                <Layers className="h-3.5 w-3.5" />
                Detected Stack
              </h3>
              <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
                from manifests & paths
              </span>
            </div>
            {report.tech_stack.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {report.tech_stack.map((tech) => (
                  <span
                    key={tech}
                    className="chip border font-mono text-[11px]"
                    style={{
                      borderColor: "var(--border-strong)",
                      background: "var(--surface-2)",
                      color: "var(--ink)",
                    }}
                  >
                    {tech}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                No recognized manifest dependencies found in inspected repositories.
              </p>
            )}
          </div>

          {languages.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px]" style={{ color: "var(--ink-muted)" }}>
                <span className="font-mono uppercase tracking-wider">Languages</span>
                <span>context only · never scored</span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full" style={{ background: "var(--surface-3)" }}>
                {languages.map((l) => (
                  <div
                    key={l.lang}
                    style={{ width: `${l.pct}%`, background: languageColor(l.lang) }}
                    title={`${l.lang}: ${l.pct}%`}
                  />
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                {languages.slice(0, 5).map((l) => (
                  <span key={l.lang} className="inline-flex items-center gap-1.5" style={{ color: "var(--ink-secondary)" }}>
                    <span className="h-2 w-2 rounded-full" style={{ background: languageColor(l.lang) }} />
                    <span>{l.lang}</span>
                    <span className="font-mono text-[11px] tabular-nums" style={{ color: "var(--ink-muted)" }}>
                      {l.pct}%
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {snapshot.organizations.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-t pt-3" style={{ borderColor: "var(--border)" }}>
              <Building2 className="h-3.5 w-3.5" style={{ color: "var(--ink-muted)" }} />
              {snapshot.organizations.slice(0, 6).map((org) => (
                <a
                  key={org}
                  href={`https://github.com/${org}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-[11px] hover:underline"
                  style={{ color: "var(--accent)" }}
                >
                  @{org}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Evidence Matrix Strip */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* VERIFIED STRENGTHS */}
        <section className="space-y-3 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <CheckCircle2 className="h-4 w-4" style={{ color: "var(--verified)" }} />
              Verified strengths
              <span className="font-mono text-xs font-normal" style={{ color: "var(--ink-muted)" }}>
                ({report.strengths.length})
              </span>
            </h3>
          </div>

          {report.strengths.length === 0 ? (
            <div className="surface-card p-6 text-center text-xs" style={{ color: "var(--ink-muted)" }}>
              No rubric requirements were matched by inspected repository files for this role.
            </div>
          ) : (
            <div className="space-y-3">
              {report.strengths.map((s) => (
                <article key={s.requirement} className="surface-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span
                        className="font-mono text-[11px] uppercase tracking-wider"
                        style={{ color: "var(--verified)" }}
                      >
                        {s.requirement}
                      </span>
                      <h4 className="mt-0.5 text-sm font-semibold">{s.title}</h4>
                    </div>
                    <span
                      className="chip shrink-0 font-mono text-[11px]"
                      style={{
                        background: "var(--verified-soft)",
                        color: "var(--verified)",
                        border: "1px solid var(--verified-border)",
                      }}
                    >
                      {s.repositories.length} {s.repositories.length === 1 ? "repo" : "repos"}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                    {s.summary}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {s.sources.slice(0, 6).map((src) => (
                      <a
                        key={`${src.repository}/${src.path}`}
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[11px] transition-colors hover:border-[var(--accent-border)]"
                        style={{
                          borderColor: "var(--border)",
                          background: "var(--surface-2)",
                          color: "var(--ink-secondary)",
                        }}
                      >
                        <span className="truncate max-w-[210px]">
                          <span style={{ color: "var(--ink-muted)" }}>{src.repository.split("/")[1]}/</span>
                          <span style={{ color: "var(--ink)" }}>{src.path}</span>
                        </span>
                        <ExternalLink className="h-2.5 w-2.5 shrink-0" style={{ color: "var(--accent)" }} />
                      </a>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* GAPS & PRIORITIZED ACTIONS */}
        <section className="space-y-3 lg:col-span-6">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <AlertCircle className="h-4 w-4" style={{ color: "var(--warn)" }} />
            Gaps & starter blueprints
            <span className="font-mono text-xs font-normal" style={{ color: "var(--ink-muted)" }}>
              ({report.actions.length})
            </span>
          </h3>

          {report.actions.length === 0 ? (
            <div
              className="rounded-xl border p-6 text-center text-xs"
              style={{
                borderColor: "var(--verified-border)",
                background: "var(--verified-soft)",
                color: "var(--verified)",
              }}
            >
              Every requirement in <strong>{report.rubric_version}</strong> is evidenced by public repository files.
            </div>
          ) : (
            <div className="space-y-3">
              {report.actions.map((action) => {
                const isOpen = Boolean(expandedTemplates[action.requirement]);
                return (
                  <article key={action.requirement} className="surface-card p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--warn)" }}>
                          priority #{action.priority} · {action.requirement}
                        </span>
                        <h4 className="mt-0.5 text-sm font-semibold">{action.title}</h4>
                      </div>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                      {action.rationale}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {action.evidence_needed.map((ev) => (
                        <span
                          key={ev}
                          className="rounded-md px-2 py-0.5 font-mono text-[11px]"
                          style={{ background: "var(--surface-2)", color: "var(--ink-muted)" }}
                        >
                          needs: {ev}
                        </span>
                      ))}
                    </div>

                    {action.template && (
                      <div className="mt-3 border-t pt-3" style={{ borderColor: "var(--border)" }}>
                        <button
                          type="button"
                          onClick={() => toggleTemplate(action.requirement)}
                          className="flex w-full items-center justify-between text-xs font-medium cursor-pointer"
                          style={{ color: "var(--accent)" }}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <Code2 className="h-3.5 w-3.5" />
                            {isOpen ? "Hide starter blueprint" : "View starter blueprint"}
                          </span>
                          {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                        </button>

                        {isOpen && (
                          <div className="mt-2.5 space-y-2 animate-fade-up">
                            {action.solution && (
                              <p className="text-[11px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                                {action.solution}
                              </p>
                            )}
                            <div
                              className="relative overflow-hidden rounded-lg border"
                              style={{ borderColor: "var(--border-strong)", background: "var(--bg)" }}
                            >
                              <button
                                type="button"
                                onClick={() => handleCopy(action.requirement, action.template!)}
                                className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[11px] cursor-pointer"
                                style={{
                                  borderColor: "var(--border-strong)",
                                  background: "var(--surface-2)",
                                  color: copiedKey === action.requirement ? "var(--verified)" : "var(--ink-secondary)",
                                }}
                              >
                                {copiedKey === action.requirement ? (
                                  <>
                                    <Check className="h-3 w-3" /> Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" /> Copy
                                  </>
                                )}
                              </button>
                              <pre className="overflow-x-auto p-3.5 pr-20 font-mono text-[11px] leading-relaxed" style={{ color: "var(--ink)" }}>
                                <code>{action.template}</code>
                              </pre>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* INSPECTED REPOSITORIES */}
      <section className="surface-card overflow-hidden">
        <div className="flex items-center justify-between border-b px-5 py-3.5" style={{ borderColor: "var(--border)" }}>
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider font-mono" style={{ color: "var(--ink-muted)" }}>
            <FolderGit2 className="h-3.5 w-3.5" />
            Inspected repositories ({snapshot.repositories.length})
          </h3>
          <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
            non-fork · non-archived · bounded to 10
          </span>
        </div>
        {snapshot.repositories.length === 0 ? (
          <p className="p-5 text-xs" style={{ color: "var(--ink-muted)" }}>
            No eligible public repositories found for inspection.
          </p>
        ) : (
          <div className="divide-y" style={{ borderColor: "var(--border)" }}>
            {snapshot.repositories.map((repo) => {
              const insp = snapshot.inspections.find((i) => i.repository_full_name === repo.full_name);
              const evidenceCount = evidence.items.filter((e) => e.repository === repo.full_name).length;
              return (
                <div
                  key={repo.id}
                  className="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-center"
                  style={{ borderColor: "var(--border)" }}
                >
                  <div className="min-w-0">
                    <a
                      href={repo.html_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold hover:underline"
                      style={{ color: "var(--accent)" }}
                    >
                      {repo.name}
                      <ExternalLink className="h-3 w-3 opacity-70" />
                    </a>
                    {repo.description && (
                      <p className="mt-0.5 truncate max-w-xl text-xs" style={{ color: "var(--ink-secondary)" }}>
                        {repo.description}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0 text-[11px]">
                    {repo.language && (
                      <span className="inline-flex items-center gap-1" style={{ color: "var(--ink-secondary)" }}>
                        <span className="h-2 w-2 rounded-full" style={{ background: languageColor(repo.language) }} />
                        {repo.language}
                      </span>
                    )}
                    <span className="font-mono text-[11px] rounded px-1.5 py-0.5" style={{ background: "var(--surface-2)", color: "var(--ink-muted)" }}>
                      {insp ? `${insp.file_paths.length} files` : "skipped"}
                    </span>
                    <span
                      className="font-mono text-[11px] rounded px-1.5 py-0.5"
                      style={{
                        background: evidenceCount > 0 ? "var(--verified-soft)" : "var(--surface-2)",
                        color: evidenceCount > 0 ? "var(--verified)" : "var(--ink-muted)",
                      }}
                    >
                      {evidenceCount} {evidenceCount === 1 ? "signal" : "signals"}
                    </span>
                    <span className="text-[11px]" style={{ color: "var(--ink-muted)" }}>
                      {formatRelativeDate(repo.pushed_at ?? repo.updated_at)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
