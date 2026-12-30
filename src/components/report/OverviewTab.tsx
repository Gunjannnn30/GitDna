"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDashed,
  Copy,
  ExternalLink,
} from "lucide-react";
import { EvidenceLink, SectionHeading } from "@/components/ui/primitives";
import type { AnalysisBundle } from "@/lib/schemas";
import { getRubric } from "@/lib/rubrics";
import { copyToClipboard, formatRelativeDate, languageColor } from "@/lib/utils";

function computeLanguageMix(
  bundle: AnalysisBundle,
): Array<{ lang: string; bytes: number; pct: number; isOther?: boolean }> {
  const totals = new Map<string, number>();
  for (const repo of bundle.snapshot.repositories) {
    for (const [lang, bytes] of Object.entries(repo.languages ?? {})) {
      if (bytes > 0) totals.set(lang, (totals.get(lang) ?? 0) + bytes);
    }
  }
  const sum = Array.from(totals.values()).reduce((a, b) => a + b, 0);
  if (sum === 0) return [];

  const sorted = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, 5);
  const restBytes = sorted.slice(5).reduce((a, [, b]) => a + b, 0);

  const items: Array<{ lang: string; bytes: number; pct: number; isOther?: boolean }> = top.map(
    ([lang, bytes]) => ({
      lang,
      bytes,
      pct: Math.round((bytes * 1000) / sum) / 10,
    }),
  );

  if (restBytes > 0) {
    items.push({
      lang: "Other",
      bytes: restBytes,
      pct: Math.round((restBytes * 1000) / sum) / 10,
      isOther: true,
    });
  }
  return items;
}

export function OverviewTab({
  bundle,
  onViewTab,
}: {
  bundle: AnalysisBundle;
  onViewTab?: (tab: "learning") => void;
}) {
  const { report, evidence, snapshot } = bundle;
  const rubric = getRubric(report.target_role);
  const isPartial = report.collection_status === "partial";

  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({});
  const [expandedExamples, setExpandedExamples] = useState<Record<string, boolean>>({});
  const [expandedRepos, setExpandedRepos] = useState<Record<string, boolean>>({});
  const [showAllTech, setShowAllTech] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copyFailedKey, setCopyFailedKey] = useState<string | null>(null);

  const languages = computeLanguageMix(bundle);
  const unverifiedCount = report.requirements_total - report.requirements_met;
  const coveragePct =
    report.requirements_total > 0
      ? Math.round((report.requirements_met / report.requirements_total) * 100)
      : 0;

  const strengthByReq = new Map(report.strengths.map((s) => [s.requirement, s]));
  const gapByReq = new Map(report.gaps.map((g) => [g.requirement, g]));
  const actionByReq = new Map(report.actions.map((a) => [a.requirement, a]));

  const handleCopyTemplate = async (key: string, template: string) => {
    const ok = await copyToClipboard(template);
    if (ok) {
      setCopiedKey(key);
      setCopyFailedKey(null);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } else {
      setCopyFailedKey(key);
      window.setTimeout(() => setCopyFailedKey(null), 2500);
    }
  };

  const visibleTech = showAllTech ? report.tech_stack : report.tech_stack.slice(0, 10);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Primary Summary */}
      <section className="surface-card p-5 sm:p-6" aria-labelledby="requirements-summary-heading">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 id="requirements-summary-heading" className="text-[14px] font-medium" style={{ color: "var(--ink-secondary)" }}>
              Role requirements
            </h2>
            <p className="mt-1 text-[24px] font-semibold tracking-tight tabular-nums sm:text-[28px]">
              {report.requirements_met} of {report.requirements_total} requirements evidenced
            </p>
            <p className="mt-1 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
              Based on {evidence.repositories_analyzed} inspected public{" "}
              {evidence.repositories_analyzed === 1 ? "repository" : "repositories"}.{" "}
              {unverifiedCount > 0
                ? `${unverifiedCount} not verified yet. `
                : ""}
              This measures available public evidence for this role — not a universal score.
            </p>
          </div>
          {unverifiedCount > 0 && onViewTab && (
            <button
              type="button"
              onClick={() => onViewTab("learning")}
              className="btn-secondary shrink-0 px-3.5 text-[13px] cursor-pointer"
            >
              View learning plan
            </button>
          )}
        </div>

        {/* Clean horizontal coverage bar */}
        <div
          className="mt-4 h-2.5 w-full overflow-hidden rounded-full"
          style={{ background: "var(--surface-3)" }}
          role="progressbar"
          aria-valuenow={report.requirements_met}
          aria-valuemin={0}
          aria-valuemax={report.requirements_total}
          aria-label={`${report.requirements_met} of ${report.requirements_total} requirements evidenced`}
        >
          <div
            className="h-full rounded-full"
            style={{
              width: `${coveragePct}%`,
              background:
                report.requirements_met === report.requirements_total
                  ? "var(--verified)"
                  : "var(--accent)",
              transition: "width 240ms cubic-bezier(0.23, 1, 0.32, 1)",
            }}
          />
        </div>
      </section>

      {/* Single Ordered Requirements List */}
      <section aria-labelledby="ordered-requirements-heading">
        <SectionHeading
          id="ordered-requirements-heading"
          title="Requirement checklist"
          description="Ordered as defined for this target role. Verified items link directly to supporting GitHub files."
        />

        <div className="surface-card mt-4 divide-y overflow-hidden" style={{ borderColor: "var(--border)" }}>
          {rubric.requirements.map((req, idx) => {
            const strength = strengthByReq.get(req.key);
            const gap = gapByReq.get(req.key);
            const action = actionByReq.get(req.key);
            const verified = Boolean(strength);
            const showAllSrc = Boolean(expandedSources[req.key]);
            const showExample = Boolean(expandedExamples[req.key]);
            const sources = strength?.sources ?? [];
            const extraSourcesCount = Math.max(0, sources.length - 1);

            return (
              <article key={req.key} className="p-4 sm:p-5">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 font-mono text-[12px] tabular-nums" style={{ color: "var(--ink-muted)" }}>
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[15px] font-semibold" style={{ color: "var(--ink)" }}>
                          {req.title}
                        </h3>
                        <span
                          className="chip border"
                          style={{
                            background: verified ? "var(--verified-soft)" : isPartial ? "var(--warn-soft)" : "var(--surface-2)",
                            color: verified ? "var(--verified)" : isPartial ? "var(--warn)" : "var(--ink-secondary)",
                            borderColor: verified ? "var(--verified-border)" : isPartial ? "var(--warn-border)" : "var(--border)",
                          }}
                        >
                          {verified ? (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <CircleDashed className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {verified
                            ? "Verified"
                            : isPartial
                              ? "Not verified in available data"
                              : "Not verified"}
                        </span>
                      </div>

                      <p className="mt-1 text-[13px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                        {verified ? strength!.summary : gap?.explanation ?? req.description}
                      </p>

                      {/* Verified source links — 1 by default + disclosure */}
                      {verified && sources.length > 0 && (
                        <div className="mt-3 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <EvidenceLink source={sources[0]} />
                            {extraSourcesCount > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedSources((p) => ({ ...p, [req.key]: !p[req.key] }))
                                }
                                aria-expanded={showAllSrc}
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-[12px] font-medium underline underline-offset-4 cursor-pointer"
                                style={{ color: "var(--accent)" }}
                              >
                                {showAllSrc
                                  ? "Show fewer sources"
                                  : `View ${extraSourcesCount} more ${extraSourcesCount === 1 ? "source" : "sources"}`}
                              </button>
                            )}
                          </div>
                          {showAllSrc && extraSourcesCount > 0 && (
                            <div className="flex flex-wrap gap-2 pt-0.5">
                              {sources.slice(1).map((src) => (
                                <EvidenceLink key={`${src.repository}/${src.path}`} source={src} />
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Unverified guidance & optional starter example */}
                      {!verified && action && (
                        <div className="mt-3 space-y-2">
                          <p className="text-[13px]" style={{ color: "var(--ink-secondary)" }}>
                            <strong style={{ color: "var(--ink)" }}>What to add:</strong>{" "}
                            {action.evidence_needed.join(", ")}.
                          </p>

                          {action.template && (
                            <div>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedExamples((p) => ({ ...p, [req.key]: !p[req.key] }))
                                }
                                aria-expanded={showExample}
                                className="inline-flex min-h-[36px] items-center gap-1.5 text-[13px] font-medium underline underline-offset-4 cursor-pointer"
                                style={{ color: "var(--accent)" }}
                              >
                                {showExample ? "Hide starter example" : "View starter example"}
                                {showExample ? (
                                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                                ) : (
                                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                                )}
                              </button>

                              {showExample && (
                                <div className="surface-inset mt-2 space-y-2.5 p-3.5 animate-fade-in">
                                  <p className="text-[12px]" style={{ color: "var(--ink-secondary)" }}>
                                    Suggested starter example{action.solution ? ` — ${action.solution}` : "."}
                                  </p>
                                  <div
                                    className="relative overflow-hidden rounded-lg border"
                                    style={{ borderColor: "var(--border-strong)", background: "var(--bg)" }}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => handleCopyTemplate(req.key, action.template!)}
                                      className="btn-secondary absolute right-2 top-2 min-h-[32px] px-2.5 text-[12px] cursor-pointer"
                                    >
                                      {copiedKey === req.key ? (
                                        <>
                                          <Check className="h-3.5 w-3.5" style={{ color: "var(--verified)" }} aria-hidden="true" />
                                          Copied
                                        </>
                                      ) : copyFailedKey === req.key ? (
                                        "Copy failed"
                                      ) : (
                                        <>
                                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                          Copy
                                        </>
                                      )}
                                    </button>
                                    <pre
                                      className="overflow-x-auto p-3.5 pr-24 font-mono text-[12px] leading-relaxed"
                                      style={{ color: "var(--ink)" }}
                                    >
                                      <code>{action.template}</code>
                                    </pre>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <details className="mt-3 text-[12px]" style={{ color: "var(--ink-muted)" }}>
          <summary className="cursor-pointer py-1 font-medium hover:underline underline-offset-4">
            Technical details
          </summary>
          <div className="surface-inset mt-2 space-y-1 p-3 font-mono text-[12px]">
            <p>rubric_version: {report.rubric_version}</p>
            <p>analyzer_version: {report.analyzer_version}</p>
            <p>report_version: {report.report_version}</p>
            <p>
              requirement_keys: {rubric.requirements.map((r) => r.key).join(", ")}
            </p>
          </div>
        </details>
      </section>

      {/* Secondary context: Technologies & Languages */}
      <section className="grid gap-5 md:grid-cols-2" aria-label="Repository context">
        <div className="surface-card p-5">
          <h2 className="text-[16px] font-semibold">Detected technologies</h2>
          <p className="mt-0.5 text-[12px]" style={{ color: "var(--ink-muted)" }}>
            Found in inspected manifests and file paths. Context only.
          </p>
          {report.tech_stack.length === 0 ? (
            <p className="mt-3 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
              No recognized dependencies were detected in inspected repositories.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                {visibleTech.map((tech) => (
                  <span
                    key={tech}
                    className="chip border"
                    style={{
                      borderColor: "var(--border)",
                      background: "var(--surface-2)",
                      color: "var(--ink)",
                    }}
                  >
                    {tech}
                  </span>
                ))}
              </div>
              {report.tech_stack.length > 10 && (
                <button
                  type="button"
                  onClick={() => setShowAllTech((v) => !v)}
                  className="text-[12px] font-medium underline underline-offset-4 cursor-pointer"
                  style={{ color: "var(--accent)" }}
                >
                  {showAllTech ? "Show fewer" : `Show all (${report.tech_stack.length})`}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="surface-card p-5">
          <h2 className="text-[16px] font-semibold">Language mix · context only</h2>
          <p className="mt-0.5 text-[12px]" style={{ color: "var(--ink-muted)" }}>
            By byte share across inspected repositories. Never scored.
          </p>
          {languages.length === 0 ? (
            <p className="mt-3 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
              Language breakdown was unavailable for the inspected repositories.
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              <div
                className="flex h-2.5 w-full overflow-hidden rounded-full"
                style={{ background: "var(--surface-3)" }}
                aria-hidden="true"
              >
                {languages.map((l) => (
                  <div
                    key={l.lang}
                    style={{
                      width: `${l.pct}%`,
                      background: l.isOther ? "var(--ink-muted)" : languageColor(l.lang),
                    }}
                  />
                ))}
              </div>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px]">
                {languages.map((l) => (
                  <li key={l.lang} className="flex items-center justify-between gap-2">
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: l.isOther ? "var(--ink-muted)" : languageColor(l.lang) }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{l.lang}</span>
                    </span>
                    <span className="font-mono text-[12px] tabular-nums" style={{ color: "var(--ink-muted)" }}>
                      {l.pct.toFixed(l.pct < 1 ? 1 : 0)}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {snapshot.organizations.length > 0 && (
            <div className="mt-4 border-t pt-3 text-[12px]" style={{ borderColor: "var(--border)" }}>
              <span style={{ color: "var(--ink-muted)" }}>Public organizations: </span>
              <span className="inline-flex flex-wrap gap-x-2.5 gap-y-1">
                {snapshot.organizations.slice(0, 6).map((org) => (
                  <a
                    key={org}
                    href={`https://github.com/${org}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono hover:underline underline-offset-2"
                    style={{ color: "var(--accent)" }}
                  >
                    @{org}
                  </a>
                ))}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Inspected repositories */}
      <section aria-labelledby="inspected-repos-heading">
        <SectionHeading
          id="inspected-repos-heading"
          title="Inspected repositories"
          description={`Showing ${snapshot.repositories.length} of ${snapshot.profile.public_repos} public repositories. Excludes forks, archived repositories, and private repositories (maximum 10 inspected).`}
        />

        {snapshot.repositories.length === 0 ? (
          <div className="surface-card mt-4 p-6 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
            No eligible public repositories were found for inspection.
          </div>
        ) : (
          <div className="surface-card mt-4 divide-y overflow-hidden" style={{ borderColor: "var(--border)" }}>
            {snapshot.repositories.map((repo) => {
              const insp = snapshot.inspections.find((i) => i.repository_full_name === repo.full_name);
              const matchedCount = evidence.items.filter((e) => e.repository === repo.full_name).length;
              const descOpen = Boolean(expandedRepos[repo.full_name]);

              return (
                <div key={repo.id} className="px-4 py-3.5 sm:px-5">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <a
                        href={repo.html_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 font-mono text-[13px] font-semibold break-all hover:underline underline-offset-4"
                        style={{ color: "var(--accent)" }}
                      >
                        {repo.name}
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </a>
                      {repo.language && (
                        <span className="inline-flex items-center gap-1.5 text-[12px]" style={{ color: "var(--ink-secondary)" }}>
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ background: languageColor(repo.language) }}
                            aria-hidden="true"
                          />
                          {repo.language}
                        </span>
                      )}
                      {repo.description && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRepos((p) => ({ ...p, [repo.full_name]: !p[repo.full_name] }))
                          }
                          aria-expanded={descOpen}
                          className="text-[12px] underline underline-offset-4 cursor-pointer"
                          style={{ color: "var(--ink-muted)" }}
                        >
                          {descOpen ? "Hide description" : "Description"}
                        </button>
                      )}
                    </div>

                    <div
                      className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px]"
                      style={{ color: "var(--ink-secondary)" }}
                    >
                      <span>{insp ? `${insp.file_paths.length} files` : "Not inspected"}</span>
                      <span>
                        {matchedCount} matched {matchedCount === 1 ? "rule" : "rules"}
                      </span>
                      <span style={{ color: "var(--ink-muted)" }}>
                        Updated {formatRelativeDate(repo.pushed_at ?? repo.updated_at)}
                      </span>
                    </div>
                  </div>
                  {descOpen && repo.description && (
                    <p
                      className="mt-2 max-w-3xl text-[13px] leading-relaxed break-words"
                      style={{ color: "var(--ink-secondary)" }}
                    >
                      {repo.description}
                    </p>
                  )}
                  {insp?.tree_truncated && (
                    <p className="mt-1.5 text-[12px]" style={{ color: "var(--warn)" }}>
                      File tree was truncated by GitHub because this repository is very large.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
