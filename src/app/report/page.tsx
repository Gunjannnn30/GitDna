"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Download,
  ExternalLink,
  KeyRound,
  Link2,
  Loader2,
  MapPin,
  RefreshCw,
} from "lucide-react";
import { useAppContext } from "@/components/ThemeProvider";
import { StatusNotice } from "@/components/ui/primitives";
import { OverviewTab } from "@/components/report/OverviewTab";
import { AnalyticsHeaderStrip } from "@/components/report/AnalyticsHeaderStrip";
import { ImpactTab } from "@/components/report/ImpactTab";
import { JdFitTab } from "@/components/report/JdFitTab";
import { CvAlignTab } from "@/components/report/CvAlignTab";
import { ReadmeStudioTab } from "@/components/report/ReadmeStudioTab";
import { LearningPlanTab } from "@/components/report/LearningPlanTab";
import {
  analyzeGitHubUser,
  GitHubAuthError,
  GitHubNetworkError,
  GitHubPermissionError,
  GitHubRateLimitError,
  GitHubUserNotFoundError,
  type AnalysisProgress,
} from "@/lib/github";
import { listRubrics } from "@/lib/rubrics";
import {
  isSupportedRole,
  type AnalysisBundle,
  type CvAlignment,
  type JdAlignment,
  type ReadmeStyle,
  type SupportedRole,
  validateUsername,
} from "@/lib/schemas";
import { saveHistoryFromBundle } from "@/lib/storage";
import { copyToClipboard, downloadTextFile, formatShortDate } from "@/lib/utils";

type ReportTabId = "overview" | "impact" | "jd" | "cv" | "readme" | "learning";

const TABS: Array<{ id: ReportTabId; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "impact", label: "Activity" },
  { id: "jd", label: "Job fit" },
  { id: "cv", label: "CV check" },
  { id: "readme", label: "README editor" },
  { id: "learning", label: "Learning plan" },
];

export interface EphemeralDrafts {
  jdText: string;
  jdCheckedText: string;
  jdResult: JdAlignment | null;
  cvText: string;
  cvFilename: string | null;
  cvResult: CvAlignment | null;
  readmeStyle: ReadmeStyle;
  readmeMarkdown: string | null;
  readmeEdited: boolean;
  readmeRole: SupportedRole | null;
}

const DEFAULT_DRAFTS: EphemeralDrafts = {
  jdText: "",
  jdCheckedText: "",
  jdResult: null,
  cvText: "",
  cvFilename: null,
  cvResult: null,
  readmeStyle: "minimal",
  readmeMarkdown: null,
  readmeEdited: false,
  readmeRole: null,
};

function initialsFor(name: string): string {
  return name.trim().slice(0, 2).toUpperCase() || "?";
}

function ReportContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { githubToken } = useAppContext();

  const rawUser = searchParams.get("u") ?? "";
  const rawRole = searchParams.get("role") ?? "python_backend_developer";
  const rawTab = searchParams.get("tab") ?? "overview";

  const username = rawUser.trim().replace(/^@+/, "").toLowerCase();
  const role: SupportedRole = isSupportedRole(rawRole) ? rawRole : "python_backend_developer";
  const activeTab: ReportTabId = TABS.some((t) => t.id === rawTab)
    ? (rawTab as ReportTabId)
    : "overview";

  const [bundle, setBundle] = useState<AnalysisBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<{ kind: string; title: string; message: string } | null>(null);
  const [progress, setProgress] = useState<AnalysisProgress>({
    stage: "profile",
    message: "Preparing inspection",
  });
  const [feedback, setFeedback] = useState<string>("");
  const [copiedState, setCopiedState] = useState<"idle" | "copied" | "failed">("idle");
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [monthsWindow, setMonthsWindow] = useState<6 | 12>(12);

  // Ephemeral in-memory drafts — keyed by username, NEVER persisted to storage/URL.
  const [draftsMap, setDraftsMap] = useState<Record<string, EphemeralDrafts>>({});
  const activeDrafts = draftsMap[username] ?? DEFAULT_DRAFTS;
  const updateDrafts = useCallback(
    (patch: Partial<EphemeralDrafts> | ((prev: EphemeralDrafts) => EphemeralDrafts)) => {
      setDraftsMap((prevMap) => {
        const current = prevMap[username] ?? DEFAULT_DRAFTS;
        const next = typeof patch === "function" ? patch(current) : { ...current, ...patch };
        return { ...prevMap, [username]: next };
      });
    },
    [username],
  );

  // One-shot refresh flag — never leaks into subsequent role switches!
  const pendingForceRefreshRef = useRef(false);
  const requestIdRef = useRef(0);
  const [refreshTick, setRefreshTick] = useState(0);

  const rubrics = listRubrics();

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const requestId = ++requestIdRef.current;
    const forceRefresh = pendingForceRefreshRef.current;
    pendingForceRefreshRef.current = false;

    async function run() {
      const invalid = validateUsername(username);
      if (invalid) {
        if (!cancelled && requestId === requestIdRef.current) {
          setError({
            kind: "invalid",
            title: "Invalid GitHub username",
            message: `${invalid} Return to Analyze and enter a handle like octocat.`,
          });
          setLoading(false);
          setIsRefreshing(false);
        }
        return;
      }

      if (!cancelled && requestId === requestIdRef.current) {
        setError(null);
        setAvatarFailed(false);
        if (forceRefresh) {
          setIsRefreshing(true);
        } else {
          setLoading(true);
        }
        setProgress({ stage: "profile", message: `Checking public profile for @${username}` });
      }

      try {
        const result = await analyzeGitHubUser(username, role, {
          token: githubToken || null,
          forceRefresh,
          signal: controller.signal,
          onProgress: (p) => {
            if (!cancelled && requestId === requestIdRef.current) setProgress(p);
          },
        });
        if (cancelled || requestId !== requestIdRef.current) return;
        setBundle(result);
        saveHistoryFromBundle(result);
        if (forceRefresh) {
          setFeedback(
            result.snapshot.data_origin === "snapshot"
              ? "Live refresh unavailable. Still showing the saved example snapshot."
              : result.status === "partial"
                ? "Refreshed with partial data from GitHub."
                : "Refreshed live data from GitHub.",
          );
        }
      } catch (err) {
        if (cancelled || requestId !== requestIdRef.current) return;
        if (err instanceof DOMException && err.name === "AbortError") return;

        if (err instanceof GitHubUserNotFoundError) {
          setError({
            kind: "not_found",
            title: "Profile not found",
            message: `GitHub user "@${username}" could not be found. Check the spelling and try again.`,
          });
        } else if (err instanceof GitHubAuthError) {
          setError({
            kind: "auth",
            title: "GitHub rejected your token",
            message: err.message,
          });
        } else if (err instanceof GitHubPermissionError) {
          setError({
            kind: "permission",
            title: "Access denied",
            message: err.message,
          });
        } else if (err instanceof GitHubNetworkError) {
          setError({
            kind: "network",
            title: "You appear to be offline",
            message: err.message,
          });
        } else if (err instanceof GitHubRateLimitError) {
          setError({
            kind: "rate_limit",
            title: err.isSecondary
              ? "GitHub temporarily throttled requests"
              : "GitHub’s request limit was reached",
            message:
              "GitHub allows 60 unauthenticated requests per hour. Wait for the limit to reset, or add an optional read-only GitHub token using the button in the header.",
          });
        } else {
          setError({
            kind: "unknown",
            title: "Could not load report",
            message: err instanceof Error ? err.message : "An unexpected error occurred.",
          });
        }
      } finally {
        if (!cancelled && requestId === requestIdRef.current) {
          setLoading(false);
          setIsRefreshing(false);
        }
      }
    }

    void run();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [username, role, githubToken, refreshTick]);

  const handleRefresh = useCallback(() => {
    pendingForceRefreshRef.current = true;
    setRefreshTick((t) => t + 1);
  }, []);

  const setTab = (tab: ReportTabId) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("u", username);
    params.set("role", role);
    params.set("tab", tab);
    router.replace(`/report?${params.toString()}`, { scroll: false });
  };

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx = -1;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % TABS.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = TABS.length - 1;
    if (nextIdx !== -1) {
      e.preventDefault();
      const nextTab = TABS[nextIdx].id;
      setTab(nextTab);
      document.getElementById(`report-tab-${nextTab}`)?.focus();
    }
  };

  const switchRole = (nextRole: SupportedRole) => {
    if (nextRole === role) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set("u", username);
    params.set("role", nextRole);
    params.set("tab", activeTab);
    // Use push so browser back/forward switches roles naturally, preserve scroll position.
    router.push(`/report?${params.toString()}`, { scroll: false });
  };

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}/report?u=${encodeURIComponent(username)}&role=${encodeURIComponent(role)}&tab=${encodeURIComponent(activeTab)}`;
    const ok = await copyToClipboard(shareUrl);
    if (ok) {
      setCopiedState("copied");
      setFeedback("Link copied. Shared links include username, role, and tab only — never CV or job text.");
    } else {
      setCopiedState("failed");
      setFeedback("Could not copy link automatically. Copy it from your browser address bar.");
    }
    window.setTimeout(() => setCopiedState("idle"), 2000);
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
          data_origin: bundle.snapshot.data_origin,
          fetched_at: bundle.snapshot.fetched_at,
          warning: bundle.report.warning,
          report: bundle.report,
          evidence: bundle.evidence,
          activity: bundle.snapshot.activity,
        },
        null,
        2,
      ),
      "application/json;charset=utf-8",
    );
    setFeedback("Downloaded JSON report.");
  };

  if (!username) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-[24px] font-semibold">No GitHub username provided</h1>
        <p className="mt-2 text-[14px]" style={{ color: "var(--ink-secondary)" }}>
          Go back to Analyze and enter a public GitHub username or profile URL.
        </p>
        <Link href="/" className="btn-primary mt-6 px-5 text-[14px]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          New analysis
        </Link>
      </div>
    );
  }

  const originLabel =
    bundle?.snapshot.data_origin === "live"
      ? "Live data"
      : bundle?.snapshot.data_origin === "cached"
        ? "Cached data"
        : "Example snapshot";

  const originTone =
    bundle?.snapshot.data_origin === "live"
      ? { bg: "var(--verified-soft)", color: "var(--verified)", border: "var(--verified-border)" }
      : bundle?.snapshot.data_origin === "cached"
        ? { bg: "var(--accent-soft)", color: "var(--accent)", border: "var(--accent-border)" }
        : { bg: "var(--warn-soft)", color: "var(--warn)", border: "var(--warn-border)" };

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {/* Breadcrumb & actions */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px]">
          <Link
            href="/"
            className="font-medium hover:underline underline-offset-4"
            style={{ color: "var(--ink-secondary)" }}
          >
            Analyze
          </Link>
          <span style={{ color: "var(--ink-muted)" }} aria-hidden="true">
            /
          </span>
          <span aria-current="page" style={{ color: "var(--ink)" }}>
            Profile report
          </span>
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/" className="btn-ghost px-3 text-[13px]">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            New analysis
          </Link>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading || isRefreshing}
            className="btn-secondary px-3 text-[13px] cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            {isRefreshing ? "Refreshing…" : "Refresh from GitHub"}
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={!bundle || loading}
            className="btn-secondary px-3 text-[13px] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download JSON
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            disabled={!bundle || loading}
            className="btn-primary min-h-[40px] px-3.5 text-[13px] cursor-pointer"
          >
            {copiedState === "copied" ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                Link copied
              </>
            ) : (
              <>
                <Link2 className="h-4 w-4" aria-hidden="true" />
                Copy report link
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live region for copy/refresh/download feedback */}
      <p className="sr-only" role="status" aria-live="polite">
        {feedback}
      </p>

      {loading && !bundle ? (
        <div className="surface-card p-6 sm:p-8" role="status" aria-live="polite">
          <div className="flex items-start gap-3">
            <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin" style={{ color: "var(--accent)" }} aria-hidden="true" />
            <div>
              <h1 className="text-[20px] font-semibold tracking-tight">
                Checking <span className="font-mono">@{username}</span>
              </h1>
              <p className="mt-1 text-[14px]" style={{ color: "var(--ink-secondary)" }}>
                {progress.message}
              </p>
              <p className="mt-3 text-[12px]" style={{ color: "var(--ink-muted)" }}>
                GitDNA reads public repository trees and manifests directly from GitHub.
              </p>
              <Link
                href="/"
                className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium underline underline-offset-4"
                style={{ color: "var(--accent)" }}
              >
                Cancel and return to Analyze
              </Link>
            </div>
          </div>
        </div>
      ) : error && !bundle ? (
        <StatusNotice
          tone={error.kind === "rate_limit" ? "warning" : "error"}
          role="alert"
          title={error.title}
          actions={
            <>
              <button
                type="button"
                onClick={handleRefresh}
                className="btn-primary min-h-[38px] px-4 text-[13px] cursor-pointer"
              >
                Retry
              </button>
              <Link href="/" className="btn-secondary min-h-[38px] px-4 text-[13px]">
                Back to Analyze
              </Link>
            </>
          }
        >
          <p>{error.message}</p>
        </StatusNotice>
      ) : bundle ? (
        <>
          {/* Profile Header — Stitch Evidence Analytics layout */}
          <section className="mb-6 flex flex-col justify-between gap-4 border-b pb-5 md:flex-row md:items-end" style={{ borderColor: "var(--border)" }}>
            <div className="flex min-w-0 items-start gap-3.5">
              {bundle.snapshot.profile.avatar_url && !avatarFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={bundle.snapshot.profile.avatar_url}
                  alt={`${bundle.snapshot.profile.login} avatar`}
                  onError={() => setAvatarFailed(true)}
                  className="mt-0.5 h-12 w-12 shrink-0 rounded-full border object-cover"
                  style={{ borderColor: "var(--border)" }}
                />
              ) : (
                <div
                  className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border font-mono text-[14px] font-medium"
                  style={{
                    borderColor: "var(--border)",
                    background: "var(--surface-2)",
                    color: "var(--ink-secondary)",
                  }}
                  aria-hidden="true"
                >
                  {initialsFor(bundle.snapshot.profile.name ?? bundle.snapshot.profile.login)}
                </div>
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-headline text-[28px] font-semibold leading-tight tracking-[-0.5px] sm:text-[32px]">
                    Evidence Analytics
                  </h1>
                  <a
                    href={bundle.snapshot.profile.html_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-[4px] px-2 py-0.5 font-mono text-[13px] font-medium hover:underline underline-offset-2"
                    style={{ background: "var(--link-soft)", color: "var(--link)" }}
                  >
                    @{bundle.snapshot.profile.login}
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  <span
                    className="chip border"
                    style={{
                      background: originTone.bg,
                      color: originTone.color,
                      borderColor: originTone.border,
                    }}
                  >
                    {originLabel}
                  </span>
                </div>

                <p className="mt-1 max-w-2xl text-[14px] leading-snug" style={{ color: "var(--ink-secondary)" }}>
                  Public repository evidence, commit cadence, and requirement verification for{" "}
                  <strong style={{ color: "var(--ink)" }}>{bundle.snapshot.profile.name ?? bundle.snapshot.profile.login}</strong>.{" "}
                  {bundle.snapshot.profile.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {bundle.snapshot.profile.location}.
                    </span>
                  )}{" "}
                  <span style={{ color: "var(--ink-muted)" }}>
                    Data from {formatShortDate(bundle.snapshot.fetched_at)}.
                  </span>
                </p>
              </div>
            </div>

            {/* Right controls: time-range well + Target role selector */}
            <div className="flex flex-wrap items-end gap-2.5 shrink-0">
              <div
                role="group"
                aria-label="Chart time range"
                className="flex h-[38px] items-center gap-1 rounded-[8px] border p-1"
                style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}
              >
                {([12, 6] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={monthsWindow === m}
                    onClick={() => setMonthsWindow(m)}
                    className="h-full rounded-[4px] px-2.5 text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer"
                    style={{
                      background: monthsWindow === m ? "var(--surface)" : "transparent",
                      color: monthsWindow === m ? "var(--ink)" : "var(--ink-secondary)",
                      border: monthsWindow === m ? "1px solid var(--border)" : "1px solid transparent",
                    }}
                  >
                    Last {m} months
                  </button>
                ))}
              </div>

              <div>
                <label
                  htmlFor="report-role-select"
                  className="sr-only"
                >
                  Target role
                </label>
                <select
                  id="report-role-select"
                  value={role}
                  onChange={(e) => switchRole(e.target.value as SupportedRole)}
                  className="h-[38px] rounded-[8px] border px-3 text-[13px] font-medium"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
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
          </section>

          {/* Stitch horizontal tab strip */}
          <div
            role="tablist"
            aria-label="Report sections"
            className="mb-5 flex gap-1 overflow-x-auto border-b"
            style={{ borderColor: "var(--border)" }}
          >
            {TABS.map(({ id, label }, idx) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  id={`report-tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`report-panel-${id}`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setTab(id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className="inline-flex min-h-[42px] shrink-0 items-center border-b-2 px-3.5 text-[14px] font-medium whitespace-nowrap transition-colors cursor-pointer"
                  style={{
                    borderColor: active ? "var(--accent)" : "transparent",
                    color: active ? "var(--accent)" : "var(--ink-secondary)",
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Refresh error notice (keeps existing report visible!) */}
          {error && (
            <StatusNotice
              tone="error"
              role="alert"
              title={`Refresh failed: ${error.title}`}
              className="mb-5"
              actions={
                <button
                  type="button"
                  onClick={handleRefresh}
                  className="btn-secondary min-h-[34px] px-3 text-[12px] cursor-pointer"
                >
                  Try again
                </button>
              }
            >
              <p>{error.message} Showing the previously loaded report below.</p>
            </StatusNotice>
          )}

          {/* Single compact notice for bundled snapshot or partial live data */}
          {(bundle.snapshot.data_origin === "snapshot" || bundle.status === "partial") && (
            <StatusNotice
              tone="warning"
              title={
                bundle.snapshot.data_origin === "snapshot"
                  ? "Showing a saved snapshot"
                  : "Some data could not be checked"
              }
              className="mb-5"
              actions={
                <>
                  <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={isRefreshing}
                    className="btn-secondary min-h-[34px] px-3 text-[12px] cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Try live refresh
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const tokenBtn = document.querySelector<HTMLButtonElement>(
                        'button[aria-controls="github-token-dialog"]',
                      );
                      tokenBtn?.click();
                    }}
                    className="btn-ghost min-h-[34px] px-3 text-[12px] cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    Set up GitHub token
                  </button>
                </>
              }
            >
              <p>
                {bundle.report.warning ??
                  "Some repositories could not be inspected. Missing items mean unverified in the available data, not that the developer lacks the skill."}
              </p>
            </StatusNotice>
          )}

          {/* Subtle role-loading bar when switching roles with existing bundle */}
          {loading && (
            <div
              role="status"
              aria-live="polite"
              className="surface-inset mb-4 flex items-center gap-2.5 px-4 py-2.5 text-[13px]"
              style={{ color: "var(--ink-secondary)" }}
            >
              <AlertTriangle className="hidden" aria-hidden="true" />
              <Loader2 className="h-4 w-4 animate-spin" style={{ color: "var(--accent)" }} aria-hidden="true" />
              <span>Updating for {rubrics.find((r) => r.role === role)?.shortLabel} — {progress.message}</span>
            </div>
          )}

          {/* Active tab panel */}
          <div
            id={`report-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`report-tab-${activeTab}`}
            tabIndex={0}
            className="focus:outline-none"
          >
            {activeTab === "overview" && (
              <div className="space-y-8">
                <AnalyticsHeaderStrip bundle={bundle} monthsWindow={monthsWindow} />
                <OverviewTab bundle={bundle} onViewTab={(t) => setTab(t)} />
              </div>
            )}
            {activeTab === "impact" && <ImpactTab bundle={bundle} />}
            {activeTab === "jd" && (
              <JdFitTab bundle={bundle} drafts={activeDrafts} updateDrafts={updateDrafts} />
            )}
            {activeTab === "cv" && (
              <CvAlignTab bundle={bundle} drafts={activeDrafts} updateDrafts={updateDrafts} />
            )}
            {activeTab === "readme" && (
              <ReadmeStudioTab bundle={bundle} drafts={activeDrafts} updateDrafts={updateDrafts} />
            )}
            {activeTab === "learning" && (
              <LearningPlanTab bundle={bundle} onOpenOverview={() => setTab("overview")} />
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

export default function ReportPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1200px] px-4 py-16 text-center text-[14px]" style={{ color: "var(--ink-muted)" }}>
          Loading report…
        </div>
      }
    >
      <ReportContent />
    </Suspense>
  );
}
