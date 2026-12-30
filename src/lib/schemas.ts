export const USERNAME_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;

export const SUPPORTED_ROLES = [
  "python_backend_developer",
  "frontend_react_developer",
  "frontend_developer",
  "devops_engineer",
] as const;

export type SupportedRole = (typeof SUPPORTED_ROLES)[number];

export type AnalysisStatus = "completed" | "partial" | "failed";

export function isSupportedRole(value: string): value is SupportedRole {
  return (SUPPORTED_ROLES as readonly string[]).includes(value);
}

export function validateUsername(value: string): string | null {
  const cleaned = value.trim().replace(/^@+/, "").toLowerCase();
  if (!cleaned) return "Enter a GitHub username.";
  if (!USERNAME_PATTERN.test(cleaned) || cleaned.includes("--")) {
    return "Invalid GitHub username format.";
  }
  return null;
}

export interface GitHubProfile {
  login: string;
  id: number;
  avatar_url: string;
  html_url: string;
  name: string | null;
  company: string | null;
  blog: string | null;
  location: string | null;
  bio: string | null;
  public_repos: number;
  followers: number;
  following: number;
  created_at: string;
  updated_at: string;
}

export interface GitHubRepository {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  fork: boolean;
  archived: boolean;
  disabled: boolean;
  language: string | null;
  license_name: string | null;
  topics: string[];
  languages: Record<string, number>;
  size: number;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  default_branch: string;
  created_at: string;
  updated_at: string;
  pushed_at: string | null;
}

export interface RepositoryInspection {
  repository_full_name: string;
  default_branch: string;
  file_paths: string[];
  tree_truncated: boolean;
  manifest_paths: string[];
  dependencies: string[];
}

export interface NotableCommit {
  message: string;
  repository: string;
  url: string | null;
  occurred_at: string;
  kind: CommitKind;
}

export type CommitKind =
  | "feature"
  | "fix"
  | "performance"
  | "refactor"
  | "tests"
  | "docs"
  | "general"
  | "noise";

export interface MergedPullRequest {
  title: string;
  repository: string;
  url: string | null;
  occurred_at: string;
}

export interface ActivityInsights {
  schema_version: string;
  sample_start: string | null;
  sample_end: string | null;
  commits_analyzed: number;
  meaningful_commits: number;
  noise_filtered: number;
  features_shipped: number;
  fixes_landed: number;
  tests_and_docs: number;
  refactors: number;
  merged_pull_requests: MergedPullRequest[];
  opened_pull_requests: number;
  issues_opened: number;
  repositories_touched: string[];
  open_source_share: number;
  notable_commits: NotableCommit[];
}

export interface GitHubSnapshot {
  profile: GitHubProfile;
  repositories: GitHubRepository[];
  inspections: RepositoryInspection[];
  activity: ActivityInsights | null;
  organizations: string[];
  rate_limit_remaining: number | null;
  rate_limit_reset: number | null;
  fetched_at: string;
  data_origin: "live" | "cached" | "snapshot";
  cached_from_origin?: "live" | "snapshot";
  collection_status?: "completed" | "partial";
  warning?: string | null;
  fallback_reason?: "rate_limit" | "secondary_rate_limit" | "network" | null;
}

export interface EvidenceSource {
  repository: string;
  path: string;
  url: string;
}

export interface EvidenceItem {
  key: string;
  category: string;
  claim: string;
  repository: string;
  sources: EvidenceSource[];
}

export interface EvidenceSnapshot {
  schema_version: string;
  analyzer_version: string;
  target_role: SupportedRole;
  rubric_version: string;
  repositories_analyzed: number;
  technologies: string[];
  items: EvidenceItem[];
}

export interface ReportStrength {
  requirement: string;
  title: string;
  summary: string;
  repositories: string[];
  sources: EvidenceSource[];
}

export interface ReportGap {
  requirement: string;
  title: string;
  explanation: string;
}

export interface ReportAction {
  priority: number;
  requirement: string;
  title: string;
  rationale: string;
  evidence_needed: string[];
  solution: string | null;
  template: string | null;
}

export interface ReportSnapshot {
  schema_version: string;
  report_version: string;
  analyzer_version: string;
  rubric_version: string;
  target_role: SupportedRole;
  collection_status: "completed" | "partial";
  warning: string | null;
  alignment_label: string;
  requirements_met: number;
  requirements_total: number;
  tech_stack: string[];
  strengths: ReportStrength[];
  gaps: ReportGap[];
  actions: ReportAction[];
}

export interface AnalysisBundle {
  id: string;
  github_username: string;
  target_role: SupportedRole;
  status: "completed" | "partial";
  created_at: string;
  snapshot: GitHubSnapshot;
  evidence: EvidenceSnapshot;
  report: ReportSnapshot;
}

export type ReadmeStyle = "minimal" | "badges" | "centered";

export interface ReadmeRepository {
  name: string;
  url: string;
  evidence: string[];
}

export interface ReadmeDraft {
  schema_version: string;
  generator_version: string;
  github_username: string;
  style: ReadmeStyle;
  repositories: ReadmeRepository[];
  evidence_sources: EvidenceSource[];
  markdown: string;
}

export interface LearningRecommendation {
  priority: number;
  kind: "role_gap" | "market_signal";
  title: string;
  rationale: string;
  learning_outcomes: string[];
  project_brief: string;
  evidence_to_publish: string[];
  source_label?: string;
  source_url?: string;
  reviewed_on?: string;
}

export interface LearningPlan {
  schema_version: string;
  generator_version: string;
  target_role: SupportedRole;
  recommendations: LearningRecommendation[];
}

export interface JdSkillMatch {
  skill: string;
  mentions: number;
  status: "verified" | "unverified";
  evidence_sources: EvidenceSource[];
}

export interface JdAlignment {
  schema_version: string;
  analyzer_version: string;
  github_username: string;
  requirements_considered: number;
  skills: JdSkillMatch[];
  verified_count: number;
  missing_skills: string[];
  suggested_summary: string;
  guidance: string[];
}

export interface CvSkillAlignment {
  skill: string;
  status: "verified" | "self_reported_unverified";
  evidence_sources: EvidenceSource[];
}

export interface CvAlignment {
  schema_version: string;
  analyzer_version: string;
  github_username: string;
  source_filename: string;
  skills: CvSkillAlignment[];
  suggested_summary: string;
  guidance: string[];
}

export interface RecruiterCandidateResult {
  rank: number | null;
  github_username: string;
  status: "queued" | "running" | "completed" | "partial" | "failed";
  requirements_met: number | null;
  requirements_total: number | null;
  alignment_label: string | null;
  strengths: string[];
  gaps: string[];
  capability_highlights: string[];
  avatar_url?: string;
  error_message?: string;
  bundle?: AnalysisBundle;
}
