"use client";

import { useState } from "react";
import { ExternalLink, GitCommitHorizontal, GitPullRequest } from "lucide-react";
import { activityWindowLabel } from "@/lib/activity";
import { EmptyState, SectionHeading } from "@/components/ui/primitives";
import type { AnalysisBundle, CommitKind } from "@/lib/schemas";
import { formatShortDate } from "@/lib/utils";

const KIND_LABELS: Record<CommitKind, string> = {
  feature: "Features",
  fix: "Fixes",
  tests: "Tests",
  docs: "Docs",
  refactor: "Refactors",
  performance: "Performance",
  general: "Other changes",
  noise: "Filtered",
};

export function ImpactTab({ bundle }: { bundle: AnalysisBundle }) {
  const activity = bundle.snapshot.activity;
  const [kindFilter, setKindFilter] = useState<CommitKind | "all">("all");
  const [visibleCount, setVisibleCount] = useState(8);

  if (!activity) {
    return (
      <EmptyState
        icon={GitCommitHorizontal}
        title="No recent public activity available"
        description="GitHub’s public events feed or commit lists were empty or unavailable during this inspection window. This does not mean the account is inactive."
      />
    );
  }

  const countByKind = new Map<CommitKind, number>();
  for (const c of activity.notable_commits) {
    countByKind.set(c.kind, (countByKind.get(c.kind) ?? 0) + 1);
  }

  const rawCategories: Array<{ kind: CommitKind; count: number }> = [
    { kind: "feature", count: activity.features_shipped },
    { kind: "fix", count: activity.fixes_landed },
    { kind: "tests", count: countByKind.get("tests") ?? 0 },
    { kind: "docs", count: countByKind.get("docs") ?? 0 },
    { kind: "refactor", count: countByKind.get("refactor") ?? 0 },
    { kind: "performance", count: countByKind.get("performance") ?? 0 },
    { kind: "general", count: countByKind.get("general") ?? 0 },
  ];
  const categoryRows = rawCategories.filter((row) => row.count > 0);

  const maxCategory = Math.max(1, ...categoryRows.map((r) => r.count));
  const availableFilterKinds = Array.from(new Set(activity.notable_commits.map((c) => c.kind)));

  const filteredCommits =
    kindFilter === "all"
      ? activity.notable_commits
      : activity.notable_commits.filter((c) => c.kind === kindFilter);

  const visibleCommits = filteredCommits.slice(0, visibleCount);
  const totalPrs = activity.opened_pull_requests + activity.merged_pull_requests.length;

  return (
    <div className="space-y-8 animate-fade-in">
      <SectionHeading
        title="Recent activity"
        description={`Observed window: ${activityWindowLabel(activity)}. Activity uses a limited public sample and commit-message heuristics — it does not measure quality, completeness, or role coverage.`}
      />

      {/* Neutral stats strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface-card p-4">
          <p className="text-[12px] font-medium" style={{ color: "var(--ink-secondary)" }}>
            Commits inspected
          </p>
          <p className="mt-1 font-mono text-[22px] font-semibold tabular-nums">
            {activity.commits_analyzed}
          </p>
          <p className="mt-1 text-[12px]" style={{ color: "var(--ink-muted)" }}>
            From up to 5 recent repositories
          </p>
        </div>

        <div className="surface-card p-4">
          <p className="text-[12px] font-medium" style={{ color: "var(--ink-secondary)" }}>
            Classified commits
          </p>
          <p className="mt-1 font-mono text-[22px] font-semibold tabular-nums">
            {activity.meaningful_commits}
          </p>
          <p className="mt-1 text-[12px]" style={{ color: "var(--ink-muted)" }}>
            {activity.noise_filtered} merges, bots, or short notes filtered
          </p>
        </div>

        <div className="surface-card p-4">
          <p className="text-[12px] font-medium" style={{ color: "var(--ink-secondary)" }}>
            Public pull requests / issues
          </p>
          <p className="mt-1 font-mono text-[22px] font-semibold tabular-nums">
            {totalPrs} / {activity.issues_opened}
          </p>
          <p className="mt-1 text-[12px]" style={{ color: "var(--ink-muted)" }}>
            Observed in recent public events
          </p>
        </div>

        <div className="surface-card p-4">
          <p className="text-[12px] font-medium" style={{ color: "var(--ink-secondary)" }}>
            Events outside owned repositories
          </p>
          <p className="mt-1 font-mono text-[22px] font-semibold tabular-nums">
            {activity.open_source_share}%
          </p>
          <p className="mt-1 text-[12px]" style={{ color: "var(--ink-muted)" }}>
            Share of fetched public events
          </p>
        </div>
      </div>

      {/* Category breakdown */}
      {categoryRows.length > 0 && (
        <section className="surface-card p-5" aria-labelledby="commit-categories-heading">
          <h3 id="commit-categories-heading" className="text-[16px] font-semibold">
            Commit categories
          </h3>
          <p className="mt-0.5 text-[12px]" style={{ color: "var(--ink-muted)" }}>
            Matched from commit message prefixes (for example <code className="font-mono">feat:</code>,{" "}
            <code className="font-mono">fix:</code>, <code className="font-mono">test:</code>).
            Generic descriptive messages are grouped under Other changes.
          </p>
          <ul className="mt-4 space-y-2.5">
            {categoryRows.map((row) => (
              <li key={row.kind} className="grid grid-cols-[120px_1fr_36px] items-center gap-3 text-[13px]">
                <span style={{ color: "var(--ink-secondary)" }}>{KIND_LABELS[row.kind]}</span>
                <div className="h-2 overflow-hidden rounded-full" style={{ background: "var(--surface-3)" }}>
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.round((row.count / maxCategory) * 100)}%`,
                      background: "var(--accent)",
                    }}
                  />
                </div>
                <span className="text-right font-mono text-[12px] tabular-nums" style={{ color: "var(--ink)" }}>
                  {row.count}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Chronological commit list */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="surface-card overflow-hidden lg:col-span-8" aria-labelledby="commits-list-heading">
          <div
            className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5"
            style={{ borderColor: "var(--border)" }}
          >
            <h3 id="commits-list-heading" className="text-[15px] font-semibold">
              Inspected commits ({filteredCommits.length})
            </h3>
            {availableFilterKinds.length > 0 && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter commits by category">
                <button
                  type="button"
                  aria-pressed={kindFilter === "all"}
                  onClick={() => {
                    setKindFilter("all");
                    setVisibleCount(8);
                  }}
                  className="chip border cursor-pointer"
                  style={{
                    background: kindFilter === "all" ? "var(--ink)" : "var(--surface-2)",
                    color: kindFilter === "all" ? "var(--bg)" : "var(--ink-secondary)",
                    borderColor: kindFilter === "all" ? "transparent" : "var(--border)",
                  }}
                >
                  All
                </button>
                {availableFilterKinds.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={kindFilter === kind}
                    onClick={() => {
                      setKindFilter(kind);
                      setVisibleCount(8);
                    }}
                    className="chip border cursor-pointer"
                    style={{
                      background: kindFilter === kind ? "var(--accent-soft)" : "var(--surface-2)",
                      color: kindFilter === kind ? "var(--ink)" : "var(--ink-secondary)",
                      borderColor: kindFilter === kind ? "var(--accent-border)" : "var(--border)",
                    }}
                  >
                    {KIND_LABELS[kind]}
                  </button>
                ))}
              </div>
            )}
          </div>

          {filteredCommits.length === 0 ? (
            <p className="p-6 text-center text-[13px]" style={{ color: "var(--ink-secondary)" }}>
              No commits match this category filter.
            </p>
          ) : (
            <>
              <ul className="divide-y" style={{ borderColor: "var(--border)" }}>
                {visibleCommits.map((c, idx) => (
                  <li key={`${c.repository}-${idx}`} className="flex items-start justify-between gap-4 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium leading-snug break-words">{c.message}</p>
                      <div
                        className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px]"
                        style={{ color: "var(--ink-muted)" }}
                      >
                        <span>{KIND_LABELS[c.kind]}</span>
                        <span className="font-mono break-all">
                          {c.repository.split("/")[1] ?? c.repository}
                        </span>
                        <span>{formatShortDate(c.occurred_at)}</span>
                      </div>
                    </div>
                    {c.url && (
                      <a
                        href={c.url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-secondary min-h-[34px] shrink-0 px-2.5 text-[12px]"
                        aria-label={`View commit in ${c.repository} on GitHub`}
                      >
                        View
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
              {filteredCommits.length > visibleCount && (
                <div className="border-t p-3 text-center" style={{ borderColor: "var(--border)" }}>
                  <button
                    type="button"
                    onClick={() => setVisibleCount((n) => n + 8)}
                    className="btn-secondary min-h-[36px] px-4 text-[13px] cursor-pointer"
                  >
                    Load more
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        <div className="space-y-5 lg:col-span-4">
          <section className="surface-card p-5">
            <h3 className="flex items-center gap-2 text-[15px] font-semibold">
              <GitPullRequest className="h-4 w-4" style={{ color: "var(--ink-muted)" }} aria-hidden="true" />
              Merged pull requests
            </h3>
            {activity.merged_pull_requests.length === 0 ? (
              <p className="mt-2 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
                No merged pull request events appeared in the recent public window.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {activity.merged_pull_requests.map((pr, i) => (
                  <li key={`${pr.repository}-${i}`} className="text-[13px]">
                    {pr.url ? (
                      <a
                        href={pr.url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium underline underline-offset-4 break-words"
                        style={{ color: "var(--accent)" }}
                      >
                        {pr.title}
                      </a>
                    ) : (
                      <span className="font-medium break-words">{pr.title}</span>
                    )}
                    <div className="mt-0.5 text-[12px]" style={{ color: "var(--ink-muted)" }}>
                      {pr.repository} · {formatShortDate(pr.occurred_at)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="surface-card p-5">
            <h3 className="text-[15px] font-semibold">Repositories in this window</h3>
            {activity.repositories_touched.length === 0 ? (
              <p className="mt-2 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
                No repositories recorded.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {activity.repositories_touched.map((repo) => (
                  <a
                    key={repo}
                    href={`https://github.com/${repo}`}
                    target="_blank"
                    rel="noreferrer"
                    className="chip border font-mono hover:border-[var(--accent-border)]"
                    style={{
                      borderColor: "var(--border)",
                      background: "var(--surface-2)",
                      color: "var(--ink-secondary)",
                    }}
                  >
                    {repo.split("/")[1] ?? repo}
                  </a>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
