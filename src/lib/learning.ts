import type { LearningPlan, LearningRecommendation, ReportSnapshot, SupportedRole } from "./schemas";

export const LEARNING_SCHEMA_VERSION = "1";
export const MARKET_REVIEW_DATE = "2026-07-31";

const LEARNING_GENERATOR_VERSIONS: Record<SupportedRole, string> = {
  python_backend_developer: "python-backend-learning-v1",
  frontend_react_developer: "frontend-react-learning-v1",
  frontend_developer: "frontend-learning-v1",
  devops_engineer: "devops-learning-v1",
};

interface LearningDetail {
  outcomes: readonly string[];
  project_brief: string;
}

const ROLE_LEARNING: Record<string, LearningDetail> = {
  python: {
    outcomes: [
      "Structure an installable Python application",
      "Manage and lock runtime dependencies",
      "Expose one documented application entry point",
    ],
    project_brief: "Build a small typed Python service with repeatable local setup.",
  },
  api_framework: {
    outcomes: [
      "Design resource-oriented HTTP endpoints",
      "Validate request and response data with schemas",
      "Return stable client and server error payloads",
    ],
    project_brief: "Publish a FastAPI service with validation, error handling, and OpenAPI docs.",
  },
  testing: {
    outcomes: [
      "Separate unit and integration test boundaries",
      "Test both happy-path and failure scenarios",
      "Run deterministic tests with a single command",
    ],
    project_brief: "Add pytest coverage around the service's highest-risk behavior.",
  },
  database: {
    outcomes: [
      "Model persistent domain data cleanly",
      "Apply reversible schema migrations with Alembic",
      "Test transactions and constraint failures",
    ],
    project_brief: "Add PostgreSQL persistence and a migration-backed workflow.",
  },
  automation: {
    outcomes: [
      "Run formatting, typing, and tests in CI",
      "Cache dependencies without masking failures",
      "Protect main with reproducible automated checks",
    ],
    project_brief: "Create a GitHub Actions pipeline mirroring your local verify command.",
  },
  delivery: {
    outcomes: [
      "Build a minimal non-root container image",
      "Configure services through environment variables",
      "Verify health checks and graceful shutdown",
    ],
    project_brief: "Containerize the service and database with a health-checked Compose stack.",
  },
  documentation: {
    outcomes: [
      "Explain the problem and system architecture clearly",
      "Document setup and verification commands",
      "Record one deliberate engineering tradeoff",
    ],
    project_brief: "Rewrite the project README as a reproducible engineering handoff.",
  },
  "react.app": {
    outcomes: [
      "Scaffold an installable React application",
      "Declare and lock npm runtime dependencies",
      "Expose a clean src/ entry point",
    ],
    project_brief: "Build a small typed React application with repeatable local setup.",
  },
  "react.framework": {
    outcomes: [
      "Compose reusable React components",
      "Manage component state and user interactions",
      "Separate presentational and data-fetching boundaries",
    ],
    project_brief: "Publish a React component workflow with state and async loading states.",
  },
  "react.testing": {
    outcomes: [
      "Separate unit and interaction test boundaries",
      "Test rendering and real user interactions",
      "Run deterministic frontend tests with one command",
    ],
    project_brief: "Add Vitest or Jest with Testing Library around critical UI flows.",
  },
  "react.styling": {
    outcomes: [
      "Build reusable, themed components",
      "Use a consistent spacing and token system",
      "Keep styles scoped and maintainable",
    ],
    project_brief: "Adopt CSS Modules, Tailwind CSS, or Sass with documented design tokens.",
  },
  "react.typescript": {
    outcomes: [
      "Configure a strict TypeScript compiler",
      "Type props, state, and API payloads end to end",
      "Run type checks in your local verify script",
    ],
    project_brief: "Convert the core React data flow to strict TypeScript modules.",
  },
  "frontend.app": {
    outcomes: [
      "Scaffold an installable web frontend",
      "Declare and lock npm runtime dependencies",
      "Expose a clear dev/build entry point",
    ],
    project_brief: "Publish a focused frontend app with one-command setup.",
  },
  "frontend.framework": {
    outcomes: [
      "Adopt a modern component framework",
      "Structure reusable state and UI boundaries",
      "Document run and build steps clearly",
    ],
    project_brief: "Build an interactive app in React, Vue, Svelte, or Angular.",
  },
  "frontend.testing": {
    outcomes: [
      "Write deterministic component and interaction tests",
      "Cover happy paths and empty/error states",
      "Wire npm test as a single verification command",
    ],
    project_brief: "Add Vitest/Jest or Playwright coverage around key flows.",
  },
  "frontend.styling": {
    outcomes: [
      "Establish cohesive spacing, color, and typography tokens",
      "Support responsive mobile-to-desktop breakpoints",
      "Keep styling reusable across views",
    ],
    project_brief: "Introduce CSS Modules, Sass, or Tailwind CSS with reusable tokens.",
  },
  "frontend.typescript": {
    outcomes: [
      "Enable strict mode in tsconfig.json",
      "Type API responses and component contracts",
      "Run tsc --noEmit in CI",
    ],
    project_brief: "Migrate core application modules to strict TypeScript.",
  },
  "automation.github_actions": {
    outcomes: [
      "Run lint, type checks, and tests in CI",
      "Cache dependencies safely",
      "Fail fast on regressions across pull requests",
    ],
    project_brief: "Add a .github/workflows/ci.yml running lint, tests, and build.",
  },
  "delivery.container": {
    outcomes: [
      "Create a multi-stage production container image",
      "Run as a non-root user with pinned base images",
      "Document startup and health verification",
    ],
    project_brief: "Containerize the app and serve production artifacts cleanly.",
  },
  "documentation.project": {
    outcomes: [
      "Explain problem, architecture, and setup clearly",
      "Provide exact verify commands",
      "Highlight deliberate tradeoffs and limits",
    ],
    project_brief: "Write an engineering handoff README with architecture notes.",
  },
  "infrastructure.container": {
    outcomes: [
      "Design slim multi-stage Docker images",
      "Pin base image digests and run non-root",
      "Configure container health checks",
    ],
    project_brief: "Package a production service in Docker + Compose with health checks.",
  },
  "infrastructure.ci": {
    outcomes: [
      "Automate lint, security, test, and build checks",
      "Enforce branch protections on pull requests",
      "Cache layers and dependencies reliably",
    ],
    project_brief: "Publish a reusable GitHub Actions workflow pipeline.",
  },
  "infrastructure.as_code": {
    outcomes: [
      "Provision cloud resources declaratively",
      "Structure reusable modules and state boundaries",
      "Document plan/apply safety workflow",
    ],
    project_brief: "Commit a Terraform or Kubernetes manifest defining reproducible infra.",
  },
  "infrastructure.observability": {
    outcomes: [
      "Emit structured logs and core latency/error metrics",
      "Wire Prometheus scraping or OpenTelemetry export",
      "Define actionable alert thresholds",
    ],
    project_brief: "Add metrics export plus Prometheus/Grafana config to a service repo.",
  },
  "infrastructure.secrets": {
    outcomes: [
      "Keep all credentials out of source control",
      "Provide sanitized .env.example templates",
      "Document runtime secret injection",
    ],
    project_brief: "Add safe environment validation and a committed .env.example contract.",
  },
  "infrastructure.servicing": {
    outcomes: [
      "Codify repeatable deployment descriptors",
      "Document rollout and rollback steps",
      "Enforce readiness/liveness probes",
    ],
    project_brief: "Add deployment manifests (Kubernetes, Render, or Compose) with runbooks.",
  },
};

function marketSignal(priority: number, role: SupportedRole): LearningRecommendation {
  if (role === "frontend_react_developer" || role === "frontend_developer") {
    return {
      priority,
      kind: "market_signal",
      title: "Production web performance & type-safe architecture",
      rationale:
        "GitHub Octoverse 2025 data shows TypeScript and JavaScript anchoring modern web engineering, shifting focus toward bundle discipline, accessibility, and reproducible builds. Treated strictly as a dated market signal — never verified evidence.",
      learning_outcomes: [
        "Optimize bundle size, Core Web Vitals, and initial render cost",
        "Type shared state and API contracts end to end",
        "Add error boundaries, monitoring, and accessibility checks",
        "Ship with reproducible CI builds and automated deployment",
      ],
      project_brief:
        "Extend a frontend project with strict typed API integration, interaction tests, and performance instrumentation.",
      evidence_to_publish: [
        "Typed components and API contracts",
        "Interaction and accessibility tests",
        "Performance and error-handling notes",
        "Reproducible build and run instructions",
      ],
      source_label: "GitHub Octoverse 2025",
      source_url:
        "https://github.blog/news-insights/octoverse/what-the-fastest-growing-tools-reveal-about-how-software-is-being-built/",
      reviewed_on: MARKET_REVIEW_DATE,
    };
  }
  if (role === "devops_engineer") {
    return {
      priority,
      kind: "market_signal",
      title: "Supply-chain security & OpenTelemetry observability",
      rationale:
        "Platform engineering teams increasingly prioritize reproducible builds, pinned CI actions, and vendor-neutral OpenTelemetry tracing. Treated strictly as a dated market signal — never verified evidence.",
      learning_outcomes: [
        "Instrument services with OpenTelemetry traces and metrics",
        "Pin GitHub Actions and container images by digest",
        "Automate SBOM generation and dependency scanning",
        "Document SLOs and incident rollback procedures",
      ],
      project_brief:
        "Build a reference service repo with Terraform, Docker Compose, OpenTelemetry export, and automated CI security checks.",
      evidence_to_publish: [
        "IaC manifests with plan/apply docs",
        "Telemetry collector config",
        "Pinned CI workflow with security scan",
        "Runbook with rollback guide",
      ],
      source_label: "GitHub Octoverse 2025",
      source_url:
        "https://github.blog/news-insights/octoverse/what-the-fastest-growing-tools-reveal-about-how-software-is-being-built/",
      reviewed_on: MARKET_REVIEW_DATE,
    };
  }
  return {
    priority,
    kind: "market_signal",
    title: "Production AI service integration",
    rationale:
      "GitHub Octoverse 2025 data shows Python anchoring new AI projects, with hiring focus shifting toward production packaging, typed service boundaries, and evaluation suites. Treated strictly as a dated market signal — never verified evidence.",
    learning_outcomes: [
      "Wrap model providers behind typed service interfaces",
      "Add timeouts, retries, cost limits, and safe error handling",
      "Evaluate output quality with deterministic test fixtures",
      "Instrument latency, failure rates, and token usage",
    ],
    project_brief:
      "Extend a FastAPI service with an AI-backed endpoint, deterministic evaluation tests, failure controls, and telemetry.",
    evidence_to_publish: [
      "Typed API route and provider adapter",
      "Evaluation and failure-path tests",
      "Security, privacy, and cost notes",
      "Container and run instructions",
    ],
    source_label: "GitHub Octoverse 2025",
    source_url:
      "https://github.blog/news-insights/octoverse/what-the-fastest-growing-tools-reveal-about-how-software-is-being-built/",
    reviewed_on: MARKET_REVIEW_DATE,
  };
}

export function generateLearningPlan(report: ReportSnapshot): LearningPlan {
  const recommendations: LearningRecommendation[] = report.actions.map((action, index) => {
    const detail = ROLE_LEARNING[action.requirement] ?? {
      outcomes: ["Implement the missing capability cleanly", "Verify behavior with tests", "Document setup and tradeoffs"],
      project_brief: action.rationale,
    };
    return {
      priority: index + 1,
      kind: "role_gap",
      title: action.title,
      rationale: action.rationale,
      learning_outcomes: [...detail.outcomes],
      project_brief: detail.project_brief,
      evidence_to_publish: [...action.evidence_needed],
    };
  });

  recommendations.push(marketSignal(recommendations.length + 1, report.target_role));

  return {
    schema_version: LEARNING_SCHEMA_VERSION,
    generator_version: LEARNING_GENERATOR_VERSIONS[report.target_role],
    target_role: report.target_role,
    recommendations,
  };
}
