"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  Check,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  GitBranch,
  GraduationCap,
  KeyRound,
  LayoutGrid,
  Loader2,
  MapPin,
  RefreshCw,
  Share2,
} from "lucide-react";
import { useAppContext } from "@/components/ThemeProvider";
import { OverviewTab } from "@/components/report/OverviewTab";
import { ImpactTab } from "@/components/report/ImpactTab";
import { JdFitTab } from "@/components/report/JdFitTab";
import { CvAlignTab } from "@/components/report/CvAlignTab";
import { ReadmeStudioTab } from "@/components/report/ReadmeStudioTab";
import { LearningPlanTab } from "@/components/report/LearningPlanTab";
import {
  analyzeGitHubUser,
  GitHubRateLimitError,
  GitHubUserNotFoundError,
  type AnalysisProgress,
} from "@/lib/github";
import { listRubrics } from "@/lib/rubrics";
import { isSupportedRole, type AnalysisBundle, type SupportedRole, validateUsername } from "@/lib/schemas";
import { saveHistoryFromBundle } from "@/lib/storage";
import { copyToClipboard, downloadTextFile, formatRelativeDate } from "@/lib/utils";

type ReportTabId = "overview" | "impact" | "jd" | "cv" | "readme" | "learning";

const TABS: Array<{ id: ReportTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "impact", label: "Recent Impact", icon: GitBranch },
  { id: "jd", label: "JD Fit", icon: Briefcase },
  { id: "cv", label: "CV Align", icon: FileCheck2 },
  { id: "readme", label: "README Studio", icon: FileText },
  { id: "learning", label: "Learning Plan", icon: GraduationCap },
];

const STAGE_ORDER = ["profile", "repositories", "inspections", "activity", "scoring", "done"] as const;

function ReportContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { githubToken } = useAppContext();

  const rawUser = searchParams.get("u") ?? "";
  const rawRole = searchParams.get("role") ?? "python_backend_developer";
  const rawTab = (searchParams.get("tab") ?? "overview") as ReportTabId;

  const username = rawUser.trim().replace(/^@+/, "").toLowerCase();
  const role: SupportedRole = isSupportedRole(rawRole) ? rawRole : "python_backend_developer";
  const activeTab: ReportTabId = TABS.some((t) => t.id === rawTab) ? rawTab : "overview";

  const [bundle, setBundle] = useState<AnalysisBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRateLimit, setIsRateLimit] = useState(false);
  const [progress, setProgress] = useState<AnalysisProgress>({
    stage: "profile",
    message: "Preparing inspection...",
  });
  const [copiedLink, setCopiedLink] = useState(false);

  const [refreshNonce, setRefreshNonce] = useState(0);

  const rubrics = listRubrics();

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const forceRefresh = refreshNonce > 0;

    async function run() {
      const invalid = validateUsername(username);
      if (invalid) {
        if (!cancelled) {
          setError(invalid);
          setLoading(false);
        }
        return;
      }

      if (!cancelled) {
        setLoading(true);
        setError(null);
        setIsRateLimit(false);
      }

      try {
        const result = await analyzeGitHubUser(username, role, {
          token: githubToken || null,
          forceRefresh,
          signal: controller.signal,
          onProgress: (p) => {
            if (!cancelled) setProgress(p);
          },
        });
        if (cancelled) return;
        setBundle(result);
        saveHistoryFromBundle(result);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof GitHubUserNotFoundError) {
          setError(`GitHub user "@${username}" could not be found. Check the spelling and try again.`);
        } else if (err instanceof GitHubRateLimitError) {
          setIsRateLimit(true);
          setError(
            "GitHub API rate limit reached (60 requests/hour without a token). Click 'API Token' in the header to add a read-only personal access token for 5,000 req/hr, or try again later.",
          );
        } else {
          setError(err instanceof Error ? err.message : "Analysis failed.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void run();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [username, role, githubToken, refreshNonce]);

  const triggerRefresh = useCallback(() => {
    setRefreshNonce((n) => n + 1);
  }, []);

  const setTab = (tab: ReportTabId) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);
    router.replace(`/report?${params.toString()}`, { scroll: false });
  };

  const switchRole = (nextRole: SupportedRole) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("role", nextRole);
    router.push(`/report?${params.toString()}`);
  };

  const handleShare = async () => {
    const ok = await copyToClipboard(window.location.href);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1600);
    }
  };

  const handleExportJson = () => {
    if (!bundle) return;
    downloadTextFile(
      `gitdna-${bundle.github_username}-${bundle.target_role}.json`,
      JSON.stringify(
        {
          github_username: bundle.github_username,
          target_role: bundle.target_role,
          status: bundle.status,
          report: bundle.report,
          evidence: bundle.evidence,
          activity: bundle.snapshot.activity,
        },
        null,
        2,
      ),
      "application/json;charset=utf-8",
    );
  };

  if (!username) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-xl font-bold">No GitHub username provided</h1>
        <p className="mt-2 text-xs" style={{ color: "var(--ink-secondary)" }}>
          Return to the analyzer to inspect a public developer profile.
        </p>
        <Link href="/" className="btn-primary mt-6 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to analyzer
        </Link>
      </div>
    );
  }

  if (loading) {
    const activeIdx = STAGE_ORDER.indexOf(progress.stage);
    const pct = Math.max(12, Math.round(((activeIdx + 1) / STAGE_ORDER.length) * 100));
    return (
      <div className="mx-auto max-w-xl px-4 py-20 animate-fade-up">
        <div className="surface-card p-7 text-center">
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border"
            style={{
              borderColor: "var(--accent-border)",
              background: "var(--accent-soft)",
              color: "var(--accent)",
            }}
          >
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
          <h1 className="mt-4 text-lg font-bold tracking-tight">
            Analyzing <span className="font-mono">@{username}</span>
          </h1>
          <p className="mt-1.5 text-xs" style={{ color: "var(--ink-secondary)" }}>
            {progress.message}
          </p>

          <div className="mt-6 h-1.5 w-full overflow-hidden rounded-full" style={{ background: "var(--surface-3)" }}>
            <div
              className="h-full rounded-full"
              style={{
                width: `${pct}%`,
                background: "var(--accent)",
                transition: "width 260ms cubic-bezier(0.23, 1, 0.32, 1)",
              }}
            />
          </div>

          <div className="mt-5 flex flex-wrap justify-center gap-2 font-mono text-[11px]">
            {STAGE_ORDER.slice(0, -1).map((st, idx) => {
              const done = idx < activeIdx;
              const current = idx === activeIdx;
              return (
                <span
                  key={st}
                  className="chip"
                  style={{
                    background: done
                      ? "var(--verified-soft)"
                      : current
                        ? "var(--accent-soft)"
                        : "var(--surface-2)",
                    color: done
                      ? "var(--verified)"
                      : current
                        ? "var(--accent)"
                        : "var(--ink-muted)",
                  }}
                >
                  {done ? "✓" : current ? "•" : "·"} {st}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (error || !bundle) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 animate-fade-up">
        <div className="surface-card p-7 text-center">
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border"
            style={{
              borderColor: isRateLimit ? "var(--warn-border)" : "var(--danger)",
              background: isRateLimit ? "var(--warn-soft)" : "var(--danger-soft)",
              color: isRateLimit ? "var(--warn)" : "var(--danger)",
            }}
          >
            {isRateLimit ? <KeyRound className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
          </div>
          <h1 className="mt-4 text-lg font-bold">
            {isRateLimit ? "GitHub API rate limit reached" : "Unable to generate report"}
          </h1>
          <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            {error}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <Link href="/" className="btn-secondary rounded-lg px-4 py-2 text-xs font-medium">
              Back to analyzer
            </Link>
            <button
              type="button"
              onClick={triggerRefresh}
              className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Retry analysis
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { profile, data_origin, rate_limit_remaining, fetched_at } = bundle.snapshot;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      {/* Top breadcrumb + actions */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium transition-colors hover:underline underline-offset-4"
          style={{ color: "var(--ink-secondary)" }}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          New analysis
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={triggerRefresh}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer"
            title="Re-fetch live data from GitHub"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5" style={{ color: "var(--verified)" }} /> : <Share2 className="h-3.5 w-3.5" />}
            {copiedLink ? "Copied link" : "Share"}
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            JSON
          </button>
        </div>
      </div>

      {/* Profile Header */}
      <div className="surface-card mb-6 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div className="flex items-start gap-4">
            {profile.avatar_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatar_url}
                alt={profile.login}
                className="h-14 w-14 shrink-0 rounded-2xl border sm:h-16 sm:w-16"
                style={{ borderColor: "var(--border-strong)" }}
              />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                  {profile.name ?? profile.login}
                </h1>
                <a
                  href={profile.html_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-xs hover:underline"
                  style={{ color: "var(--accent)" }}
                >
                  @{profile.login}
                  <ExternalLink className="h-3 w-3" />
                </a>
                <span
                  className="chip font-mono text-[11px] uppercase tracking-wider"
                  style={{
                    background:
                      data_origin === "live"
                        ? "var(--verified-soft)"
                        : data_origin === "cached"
                          ? "var(--accent-soft)"
                          : "var(--warn-soft)",
                    color:
                      data_origin === "live"
                        ? "var(--verified)"
                        : data_origin === "cached"
                          ? "var(--accent)"
                          : "var(--warn)",
                  }}
                >
                  {data_origin}
                </span>
              </div>
              {profile.bio && (
                <p className="mt-1 max-w-2xl text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                  {profile.bio}
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]" style={{ color: "var(--ink-muted)" }}>
                {profile.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {profile.location}
                  </span>
                )}
                <span>{profile.public_repos} public repos</span>
                <span>analyzed {formatRelativeDate(fetched_at)}</span>
                {rate_limit_remaining !== null && (
                  <span className="font-mono text-[11px]">API quota: {rate_limit_remaining} left</span>
                )}
              </div>
            </div>
          </div>

          {/* Role switcher */}
          <div className="shrink-0">
            <label
              htmlFor="role-switcher"
              className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider"
              style={{ color: "var(--ink-muted)" }}
            >
              Active role rubric
            </label>
            <select
              id="role-switcher"
              value={role}
              onChange={(e) => switchRole(e.target.value as SupportedRole)}
              className="h-9 w-full rounded-lg border px-3 text-xs font-medium outline-none focus:ring-2 md:w-52"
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
        </div>

        {/* Workspace Tab Bar */}
        <div
          className="mt-6 flex gap-1 overflow-x-auto border-t pt-3"
          style={{ borderColor: "var(--border)" }}
          role="tablist"
          aria-label="Report sections"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(id)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer"
                style={{
                  background: active ? "var(--ink)" : "transparent",
                  color: active ? "var(--bg)" : "var(--ink-secondary)",
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Content */}
      {activeTab === "overview" && <OverviewTab bundle={bundle} />}
      {activeTab === "impact" && <ImpactTab bundle={bundle} />}
      {activeTab === "jd" && <JdFitTab bundle={bundle} />}
      {activeTab === "cv" && <CvAlignTab bundle={bundle} />}
      {activeTab === "readme" && <ReadmeStudioTab bundle={bundle} />}
      {activeTab === "learning" && <LearningPlanTab bundle={bundle} />}
    </div>
  );
}

export default function ReportPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-20 text-center text-xs" style={{ color: "var(--ink-muted)" }}>
          Loading report workspace...
        </div>
      }
    >
      <ReportContent />
    </Suspense>
  );
}
