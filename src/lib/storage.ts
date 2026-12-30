import type { AnalysisBundle, SupportedRole } from "./schemas";

const HISTORY_KEY = "gitdna:history:v1";
const TOKEN_KEY = "gitdna:github_token:v1";
const THEME_KEY = "gitdna:theme:v1";
const MAX_HISTORY = 12;

export interface HistoryEntry {
  id: string;
  github_username: string;
  avatar_url: string;
  target_role: SupportedRole;
  requirements_met: number;
  requirements_total: number;
  alignment_label: string;
  status: "completed" | "partial";
  analyzed_at: string;
}

export function loadHistory(): HistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveHistoryFromBundle(bundle: AnalysisBundle): HistoryEntry[] {
  if (typeof window === "undefined") return [];
  const entry: HistoryEntry = {
    id: bundle.id,
    github_username: bundle.github_username,
    avatar_url: bundle.snapshot.profile.avatar_url,
    target_role: bundle.target_role,
    requirements_met: bundle.report.requirements_met,
    requirements_total: bundle.report.requirements_total,
    alignment_label: bundle.report.alignment_label,
    status: bundle.status,
    analyzed_at: bundle.created_at,
  };

  const existing = loadHistory().filter((h) => h.id !== entry.id);
  const next = [entry, ...existing].slice(0, MAX_HISTORY);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function removeHistoryEntry(id: string): HistoryEntry[] {
  if (typeof window === "undefined") return [];
  const next = loadHistory().filter((h) => h.id !== id);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function clearHistory(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(HISTORY_KEY);
  } catch {
    // Ignore
  }
}

export function restoreHistory(entries: HistoryEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, MAX_HISTORY)));
  } catch {
    // Ignore
  }
}

export function loadSessionToken(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(TOKEN_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveSessionToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    const cleaned = token.trim();
    if (!cleaned) window.sessionStorage.removeItem(TOKEN_KEY);
    else window.sessionStorage.setItem(TOKEN_KEY, cleaned);
  } catch {
    // Ignore
  }
}

export function loadTheme(): "dark" | "light" {
  if (typeof window === "undefined") return "light";
  try {
    const raw = window.localStorage.getItem(THEME_KEY);
    return raw === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function saveTheme(theme: "dark" | "light"): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore
  }
}
