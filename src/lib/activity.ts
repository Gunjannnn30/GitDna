import type { ActivityInsights, CommitKind, MergedPullRequest, NotableCommit } from "./schemas";

export const ACTIVITY_SCHEMA_VERSION = "1";
const MAX_NOTABLE_COMMITS = 10;
const MAX_MERGED_PRS = 6;
const MAX_MESSAGE_LENGTH = 140;
const MAX_REPOSITORIES = 12;

const COMMIT_KIND_PATTERNS: readonly (readonly [CommitKind, RegExp])[] = [
  ["feature", /^\s*(?:feat|feature)(?:\([^)]*\))?!?\s*[:\s]/i],
  ["fix", /^\s*(?:fix|bugfix|hotfix|patch)(?:\([^)]*\))?!?\s*[:\s]/i],
  ["performance", /^\s*perf(?:\([^)]*\))?!?\s*[:\s]/i],
  ["refactor", /^\s*(?:refactor|clean\s*up|cleanup)(?:\([^)]*\))?!?\s*[:\s]/i],
  ["tests", /^\s*(?:test|spec)(?:\([^)]*\))?!?\s*[:\s]/i],
  ["docs", /^\s*(?:doc|docs|readme)(?:\([^)]*\))?!?\s*[:\s]/i],
];

const NOISE_PATTERN =
  /^\s*(?:merge\b|revert\b|wip\b|tmp\b|temp\b|misc\b|asdf+|chore\b|update\s+dependencies\b|bump\s+\S+\s+from\s+\S+\s+to\s+\S+|initial\s+commit$|first\s+commit$|update\s+readme\.md$)/i;

const BOT_PATTERN = /\[(?:bot|skip ci|ci skip|no ci)\]|\b(?:dependabot|renovate)\b/i;

export interface CommitEntry {
  message: string;
  repository: string;
  url: string | null;
  occurred_at: string;
}

export interface GitHubEventRaw {
  type?: string;
  created_at?: string;
  repo?: { name?: string };
  payload?: Record<string, unknown>;
}

export function classifyCommit(message: string): { kind: CommitKind; isMeaningful: boolean } {
  const firstLine = message.trim().split(/\r?\n/)[0] ?? "";
  if (BOT_PATTERN.test(firstLine)) {
    return { kind: "noise", isMeaningful: false };
  }
  for (const [kind, pattern] of COMMIT_KIND_PATTERNS) {
    if (pattern.test(firstLine)) {
      return { kind, isMeaningful: true };
    }
  }
  if (NOISE_PATTERN.test(firstLine)) {
    return { kind: "noise", isMeaningful: false };
  }
  if (firstLine.length >= 40) return { kind: "general", isMeaningful: true };
  if (firstLine.length >= 25 && firstLine.includes(" ")) {
    return { kind: "general", isMeaningful: true };
  }
  return { kind: "noise", isMeaningful: false };
}

export function extractActivityInsights(
  events: GitHubEventRaw[],
  username: string,
  commitEntries: CommitEntry[] | null = null,
): ActivityInsights | null {
  let commitsAnalyzed = 0;
  let meaningful = 0;
  let features = 0;
  let fixes = 0;
  let testsDocs = 0;
  let refactors = 0;
  let openedPrs = 0;
  let issuesOpened = 0;
  let openSourceEvents = 0;
  let totalEvents = 0;

  const repositories = new Set<string>();
  const classified: Array<{ kind: CommitKind; item: NotableCommit }> = [];
  const mergedPrs: MergedPullRequest[] = [];
  const allTimes: number[] = [];

  if (commitEntries !== null) {
    for (const entry of commitEntries) {
      const firstLine = (entry.message.trim().split(/\r?\n/)[0] ?? "").slice(0, MAX_MESSAGE_LENGTH);
      if (!firstLine) continue;
      commitsAnalyzed += 1;
      const t = Date.parse(entry.occurred_at);
      if (!Number.isNaN(t)) allTimes.push(t);
      const { kind, isMeaningful } = classifyCommit(firstLine);
      if (!isMeaningful) continue;
      classified.push({
        kind,
        item: {
          message: firstLine,
          repository: entry.repository,
          url: entry.url,
          occurred_at: entry.occurred_at,
          kind,
        },
      });
    }
  }

  for (const event of events) {
    const repoName = event.repo?.name;
    const createdAt = event.created_at;
    if (!repoName || !repoName.includes("/") || !createdAt) continue;
    const ts = Date.parse(createdAt);
    if (Number.isNaN(ts)) continue;
    totalEvents += 1;
    allTimes.push(ts);

    const owner = repoName.split("/")[0] ?? "";
    if (owner.toLowerCase() !== username.toLowerCase()) openSourceEvents += 1;
    if (repositories.size < MAX_REPOSITORIES || repositories.has(repoName)) {
      repositories.add(repoName);
    }

    const payload = event.payload ?? {};

    if (event.type === "PushEvent" && commitEntries === null) {
      const commits = payload.commits;
      if (Array.isArray(commits)) {
        for (const c of commits) {
          if (!c || typeof c !== "object") continue;
          const rawMsg = (c as Record<string, unknown>).message;
          const sha = (c as Record<string, unknown>).sha;
          if (typeof rawMsg !== "string") continue;
          const firstLine = (rawMsg.trim().split(/\r?\n/)[0] ?? "").slice(0, MAX_MESSAGE_LENGTH);
          if (!firstLine) continue;
          commitsAnalyzed += 1;
          const { kind, isMeaningful } = classifyCommit(firstLine);
          if (!isMeaningful) continue;
          classified.push({
            kind,
            item: {
              message: firstLine,
              repository: repoName,
              url: typeof sha === "string" ? `https://github.com/${repoName}/commit/${sha}` : null,
              occurred_at: createdAt,
              kind,
            },
          });
        }
      }
    } else if (event.type === "PullRequestEvent") {
      const action = payload.action;
      const pr = (payload.pull_request ?? {}) as Record<string, unknown>;
      if (action === "opened") openedPrs += 1;
      if (action === "closed" && pr.merged === true) {
        mergedPrs.push({
          title: typeof pr.title === "string" ? pr.title.slice(0, MAX_MESSAGE_LENGTH) : "Merged PR",
          repository: repoName,
          url: typeof pr.html_url === "string" ? pr.html_url : null,
          occurred_at: createdAt,
        });
      }
    } else if (event.type === "IssuesEvent") {
      if (payload.action === "opened") issuesOpened += 1;
    }
  }

  for (const { kind } of classified) {
    meaningful += 1;
    if (kind === "feature") features += 1;
    else if (kind === "fix") fixes += 1;
    else if (kind === "tests" || kind === "docs") testsDocs += 1;
    else if (kind === "refactor" || kind === "performance") refactors += 1;
  }

  if (totalEvents === 0 && commitsAnalyzed === 0) return null;

  classified.sort((a, b) => Date.parse(b.item.occurred_at) - Date.parse(a.item.occurred_at));
  mergedPrs.sort((a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at));

  const minTime = allTimes.length ? new Date(Math.min(...allTimes)).toISOString() : null;
  const maxTime = allTimes.length ? new Date(Math.max(...allTimes)).toISOString() : null;

  return {
    schema_version: ACTIVITY_SCHEMA_VERSION,
    sample_start: minTime,
    sample_end: maxTime,
    commits_analyzed: commitsAnalyzed,
    meaningful_commits: meaningful,
    noise_filtered: Math.max(0, commitsAnalyzed - meaningful),
    features_shipped: features,
    fixes_landed: fixes,
    tests_and_docs: testsDocs,
    refactors,
    merged_pull_requests: mergedPrs.slice(0, MAX_MERGED_PRS),
    opened_pull_requests: openedPrs,
    issues_opened: issuesOpened,
    repositories_touched: Array.from(repositories).slice(0, MAX_REPOSITORIES),
    open_source_share: totalEvents ? Math.round((openSourceEvents * 100) / totalEvents) : 0,
    notable_commits: classified.slice(0, MAX_NOTABLE_COMMITS).map((c) => c.item),
  };
}

export function activityWindowLabel(insights: ActivityInsights): string {
  if (!insights.sample_start || !insights.sample_end) return "recent public activity";
  const ms = Date.parse(insights.sample_end) - Date.parse(insights.sample_start);
  const days = Math.max(1, Math.floor(ms / 86_400_000) + 1);
  if (days <= 1) return "last 24 hours";
  if (days <= 31) return `last ${days} days`;
  return `last ${days} days (~${Math.round(days / 30)} months)`;
}
