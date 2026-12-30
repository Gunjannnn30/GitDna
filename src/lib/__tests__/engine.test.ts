import { describe, expect, it } from "vitest";
import { classifyCommit, extractActivityInsights } from "../activity";
import { alignCvToEvidence } from "../cv";
import { analyzeEvidence, extractDependencies } from "../evidence";
import { alignJdToEvidence, capabilityHighlightsFromKeys, validateJdText } from "../jd";
import { generateLearningPlan } from "../learning";
import { generateProfileReadme } from "../readme";
import { extractUsernamesFromCsv, extractUsernamesFromText, rankCandidates } from "../recruiter";
import { generateReport } from "../reports";
import { SUPPORTED_ROLES, type GitHubSnapshot, type RecruiterCandidateResult } from "../schemas";

function makeSnapshot(filePaths: string[], dependencies: string[], manifestPath = "pyproject.toml"): GitHubSnapshot {
  return {
    profile: {
      login: "demo-dev",
      id: 1,
      avatar_url: "https://avatars.githubusercontent.com/u/1?v=4",
      html_url: "https://github.com/demo-dev",
      name: "Demo Dev",
      company: null,
      blog: null,
      location: null,
      bio: null,
      public_repos: 1,
      followers: 99999,
      following: 0,
      created_at: "2020-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
    repositories: [],
    inspections: [
      {
        repository_full_name: "demo-dev/api-service",
        default_branch: "main",
        file_paths: filePaths,
        tree_truncated: false,
        manifest_paths: [manifestPath],
        dependencies,
      },
    ],
    activity: null,
    organizations: [],
    rate_limit_remaining: 50,
    rate_limit_reset: null,
    fetched_at: "2026-12-30T00:00:00Z",
    data_origin: "live",
  };
}

describe("extractDependencies", () => {
  it("parses pyproject.toml dependencies and optional groups", () => {
    const toml = `
[project]
name = "svc"
dependencies = ["fastapi>=0.115", "SQLAlchemy>=2.0", "python>=3.11"]

[project.optional-dependencies]
dev = ["pytest>=8.0", "ruff"]
`;
    const deps = extractDependencies("pyproject.toml", toml);
    expect(deps).toContain("fastapi");
    expect(deps).toContain("sqlalchemy");
    expect(deps).toContain("pytest");
    expect(deps).not.toContain("python");
  });

  it("parses requirements.txt skipping comments and flags", () => {
    const req = `# comment\n-r base.txt\ndjango>=5.0\npsycopg2_binary==2.9.9\n`;
    const deps = extractDependencies("requirements.txt", req);
    expect(deps).toEqual(["django", "psycopg2-binary"]);
  });

  it("parses package.json dependencies and devDependencies", () => {
    const pkg = JSON.stringify({
      dependencies: { react: "^19.0.0", "react-dom": "^19.0.0" },
      devDependencies: { typescript: "^5.7.0", vitest: "^3.0.0" },
    });
    expect(extractDependencies("package.json", pkg)).toEqual([
      "react",
      "react-dom",
      "typescript",
      "vitest",
    ]);
  });
});

describe("evidence & report generation", () => {
  it("verifies full python backend evidence with direct GitHub links", () => {
    const snap = makeSnapshot(
      [
        "app/main.py",
        "pyproject.toml",
        "tests/test_api.py",
        "pytest.ini",
        "alembic.ini",
        ".github/workflows/ci.yml",
        "Dockerfile",
        "README.md",
      ],
      ["fastapi", "sqlalchemy", "alembic", "pytest"],
    );
    const evidence = analyzeEvidence(snap, "python_backend_developer");
    const report = generateReport(evidence, "completed");

    expect(report.requirements_met).toBe(7);
    expect(report.requirements_total).toBe(7);
    expect(report.alignment_label).toBe("Well-evidenced role alignment");
    expect(report.gaps).toHaveLength(0);
    expect(report.strengths[0].sources[0].url).toContain("https://github.com/demo-dev/api-service/blob/main/");
  });

  it("marks missing evidence honestly on partial collection", () => {
    const snap = makeSnapshot(["app/main.py", "pyproject.toml", "README.md"], ["fastapi"]);
    const evidence = analyzeEvidence(snap, "python_backend_developer");
    const report = generateReport(evidence, "partial", "One repo failed.");

    expect(report.collection_status).toBe("partial");
    expect(report.gaps.length).toBeGreaterThan(0);
    expect(report.gaps[0].explanation).toContain("not verified in the available inspection data");
  });

  it("never grants points from vanity follower counts", () => {
    const snap = makeSnapshot([], []);
    snap.profile.followers = 500_000;
    const evidence = analyzeEvidence(snap, "python_backend_developer");
    const report = generateReport(evidence, "completed");
    expect(report.requirements_met).toBe(0);
  });

  it("supports learning plan generation across every supported role", () => {
    for (const role of SUPPORTED_ROLES) {
      const snap = makeSnapshot([], [], role === "python_backend_developer" ? "pyproject.toml" : "package.json");
      const evidence = analyzeEvidence(snap, role);
      const report = generateReport(evidence, "completed");
      const plan = generateLearningPlan(report);
      expect(plan.recommendations.length).toBe(report.actions.length + 1);
      expect(plan.recommendations.at(-1)?.kind).toBe("market_signal");
    }
  });
});

describe("activity classifier", () => {
  it("filters merge, bot, and placeholder noise", () => {
    expect(classifyCommit("Merge pull request #42 from feat/auth").isMeaningful).toBe(false);
    expect(classifyCommit("chore(deps): bump react from 18 to 19 [bot]").isMeaningful).toBe(false);
    expect(classifyCommit("wip").isMeaningful).toBe(false);
  });

  it("classifies meaningful conventional commits", () => {
    expect(classifyCommit("feat(api): add rate limiting middleware")).toEqual({
      kind: "feature",
      isMeaningful: true,
    });
    expect(classifyCommit("fix: prevent duplicate webhook processing")).toEqual({
      kind: "fix",
      isMeaningful: true,
    });
    expect(classifyCommit("test: cover partial GitHub tree truncation")).toEqual({
      kind: "tests",
      isMeaningful: true,
    });
  });

  it("aggregates commit insights and noise filtered count", () => {
    const insights = extractActivityInsights([], "demo-dev", [
      { message: "feat: ship evidence matrix", repository: "demo-dev/a", url: "https://x", occurred_at: "2026-12-01T00:00:00Z" },
      { message: "wip", repository: "demo-dev/a", url: null, occurred_at: "2026-12-02T00:00:00Z" },
      { message: "fix: guard empty tree", repository: "demo-dev/a", url: "https://y", occurred_at: "2026-12-03T00:00:00Z" },
    ]);
    expect(insights?.commits_analyzed).toBe(3);
    expect(insights?.meaningful_commits).toBe(2);
    expect(insights?.noise_filtered).toBe(1);
    expect(insights?.features_shipped).toBe(1);
    expect(insights?.fixes_landed).toBe(1);
  });
});

describe("jd, cv, readme & recruiter", () => {
  it("aligns JD demands and orders unverified skills by frequency", () => {
    const snap = makeSnapshot(["app/main.py", "pyproject.toml"], ["fastapi"]);
    const evidence = analyzeEvidence(snap, "python_backend_developer");
    const jd = "We need Docker, Docker, Docker, Kubernetes, pytest, and FastAPI experience in Python backend services.";
    expect(validateJdText(jd).valid).toBe(true);
    const res = alignJdToEvidence("demo-dev", jd, evidence);
    expect(res.verified_count).toBeGreaterThanOrEqual(2);
    expect(res.missing_skills[0]).toBe("Container delivery");
  });

  it("separates verified and CV-only self-reported claims", () => {
    const snap = makeSnapshot(["app/main.py", "pyproject.toml"], ["fastapi"]);
    const evidence = analyzeEvidence(snap, "python_backend_developer");
    const cv = alignCvToEvidence("demo-dev", "cv.pdf", "Skills: Python, FastAPI, Docker, Terraform", evidence);
    const statuses = Object.fromEntries(cv.skills.map((s) => [s.skill, s.status]));
    expect(statuses.Python).toBe("verified");
    expect(statuses.FastAPI).toBe("verified");
    expect(statuses["Container delivery"]).toBe("self_reported_unverified");
  });

  it("generates all three evidence-constrained README styles", () => {
    const snap = makeSnapshot(["app/main.py", "pyproject.toml", "README.md"], ["fastapi"]);
    const report = generateReport(analyzeEvidence(snap, "python_backend_developer"), "completed");
    expect(generateProfileReadme("demo-dev", report, "minimal").markdown).toContain("# demo-dev");
    expect(generateProfileReadme("demo-dev", report, "badges").markdown).toContain("img.shields.io");
    expect(generateProfileReadme("demo-dev", report, "centered").markdown).toContain('<div align="center">');
  });

  it("extracts usernames from free-form text and CSV and ranks strictly by verified coverage", () => {
    const text = "Check https://github.com/Tiangolo and @octocat plus https://github.com/octocat/";
    expect(extractUsernamesFromText(text)).toEqual(["tiangolo", "octocat"]);
    expect(extractUsernamesFromCsv("name,github_username\nA,tiangolo\nB,@gaearon")).toEqual([
      "tiangolo",
      "gaearon",
    ]);

    const ranked = rankCandidates([
      { rank: null, github_username: "pending", status: "queued", requirements_met: null, requirements_total: 7, alignment_label: null, strengths: [], gaps: [], capability_highlights: [] },
      { rank: null, github_username: "beta", status: "completed", requirements_met: 3, requirements_total: 7, alignment_label: "Developing", strengths: [], gaps: [], capability_highlights: [] },
      { rank: null, github_username: "alpha", status: "completed", requirements_met: 6, requirements_total: 7, alignment_label: "Developing", strengths: [], gaps: [], capability_highlights: capabilityHighlightsFromKeys(["api.framework.fastapi", "testing.pytest"]) },
    ] satisfies RecruiterCandidateResult[]);

    expect(ranked.map((r) => r.github_username)).toEqual(["alpha", "beta", "pending"]);
    expect(ranked[0].rank).toBe(1);
    expect(ranked[2].rank).toBeNull();
  });
});
