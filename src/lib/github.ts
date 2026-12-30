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

const GITHUB_API_BASE = "https://api.github.com";
const MAX_REPOSITORIES = 10;
const MAX_COMMIT_REPOSITORIES = 5;
const MAX_COMMITS_PER_REPO = 25;
const MAX_TREE_ENTRIES = 5000;
const MAX_MANIFESTS_PER_REPO = 2;
const MAX_MANIFEST_BYTES = 100_000;
const CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes local cache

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

export class GitHubRateLimitError extends Error {
  resetAt: number | null;
  constructor(resetAt: number | null) {
    super("GitHub API rate limit reached.");
    this.name = "GitHubRateLimitError";
    this.resetAt = resetAt;
  }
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

function buildHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token && token.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

async function fetchJson<T>(
  path: string,
  token?: string | null,
  signal?: AbortSignal,
): Promise<RawResponse<T>> {
  const url = path.startsWith("http") ? path : `${GITHUB_API_BASE}${path}`;
  const res = await fetch(url, {
    headers: buildHeaders(token),
    signal,
    cache: "no-store",
  });

  const rateLimitRemaining = parseIntHeader(res, "x-ratelimit-remaining");
  const rateLimitReset = parseIntHeader(res, "x-ratelimit-reset");

  if (res.status === 404) {
    throw new GitHubUserNotFoundError(path);
  }
  if (res.status === 403 && rateLimitRemaining === 0) {
    throw new GitHubRateLimitError(rateLimitReset);
  }
  if (res.status === 429) {
    throw new GitHubRateLimitError(rateLimitReset);
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`GitHub API ${res.status}: ${errText.slice(0, 140) || res.statusText}`);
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

function selectRepositories(repos: GitHubRepository[], role: SupportedRole): GitHubRepository[] {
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

function pickManifestPaths(filePaths: string[], role: SupportedRole): string[] {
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

function snapshotCacheKey(username: string): string {
  return `gitdna:snapshot:v2:${username.toLowerCase()}`;
}

function readCachedSnapshot(username: string): GitHubSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(snapshotCacheKey(username));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt: number; snapshot: GitHubSnapshot };
    if (Date.now() - parsed.savedAt > CACHE_TTL_MS) {
      window.localStorage.removeItem(snapshotCacheKey(username));
      return null;
    }
    return { ...parsed.snapshot, data_origin: "cached" };
  } catch {
    return null;
  }
}

function writeCachedSnapshot(username: string, snapshot: GitHubSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      snapshotCacheKey(username),
      JSON.stringify({ savedAt: Date.now(), snapshot }),
    );
  } catch {
    // Ignore quota errors
  }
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
  const evidence = analyzeEvidence(snapshot, targetRole);
  const report = generateReport(evidence, collectionStatus, warning);
  return {
    id: `${snapshot.profile.login.toLowerCase()}-${targetRole}`,
    github_username: snapshot.profile.login.toLowerCase(),
    target_role: targetRole,
    status: collectionStatus,
    created_at: snapshot.fetched_at,
    snapshot,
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
    const cached = readCachedSnapshot(username);
    if (cached) {
      onProgress?.({ stage: "done", message: "Loaded cached GitHub snapshot." });
      return buildBundleFromSnapshot(cached, targetRole, "completed", null);
    }
  }

  let rateRemaining: number | null = null;
  let rateReset: number | null = null;
  const warnings: string[] = [];

  try {
    onProgress?.({ stage: "profile", message: `Fetching profile for @${username}...` });
    const profileRes = await fetchJson<Record<string, unknown>>(
      `/users/${encodeURIComponent(username)}`,
      token,
      signal,
    );
    rateRemaining = profileRes.rateLimitRemaining;
    rateReset = profileRes.rateLimitReset;

    const p = profileRes.data;
    const profile: GitHubProfile = {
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

    onProgress?.({ stage: "repositories", message: "Listing public repositories..." });
    const reposRes = await fetchJson<Array<Record<string, unknown>>>(
      `/users/${encodeURIComponent(username)}/repos?per_page=100&sort=pushed&type=owner`,
      token,
      signal,
    );
    rateRemaining = reposRes.rateLimitRemaining ?? rateRemaining;
    rateReset = reposRes.rateLimitReset ?? rateReset;

    const allRepos: GitHubRepository[] = reposRes.data.map((r) => ({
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
        r.license && typeof r.license === "object" && typeof (r.license as Record<string, unknown>).spdx_id === "string"
          ? String((r.license as Record<string, unknown>).spdx_id)
          : null,
      topics: Array.isArray(r.topics) ? r.topics.filter((t): t is string => typeof t === "string") : [],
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

    const selectedRepos = selectRepositories(allRepos, targetRole);
    let orgs: string[] = [];
    try {
      const orgsRes = await fetchJson<Array<{ login?: string }>>(
        `/users/${encodeURIComponent(username)}/orgs?per_page=12`,
        token,
        signal,
      );
      rateRemaining = orgsRes.rateLimitRemaining ?? rateRemaining;
      orgs = orgsRes.data.map((o) => o.login ?? "").filter(Boolean);
    } catch {
      // Optional enrichment; non-fatal
    }

    let completedCount = 0;
    onProgress?.({
      stage: "inspections",
      message: `Inspecting ${selectedRepos.length} repositories for engineering evidence...`,
      current: 0,
      total: selectedRepos.length,
    });

    const inspectionsRaw = await mapWithConcurrency(
      selectedRepos,
      4,
      async (repo): Promise<RepositoryInspection | null> => {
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
              } catch {
                // Skip unreadable manifest gracefully
              }
            }),
          );

          // Lightweight language breakdown fetch
          try {
            const langRes = await fetchJson<Record<string, number>>(
              `/repos/${repo.full_name}/languages`,
              token,
              signal,
            );
            rateRemaining = langRes.rateLimitRemaining ?? rateRemaining;
            repo.languages = langRes.data;
          } catch {
            if (repo.language) repo.languages = { [repo.language]: Math.max(1, repo.size * 1024) };
          }

          if (treeRes.data.truncated) {
            warnings.push(`Tree listing for ${repo.full_name} was truncated by GitHub.`);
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
          if (err instanceof GitHubRateLimitError) throw err;
          warnings.push(`Could not inspect ${repo.full_name}.`);
          return null;
        } finally {
          completedCount++;
          onProgress?.({
            stage: "inspections",
            message: `Inspected ${completedCount} of ${selectedRepos.length} repositories...`,
            current: completedCount,
            total: selectedRepos.length,
          });
        }
      },
    );

    const inspections = inspectionsRaw.filter((i): i is RepositoryInspection => i !== null);

    onProgress?.({ stage: "activity", message: "Classifying recent commits and PR activity..." });
    let events: GitHubEventRaw[] = [];
    try {
      const eventsRes = await fetchJson<GitHubEventRaw[]>(
        `/users/${encodeURIComponent(username)}/events/public?per_page=100`,
        token,
        signal,
      );
      rateRemaining = eventsRes.rateLimitRemaining ?? rateRemaining;
      events = eventsRes.data;
    } catch {
      warnings.push("Public activity feed was unavailable.");
    }

    const commitEntries: CommitEntry[] = [];
    const commitRepos = selectedRepos.slice(0, MAX_COMMIT_REPOSITORIES);
    await mapWithConcurrency(commitRepos, 3, async (repo) => {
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
      } catch {
        // Non-fatal
      }
    });

    const activity = extractActivityInsights(
      events,
      profile.login,
      commitEntries.length > 0 ? commitEntries : null,
    );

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
    };

    const collectionStatus: "completed" | "partial" = warnings.length > 0 ? "partial" : "completed";
    if (collectionStatus === "completed") {
      writeCachedSnapshot(username, snapshot);
    }

    onProgress?.({ stage: "scoring", message: "Mapping evidence against versioned role rubric..." });
    const bundle = buildBundleFromSnapshot(
      snapshot,
      targetRole,
      collectionStatus,
      warnings.length > 0 ? warnings.join(" ") : null,
    );
    onProgress?.({ stage: "done", message: "Evidence report ready." });
    return bundle;
  } catch (err) {
    if (err instanceof GitHubUserNotFoundError) {
      throw new GitHubUserNotFoundError(username);
    }
    if (err instanceof GitHubRateLimitError) {
      const verified = getVerifiedSnapshot(username);
      if (verified) {
        return buildBundleFromSnapshot(
          verified,
          targetRole,
          "partial",
          "GitHub API rate limit reached — showing a pre-verified real snapshot instead. Add a read-only token via 'API Token' in the header for live requests.",
        );
      }
      throw err;
    }
    throw err;
  }
}
