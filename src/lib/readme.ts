import { roleLabel } from "./rubrics";
import type {
  EvidenceSource,
  ReadmeDraft,
  ReadmeRepository,
  ReadmeStyle,
  ReportSnapshot,
  SupportedRole,
} from "./schemas";

export const README_SCHEMA_VERSION = "1";
export const README_GENERATOR_VERSION = "evidence-readme-v2";
export const README_STYLES: readonly ReadmeStyle[] = ["minimal", "badges", "centered"];

const ROLE_SUMMARIES: Record<SupportedRole, readonly [string, string]> = {
  python_backend_developer: [
    "Python backend developer",
    "Building toward Python backend development",
  ],
  frontend_react_developer: [
    "React frontend developer",
    "Building toward React frontend development",
  ],
  frontend_developer: ["Frontend developer", "Building toward frontend development"],
  devops_engineer: ["DevOps engineer", "Building toward DevOps & platform engineering"],
};

function badgeUrl(label: string, message: string, color = "0284c7"): string {
  const esc = (s: string) =>
    encodeURIComponent(s.trim().replaceAll("-", "--").replaceAll("_", "__")).replaceAll("%20", "_");
  return label
    ? `https://img.shields.io/badge/${esc(label)}-${esc(message)}-${color}`
    : `https://img.shields.io/badge/${esc(message)}-${color}`;
}

function uniqueEvidenceSources(report: ReportSnapshot): EvidenceSource[] {
  const seen = new Map<string, EvidenceSource>();
  for (const strength of report.strengths) {
    for (const s of strength.sources) {
      seen.set(`${s.repository}::${s.path}`, s);
    }
  }
  return Array.from(seen.values()).sort((a, b) =>
    `${a.repository}/${a.path}`.localeCompare(`${b.repository}/${b.path}`),
  );
}

function renderTechBadges(report: ReportSnapshot, max = 8): string {
  return report.tech_stack
    .slice(0, max)
    .map((tech) => `![${tech}](${badgeUrl("tech", tech, "0f172a")})`)
    .join(" ");
}

function renderMetaBadges(username: string): string {
  return [
    `![open source](${badgeUrl("", "open source", "16a34a")})`,
    `![focus](${badgeUrl("focus", "verified evidence", "0284c7")})`,
    `![GitHub](https://img.shields.io/badge/GitHub-%40${encodeURIComponent(username)}-181717?logo=github)`,
  ].join(" ");
}

export function generateProfileReadme(
  username: string,
  report: ReportSnapshot,
  style: ReadmeStyle = "minimal",
): ReadmeDraft {
  const [roleName, aspiration] = ROLE_SUMMARIES[report.target_role] ?? [
    roleLabel(report.target_role),
    `Building toward ${roleLabel(report.target_role)}`,
  ];

  const profileSummary =
    report.strengths.length > 0
      ? `${roleName} with public project evidence across ${report.strengths
          .slice(0, 3)
          .map((s) => s.title.toLowerCase())
          .join(", ")}.`
      : `${aspiration} through public, reviewable projects.`;

  const repoMap = new Map<string, Set<string>>();
  for (const strength of report.strengths) {
    for (const repo of strength.repositories) {
      const set = repoMap.get(repo) ?? new Set<string>();
      set.add(strength.title);
      repoMap.set(repo, set);
    }
  }

  const repositories: ReadmeRepository[] = Array.from(repoMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, set]) => ({
      name,
      url: `https://github.com/${name}`,
      evidence: Array.from(set).sort(),
    }));

  const sources = uniqueEvidenceSources(report);
  const lines: string[] = [];

  if (style === "centered") {
    lines.push(
      `<div align="center">`,
      "",
      `## ${username}`,
      "",
      profileSummary,
      "",
      renderMetaBadges(username),
      "",
    );
    if (report.tech_stack.length > 0) {
      lines.push(renderTechBadges(report), "");
    }
    lines.push(
      `![GitHub stats](https://github-readme-stats.vercel.app/api?username=${encodeURIComponent(
        username,
      )}&show_icons=true&hide_border=true&theme=tokyonight)`,
      "",
      `![Top languages](https://github-readme-stats.vercel.app/api/top-langs/?username=${encodeURIComponent(
        username,
      )}&layout=compact&hide_border=true&theme=tokyonight)`,
      "",
      `</div>`,
      "",
    );
  } else {
    lines.push(`# ${username}`, "", profileSummary, "");
    if (style === "badges") {
      lines.push(renderMetaBadges(username), "");
      if (report.tech_stack.length > 0) {
        lines.push(renderTechBadges(report), "");
      }
    }
  }

  if (repositories.length > 0) {
    lines.push("## Selected projects", "");
    for (const repo of repositories.slice(0, 5)) {
      lines.push(`- [${repo.name}](${repo.url}) — ${repo.evidence.join(", ")}`);
    }
    lines.push("");
  }

  if (report.strengths.length > 0) {
    lines.push("## Engineering evidence", "");
    for (const s of report.strengths) {
      const first = s.sources[0];
      lines.push(`- [${s.title}](${first.url}) — ${s.summary}`);
    }
    lines.push("");
  }

  if (report.actions.length > 0) {
    lines.push("## Currently strengthening", "");
    for (const a of report.actions.slice(0, 3)) {
      lines.push(`- **${a.title}** — ${a.rationale}`);
    }
    lines.push("");
  }

  lines.push(
    "## Connect",
    "",
    `- GitHub: https://github.com/${username}`,
    "",
    "<!-- Generated by GitDNA from public repository evidence. Review before publishing. -->",
  );

  return {
    schema_version: README_SCHEMA_VERSION,
    generator_version: README_GENERATOR_VERSION,
    github_username: username,
    style,
    repositories,
    evidence_sources: sources,
    markdown: lines.join("\n"),
  };
}
