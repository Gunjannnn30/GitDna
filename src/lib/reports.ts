import { getRubric } from "./rubrics";
import type {
  EvidenceItem,
  EvidenceSnapshot,
  EvidenceSource,
  ReportAction,
  ReportGap,
  ReportSnapshot,
  ReportStrength,
  SupportedRole,
} from "./schemas";

export const REPORT_SCHEMA_VERSION = "1";

const REPORT_VERSIONS: Record<SupportedRole, string> = {
  python_backend_developer: "python-backend-report-v1",
  frontend_react_developer: "frontend-react-report-v1",
  frontend_developer: "frontend-report-v1",
  devops_engineer: "devops-report-v1",
};

function uniqueSources(items: EvidenceItem[]): EvidenceSource[] {
  const seen = new Map<string, EvidenceSource>();
  for (const item of items) {
    for (const source of item.sources) {
      const key = `${source.repository}::${source.path}`;
      if (!seen.has(key)) seen.set(key, source);
    }
  }
  return Array.from(seen.values()).sort((a, b) =>
    `${a.repository}/${a.path}`.localeCompare(`${b.repository}/${b.path}`),
  );
}

export function alignmentLabel(requirementsMet: number, requirementsTotal: number): string {
  if (requirementsMet === requirementsTotal) return "Well-evidenced role alignment";
  if (requirementsMet >= Math.max(1, Math.floor(requirementsTotal / 2))) {
    return "Developing role alignment";
  }
  return "Foundational role alignment";
}

export function generateReport(
  evidence: EvidenceSnapshot,
  collectionStatus: "completed" | "partial",
  warning: string | null = null,
): ReportSnapshot {
  const rubric = getRubric(evidence.target_role);
  const strengths: ReportStrength[] = [];
  const gaps: ReportGap[] = [];
  const actions: ReportAction[] = [];

  for (const req of rubric.requirements) {
    const matches = evidence.items.filter((item) => req.evidence_keys.includes(item.key));
    if (matches.length > 0) {
      const repos = Array.from(new Set(matches.map((m) => m.repository))).sort();
      const repoWord = repos.length === 1 ? "repository" : "repositories";
      strengths.push({
        requirement: req.key,
        title: req.title,
        summary: `${req.description} Verified in ${repos.length} ${repoWord}.`,
        repositories: repos,
        sources: uniqueSources(matches),
      });
      continue;
    }

    gaps.push({
      requirement: req.key,
      title: req.title,
      explanation:
        collectionStatus === "partial"
          ? `${req.description} This was not verified in the available inspection data.`
          : `${req.description} No matching repository evidence was found.`,
    });

    actions.push({
      priority: actions.length + 1,
      requirement: req.key,
      title: req.action_title,
      rationale: req.action_detail,
      evidence_needed: [...req.evidence_needed],
      solution: req.solution || null,
      template: req.template,
    });
  }

  return {
    schema_version: REPORT_SCHEMA_VERSION,
    report_version: REPORT_VERSIONS[evidence.target_role],
    analyzer_version: evidence.analyzer_version,
    rubric_version: evidence.rubric_version,
    target_role: evidence.target_role,
    collection_status: collectionStatus,
    warning,
    alignment_label: alignmentLabel(strengths.length, rubric.requirements.length),
    requirements_met: strengths.length,
    requirements_total: rubric.requirements.length,
    tech_stack: evidence.technologies,
    strengths,
    gaps,
    actions,
  };
}
