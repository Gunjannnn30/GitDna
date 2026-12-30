"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useRef, useEffect } from "react";
import { KeyRound, Moon, ShieldCheck, Sun, Users, BookOpen, ScanSearch, X, Check } from "lucide-react";
import { useAppContext } from "./ThemeProvider";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Analyze", icon: ScanSearch },
  { href: "/recruiter", label: "Recruiter", icon: Users },
  { href: "/methodology", label: "Methodology", icon: BookOpen },
];

export function GitDnaLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className={cn("h-6 w-6", className)}
      aria-hidden="true"
    >
      <rect width="28" height="28" rx="7" fill="var(--surface-2)" stroke="var(--border-strong)" />
      <path
        d="M9 7C9 11.5 19 11.5 19 14C19 16.5 9 16.5 9 21"
        stroke="var(--accent)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M19 7C19 11.5 9 11.5 9 14C9 16.5 19 16.5 19 21"
        stroke="var(--verified)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line x1="10.5" y1="9.5" x2="17.5" y2="9.5" stroke="var(--border-strong)" strokeWidth="1.2" />
      <line x1="10.5" y1="18.5" x2="17.5" y2="18.5" stroke="var(--border-strong)" strokeWidth="1.2" />
    </svg>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const { theme, toggleTheme, githubToken, setGithubToken } = useAppContext();
  const [tokenOpen, setTokenOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [savedFlash, setSavedFlash] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const openPopover = () => {
    setDraft(githubToken);
    setTokenOpen((o) => !o);
  };

  useEffect(() => {
    if (!tokenOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setTokenOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTokenOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [tokenOpen]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setGithubToken(draft);
    setSavedFlash(true);
    setTimeout(() => {
      setSavedFlash(false);
      setTokenOpen(false);
    }, 650);
  };

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md"
      style={{
        borderColor: "var(--border)",
        backgroundColor: "color-mix(in srgb, var(--bg) 82%, transparent)",
      }}
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5 text-sm font-semibold tracking-tight">
            <GitDnaLogo />
            <span>GitDNA</span>
            <span
              className="hidden rounded-md px-1.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider sm:inline-block"
              style={{
                background: "var(--accent-soft)",
                color: "var(--accent)",
                border: "1px solid var(--accent-border)",
              }}
            >
              evidence
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = href === "/" ? pathname === "/" || pathname.startsWith("/report") : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  )}
                  style={{
                    color: active ? "var(--ink)" : "var(--ink-secondary)",
                    background: active ? "var(--surface-2)" : "transparent",
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={openPopover}
              className="flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer"
              style={{
                borderColor: githubToken ? "var(--verified-border)" : "var(--border)",
                background: githubToken ? "var(--verified-soft)" : "var(--surface)",
                color: githubToken ? "var(--verified)" : "var(--ink-secondary)",
              }}
              aria-expanded={tokenOpen}
              title="Optional session-only GitHub token for higher API rate limits"
            >
              {githubToken ? <ShieldCheck className="h-3.5 w-3.5" /> : <KeyRound className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{githubToken ? "Token active" : "API Token"}</span>
            </button>

            {tokenOpen && (
              <div
                className="absolute right-0 top-10 z-50 w-80 rounded-xl border p-4 shadow-2xl animate-fade-up"
                style={{
                  borderColor: "var(--border-strong)",
                  background: "var(--surface)",
                  transformOrigin: "top right",
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold">Optional GitHub Token</h3>
                    <p className="mt-1 text-[11px] leading-relaxed" style={{ color: "var(--ink-muted)" }}>
                      Increases GitHub API quota from 60 to 5,000 requests/hour. Stored only in this browser tab&apos;s{" "}
                      <code className="font-mono">sessionStorage</code> — never sent to any backend.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTokenOpen(false)}
                    className="rounded-md p-1 transition-colors cursor-pointer"
                    style={{ color: "var(--ink-muted)" }}
                    aria-label="Close"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <form onSubmit={handleSave} className="mt-3 space-y-2.5">
                  <input
                    type="password"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="github_pat_... (public read only)"
                    className="w-full rounded-lg border px-2.5 py-1.5 font-mono text-xs outline-none focus:ring-2"
                    style={{
                      background: "var(--bg)",
                      borderColor: "var(--border-strong)",
                      color: "var(--ink)",
                    }}
                  />
                  <div className="flex items-center justify-between gap-2">
                    {githubToken ? (
                      <button
                        type="button"
                        onClick={() => {
                          setGithubToken("");
                          setDraft("");
                        }}
                        className="text-[11px] font-medium cursor-pointer"
                        style={{ color: "var(--danger)" }}
                      >
                        Clear token
                      </button>
                    ) : (
                      <a
                        href="https://github.com/settings/personal-access-tokens/new"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-medium underline underline-offset-2"
                        style={{ color: "var(--accent)" }}
                      >
                        Create read-only token
                      </a>
                    )}
                    <button
                      type="submit"
                      className="btn-primary flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
                    >
                      {savedFlash ? (
                        <>
                          <Check className="h-3 w-3" /> Saved
                        </>
                      ) : (
                        "Save"
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer"
            style={{
              borderColor: "var(--border)",
              background: "var(--surface)",
              color: "var(--ink-secondary)",
            }}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Light mode" : "Dark mode"}
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Mobile nav strip */}
      <div
        className="flex items-center justify-around border-t px-2 py-1.5 md:hidden"
        style={{ borderColor: "var(--border)" }}
      >
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" || pathname.startsWith("/report") : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className="flex min-h-9 items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium"
              style={{
                color: active ? "var(--ink)" : "var(--ink-muted)",
                background: active ? "var(--surface-2)" : "transparent",
              }}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
