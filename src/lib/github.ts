import { extractActivityInsights, type CommitEntry, type GitHubEventRaw } from "./activity";
import { analyzeEvidence, extractDependencies } from "./evidence";
import { generateReport } from "./reports";
import { getVerifiedSnapshot } from "./sample-snapshots";
import type {
  AnalysisBundle,
  GitHubProfile,
  GitHubRepository,
  GitHubSnapshot,
  RepositoryInspection,
  SupportedRole,
} from "./schemas";

const GITHUB_API_ORIGIN = "https://api.github.com";
const MAX_REPOSITORIES = 10;
const MAX_COMMIT_REPOSITORIES = 5;
const MAX_COMMITS_PER_REPO = 25;
const MAX_TREE_ENTRIES = 5000;
const MAX_MANIFESTS_PER_REPO = 2;
const MAX_MANIFEST_BYTES = 100_000;
export const CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes local cache
export const SNAPSHOT_CACHE_VERSION = "v3";

const MANIFEST_NAMES = new Set([
  "package.json",
  "pipfile",
  "pyproject.toml",
  "requirements-dev.txt",
  "requirements.txt",
]);

export type AnalysisStage =
  | "profile"
  | "repositories"
  | "inspections"
  | "activity"
  | "scoring"
  | "done";

export interface AnalysisProgress {
  stage: AnalysisStage;
  message: string;
  current?: number;
  total?: number;
}

export class GitHubUserNotFoundError extends Error {
  constructor(username: string) {
    super(`GitHub user "${username}" was not found.`);
    this.name = "GitHubUserNotFoundError";
  }
}

export class GitHubAuthError extends Error {
  constructor(message = "GitHub rejected the saved token (HTTP 401). Remove or update it and try again.") {
    super(message);
    this.name = "GitHubAuthError";
  }
}

export class GitHubPermissionError extends Error {
  constructor(message = "GitHub denied access to this public resource (HTTP 403).") {
    super(message);
    this.name = "GitHubPermissionError";
  }
}

export class GitHubNetworkError extends Error {
  constructor(message = "Could not reach GitHub. Check your internet connection and try again.") {
    super(message);
    this.name = "GitHubNetworkError";
  }
}

export class GitHubRateLimitError extends Error {
  resetAt: number | null;
  retryAfterSeconds: number | null;
  isSecondary: boolean;

  constructor(
    resetAt: number | null,
    options: { retryAfterSeconds?: number | null; isSecondary?: boolean } = {},
  ) {
    const isSecondary = Boolean(options.isSecondary);
    super(
      isSecondary
        ? "GitHub temporarily throttled requests (secondary rate limit)."
        : "GitHub API request limit reached.",
    );
    this.name = "GitHubRateLimitError";
    this.resetAt = resetAt;
    this.retryAfterSeconds = options.retryAfterSeconds ?? null;
    this.isSecondary = isSecondary;
  }
}

export interface CachedSnapshotEnvelope {
  version: string;
  savedAt: number;
  targetRole: SupportedRole;
  collectionStatus: "completed" | "partial";
  warning: string | null;
  snapshot: GitHubSnapshot;
}

interface RawResponse<T> {
  data: T;
  rateLimitRemaining: number | null;
  rateLimitReset: number | null;
}

function parseIntHeader(res: Response, name: string): number | null {
  const raw = res.headers.get(name);
  if (!raw) return null;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) ? n : null;
}

/**
 * Only allow requests to https://api.github.com when attaching Authorization.
 * This prevents tokens from ever leaking to arbitrary hosts or redirects.
 */
function resolveSafeGitHubUrl(pathOrUrl: string): { url: string; isApiOrigin: boolean } {
  const candidate = pathOrUrl.startsWith("http")
    ? pathOrUrl
    : `${GITHUB_API_ORIGIN}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
  const parsed = new URL(candidate);
  const isApiOrigin = parsed.origin === GITHUB_API_ORIGIN;
  if (!isApiOrigin) {
    throw new Error(`Refused request to unexpected host: ${parsed.origin}`);
  }
  return { url: parsed.toString(), isApiOrigin };
}

function buildHeaders(token: string | null | undefined, attachAuth: boolean): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (attachAuth && token && token.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

function parseGitHubErrorText(raw: string): string {
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw) as { message?: unknown };
    return typeof parsed.message === "string" ? parsed.message : raw;
  } catch {
    return raw;
  }
}

async function fetchJson<T>(
  path: string,
  token?: string | null,
  signal?: AbortSignal,
): Promise<RawResponse<T>> {
  const { url, isApiOrigin } = resolveSafeGitHubUrl(path);
  let res: Response;
  try {
    res = await fetch(url, {
      headers: buildHeaders(token, isApiOrigin),
      signal,
      cache: "no-store",
      credentials: "omit",
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new GitHubNetworkError();
  }

  const rateLimitRemaining = parseIntHeader(res, "x-ratelimit-remaining");
  const rateLimitReset = parseIntHeader(res, "x-ratelimit-reset");
  const retryAfter = parseIntHeader(res, "retry-after");

  if (res.status === 404) {
    throw new GitHubUserNotFoundError(path);
  }
  if (res.status === 401) {
    throw new GitHubAuthError();
  }
  if (res.status === 429) {
    throw new GitHubRateLimitError(rateLimitReset, {
      retryAfterSeconds: retryAfter,
      isSecondary: true,
    });
  }
  if (res.status === 403) {
    const rawText = await res.text().catch(() => "");
    const message = parseGitHubErrorText(rawText);
    const lower = message.toLowerCase();

    if (rateLimitRemaining === 0 || lower.includes("api rate limit exceeded")) {
      throw new GitHubRateLimitError(rateLimitReset, {
        retryAfterSeconds: retryAfter,
        isSecondary: false,
      });
    }
    if (lower.includes("secondary rate limit") || lower.includes("abuse detection") || retryAfter !== null) {
      throw new GitHubRateLimitError(rateLimitReset, {
        retryAfterSeconds: retryAfter,
        isSecondary: true,
      });
    }
    throw new GitHubPermissionError(
      message ? `GitHub denied access (HTTP 403): ${message.slice(0, 140)}` : undefined,
    );
  }
  if (!res.ok) {
    const rawText = await res.text().catch(() => "");
    const message = parseGitHubErrorText(rawText);
    throw new Error(`GitHub API ${res.status}: ${message.slice(0, 140) || res.statusText}`);
  }

  const data = (await res.json()) as T;
  return { data, rateLimitRemaining, rateLimitReset };
}

function decodeBase64Utf8(content: string): string {
  const cleaned = content.replace(/\s+/g, "");
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

export function selectRepositories(repos: GitHubRepository[], role: SupportedRole): GitHubRepository[] {
  const eligible = repos.filter((r) => !r.fork && !r.archived && !r.disabled);

  const roleBoost = (r: GitHubRepository): number => {
    const lang = (r.language ?? "").toLowerCase();
    const text = `${r.name} ${r.description ?? ""} ${r.topics.join(" ")}`.toLowerCase();
    if (role === "python_backend_developer") {
      if (lang === "python") return 3;
      if (text.includes("python") || text.includes("fastapi") || text.includes("django") || text.includes("flask")) return 2;
      return 0;
    }
    if (role === "frontend_react_developer" || role === "frontend_developer") {
      if (["typescript", "javascript", "vue", "svelte", "html", "css"].includes(lang)) return 3;
      if (text.includes("react") || text.includes("next") || text.includes("frontend")) return 2;
      return 0;
    }
    if (role === "devops_engineer") {
      if (["hcl", "shell", "dockerfile", "yaml", "go", "python"].includes(lang)) return 2;
      if (["docker", "k8s", "kubernetes", "terraform", "ci", "devops", "infra"].some((k) => text.includes(k))) return 3;
      return 0;
    }
    return 0;
  };

  return [...eligible]
    .sort((a, b) => {
      const boostDiff = roleBoost(b) - roleBoost(a);
      if (boostDiff !== 0) return boostDiff;
      const aTime = Date.parse(a.pushed_at ?? a.updated_at) || 0;
      const bTime = Date.parse(b.pushed_at ?? b.updated_at) || 0;
      return bTime - aTime;
    })
    .slice(0, MAX_REPOSITORIES);
}

export function pickManifestPaths(filePaths: string[], role: SupportedRole): string[] {
  const candidates = filePaths.filter((p) => {
    const parts = p.split("/");
    if (parts.length > 3) return false;
    const base = (parts[parts.length - 1] ?? "").toLowerCase();
    return MANIFEST_NAMES.has(base);
  });

  const score = (p: string): number => {
    const lower = p.toLowerCase();
    const depth = p.split("/").length;
    const isPy = lower.endsWith("pyproject.toml") || lower.includes("requirements") || lower.endsWith("pipfile");
    const isJs = lower.endsWith("package.json");
    const preferPy = role === "python_backend_developer";
    const matchBonus = preferPy ? (isPy ? 10 : isJs ? 2 : 0) : isJs ? 10 : isPy ? 2 : 0;
    return matchBonus - depth * 2;
  };

  return candidates.sort((a, b) => score(b) - score(a)).slice(0, MAX_MANIFESTS_PER_REPO);
}

export function snapshotCacheKey(username: string, role: SupportedRole): string {
  return `gitdna:snapshot:${SNAPSHOT_CACHE_VERSION}:${username.toLowerCase()}:${role}`;
}

function pruneLegacySnapshotCaches(): void {
  if (typeof window === "undefined") return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (
        key &&
        (key.startsWith("gitdna:snapshot:v1:") || key.startsWith("gitdna:snapshot:v2:"))
      ) {
        toRemove.push(key);
      }
    }
    for (const key of toRemove) window.localStorage.removeItem(key);
  } catch {
    // Ignore storage access errors
  }
}

export function readCachedEnvelope(username: string, role: SupportedRole): CachedSnapshotEnvelope | null {
  if (typeof window === "undefined") return null;
  pruneLegacySnapshotCaches();
  try {
    const raw = window.localStorage.getItem(snapshotCacheKey(username, role));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedSnapshotEnvelope>;
    if (
      parsed.version !== SNAPSHOT_CACHE_VERSION ||
      parsed.targetRole !== role ||
      typeof parsed.savedAt !== "number" ||
      !parsed.snapshot
    ) {
      window.localStorage.removeItem(snapshotCacheKey(username, role));
      return null;
    }
    if (Date.now() - parsed.savedAt > CACHE_TTL_MS) {
      window.localStorage.removeItem(snapshotCacheKey(username, role));
      return null;
    }
    const status = parsed.collectionStatus === "partial" ? "partial" : "completed";
    const originalOrigin = parsed.snapshot.data_origin === "snapshot" ? "snapshot" : "live";
    return {
      version: SNAPSHOT_CACHE_VERSION,
      savedAt: parsed.savedAt,
      targetRole: role,
      collectionStatus: status,
      warning: typeof parsed.warning === "string" ? parsed.warning : null,
      snapshot: {
        ...parsed.snapshot,
        data_origin: "cached",
        cached_from_origin: originalOrigin,
        collection_status: status,
        warning: typeof parsed.warning === "string" ? parsed.warning : null,
      },
    };
  } catch {
    return null;
  }
}

export function writeCachedEnvelope(
  username: string,
  role: SupportedRole,
  snapshot: GitHubSnapshot,
  collectionStatus: "completed" | "partial",
  warning: string | null,
): void {
  if (typeof window === "undefined") return;
  // Never cache bundled fallback snapshots as live cached data
  if (snapshot.data_origin === "snapshot") return;
  try {
    const envelope: CachedSnapshotEnvelope = {
      version: SNAPSHOT_CACHE_VERSION,
      savedAt: Date.now(),
      targetRole: role,
      collectionStatus,
      warning,
      snapshot: {
        ...snapshot,
        collection_status: collectionStatus,
        warning,
      },
    };
    window.localStorage.setItem(snapshotCacheKey(username, role), JSON.stringify(envelope));
  } catch {
    // Ignore quota errors
  }
}

export function formatResetTime(resetAt: number | null, retryAfterSeconds?: number | null): string | null {
  if (typeof retryAfterSeconds === "number" && retryAfterSeconds > 0) {
    if (retryAfterSeconds < 90) return `about ${retryAfterSeconds} seconds`;
    return `about ${Math.ceil(retryAfterSeconds / 60)} minutes`;
  }
  if (typeof resetAt === "number" && resetAt > 0) {
    const diffSec = Math.max(0, Math.ceil(resetAt - Date.now() / 1000));
    if (diffSec === 0) return "now";
    if (diffSec < 90) return `about ${diffSec} seconds`;
    return `about ${Math.ceil(diffSec / 60)} minutes`;
  }
  return null;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, idx: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  const runWorker = async () => {
    while (nextIndex < items.length) {
      const idx = nextIndex++;
      results[idx] = await worker(items[idx], idx);
    }
  };

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => runWorker()));
  return results;
}

export interface AnalyzeOptions {
  token?: string | null;
  forceRefresh?: boolean;
  onProgress?: (progress: AnalysisProgress) => void;
  signal?: AbortSignal;
}

export function buildBundleFromSnapshot(
  snapshot: GitHubSnapshot,
  targetRole: SupportedRole,
  collectionStatus: "completed" | "partial",
  warning: string | null = null,
): AnalysisBundle {
  const normalizedSnapshot: GitHubSnapshot = {
    ...snapshot,
    collection_status: collectionStatus,
    warning,
  };
  const evidence = analyzeEvidence(normalizedSnapshot, targetRole);
  const report = generateReport(evidence, collectionStatus, warning);
  return {
    id: `${normalizedSnapshot.profile.login.toLowerCase()}-${targetRole}`,
    github_username: normalizedSnapshot.profile.login.toLowerCase(),
    target_role: targetRole,
    status: collectionStatus,
    created_at: normalizedSnapshot.fetched_at,
    snapshot: normalizedSnapshot,
    evidence,
    report,
  };
}

export async function analyzeGitHubUser(
  rawUsername: string,
  targetRole: SupportedRole,
  options: AnalyzeOptions = {},
): Promise<AnalysisBundle> {
  const username = rawUsername.trim().replace(/^@+/, "").toLowerCase();
  const { token, forceRefresh, onProgress, signal } = options;

  if (!forceRefresh) {
    const cached = readCachedEnvelope(username, targetRole);
    if (cached) {
      onProgress?.({ stage: "done", message: "Loaded saved data from this browser." });
      return buildBundleFromSnapshot(
        cached.snapshot,
        targetRole,
        cached.collectionStatus,
        cached.warning,
      );
    }
  }

  let rateRemaining: number | null = null;
  let rateReset: number | null = null;
  const warnings: string[] = [];
  let profile: GitHubProfile | null = null;
  let selectedRepos: GitHubRepository[] = [];
  let inspections: RepositoryInspection[] = [];
  let orgs: string[] = [];

  try {
    onProgress?.({ stage: "profile", message: `Checking public profile for @${username}` });
    const profileRes = await fetchJson<Record<string, unknown>>(
      `/users/${encodeURIComponent(username)}`,
      token,
      signal,
    );
    rateRemaining = profileRes.rateLimitRemaining;
    rateReset = profileRes.rateLimitReset;

    const p = profileRes.data;
    profile = {
      login: String(p.login ?? username),
      id: Number(p.id ?? 0),
      avatar_url: String(p.avatar_url ?? ""),
      html_url: String(p.html_url ?? `https://github.com/${username}`),
      name: typeof p.name === "string" ? p.name : null,
      company: typeof p.company === "string" ? p.company : null,
      blog: typeof p.blog === "string" && p.blog.trim() ? p.blog : null,
      location: typeof p.location === "string" ? p.location : null,
      bio: typeof p.bio === "string" ? p.bio : null,
      public_repos: Number(p.public_repos ?? 0),
      followers: Number(p.followers ?? 0),
      following: Number(p.following ?? 0),
      created_at: String(p.created_at ?? new Date().toISOString()),
      updated_at: String(p.updated_at ?? new Date().toISOString()),
    };

    onProgress?.({ stage: "repositories", message: "Listing public repositories" });
    const reposRes = await fetchJson<Array<Record<string, unknown>>>(
      `/users/${encodeURIComponent(username)}/repos?per_page=100&sort=pushed&type=owner`,
      token,
      signal,
    );
    rateRemaining = reposRes.rateLimitRemaining ?? rateRemaining;
    rateReset = reposRes.rateLimitReset ?? rateReset;

    // Explicitly exclude private repositories even if the user provided a token with private scope.
    const allPublicRepos: GitHubRepository[] = reposRes.data
      .filter((r) => r.private !== true)
      .map((r) => ({
        id: Number(r.id ?? 0),
        name: String(r.name ?? ""),
        full_name: String(r.full_name ?? `${username}/${String(r.name ?? "")}`),
        html_url: String(r.html_url ?? ""),
        description: typeof r.description === "string" ? r.description : null,
        fork: Boolean(r.fork),
        archived: Boolean(r.archived),
        disabled: Boolean(r.disabled),
        language: typeof r.language === "string" ? r.language : null,
        license_name:
          r.license &&
          typeof r.license === "object" &&
          typeof (r.license as Record<string, unknown>).spdx_id === "string"
            ? String((r.license as Record<string, unknown>).spdx_id)
            : null,
        topics: Array.isArray(r.topics)
          ? r.topics.filter((t): t is string => typeof t === "string")
          : [],
        languages: {},
        size: Number(r.size ?? 0),
        stargazers_count: Number(r.stargazers_count ?? 0),
        forks_count: Number(r.forks_count ?? 0),
        open_issues_count: Number(r.open_issues_count ?? 0),
        default_branch: String(r.default_branch ?? "main"),
        created_at: String(r.created_at ?? ""),
        updated_at: String(r.updated_at ?? ""),
        pushed_at: typeof r.pushed_at === "string" ? r.pushed_at : null,
      }));

    selectedRepos = selectRepositories(allPublicRepos, targetRole);

    try {
      const orgsRes = await fetchJson<Array<{ login?: string }>>(
        `/users/${encodeURIComponent(username)}/orgs?per_page=12`,
        token,
        signal,
      );
      rateRemaining = orgsRes.rateLimitRemaining ?? rateRemaining;
      orgs = orgsRes.data.map((o) => o.login ?? "").filter(Boolean);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") throw err;
      // Optional context; non-fatal
    }

    let completedCount = 0;
    let rateLimitHit: GitHubRateLimitError | null = null;
    onProgress?.({
      stage: "inspections",
      message:
        selectedRepos.length === 0
          ? "No eligible public repositories to inspect"
          : `Inspecting public repositories (${selectedRepos.length})`,
      current: 0,
      total: selectedRepos.length,
    });

    const inspectionsRaw = await mapWithConcurrency(
      selectedRepos,
      4,
      async (repo): Promise<RepositoryInspection | null> => {
        if (rateLimitHit) return null;
        try {
          const treeRes = await fetchJson<{
            truncated?: boolean;
            tree?: Array<{ path?: string; type?: string }>;
          }>(
            `/repos/${repo.full_name}/git/trees/${encodeURIComponent(repo.default_branch)}?recursive=1`,
            token,
            signal,
          );
          rateRemaining = treeRes.rateLimitRemaining ?? rateRemaining;
          rateReset = treeRes.rateLimitReset ?? rateReset;

          const filePaths = (treeRes.data.tree ?? [])
            .filter((entry) => entry.type === "blob" && typeof entry.path === "string")
            .map((entry) => entry.path as string)
            .slice(0, MAX_TREE_ENTRIES);

          const manifestCandidates = pickManifestPaths(filePaths, targetRole);
          const manifestPaths: string[] = [];
          const dependencies = new Set<string>();

          await Promise.all(
            manifestCandidates.map(async (manifestPath) => {
              if (rateLimitHit) return;
              try {
                const encodedPath = manifestPath
                  .split("/")
                  .map((s) => encodeURIComponent(s))
                  .join("/");
                const fileRes = await fetchJson<{
                  content?: string;
                  encoding?: string;
                  size?: number;
                }>(
                  `/repos/${repo.full_name}/contents/${encodedPath}?ref=${encodeURIComponent(
                    repo.default_branch,
                  )}`,
                  token,
                  signal,
                );
                rateRemaining = fileRes.rateLimitRemaining ?? rateRemaining;
                if (
                  fileRes.data.encoding === "base64" &&
                  typeof fileRes.data.content === "string" &&
                  (fileRes.data.size ?? 0) <= MAX_MANIFEST_BYTES
                ) {
                  const decoded = decodeBase64Utf8(fileRes.data.content);
                  manifestPaths.push(manifestPath);
                  for (const dep of extractDependencies(manifestPath, decoded)) {
                    dependencies.add(dep);
                  }
                }
              } catch (err) {
                if (err instanceof DOMException && err.name === "AbortError") throw err;
                if (err instanceof GitHubRateLimitError) {
                  rateLimitHit = err;
                  return;
                }
                // Skip unreadable manifest gracefully
              }
            }),
          );

          if (!rateLimitHit) {
            try {
              const langRes = await fetchJson<Record<string, number>>(
                `/repos/${repo.full_name}/languages`,
                token,
                signal,
              );
              rateRemaining = langRes.rateLimitRemaining ?? rateRemaining;
              repo.languages = langRes.data;
            } catch (err) {
              if (err instanceof DOMException && err.name === "AbortError") throw err;
              if (err instanceof GitHubRateLimitError) {
                rateLimitHit = err;
              } else if (repo.language) {
                repo.languages = { [repo.language]: Math.max(1, repo.size * 1024) };
              }
            }
          }

          if (treeRes.data.truncated) {
            warnings.push(`File tree for ${repo.full_name} was truncated by GitHub.`);
          }

          return {
            repository_full_name: repo.full_name,
            default_branch: repo.default_branch,
            file_paths: filePaths,
            tree_truncated: Boolean(treeRes.data.truncated),
            manifest_paths: manifestPaths.sort(),
            dependencies: Array.from(dependencies).sort(),
          };
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") throw err;
          if (err instanceof GitHubRateLimitError) {
            rateLimitHit = err;
            return null;
          }
          warnings.push(`Could not inspect ${repo.full_name}.`);
          return null;
        } finally {
          completedCount++;
          onProgress?.({
            stage: "inspections",
            message: `Inspected ${completedCount} of ${selectedRepos.length} repositories`,
            current: completedCount,
            total: selectedRepos.length,
          });
        }
      },
    );

    inspections = inspectionsRaw.filter((i): i is RepositoryInspection => i !== null);

    if (rateLimitHit) {
      const rlErr: GitHubRateLimitError = rateLimitHit;
      const waitLabel = formatResetTime(rlErr.resetAt, rlErr.retryAfterSeconds);
      warnings.push(
        `GitHub’s request limit stopped further checks${waitLabel ? ` (resets in ${waitLabel})` : ""}. Results reflect only the ${inspections.length} of ${selectedRepos.length} repositories inspected so far.`,
      );
      if (inspections.length === 0) {
        throw rlErr;
      }
    }

    let events: GitHubEventRaw[] = [];
    const commitEntries: CommitEntry[] = [];

    if (!rateLimitHit) {
      onProgress?.({ stage: "activity", message: "Checking recent public activity" });
      try {
        const eventsRes = await fetchJson<GitHubEventRaw[]>(
          `/users/${encodeURIComponent(username)}/events/public?per_page=100`,
          token,
          signal,
        );
        rateRemaining = eventsRes.rateLimitRemaining ?? rateRemaining;
        events = eventsRes.data;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") throw err;
        if (err instanceof GitHubRateLimitError) {
          rateLimitHit = err;
        }
        warnings.push("Recent public activity feed was unavailable.");
      }
    }

    if (!rateLimitHit) {
      const commitRepos = selectedRepos.slice(0, MAX_COMMIT_REPOSITORIES);
      await mapWithConcurrency(commitRepos, 3, async (repo) => {
        if (rateLimitHit) return;
        try {
          const commitsRes = await fetchJson<
            Array<{
              sha?: string;
              html_url?: string;
              commit?: {
                message?: string;
                author?: { date?: string };
                committer?: { date?: string };
              };
            }>
          >(
            `/repos/${repo.full_name}/commits?per_page=${MAX_COMMITS_PER_REPO}`,
            token,
            signal,
          );
          rateRemaining = commitsRes.rateLimitRemaining ?? rateRemaining;
          for (const c of commitsRes.data) {
            const msg = c.commit?.message;
            const date = c.commit?.author?.date ?? c.commit?.committer?.date;
            if (!msg || !date) continue;
            commitEntries.push({
              message: msg,
              repository: repo.full_name,
              url: c.html_url ?? (c.sha ? `https://github.com/${repo.full_name}/commit/${c.sha}` : null),
              occurred_at: date,
            });
          }
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") throw err;
          if (err instanceof GitHubRateLimitError) {
            rateLimitHit = err;
          }
          // Non-fatal
        }
      });
      if (rateLimitHit) {
        warnings.push("Recent commit inspection stopped early due to GitHub’s request limit.");
      }
    }

    const activity = extractActivityInsights(
      events,
      profile.login,
      commitEntries.length > 0 ? commitEntries : null,
    );

    const collectionStatus: "completed" | "partial" = warnings.length > 0 ? "partial" : "completed";
    const warning = warnings.length > 0 ? warnings.join(" ") : null;

    const snapshot: GitHubSnapshot = {
      profile,
      repositories: selectedRepos,
      inspections,
      activity,
      organizations: orgs,
      rate_limit_remaining: rateRemaining,
      rate_limit_reset: rateReset,
      fetched_at: new Date().toISOString(),
      data_origin: "live",
      collection_status: collectionStatus,
      warning,
      fallback_reason: rateLimitHit ? "rate_limit" : null,
    };

    // Preserve partial warning & status when caching!
    writeCachedEnvelope(username, targetRole, snapshot, collectionStatus, warning);

    onProgress?.({ stage: "scoring", message: "Matching public evidence to role requirements" });
    const bundle = buildBundleFromSnapshot(snapshot, targetRole, collectionStatus, warning);
    onProgress?.({ stage: "done", message: "Report ready." });
    return bundle;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    if (
      err instanceof GitHubUserNotFoundError ||
      err instanceof GitHubAuthError ||
      err instanceof GitHubPermissionError
    ) {
      throw err;
    }

    if (err instanceof GitHubRateLimitError) {
      const bundled = getVerifiedSnapshot(username);
      if (bundled) {
        const waitLabel = formatResetTime(err.resetAt, err.retryAfterSeconds);
        const warning = err.isSecondary
          ? `GitHub temporarily throttled requests${waitLabel ? ` (try again in ${waitLabel})` : ""}. Showing a saved example snapshot from ${new Date(bundled.fetched_at).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })} — live refresh requires waiting or adding a GitHub token.`
          : `GitHub’s request limit prevented a live refresh${waitLabel ? ` (resets in ${waitLabel})` : ""}. Showing a saved example snapshot from ${new Date(bundled.fetched_at).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}.`;
        return buildBundleFromSnapshot(
          {
            ...bundled,
            data_origin: "snapshot",
            rate_limit_remaining: 0,
            rate_limit_reset: err.resetAt,
            fallback_reason: err.isSecondary ? "secondary_rate_limit" : "rate_limit",
          },
          targetRole,
          "partial",
          warning,
        );
      }
      throw err;
    }

    if (err instanceof GitHubNetworkError) {
      const bundled = getVerifiedSnapshot(username);
      if (bundled) {
        const warning = `Could not reach GitHub. Showing a saved example snapshot from ${new Date(bundled.fetched_at).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}.`;
        return buildBundleFromSnapshot(
          {
            ...bundled,
            data_origin: "snapshot",
            fallback_reason: "network",
          },
          targetRole,
          "partial",
          warning,
        );
      }
      throw err;
    }

    throw err;
  }
}
