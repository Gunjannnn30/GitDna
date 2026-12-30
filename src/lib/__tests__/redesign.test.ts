import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  analyzeGitHubUser,
  buildBundleFromSnapshot,
  formatResetTime,
  GitHubAuthError,
  GitHubPermissionError,
  GitHubRateLimitError,
  pickManifestPaths,
  readCachedEnvelope,
  selectRepositories,
  SNAPSHOT_CACHE_VERSION,
  snapshotCacheKey,
  writeCachedEnvelope,
} from "../github";
import {
  extractUsernamesDetailedFromCsv,
  extractUsernamesDetailedFromText,
  MAX_BATCH_CANDIDATES,
} from "../recruiter";
import type { GitHubRepository, GitHubSnapshot } from "../schemas";
import { clearHistory, loadHistory, restoreHistory, saveHistoryFromBundle } from "../storage";
import { sanitizeUsernameInput } from "../utils";

function makeMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function makeSampleSnapshot(overrides: Partial<GitHubSnapshot> = {}): GitHubSnapshot {
  return {
    profile: {
      login: "octocat",
      id: 1,
      avatar_url: "",
      html_url: "https://github.com/octocat",
      name: "Octo Cat",
      company: null,
      blog: null,
      location: null,
      bio: null,
      public_repos: 1,
      followers: 10,
      following: 0,
      created_at: "2020-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    repositories: [],
    inspections: [
      {
        repository_full_name: "octocat/demo",
        default_branch: "main",
        file_paths: ["README.md"],
        tree_truncated: false,
        manifest_paths: [],
        dependencies: [],
      },
    ],
    activity: null,
    organizations: [],
    rate_limit_remaining: 40,
    rate_limit_reset: null,
    fetched_at: "2026-12-30T10:00:00.000Z",
    data_origin: "live",
    ...overrides,
  };
}

function makeRepo(overrides: Partial<GitHubRepository>): GitHubRepository {
  return {
    id: Math.floor(Math.random() * 10000),
    name: "repo",
    full_name: "octocat/repo",
    html_url: "https://github.com/octocat/repo",
    description: null,
    fork: false,
    archived: false,
    disabled: false,
    language: null,
    license_name: null,
    topics: [],
    languages: {},
    size: 10,
    stargazers_count: 0,
    forks_count: 0,
    open_issues_count: 0,
    default_branch: "main",
    created_at: "2025-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    pushed_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

describe("input normalization & role selection", () => {
  it("normalizes handles, @mentions, and full GitHub URLs", () => {
    expect(sanitizeUsernameInput("  @OctoCat  ")).toBe("octocat");
    expect(sanitizeUsernameInput("https://github.com/Tiangolo/fastapi")).toBe("tiangolo");
    expect(sanitizeUsernameInput("github.com/shadcn-ui")).toBe("shadcn-ui");
  });

  it("excludes forks, archived, and disabled repos and boosts role matches", () => {
    const selected = selectRepositories(
      [
        makeRepo({ name: "forked", fork: true, language: "Python" }),
        makeRepo({ name: "archived", archived: true, language: "Python" }),
        makeRepo({ name: "js-app", language: "TypeScript", pushed_at: "2026-12-01T00:00:00Z" }),
        makeRepo({ name: "py-api", language: "Python", pushed_at: "2025-06-01T00:00:00Z" }),
      ],
      "python_backend_developer",
    );
    expect(selected.map((r) => r.name)).toEqual(["py-api", "js-app"]);
  });

  it("picks Python manifests for backend and package.json for React", () => {
    const files = ["package.json", "pyproject.toml", "src/app.py"];
    expect(pickManifestPaths(files, "python_backend_developer")[0]).toBe("pyproject.toml");
    expect(pickManifestPaths(files, "frontend_react_developer")[0]).toBe("package.json");
  });
});

describe("cache identity & provenance preservation", () => {
  beforeEach(() => {
    const storage = makeMemoryStorage();
    vi.stubGlobal("window", { localStorage: storage, sessionStorage: makeMemoryStorage() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("scopes cache keys by schema version and target role", () => {
    const pyKey = snapshotCacheKey("OctoCat", "python_backend_developer");
    const reactKey = snapshotCacheKey("octocat", "frontend_react_developer");
    expect(pyKey).toContain(SNAPSHOT_CACHE_VERSION);
    expect(pyKey).not.toBe(reactKey);
  });

  it("preserves partial status, warning, and fetched_at when reading cached snapshot", () => {
    const snap = makeSampleSnapshot();
    writeCachedEnvelope("octocat", "python_backend_developer", snap, "partial", "Tree truncated.");

    const read = readCachedEnvelope("octocat", "python_backend_developer");
    expect(read).not.toBeNull();
    expect(read?.collectionStatus).toBe("partial");
    expect(read?.warning).toBe("Tree truncated.");
    expect(read?.snapshot.data_origin).toBe("cached");
    expect(read?.snapshot.cached_from_origin).toBe("live");
    expect(read?.snapshot.fetched_at).toBe("2026-12-30T10:00:00.000Z");

    // Different role must NOT hit the Python cache entry
    expect(readCachedEnvelope("octocat", "frontend_react_developer")).toBeNull();
  });

  it("never caches bundled fallback snapshots as live cache entries", () => {
    const snap = makeSampleSnapshot({ data_origin: "snapshot" });
    writeCachedEnvelope("octocat", "python_backend_developer", snap, "partial", "Fallback.");
    expect(readCachedEnvelope("octocat", "python_backend_developer")).toBeNull();
  });

  it("supports history clear + undo without storing private fields", () => {
    const bundle = buildBundleFromSnapshot(makeSampleSnapshot(), "python_backend_developer", "completed");
    saveHistoryFromBundle(bundle);
    const saved = loadHistory();
    expect(saved).toHaveLength(1);
    const serialized = JSON.stringify(saved);
    expect(serialized).not.toContain("token");
    expect(serialized).not.toContain("cvText");
    expect(serialized).not.toContain("jdText");

    clearHistory();
    expect(loadHistory()).toHaveLength(0);
    restoreHistory(saved);
    expect(loadHistory()).toHaveLength(1);
  });
});

describe("API error handling, private repo filtering, and fallback", () => {
  beforeEach(() => {
    const storage = makeMemoryStorage();
    vi.stubGlobal("window", { localStorage: storage, sessionStorage: makeMemoryStorage() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("distinguishes 401 auth errors from 403 permission and 403 rate limits", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: "Bad credentials" }), { status: 401 })),
    );
    await expect(
      analyzeGitHubUser("nobody-test", "python_backend_developer", { forceRefresh: true, token: "bad" }),
    ).rejects.toBeInstanceOf(GitHubAuthError);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: "Resource not accessible by integration" }), {
          status: 403,
          headers: { "x-ratelimit-remaining": "50" },
        }),
      ),
    );
    await expect(
      analyzeGitHubUser("nobody-test", "python_backend_developer", { forceRefresh: true }),
    ).rejects.toBeInstanceOf(GitHubPermissionError);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: "API rate limit exceeded" }), {
          status: 403,
          headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 120) },
        }),
      ),
    );
    await expect(
      analyzeGitHubUser("unbundled-user-xyz", "python_backend_developer", { forceRefresh: true }),
    ).rejects.toBeInstanceOf(GitHubRateLimitError);
  });

  it("falls back to explicit bundled snapshot on rate limit for known demo account", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: "API rate limit exceeded" }), {
          status: 403,
          headers: { "x-ratelimit-remaining": "0" },
        }),
      ),
    );
    const bundle = await analyzeGitHubUser("dgexplores", "python_backend_developer", {
      forceRefresh: true,
    });
    expect(bundle.status).toBe("partial");
    expect(bundle.snapshot.data_origin).toBe("snapshot");
    expect(bundle.report.warning).toContain("saved example snapshot");
  });

  it("ignores private repositories even when authenticated", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/users/secretdev")) {
        return new Response(
          JSON.stringify({
            login: "secretdev",
            id: 2,
            avatar_url: "",
            html_url: "https://github.com/secretdev",
            public_repos: 1,
            followers: 0,
            following: 0,
            created_at: "2020-01-01T00:00:00Z",
            updated_at: "2026-01-01T00:00:00Z",
          }),
          { status: 200 },
        );
      }
      if (url.includes("/repos?")) {
        return new Response(
          JSON.stringify([
            {
              id: 100,
              name: "private-secret",
              full_name: "secretdev/private-secret",
              html_url: "https://github.com/secretdev/private-secret",
              private: true,
              fork: false,
              archived: false,
              disabled: false,
              default_branch: "main",
              size: 10,
              stargazers_count: 0,
              forks_count: 0,
              open_issues_count: 0,
              created_at: "2025-01-01T00:00:00Z",
              updated_at: "2026-01-01T00:00:00Z",
            },
          ]),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const bundle = await analyzeGitHubUser("secretdev", "python_backend_developer", {
      token: "ghp_test_token",
      forceRefresh: true,
    });
    expect(bundle.snapshot.repositories).toHaveLength(0);
    expect(bundle.evidence.items).toHaveLength(0);
    const calledUrls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(calledUrls.some((u) => u.includes("private-secret"))).toBe(false);
    expect(calledUrls.every((u) => u.startsWith("https://api.github.com/"))).toBe(true);
  });

  it("formats reset times human-readably", () => {
    expect(formatResetTime(null, 45)).toBe("about 45 seconds");
    expect(formatResetTime(null, 300)).toBe("about 5 minutes");
    expect(formatResetTime(null, null)).toBeNull();
  });
});

describe("recruiter detailed extraction", () => {
  it("reports duplicates, invalid entries, and excess beyond 50 cap", () => {
    const many = Array.from({ length: 52 }, (_, i) => `user${i}`);
    const report = extractUsernamesDetailedFromText(
      [...many, "user1", "bad--handle", "!!!invalid!!!"].join("\n"),
      MAX_BATCH_CANDIDATES,
    );
    expect(report.usernames).toHaveLength(50);
    expect(report.duplicates).toContain("user1");
    expect(report.invalid).toContain("bad--handle");
    expect(report.excessCount).toBe(2);

    const csvReport = extractUsernamesDetailedFromCsv("handle\nalpha\nalpha\n--bad\nbeta");
    expect(csvReport.usernames).toEqual(["alpha", "beta"]);
    expect(csvReport.duplicates).toEqual(["alpha"]);
    expect(csvReport.invalid).toEqual(["--bad"]);
  });
});
