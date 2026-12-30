import type { CvAlignment, CvSkillAlignment, EvidenceSnapshot, EvidenceSource } from "./schemas";

export const CV_SCHEMA_VERSION = "1";
export const CV_ANALYZER_VERSION = "cv-github-alignment-v1";

interface CvSkillRule {
  name: string;
  patterns: readonly RegExp[];
  evidence_keys: readonly string[];
}

const CV_SKILL_RULES: readonly CvSkillRule[] = [
  { name: "Python", patterns: [/\bpython\b/i], evidence_keys: ["python.project"] },
  { name: "FastAPI", patterns: [/\bfastapi\b/i], evidence_keys: ["api.framework.fastapi"] },
  { name: "Django", patterns: [/\bdjango\b/i], evidence_keys: ["api.framework.django"] },
  { name: "Flask", patterns: [/\bflask\b/i], evidence_keys: ["api.framework.flask"] },
  { name: "Pytest", patterns: [/\bpytest\b/i], evidence_keys: ["testing.pytest"] },
  {
    name: "Database engineering",
    patterns: [/\bpostgres(?:ql)?\b/i, /\bsqlalchemy\b/i, /\balembic\b/i, /\bmongodb\b/i],
    evidence_keys: ["database.tooling"],
  },
  {
    name: "React",
    patterns: [/\breact(?:\.?js)?\b/i, /\bnext\.?js\b/i],
    evidence_keys: ["react.framework", "react.app", "frontend.framework.react"],
  },
  {
    name: "TypeScript",
    patterns: [/\btypescript\b/i],
    evidence_keys: ["react.typescript", "frontend.typescript"],
  },
  {
    name: "Frontend testing",
    patterns: [/\bvitest\b/i, /\bjest\b/i, /\bplaywright\b/i, /\bcypress\b/i, /\btesting library\b/i],
    evidence_keys: ["react.testing", "frontend.testing"],
  },
  {
    name: "Styling systems",
    patterns: [/\btailwind\b/i, /\bscss\b/i, /\bsass\b/i, /\bcss\b/i],
    evidence_keys: ["react.styling", "frontend.styling"],
  },
  {
    name: "GitHub Actions CI",
    patterns: [/\bgithub actions\b/i, /\bci\/?cd\b/i],
    evidence_keys: ["automation.github_actions"],
  },
  {
    name: "Container delivery",
    patterns: [/\bdocker\b/i, /\bkubernetes\b/i, /\bk8s\b/i],
    evidence_keys: ["delivery.container"],
  },
  {
    name: "Infrastructure as code",
    patterns: [/\bterraform\b/i, /\bansible\b/i, /\bcloudformation\b/i],
    evidence_keys: ["infrastructure.as_code"],
  },
  {
    name: "Observability",
    patterns: [/\bprometheus\b/i, /\bgrafana\b/i, /\bopentelemetry\b/i, /\bdatadog\b/i],
    evidence_keys: ["infrastructure.observability"],
  },
  {
    name: "Documentation",
    patterns: [/\btechnical writing\b/i, /\bdocumentation\b/i, /\bopenapi\b/i],
    evidence_keys: ["documentation.project"],
  },
];

export function alignCvToEvidence(
  githubUsername: string,
  sourceFilename: string,
  cvText: string,
  evidence: EvidenceSnapshot,
): CvAlignment {
  const byKey = new Map<string, EvidenceSource[]>();
  for (const item of evidence.items) {
    const list = byKey.get(item.key) ?? [];
    list.push(...item.sources);
    byKey.set(item.key, list);
  }

  const skills: CvSkillAlignment[] = [];
  for (const rule of CV_SKILL_RULES) {
    if (!rule.patterns.some((p) => p.test(cvText))) continue;
    const dedup = new Map<string, EvidenceSource>();
    for (const key of rule.evidence_keys) {
      for (const s of byKey.get(key) ?? []) {
        dedup.set(`${s.repository}::${s.path}`, s);
      }
    }
    const sources = Array.from(dedup.values());
    skills.push({
      skill: rule.name,
      status: sources.length > 0 ? "verified" : "self_reported_unverified",
      evidence_sources: sources,
    });
  }

  const verified = skills.filter((s) => s.status === "verified").map((s) => s.skill);
  const unverified = skills.filter((s) => s.status === "self_reported_unverified").map((s) => s.skill);

  const summary =
    verified.length > 0
      ? `Public GitHub work verifies ${verified.join(", ")}.`
      : "The uploaded CV has no matched skills verified by the current GitHub analysis snapshot.";

  const guidance = [
    "Highlight verified skills in your profile README and link their exact repository evidence.",
    "Keep CV-only skills separate from verified claims until a public project demonstrates them.",
  ];
  if (unverified.length > 0) {
    guidance.push(`Publish reviewable public evidence for: ${unverified.join(", ")}.`);
  }

  return {
    schema_version: CV_SCHEMA_VERSION,
    analyzer_version: CV_ANALYZER_VERSION,
    github_username: githubUsername,
    source_filename: sourceFilename.slice(0, 255),
    skills,
    suggested_summary: summary,
    guidance,
  };
}
