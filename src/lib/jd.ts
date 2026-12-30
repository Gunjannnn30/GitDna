import type { EvidenceSnapshot, EvidenceSource, JdAlignment, JdSkillMatch } from "./schemas";

export const JD_SCHEMA_VERSION = "1";
export const JD_ANALYZER_VERSION = "jd-github-alignment-v1";
export const JD_MIN_CHARACTERS = 40;
export const JD_MAX_CHARACTERS = 200_000;

interface JdSkillRule {
  name: string;
  patterns: readonly RegExp[];
  evidence_keys: readonly string[];
}

const JD_SKILL_RULES: readonly JdSkillRule[] = [
  { name: "Python", patterns: [/\bpython(?:\s*3)?\b/gi], evidence_keys: ["python.project"] },
  { name: "FastAPI", patterns: [/\bfastapi\b/gi], evidence_keys: ["api.framework.fastapi"] },
  { name: "Django", patterns: [/\bdjango\b/gi], evidence_keys: ["api.framework.django"] },
  { name: "Flask", patterns: [/\bflask\b/gi], evidence_keys: ["api.framework.flask"] },
  {
    name: "REST API development",
    patterns: [/\brest(?:ful)?\b/gi, /\bapi(?:s)?\s+(?:development|design|integration)\b/gi, /\bbackend\b/gi],
    evidence_keys: ["api.framework.fastapi", "api.framework.django", "api.framework.flask"],
  },
  {
    name: "Automated testing",
    patterns: [
      /\bunit\s+tests?\b/gi,
      /\bintegration\s+tests?\b/gi,
      /\bautomated?\s+tests?\b/gi,
      /\btest\s+coverage\b/gi,
      /\btdd\b/gi,
      /\bpytest\b/gi,
      /\bvitest\b/gi,
      /\bjest\b/gi,
      /\bplaywright\b/gi,
    ],
    evidence_keys: ["testing.pytest", "react.testing", "frontend.testing"],
  },
  {
    name: "Database engineering",
    patterns: [/\bpostgres(?:ql)?\b/gi, /\bsqlalchemy\b/gi, /\balembic\b/gi, /\bsql\b/gi, /\borm\b/gi, /\bmongodb\b/gi],
    evidence_keys: ["database.tooling"],
  },
  {
    name: "CI/CD pipelines",
    patterns: [/\bci\/?cd\b/gi, /\bcontinuous\s+integration\b/gi, /\bgithub actions\b/gi, /\bpipelines?\b/gi],
    evidence_keys: ["automation.github_actions"],
  },
  {
    name: "Container delivery",
    patterns: [/\bdocker\b/gi, /\bkubernetes\b/gi, /\bk8s\b/gi, /\bcontainers?\b/gi],
    evidence_keys: ["delivery.container"],
  },
  {
    name: "React",
    patterns: [/\breact(?:\.?js)?\b/gi, /\bnext\.?js\b/gi],
    evidence_keys: ["react.framework", "react.app", "frontend.framework.react"],
  },
  {
    name: "TypeScript",
    patterns: [/\btypescript\b/gi],
    evidence_keys: ["react.typescript", "frontend.typescript"],
  },
  {
    name: "Frontend engineering",
    patterns: [/\bfront[- ]?end\b/gi, /\bspa\b/gi, /\bresponsive\s+(?:design|web)\b/gi, /\bui\s+(?:development|engineering)\b/gi],
    evidence_keys: ["frontend.app", "react.app"],
  },
  {
    name: "CSS and styling systems",
    patterns: [/\bcss\b/gi, /\bscss\b/gi, /\bsass\b/gi, /\btailwind\b/gi, /\bstyling\b/gi],
    evidence_keys: ["react.styling", "frontend.styling"],
  },
  {
    name: "Infrastructure as code",
    patterns: [/\bterraform\b/gi, /\biac\b/gi, /\binfrastructure\s+as\s+code\b/gi, /\bcloudformation\b/gi, /\bansible\b/gi],
    evidence_keys: ["infrastructure.as_code"],
  },
  {
    name: "Observability",
    patterns: [/\bmonitoring\b/gi, /\bobservability\b/gi, /\bgrafana\b/gi, /\bprometheus\b/gi, /\bopentelemetry\b/gi],
    evidence_keys: ["infrastructure.observability"],
  },
  {
    name: "Project documentation",
    patterns: [/\bdocumentation\b/gi, /\btechnical\s+writing\b/gi, /\brfcs?\b/gi, /\badrs?\b/gi],
    evidence_keys: ["documentation.project"],
  },
];

export const CAPABILITY_LABELS: Record<string, string> = {
  "python.project": "Python projects",
  "api.framework.fastapi": "FastAPI services",
  "api.framework.django": "Django apps",
  "api.framework.flask": "Flask apps",
  "testing.pytest": "Pytest suites",
  "database.tooling": "Database tooling",
  "automation.github_actions": "GitHub Actions CI",
  "delivery.container": "Container delivery",
  "documentation.project": "Project docs",
  "frontend.app": "Frontend apps",
  "frontend.framework.react": "React",
  "frontend.framework.vue": "Vue",
  "frontend.framework.svelte": "Svelte",
  "frontend.framework.angular": "Angular",
  "frontend.testing": "Frontend test runners",
  "frontend.styling": "Styling systems",
  "frontend.typescript": "TypeScript",
  "react.app": "React components",
  "react.framework": "React",
  "react.testing": "React tests",
  "react.styling": "Component styling",
  "react.typescript": "TypeScript React",
  "infrastructure.as_code": "Infrastructure as code",
  "infrastructure.observability": "Observability configs",
  "infrastructure.secrets": "Secret handling",
  "infrastructure.servicing": "Deployment configs",
};

export function validateJdText(text: string): { valid: boolean; cleaned: string; error?: string } {
  const cleaned = text.trim();
  if (cleaned.length < JD_MIN_CHARACTERS) {
    return {
      valid: false,
      cleaned,
      error: `Enter at least ${JD_MIN_CHARACTERS} characters from a job description to check skill fit.`,
    };
  }
  if (cleaned.length > JD_MAX_CHARACTERS) {
    return {
      valid: false,
      cleaned,
      error: `Job description exceeds the ${JD_MAX_CHARACTERS.toLocaleString()}-character limit.`,
    };
  }
  return { valid: true, cleaned };
}

function countMentions(patterns: readonly RegExp[], text: string): number {
  let count = 0;
  for (const p of patterns) {
    const matches = text.match(p);
    if (matches) count += matches.length;
  }
  return count;
}

export function alignJdToEvidence(
  githubUsername: string,
  jdText: string,
  evidence: EvidenceSnapshot,
): JdAlignment {
  const byKey = new Map<string, EvidenceSource[]>();
  for (const item of evidence.items) {
    const list = byKey.get(item.key) ?? [];
    list.push(...item.sources);
    byKey.set(item.key, list);
  }

  const skills: JdSkillMatch[] = [];
  for (const rule of JD_SKILL_RULES) {
    const mentions = countMentions(rule.patterns, jdText);
    if (mentions === 0) continue;
    const dedup = new Map<string, EvidenceSource>();
    for (const key of rule.evidence_keys) {
      for (const s of byKey.get(key) ?? []) {
        dedup.set(`${s.repository}::${s.path}`, s);
      }
    }
    const sources = Array.from(dedup.values());
    skills.push({
      skill: rule.name,
      mentions,
      status: sources.length > 0 ? "verified" : "unverified",
      evidence_sources: sources,
    });
  }

  skills.sort((a, b) => {
    if (a.status !== b.status) return a.status === "unverified" ? -1 : 1;
    if (a.mentions !== b.mentions) return b.mentions - a.mentions;
    return a.skill.localeCompare(b.skill);
  });

  const verified = skills.filter((s) => s.status === "verified");
  const missing = skills.filter((s) => s.status === "unverified");

  let summary: string;
  if (skills.length === 0) {
    summary =
      "No recognizable technical requirements were found in this job description. Paste a section that lists required skills or stack.";
  } else if (verified.length > 0 && missing.length > 0) {
    summary = `Public GitHub work verifies ${verified.length} of ${skills.length} demanded skills. Highest-priority gaps to close: ${missing
      .slice(0, 3)
      .map((s) => s.skill)
      .join(", ")}.`;
  } else if (verified.length > 0) {
    summary = `Public GitHub work verifies all ${verified.length} recognized demands from this job description.`;
  } else {
    summary = `None of the recognized job-description demands are verified by current public GitHub evidence yet. Close ${missing
      .slice(0, 3)
      .map((s) => s.skill)
      .join(", ")} first.`;
  }

  return {
    schema_version: JD_SCHEMA_VERSION,
    analyzer_version: JD_ANALYZER_VERSION,
    github_username: githubUsername,
    requirements_considered: skills.length,
    skills,
    verified_count: verified.length,
    missing_skills: missing.map((s) => s.skill),
    suggested_summary: summary,
    guidance: [
      "Verified skills link directly to the public files that support them.",
      "Skills needing evidence are sorted by how often they appear in the job description (mention count, not importance).",
      "Add a small public project for a missing skill and re-run this check to update coverage.",
    ],
  };
}

export function capabilityHighlightsFromKeys(evidenceKeys: string[], limit = 6): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const key of evidenceKeys) {
    const label = CAPABILITY_LABELS[key];
    if (label && !seen.has(label)) {
      seen.add(label);
      out.push(label);
      if (out.length >= limit) break;
    }
  }
  return out;
}

export const SAMPLE_JDS: Array<{ label: string; text: string }> = [
  {
    label: "Senior Python Backend",
    text: `Senior Python Backend Engineer
We are looking for a backend engineer experienced with Python 3 and FastAPI to design scalable REST APIs.
Requirements:
- Strong Python and FastAPI experience building RESTful services
- PostgreSQL, SQLAlchemy, and Alembic schema migrations
- Automated unit tests and integration tests with pytest and solid test coverage
- CI/CD pipelines using GitHub Actions and Docker containers in production
- Clear technical documentation and ADRs for architecture decisions
Nice to have: Kubernetes and observability with Prometheus / Grafana.`,
  },
  {
    label: "React / TypeScript Frontend",
    text: `Frontend Engineer (React & TypeScript)
Join our product team building responsive web applications and design systems.
Requirements:
- Deep experience with React, Next.js, and strict TypeScript
- Modern styling systems using Tailwind CSS or CSS Modules
- Automated testing with Vitest, Jest, or Playwright covering critical UI flows
- Familiarity with GitHub Actions CI/CD pipelines and Docker builds
- Strong technical writing and component documentation`,
  },
  {
    label: "Platform / DevOps Engineer",
    text: `Platform & DevOps Engineer
Own reliable cloud infrastructure, developer delivery pipelines, and observability.
Requirements:
- Production Docker containers and Kubernetes (k8s) orchestration
- Infrastructure as Code with Terraform and Ansible
- CI/CD automation via GitHub Actions pipelines
- Observability stack using Prometheus, Grafana, and OpenTelemetry
- Clear runbooks and operational documentation`,
  },
];
