import { USERNAME_PATTERN, type RecruiterCandidateResult } from "./schemas";

export const USERNAME_HEADERS = new Set(["github", "github_id", "github_username", "username", "handle"]);
const GITHUB_URL_PATTERN = /(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9-]{1,39})(?:[\s/,.;:!?)\]]|$)/gi;
const AT_MENTION_PATTERN = /(?:^|[\s(,@"'])@([A-Za-z0-9-]{1,39})(?:[\s),.;:!?'"\]]|$)/g;

const RESERVED_SEGMENTS = new Set([
  "features",
  "enterprise",
  "topics",
  "collections",
  "trending",
  "events",
  "sponsors",
  "settings",
  "marketplace",
  "explore",
  "pricing",
  "login",
  "signup",
  "join",
  "about",
  "orgs",
  "apps",
  "docs",
]);

export const MAX_BATCH_CANDIDATES = 50;

export interface ExtractionReport {
  usernames: string[];
  duplicates: string[];
  invalid: string[];
  excessCount: number;
}

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replaceAll(" ", "_").replaceAll("-", "_");
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

export function normalizeUsernamesDetailed(
  rawValues: string[],
  max = MAX_BATCH_CANDIDATES,
): ExtractionReport {
  const seen = new Set<string>();
  const duplicatesSet = new Set<string>();
  const invalidSet = new Set<string>();
  const validAll: string[] = [];

  for (const raw of rawValues) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const cleaned = trimmed.replace(/^@+/, "").toLowerCase();
    if (!cleaned || RESERVED_SEGMENTS.has(cleaned)) continue;
    if (!USERNAME_PATTERN.test(cleaned) || cleaned.includes("--")) {
      invalidSet.add(trimmed);
      continue;
    }
    if (seen.has(cleaned)) {
      duplicatesSet.add(cleaned);
    } else {
      seen.add(cleaned);
      validAll.push(cleaned);
    }
  }

  return {
    usernames: validAll.slice(0, max),
    duplicates: Array.from(duplicatesSet),
    invalid: Array.from(invalidSet),
    excessCount: Math.max(0, validAll.length - max),
  };
}

export function normalizeUsernames(rawValues: string[], max = MAX_BATCH_CANDIDATES): string[] {
  return normalizeUsernamesDetailed(rawValues, max).usernames;
}

export function extractUsernamesDetailedFromText(
  text: string,
  max = MAX_BATCH_CANDIDATES,
): ExtractionReport {
  const found: string[] = [];

  for (const match of text.matchAll(GITHUB_URL_PATTERN)) {
    if (match[1]) found.push(match[1]);
  }
  for (const match of text.matchAll(AT_MENTION_PATTERN)) {
    if (match[1]) found.push(match[1]);
  }

  if (found.length === 0) {
    const tokens = text
      .split(/[\s,;]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    for (const token of tokens) {
      found.push(token);
    }
  }

  return normalizeUsernamesDetailed(found, max);
}

export function extractUsernamesFromText(text: string, max = MAX_BATCH_CANDIDATES): string[] {
  return extractUsernamesDetailedFromText(text, max).usernames;
}

export function extractUsernamesDetailedFromCsv(
  text: string,
  max = MAX_BATCH_CANDIDATES,
): ExtractionReport {
  const cleaned = text.replace(/^\uFEFF/, "");
  const rows = parseCsvRows(cleaned);
  if (rows.length === 0) {
    return { usernames: [], duplicates: [], invalid: [], excessCount: 0 };
  }

  const headers = rows[0].map(normalizeHeader);
  const idx = headers.findIndex((h) => USERNAME_HEADERS.has(h));
  if (idx !== -1) {
    const values = rows
      .slice(1)
      .map((r) => r[idx] ?? "")
      .flatMap((cell) => {
        const urls = Array.from(cell.matchAll(GITHUB_URL_PATTERN), (m) => m[1]);
        return urls.length > 0 ? urls : [cell];
      });
    return normalizeUsernamesDetailed(values, max);
  }

  if (rows.every((r) => r.length === 1)) {
    return normalizeUsernamesDetailed(
      rows.flatMap((r) => {
        const cell = r[0] ?? "";
        const urls = Array.from(cell.matchAll(GITHUB_URL_PATTERN), (m) => m[1]);
        return urls.length > 0 ? urls : [cell];
      }),
      max,
    );
  }

  return extractUsernamesDetailedFromText(cleaned, max);
}

export function extractUsernamesFromCsv(text: string, max = MAX_BATCH_CANDIDATES): string[] {
  return extractUsernamesDetailedFromCsv(text, max).usernames;
}

export function rankCandidates(candidates: RecruiterCandidateResult[]): RecruiterCandidateResult[] {
  const ranked = candidates
    .filter((c) => c.requirements_met !== null)
    .sort((a, b) => {
      const diff = (b.requirements_met ?? 0) - (a.requirements_met ?? 0);
      if (diff !== 0) return diff;
      return a.github_username.localeCompare(b.github_username);
    });

  const rankMap = new Map<string, number>();
  ranked.forEach((c, idx) => rankMap.set(c.github_username, idx + 1));

  return candidates
    .map((c) => ({ ...c, rank: rankMap.get(c.github_username) ?? null }))
    .sort((a, b) => {
      const aUnranked = a.rank === null;
      const bUnranked = b.rank === null;
      if (aUnranked !== bUnranked) return aUnranked ? 1 : -1;
      if (a.rank !== null && b.rank !== null) return a.rank - b.rank;
      return a.github_username.localeCompare(b.github_username);
    });
}
