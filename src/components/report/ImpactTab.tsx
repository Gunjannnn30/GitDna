"use client";

import { useState } from "react";
import { ExternalLink, Filter, GitCommitHorizontal, GitPullRequest, Sparkles } from "lucide-react";
import { activityWindowLabel } from "@/lib/activity";
import type { AnalysisBundle, CommitKind } from "@/lib/schemas";
import { formatShortDate } from "@/lib/utils";

const KIND_META: Record<CommitKind, { label: string; color: string; bg: string }> = {
  feature: { label: "Feature", color: "var(--verified)", bg: "var(--verified-soft)" },
  fix: { label: "Fix", color: "var(--warn)", bg: "var(--warn-soft)" },
  tests: { label: "Tests", color: "var(--accent)", bg: "var(--accent-soft)" },
  docs: { label: "Docs", color: "var(--accent)", bg: "var(--accent-soft)" },
  refactor: { label: "Refactor", color: "#a78bfa", bg: "rgba(167,139,250,0.12)" },
  performance: { label: "Perf", color: "#2dd4bf", bg: "rgba(45,212,191,0.12)" },
  general: { label: "Change", color: "var(--ink-secondary)", bg: "var(--surface-3)" },
  noise: { label: "Noise", color: "var(--ink-muted)", bg: "var(--surface-2)" },
};

export function ImpactTab({ bundle }: { bundle: AnalysisBundle }) {
  const activity = bundle.snapshot.activity;
  const [kindFilter, setKindFilter] = useState<CommitKind | "all">("all");

  if (!activity) {
    return (
      <div className="surface-card p-10 text-center animate-fade-up">
        <GitCommitHorizontal className="mx-auto h-7 w-7" style={{ color: "var(--ink-muted)" }} />
        <h3 className="mt-3 text-sm font-semibold">No recent commit or event data available</h3>
        <p className="mt-1 text-xs" style={{ color: "var(--ink-secondary)" }}>
          Public commits and events were unavailable during this inspection window.
        </p>
      </div>
    );
  }

  const buckets = [
    { label: "Features", value: activity.features_shipped, color: "var(--verified)" },
    { label: "Fixes", value: activity.fixes_landed, color: "var(--warn)" },
    { label: "Tests & Docs", value: activity.tests_and_docs, color: "var(--accent)" },
    { label: "Refactors / Perf", value: activity.refactors, color: "#a78bfa" },
  ];
  const maxBucket = Math.max(1, ...buckets.map((b) => b.value));

  const filteredCommits =
    kindFilter === "all"
      ? activity.notable_commits
      : activity.notable_commits.filter((c) => c.kind === kindFilter);

  const availableKinds = Array.from(new Set(activity.notable_commits.map((c) => c.kind)));

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Top metric row — transparent classification, NO vanity scores */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface-card p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
            Commits analyzed
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{activity.commits_analyzed}</p>
          <p className="mt-1 text-[11px]" style={{ color: "var(--ink-secondary)" }}>
            {activityWindowLabel(activity)}
          </p>
        </div>

        <div className="surface-card p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--verified)" }}>
            Meaningful work
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{activity.meaningful_commits}</p>
          <p className="mt-1 text-[11px]" style={{ color: "var(--ink-secondary)" }}>
            {activity.noise_filtered} merge/bot/chore filtered
          </p>
        </div>

        <div className="surface-card p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--accent)" }}>
            PRs & Issues
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
            {activity.opened_pull_requests + activity.merged_pull_requests.length}
            <span className="ml-1.5 text-sm font-normal" style={{ color: "var(--ink-muted)" }}>
              / {activity.issues_opened} issues
            </span>
          </p>
          <p className="mt-1 text-[11px]" style={{ color: "var(--ink-secondary)" }}>
            from public event feed
          </p>
        </div>

        <div className="surface-card p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
            External OSS share
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">{activity.open_source_share}%</p>
          <p className="mt-1 text-[11px]" style={{ color: "var(--ink-secondary)" }}>
            events outside owned repos
          </p>
        </div>
      </div>

      {/* Classification Breakdown */}
      <div className="surface-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <Sparkles className="h-4 w-4" style={{ color: "var(--accent)" }} />
              Deterministic commit classification
            </h3>
            <p className="mt-0.5 text-xs" style={{ color: "var(--ink-secondary)" }}>
              Rule-based intent extraction from recent repository commits. Display context only —
              never affects role rubric coverage.
            </p>
          </div>
          <span
            className="chip font-mono text-[11px]"
            style={{ background: "var(--surface-2)", color: "var(--ink-muted)", border: "1px solid var(--border)" }}
          >
            noise filters active
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {buckets.map((b) => (
            <div key={b.label} className="surface-inset p-3">
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: "var(--ink-secondary)" }}>{b.label}</span>
                <span className="font-mono font-semibold tabular-nums">{b.value}</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full" style={{ background: "var(--surface-3)" }}>
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.round((b.value / maxBucket) * 100)}%`,
                    background: b.color,
                    transition: "width 500ms cubic-bezier(0.23, 1, 0.32, 1)",
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Notable Commits */}
        <section className="surface-card overflow-hidden lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5" style={{ borderColor: "var(--border)" }}>
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider font-mono" style={{ color: "var(--ink-muted)" }}>
              <GitCommitHorizontal className="h-3.5 w-3.5" />
              Notable commits ({filteredCommits.length})
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <Filter className="h-3 w-3" style={{ color: "var(--ink-muted)" }} />
              <button
                type="button"
                onClick={() => setKindFilter("all")}
                className="chip font-mono text-[11px] cursor-pointer"
                style={{
                  background: kindFilter === "all" ? "var(--ink)" : "var(--surface-2)",
                  color: kindFilter === "all" ? "var(--bg)" : "var(--ink-secondary)",
                }}
              >
                All
              </button>
              {availableKinds.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className="chip font-mono text-[11px] cursor-pointer"
                  style={{
                    background: kindFilter === k ? KIND_META[k].bg : "var(--surface-2)",
                    color: kindFilter === k ? KIND_META[k].color : "var(--ink-secondary)",
                    border: kindFilter === k ? `1px solid ${KIND_META[k].color}` : "1px solid transparent",
                  }}
                >
                  {KIND_META[k].label}
                </button>
              ))}
            </div>
          </div>

          {filteredCommits.length === 0 ? (
            <p className="p-6 text-center text-xs" style={{ color: "var(--ink-muted)" }}>
              No commits match this filter.
            </p>
          ) : (
            <div className="divide-y" style={{ borderColor: "var(--border)" }}>
              {filteredCommits.map((c, idx) => {
                const meta = KIND_META[c.kind] ?? KIND_META.general;
                return (
                  <div key={`${c.repository}-${idx}`} className="flex items-start justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="chip font-mono text-[11px]"
                          style={{ background: meta.bg, color: meta.color }}
                        >
                          {meta.label}
                        </span>
                        <span className="font-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
                          {c.repository.split("/")[1] ?? c.repository}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs font-medium leading-snug">{c.message}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-[11px]" style={{ color: "var(--ink-muted)" }}>
                      <span className="hidden sm:inline">{formatShortDate(c.occurred_at)}</span>
                      {c.url && (
                        <a
                          href={c.url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded p-1 hover:bg-[var(--surface-2)]"
                          style={{ color: "var(--accent)" }}
                          aria-label="Open commit on GitHub"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right column: Merged PRs + Touched Repos */}
        <div className="space-y-4 lg:col-span-4">
          <section className="surface-card p-4">
            <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider font-mono" style={{ color: "var(--ink-muted)" }}>
              <GitPullRequest className="h-3.5 w-3.5" />
              Merged PRs
            </h3>
            {activity.merged_pull_requests.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                No merged PR events appeared in the recent public event window.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {activity.merged_pull_requests.map((pr, i) => (
                  <li key={`${pr.repository}-${i}`} className="text-xs">
                    {pr.url ? (
                      <a
                        href={pr.url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium hover:underline"
                        style={{ color: "var(--accent)" }}
                      >
                        {pr.title}
                      </a>
                    ) : (
                      <span className="font-medium">{pr.title}</span>
                    )}
                    <div className="mt-0.5 font-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
                      {pr.repository} · {formatShortDate(pr.occurred_at)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="surface-card p-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider font-mono" style={{ color: "var(--ink-muted)" }}>
              Repositories touched
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {activity.repositories_touched.map((repo) => (
                <a
                  key={repo}
                  href={`https://github.com/${repo}`}
                  target="_blank"
                  rel="noreferrer"
                  className="chip border font-mono text-[11px] hover:border-[var(--accent-border)]"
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
          </section>
        </div>
      </div>
    </div>
  );
}
