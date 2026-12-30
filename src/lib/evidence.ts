import { parse as parseToml } from "smol-toml";
import { getRubric } from "./rubrics";
import type {
  EvidenceItem,
  EvidenceSnapshot,
  EvidenceSource,
  GitHubSnapshot,
  RepositoryInspection,
  SupportedRole,
} from "./schemas";

export const EVIDENCE_SCHEMA_VERSION = "1";
export const ANALYZER_VERSION = "evidence-v1";

const DEPENDENCY_SEPARATOR = /[\s<>=!~;\[]/;

const TECHNOLOGY_HINTS: readonly (readonly [string, readonly string[]])[] = [
  ["FastAPI", ["fastapi"]],
  ["Django", ["django"]],
  ["Flask", ["flask"]],
  ["SQLAlchemy", ["sqlalchemy", "sqlmodel"]],
  ["Alembic", ["alembic"]],
  ["Pydantic", ["pydantic"]],
  ["PostgreSQL", ["psycopg", "psycopg2", "psycopg2-binary", "asyncpg"]],
  ["MongoDB", ["pymongo", "motor"]],
  ["Redis", ["redis", "redis-py"]],
  ["Celery", ["celery"]],
  ["pytest", ["pytest"]],
  ["React", ["react", "react-dom"]],
  ["Next.js", ["next"]],
  ["Vue", ["vue"]],
  ["Svelte", ["svelte"]],
  ["Angular", ["@angular/core"]],
  ["TypeScript", ["typescript"]],
  ["Tailwind CSS", ["tailwindcss"]],
  ["Vitest", ["vitest"]],
  ["Jest", ["jest"]],
  ["Playwright", ["playwright", "@playwright/test"]],
  ["Cypress", ["cypress"]],
  ["GraphQL", ["graphene", "strawberry-graphql", "graphql"]],
  ["NumPy", ["numpy"]],
  ["Pandas", ["pandas"]],
  ["Terraform", ["terraform"]],
  ["Ansible", ["ansible"]],
  ["Kubernetes", ["kubernetes"]],
  ["Prometheus", ["prometheus", "prometheus-client"]],
  ["Grafana", ["grafana"]],
  ["OpenTelemetry", ["opentelemetry", "opentelemetry-api"]],
];

const PATH_TECHNOLOGY_HINTS: readonly (readonly [string, readonly string[]])[] = [
  ["Docker", ["dockerfile", "docker-compose", "compose."]],
  ["GitHub Actions", [".github/workflows/"]],
  ["Kubernetes", ["k8s", "kubernetes", "helm"]],
  ["Terraform", [".tf", "terraform"]],
  ["Ansible", ["ansible/"]],
  ["Prometheus", ["prometheus"]],
  ["Grafana", ["grafana"]],
  ["OpenTelemetry", ["opentelemetry", "otel"]],
];

export function extractTechnologies(
  dependencies: Iterable<string>,
  filePaths: Iterable<string>,
): string[] {
  const found = new Set<string>();
  const depSet = new Set(dependencies);
  for (const [tech, hints] of TECHNOLOGY_HINTS) {
    if (hints.some((h) => depSet.has(h))) found.add(tech);
  }
  const lowerPaths = Array.from(filePaths, (p) => p.toLowerCase());
  for (const [tech, hints] of PATH_TECHNOLOGY_HINTS) {
    if (hints.some((h) => lowerPaths.some((p) => p.includes(h)))) found.add(tech);
  }
  return Array.from(found).sort((a, b) => a.localeCompare(b));
}

export function normalizeDependency(value: string): string | null {
  const candidate = value.trim().split(DEPENDENCY_SEPARATOR)[0] ?? "";
  if (
    !candidate ||
    candidate.startsWith("-") ||
    candidate.startsWith(".") ||
    candidate.startsWith("git+") ||
    candidate.startsWith("http:") ||
    candidate.startsWith("https:")
  ) {
    return null;
  }
  return candidate.toLowerCase().replaceAll("_", "-");
}

export function extractDependencies(path: string, content: string): string[] {
  const lowerPath = path.toLowerCase();
  const values: string[] = [];

  if (lowerPath.endsWith(".toml") || lowerPath.endsWith("pipfile")) {
    try {
      const doc = parseToml(content) as Record<string, unknown>;
      const project = (doc.project ?? {}) as Record<string, unknown>;
      if (Array.isArray(project.dependencies)) {
        for (const d of project.dependencies) if (typeof d === "string") values.push(d);
      }
      const optional = (project["optional-dependencies"] ?? {}) as Record<string, unknown>;
      for (const list of Object.values(optional)) {
        if (Array.isArray(list)) {
          for (const d of list) if (typeof d === "string") values.push(d);
        }
      }
      const tool = (doc.tool ?? {}) as Record<string, unknown>;
      const poetry = (tool.poetry ?? {}) as Record<string, unknown>;
      if (poetry.dependencies && typeof poetry.dependencies === "object") {
        values.push(...Object.keys(poetry.dependencies as Record<string, unknown>));
      }
      if (poetry.group && typeof poetry.group === "object") {
        for (const g of Object.values(poetry.group as Record<string, unknown>)) {
          const gd = (g as Record<string, unknown>)?.dependencies;
          if (gd && typeof gd === "object") {
            values.push(...Object.keys(gd as Record<string, unknown>));
          }
        }
      }
      if (doc.packages && typeof doc.packages === "object") {
        values.push(...Object.keys(doc.packages as Record<string, unknown>));
      }
      if (doc["dev-packages"] && typeof doc["dev-packages"] === "object") {
        values.push(...Object.keys(doc["dev-packages"] as Record<string, unknown>));
      }
    } catch {
      return [];
    }
  } else if (lowerPath.includes("requirements")) {
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith("#") && !trimmed.startsWith("-")) {
        values.push(trimmed);
      }
    }
  } else if (lowerPath.endsWith(".json")) {
    try {
      const doc = JSON.parse(content) as unknown;
      if (!doc || typeof doc !== "object" || Array.isArray(doc)) return [];
      for (const section of ["dependencies", "devDependencies"] as const) {
        const entries = (doc as Record<string, unknown>)[section];
        if (entries && typeof entries === "object" && !Array.isArray(entries)) {
          values.push(...Object.keys(entries as Record<string, unknown>));
        }
      }
    } catch {
      return [];
    }
  }

  const normalized = new Set<string>();
  for (const val of values) {
    const dep = normalizeDependency(val);
    if (dep && dep !== "python") normalized.add(dep);
  }
  return Array.from(normalized).sort((a, b) => a.localeCompare(b));
}

function buildSource(inspection: RepositoryInspection, path: string): EvidenceSource {
  const encodedPath = path
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  return {
    repository: inspection.repository_full_name,
    path,
    url: `https://github.com/${inspection.repository_full_name}/blob/${encodeURIComponent(
      inspection.default_branch,
    )}/${encodedPath}`,
  };
}

function baseName(lowerPath: string): string {
  const idx = lowerPath.lastIndexOf("/");
  return idx === -1 ? lowerPath : lowerPath.slice(idx + 1);
}

function pathDepth(p: string): number {
  return p.split("/").length;
}

class RepositoryAnalyzer {
  private readonly inspection: RepositoryInspection;
  private readonly paths: string[];
  private readonly lower: Map<string, string>;
  private readonly dependencies: Set<string>;
  private readonly manifest: string | null;
  private readonly items: EvidenceItem[] = [];

  constructor(inspection: RepositoryInspection) {
    this.inspection = inspection;
    this.paths = [...inspection.file_paths].sort((a, b) => {
      const d = pathDepth(a) - pathDepth(b);
      if (d !== 0) return d;
      return a.toLowerCase().localeCompare(b.toLowerCase());
    });
    this.lower = new Map(this.paths.map((p) => [p, p.toLowerCase()]));
    this.dependencies = new Set(inspection.dependencies);
    this.manifest = inspection.manifest_paths[0] ?? null;
  }

  private add(key: string, category: string, claim: string, evidencePaths: string[]): void {
    this.items.push({
      key,
      category,
      claim,
      repository: this.inspection.repository_full_name,
      sources: evidencePaths.map((p) => buildSource(this.inspection, p)),
    });
  }

  private first(predicate: (path: string, lower: string) => boolean): string | null {
    for (const p of this.paths) {
      const lp = this.lower.get(p) ?? p.toLowerCase();
      if (predicate(p, lp)) return p;
    }
    return null;
  }

  private shared(): void {
    const workflow = this.first((_, lp) => lp.startsWith(".github/workflows/"));
    const docker = this.first((_, lp) => {
      const b = baseName(lp);
      return b === "dockerfile" || b.startsWith("docker-compose") || b.startsWith("compose.");
    });
    const docs = this.first((_, lp) => {
      const b = baseName(lp);
      return b.startsWith("readme") || lp.startsWith("docs/");
    });

    if (workflow) {
      this.add(
        "automation.github_actions",
        "automation",
        "GitHub Actions workflow configuration is present.",
        [workflow],
      );
    }
    if (docker) {
      this.add(
        "delivery.container",
        "delivery",
        "Container build or orchestration configuration is present.",
        [docker],
      );
    }
    if (docs) {
      this.add("documentation.project", "documentation", "Project documentation is present.", [
        docs,
      ]);
    }
  }

  private python(): void {
    const pythonFile = this.first((_, lp) => lp.endsWith(".py"));
    const testFile = this.first((_, lp) => {
      const b = baseName(lp);
      return lp.startsWith("test/") || lp.startsWith("tests/") || b.startsWith("test_");
    });
    const pytestConfig = this.first(
      (_, lp) => lp === "pytest.ini" || lp === "tox.ini" || lp.endsWith("/pytest.ini"),
    );
    const dbFile = this.first(
      (_, lp) =>
        lp === "alembic.ini" || lp.startsWith("migrations/") || lp.startsWith("alembic/"),
    );
    const pyManifest =
      this.inspection.manifest_paths.find((m) => {
        const lm = m.toLowerCase();
        return lm.endsWith(".toml") || lm.includes("requirements") || lm.endsWith("pipfile");
      }) ?? this.manifest;
    const testSetup = pytestConfig ?? pyManifest;

    if (pythonFile && pyManifest) {
      this.add(
        "python.project",
        "language",
        "Python source code and a dependency manifest are present.",
        [pythonFile, pyManifest],
      );
    }
    if (testFile && testSetup && (this.dependencies.has("pytest") || pytestConfig)) {
      this.add(
        "testing.pytest",
        "testing",
        "Automated Python tests use a recognized pytest setup.",
        [testFile, testSetup],
      );
    }
    const frameworks: readonly (readonly [string, string])[] = [
      ["fastapi", "FastAPI"],
      ["django", "Django"],
      ["flask", "Flask"],
    ];
    for (const [fw, label] of frameworks) {
      if (this.dependencies.has(fw) && pyManifest) {
        this.add(
          `api.framework.${fw}`,
          "api",
          `${label} is declared as a project dependency.`,
          [pyManifest],
        );
      }
    }
    const dbCandidates = [
      "alembic",
      "asyncpg",
      "django",
      "motor",
      "psycopg",
      "psycopg2",
      "psycopg2-binary",
      "pymongo",
      "sqlalchemy",
      "sqlmodel",
    ];
    const dbDeps = dbCandidates.filter((d) => this.dependencies.has(d)).sort();
    if (dbDeps.length > 0 && pyManifest) {
      const evidencePaths = [pyManifest];
      if (dbFile) evidencePaths.push(dbFile);
      this.add(
        "database.tooling",
        "database",
        `Database tooling is declared: ${dbDeps.join(", ")}.`,
        evidencePaths,
      );
    }
  }

  private frontend(): void {
    const sourceFile = this.first(
      (_, lp) =>
        lp.endsWith(".ts") || lp.endsWith(".tsx") || lp.endsWith(".js") || lp.endsWith(".jsx"),
    );
    const packageJson = this.first((_, lp) => baseName(lp) === "package.json");
    const testFile = this.first(
      (_, lp) =>
        lp.startsWith("test/") ||
        lp.startsWith("tests/") ||
        lp.startsWith("__tests__/") ||
        lp.includes(".test.") ||
        lp.includes(".spec."),
    );
    const tsConfig = this.first((_, lp) => {
      const b = baseName(lp);
      return b === "tsconfig.json" || b === "tsconfig.build.json";
    });
    const styleFile = this.first(
      (_, lp) =>
        lp.endsWith(".css") ||
        lp.endsWith(".scss") ||
        lp.endsWith(".sass") ||
        lp.endsWith(".less"),
    );

    if (sourceFile && packageJson) {
      this.add(
        "frontend.app",
        "frontend",
        "Frontend source code and a package manifest are present.",
        [sourceFile, packageJson],
      );
    }
    const fwMap: readonly (readonly [string, string])[] = [
      ["react", "react"],
      ["react-dom", "react"],
      ["vue", "vue"],
      ["svelte", "svelte"],
      ["@angular/core", "angular"],
    ];
    const addedFw = new Set<string>();
    for (const [dep, key] of fwMap) {
      if (this.dependencies.has(dep) && packageJson && !addedFw.has(key)) {
        addedFw.add(key);
        this.add(
          `frontend.framework.${key}`,
          "frontend",
          `Framework ${key} is declared as a project dependency.`,
          [packageJson],
        );
      }
    }
    if (testFile && packageJson) {
      const hasRunner = [
        "vitest",
        "jest",
        "@testing-library/react",
        "playwright",
        "@playwright/test",
        "cypress",
      ].some((r) => this.dependencies.has(r));
      if (hasRunner) {
        this.add(
          "frontend.testing",
          "testing",
          "Frontend automated tests use a recognized runner.",
          [testFile, packageJson],
        );
      }
    }
    if (styleFile) {
      this.add("frontend.styling", "frontend", "A styling system is present in source.", [
        styleFile,
      ]);
    }
    if (tsConfig && this.first((_, lp) => lp.endsWith(".ts") || lp.endsWith(".tsx"))) {
      this.add(
        "frontend.typescript",
        "frontend",
        "TypeScript is configured and used in source.",
        [tsConfig],
      );
    }
  }

  private react(): void {
    const isTestPath = (lp: string) =>
      lp.startsWith("test/") ||
      lp.startsWith("tests/") ||
      lp.startsWith("__tests__/") ||
      lp.includes(".test.") ||
      lp.includes(".spec.");

    const jsxSource =
      this.first((_, lp) => (lp.endsWith(".tsx") || lp.endsWith(".jsx")) && !isTestPath(lp)) ??
      this.first((_, lp) => lp.endsWith(".tsx") || lp.endsWith(".jsx"));
    const packageJson = this.first((_, lp) => baseName(lp) === "package.json");
    const testFile = this.first((_, lp) => isTestPath(lp));
    const tsConfig = this.first((_, lp) => {
      const b = baseName(lp);
      return b === "tsconfig.json" || b === "tsconfig.build.json";
    });
    const styleFile = this.first(
      (_, lp) =>
        lp.endsWith(".css") ||
        lp.endsWith(".scss") ||
        lp.endsWith(".sass") ||
        lp.endsWith(".less"),
    );
    const hasReact = this.dependencies.has("react") || this.dependencies.has("react-dom");

    if (jsxSource && packageJson && hasReact) {
      this.add(
        "react.app",
        "frontend",
        "React JSX/TSX source code and a package manifest declaring React are present.",
        [jsxSource, packageJson],
      );
    }
    if (hasReact && packageJson) {
      this.add("react.framework", "frontend", "React is declared as a project dependency.", [
        packageJson,
      ]);
    }
    if (testFile && packageJson) {
      const hasRunner = [
        "vitest",
        "jest",
        "@testing-library/react",
        "playwright",
        "@playwright/test",
        "cypress",
      ].some((r) => this.dependencies.has(r));
      if (hasRunner) {
        this.add(
          "react.testing",
          "testing",
          "React automated tests use a recognized runner.",
          [testFile, packageJson],
        );
      }
    }
    if (styleFile) {
      this.add("react.styling", "frontend", "A styling system is present in source.", [
        styleFile,
      ]);
    }
    if (tsConfig && this.first((_, lp) => lp.endsWith(".ts") || lp.endsWith(".tsx"))) {
      this.add(
        "react.typescript",
        "frontend",
        "TypeScript is configured and used in React source.",
        [tsConfig],
      );
    }
  }

  private devops(): void {
    const iac = this.first(
      (_, lp) =>
        lp.endsWith(".tf") ||
        lp.endsWith(".tf.json") ||
        lp.startsWith("terraform/") ||
        lp.startsWith("ansible/") ||
        ((lp.endsWith(".yml") || lp.endsWith(".yaml")) &&
          ["deployment", "service", "k8s", "kubernetes", "helm"].some((s) => lp.includes(s))),
    );
    const observability = this.first((_, lp) =>
      ["prometheus", "grafana", "datadog", "otel", "opentelemetry"].some((s) => lp.includes(s)),
    );
    const secrets = this.first((_, lp) => {
      const b = baseName(lp);
      return b === ".env.example" || b === ".env.sample" || lp.includes("secrets");
    });
    const servicing = this.first((_, lp) =>
      ["deployment", "service.yaml", "render.yaml", "vercel.json", "fly.toml", "helm"].some((s) =>
        lp.includes(s),
      ) || lp.startsWith(".github/workflows/"),
    );

    if (iac) {
      this.add("infrastructure.as_code", "infrastructure", "Infrastructure is managed as code.", [
        iac,
      ]);
    }
    if (observability) {
      this.add(
        "infrastructure.observability",
        "infrastructure",
        "Observability configuration is present.",
        [observability],
      );
    }
    if (secrets) {
      this.add(
        "infrastructure.secrets",
        "infrastructure",
        "Secret handling is defined without hard-coded credentials.",
        [secrets],
      );
    }
    if (servicing) {
      this.add(
        "infrastructure.servicing",
        "infrastructure",
        "Deployment or service configuration is present.",
        [servicing],
      );
    }
  }

  run(targetRole: SupportedRole): EvidenceItem[] {
    this.shared();
    if (targetRole === "python_backend_developer") this.python();
    else if (targetRole === "frontend_react_developer") this.react();
    else if (targetRole === "frontend_developer") this.frontend();
    else if (targetRole === "devops_engineer") this.devops();
    return this.items;
  }
}

export function analyzeRepository(
  inspection: RepositoryInspection,
  targetRole: SupportedRole,
): EvidenceItem[] {
  return new RepositoryAnalyzer(inspection).run(targetRole);
}

export function analyzeEvidence(
  snapshot: GitHubSnapshot,
  targetRole: SupportedRole,
): EvidenceSnapshot {
  const rubric = getRubric(targetRole);
  const sortedInspections = [...snapshot.inspections].sort((a, b) =>
    a.repository_full_name.localeCompare(b.repository_full_name),
  );
  const items = sortedInspections.flatMap((inspection) =>
    analyzeRepository(inspection, targetRole),
  );
  const techSet = new Set<string>();
  for (const inspection of snapshot.inspections) {
    for (const tech of extractTechnologies(inspection.dependencies, inspection.file_paths)) {
      techSet.add(tech);
    }
  }
  return {
    schema_version: EVIDENCE_SCHEMA_VERSION,
    analyzer_version: ANALYZER_VERSION,
    target_role: targetRole,
    rubric_version: rubric.version,
    repositories_analyzed: snapshot.inspections.length,
    technologies: Array.from(techSet).sort((a, b) => a.localeCompare(b)),
    items,
  };
}
