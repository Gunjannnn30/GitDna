"use client";

import { CheckCircle2, Clock, ExternalLink } from "lucide-react";
import type { AnalysisBundle } from "@/lib/schemas";
import { roleLabel } from "@/lib/rubrics";
import { formatShortDate } from "@/lib/utils";

const STITCH_BAR_COLORS = [
  "var(--accent)",
  "var(--link)",
  "var(--tertiary)",
  "var(--outline)",
];

function formatKb(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1000) return `${(bytes / 1000).toFixed(1)} KB`;
  return `${bytes} B`;
}

function buildLanguageDepth(bundle: AnalysisBundle) {
  const totals = new Map<string, number>();
  for (const repo of bundle.snapshot.repositories) {
    for (const [lang, bytes] of Object.entries(repo.languages ?? {})) {
      if (bytes > 0) totals.set(lang, (totals.get(lang) ?? 0) + bytes);
    }
  }
  const sum = Array.from(totals.values()).reduce((a, b) => a + b, 0);
  if (sum === 0) return { sum: 0, rows: [] as Array<{ lang: string; bytes: number; pct: number }> };

  const sorted = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, 4);
  const restBytes = sorted.slice(4).reduce((a, [, b]) => a + b, 0);
  const rows = top.map(([lang, bytes]) => ({
    lang,
    bytes,
    pct: Math.round((bytes * 100) / sum),
  }));
  if (restBytes > 0) {
    rows.push({
      lang: "Other",
      bytes: restBytes,
      pct: Math.max(1, Math.round((restBytes * 100) / sum)),
    });
  }
  return { sum, rows: rows.slice(0, 4) };
}

interface CadenceBucket {
  label: string;
  commits: number;
  highlight: number;
}

function buildCadenceBuckets(bundle: AnalysisBundle, monthsWindow: 6 | 12): CadenceBucket[] {
  const activity = bundle.snapshot.activity;
  if (!activity) return [];

  const entries: Array<{ date: Date; isHighlight: boolean }> = [];
  for (const c of activity.notable_commits) {
    const d = new Date(c.occurred_at);
    if (!Number.isNaN(d.getTime())) {
      entries.push({
        date: d,
        isHighlight: c.kind === "feature" || c.kind === "fix" || c.kind === "tests",
      });
    }
  }
  for (const pr of activity.merged_pull_requests) {
    const d = new Date(pr.occurred_at);
    if (!Number.isNaN(d.getTime())) {
      entries.push({ date: d, isHighlight: true });
    }
  }
  if (entries.length === 0) return [];

  // Use monthly buckets when activity spans multiple months; otherwise use day buckets so real cadence stays readable.
  const distinctMonths = new Set(
    entries.map((e) => `${e.date.getUTCFullYear()}-${e.date.getUTCMonth()}`),
  );
  const useDays = distinctMonths.size < 2;

  const buckets = new Map<string, { label: string; commits: number; highlight: number; sortKey: number }>();
  for (const e of entries) {
    const y = e.date.getUTCFullYear();
    const m = e.date.getUTCMonth();
    const day = e.date.getUTCDate();
    const key = useDays ? `${y}-${m}-${day}` : `${y}-${m}`;
    const label = useDays
      ? e.date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
      : e.date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
    const sortKey = useDays ? y * 10000 + m * 100 + day : y * 100 + m;
    const existing = buckets.get(key) ?? { label, commits: 0, highlight: 0, sortKey };
    existing.commits += 1;
    if (e.isHighlight) existing.highlight += 1;
    buckets.set(key, existing);
  }

  const ordered = Array.from(buckets.values()).sort((a, b) => a.sortKey - b.sortKey);
  const sliceCount = useDays ? Math.min(monthsWindow, 10) : monthsWindow;
  return ordered.slice(-sliceCount).map(({ label, commits, highlight }) => ({
    label,
    commits,
    highlight,
  }));
}

export function AnalyticsHeaderStrip({
  bundle,
  monthsWindow = 12,
}: {
  bundle: AnalysisBundle;
  monthsWindow?: 6 | 12;
}) {
  const { report, evidence, snapshot } = bundle;
  const activity = snapshot.activity;
  const unverified = report.requirements_total - report.requirements_met;
  const totalPrs = (activity?.opened_pull_requests ?? 0) + (activity?.merged_pull_requests.length ?? 0);

  const langDepth = buildLanguageDepth(bundle);
  const cadence = buildCadenceBuckets(bundle, monthsWindow);
  const maxVal = Math.max(4, ...cadence.flatMap((b) => [b.commits, b.highlight]));
  const yMax = Math.ceil(maxVal / 2) * 2;

  return (
    <div className="space-y-6">
      {/* Top 4-Card Telemetry Strip — exact Stitch layout */}
      <section aria-label="Key evidence metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article className="surface-card flex flex-col gap-2 p-4">
          <span className="text-[12px] font-medium" style={{ color: "var(--ink-secondary)" }}>
            Verified Criteria
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-[22px] font-semibold tabular-nums" style={{ color: "var(--ink)" }}>
              {report.requirements_met} of {report.requirements_total}
            </span>
            <span
              className="rounded-[4px] px-2 py-0.5 font-mono text-[12px]"
              style={{
                background: unverified === 0 ? "var(--verified-soft)" : "var(--warn-soft)",
                color: unverified === 0 ? "var(--verified-ink)" : "var(--warn-ink)",
              }}
            >
              {unverified === 0 ? "complete" : `${unverified} missing`}
            </span>
          </div>
          <span className="truncate text-[13px]" style={{ color: "var(--ink-secondary)" }}>
            {roleLabel(report.target_role)}
          </span>
        </article>

        <article className="surface-card flex flex-col gap-2 p-4">
          <span className="text-[12px] font-medium" style={{ color: "var(--ink-secondary)" }}>
            Inspected Repositories
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-[22px] font-semibold tabular-nums" style={{ color: "var(--ink)" }}>
              {evidence.repositories_analyzed} {evidence.repositories_analyzed === 1 ? "repo" : "repos"}
            </span>
            <span
              className="rounded-[4px] px-2 py-0.5 font-mono text-[12px] tabular-nums"
              style={{ background: "var(--link-soft)", color: "var(--link)" }}
            >
              of {snapshot.profile.public_repos} public
            </span>
          </div>
          <span className="text-[13px]" style={{ color: "var(--ink-secondary)" }}>
            Active, non-fork public code
          </span>
        </article>

        <article className="surface-card flex flex-col gap-2 p-4">
          <span className="text-[12px] font-medium" style={{ color: "var(--ink-secondary)" }}>
            Classified Commits
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-[22px] font-semibold tabular-nums" style={{ color: "var(--ink)" }}>
              {activity ? activity.meaningful_commits : "—"}
            </span>
            <span
              className="rounded-[4px] px-2 py-0.5 font-mono text-[12px] tabular-nums"
              style={{ background: "var(--surface-2)", color: "var(--ink-secondary)" }}
            >
              {activity ? `${activity.noise_filtered} filtered` : "unavailable"}
            </span>
          </div>
          <span className="text-[13px]" style={{ color: "var(--ink-secondary)" }}>
            {activity ? `${activity.commits_analyzed} recent commits inspected` : "No commit feed loaded"}
          </span>
        </article>

        <article className="surface-card flex flex-col gap-2 p-4">
          <span className="text-[12px] font-medium" style={{ color: "var(--ink-secondary)" }}>
            Public PRs &amp; Issues
          </span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-[22px] font-semibold tabular-nums" style={{ color: "var(--ink)" }}>
              {activity ? `${totalPrs} PRs` : "—"}
            </span>
            <span
              className="rounded-[4px] px-2 py-0.5 font-mono text-[12px] tabular-nums"
              style={{ background: "var(--surface-2)", color: "var(--ink-secondary)" }}
            >
              {activity ? `${activity.issues_opened} issues` : "no events"}
            </span>
          </div>
          <span className="text-[13px]" style={{ color: "var(--ink-secondary)" }}>
            From recent public event feed
          </span>
        </article>
      </section>

      {/* 2-Column Analytical Charts — exact 7/5 Stitch split */}
      <section aria-label="Commit cadence and language depth" className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
        {/* Left: Commit & PR Cadence SVG Grouped Bar Chart */}
        <article className="surface-card flex flex-col justify-between gap-5 p-6 lg:col-span-7">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-semibold tracking-[-0.1px]" style={{ color: "var(--ink)" }}>
                Commit &amp; Change Cadence
              </h2>
              <p className="mt-0.5 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
                Classified public commits alongside feature, fix, test &amp; PR highlights
              </p>
            </div>
            <div className="flex items-center gap-4 text-[12px]" style={{ color: "var(--ink-secondary)" }}>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 rounded-[3px]" style={{ background: "var(--accent)" }} aria-hidden="true" />
                Commits
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 rounded-[3px]" style={{ background: "var(--link)" }} aria-hidden="true" />
                Feat / Fix / PRs
              </span>
            </div>
          </header>

          {cadence.length === 0 ? (
            <div
              className="surface-inset flex min-h-[200px] items-center justify-center px-6 text-center text-[13px]"
              style={{ color: "var(--ink-secondary)" }}
            >
              No dated public commits were available in this inspection window.
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <svg
                viewBox="0 0 600 220"
                className="h-56 w-full min-w-[360px]"
                role="img"
                aria-label="Bar chart of recent commit and pull request activity by month"
              >
                {[0, 0.33, 0.66, 1].map((t) => {
                  const y = 170 - t * 145;
                  const val = Math.round(yMax * t);
                  return (
                    <g key={t}>
                      <line
                        x1="36"
                        y1={y}
                        x2="588"
                        y2={y}
                        stroke="var(--border)"
                        strokeWidth="1"
                        strokeDasharray={t === 0 ? undefined : "3 3"}
                      />
                      <text
                        x="28"
                        y={y + 4}
                        textAnchor="end"
                        fill="var(--ink-muted)"
                        fontSize="11"
                        fontFamily="var(--font-jetbrains-mono), monospace"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {cadence.map((bucket, idx) => {
                  const slot = 540 / Math.max(1, cadence.length);
                  const center = 44 + slot * idx + slot / 2;
                  const barW = Math.min(18, Math.max(10, slot * 0.28));
                  const h1 = Math.max(3, (bucket.commits / Math.max(1, yMax)) * 145);
                  const h2 = bucket.highlight > 0 ? Math.max(3, (bucket.highlight / Math.max(1, yMax)) * 145) : 0;

                  return (
                    <g key={`${bucket.label}-${idx}`}>
                      <rect
                        x={center - barW - 2}
                        y={170 - h1}
                        width={barW}
                        height={h1}
                        rx="2"
                        fill="var(--accent)"
                      />
                      {h2 > 0 && (
                        <rect
                          x={center + 2}
                          y={170 - h2}
                          width={barW}
                          height={h2}
                          rx="2"
                          fill="var(--link)"
                        />
                      )}
                      <text
                        x={center}
                        y="192"
                        textAnchor="middle"
                        fill="var(--ink-secondary)"
                        fontSize="11"
                        fontFamily="var(--font-jetbrains-mono), monospace"
                      >
                        {bucket.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </article>

        {/* Right: Language & Stack Depth — exact Stitch design */}
        <article className="surface-card flex flex-col justify-between gap-5 p-6 lg:col-span-5">
          <header>
            <h2 className="text-[18px] font-semibold tracking-[-0.1px]" style={{ color: "var(--ink)" }}>
              Language &amp; Stack Depth
            </h2>
            <p className="mt-0.5 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
              {langDepth.sum > 0
                ? `Measured from inspected public repos (${formatKb(langDepth.sum)})`
                : "No language byte data available"}
            </p>
          </header>

          {langDepth.rows.length === 0 ? (
            <p className="py-8 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
              Language breakdown was unavailable for the inspected repositories.
            </p>
          ) : (
            <div className="flex flex-col gap-4">
              {langDepth.rows.map((row, idx) => (
                <div key={row.lang} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[15px] font-semibold" style={{ color: "var(--ink)" }}>
                      {row.lang}
                    </span>
                    <span className="shrink-0 font-mono text-[12px] tabular-nums" style={{ color: "var(--ink-secondary)" }}>
                      {row.pct}% · {formatKb(row.bytes)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-[4px]" style={{ background: "var(--surface-2)" }}>
                    <div
                      className="h-full rounded-[4px]"
                      style={{
                        width: `${Math.max(4, row.pct)}%`,
                        background: STITCH_BAR_COLORS[idx % STITCH_BAR_COLORS.length],
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <footer
            className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-[12px]"
            style={{ borderColor: "var(--border)" }}
          >
            <span style={{ color: "var(--ink-secondary)" }}>Context only · never scored</span>
            <span className="font-mono font-medium" style={{ color: "var(--link)" }}>
              {bundle.snapshot.data_origin === "live"
                ? "REST verified"
                : bundle.snapshot.data_origin === "cached"
                  ? "Cached snapshot"
                  : "Example snapshot"}
            </span>
          </footer>
        </article>
      </section>

      {/* Repository Evidence Breakdown Table — exact Stitch style */}
      <section aria-labelledby="stitch-repo-breakdown-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="stitch-repo-breakdown-heading"
            className="text-[18px] font-semibold tracking-[-0.1px]"
            style={{ color: "var(--ink)" }}
          >
            Repository Evidence Breakdown
          </h2>
          <span className="font-mono text-[12px] tabular-nums" style={{ color: "var(--ink-secondary)" }}>
            {snapshot.repositories.length} primary {snapshot.repositories.length === 1 ? "repository" : "repositories"}
          </span>
        </div>

        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] border-collapse text-left">
              <thead>
                <tr
                  className="border-b text-[12px] font-medium"
                  style={{
                    background: "var(--surface-2)",
                    borderColor: "var(--border)",
                    color: "var(--ink-secondary)",
                  }}
                >
                  <th className="px-4 py-3">Repository</th>
                  <th className="px-4 py-3">Primary Stack</th>
                  <th className="px-4 py-3">Files / Rules</th>
                  <th className="px-4 py-3">Evidence</th>
                  <th className="px-4 py-3 text-right">Last Push</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--border)" }}>
                {snapshot.repositories.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-[13px]" style={{ color: "var(--ink-secondary)" }}>
                      No eligible public repositories found for inspection.
                    </td>
                  </tr>
                ) : (
                  snapshot.repositories.map((repo) => {
                    const insp = snapshot.inspections.find((i) => i.repository_full_name === repo.full_name);
                    const matched = evidence.items.filter((e) => e.repository === repo.full_name).length;
                    const verified = matched > 0 && !insp?.tree_truncated;

                    return (
                      <tr key={repo.id}>
                        <td className="px-4 py-3">
                          <a
                            href={repo.html_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[12px] font-medium hover:underline underline-offset-2"
                            style={{ color: "var(--link)" }}
                          >
                            {repo.full_name}
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </a>
                        </td>
                        <td className="px-4 py-3 text-[14px]" style={{ color: "var(--ink)" }}>
                          {repo.language ?? "General"}
                        </td>
                        <td className="px-4 py-3 font-mono text-[12px] tabular-nums" style={{ color: "var(--ink)" }}>
                          {insp ? `${insp.file_paths.length} files · ${matched} rules` : "Skipped"}
                        </td>
                        <td className="px-4 py-3">
                          {verified ? (
                            <span
                              className="chip"
                              style={{ background: "var(--verified-soft)", color: "var(--verified-ink)" }}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Verified
                            </span>
                          ) : (
                            <span
                              className="chip"
                              style={{ background: "var(--warn-soft)", color: "var(--warn-ink)" }}
                            >
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                              {insp?.tree_truncated ? "Truncated" : "Partial"}
                            </span>
                          )}
                        </td>
                        <td
                          className="px-4 py-3 text-right font-mono text-[12px] tabular-nums"
                          style={{ color: "var(--ink-secondary)" }}
                        >
                          {formatShortDate(repo.pushed_at ?? repo.updated_at)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
