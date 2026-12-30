"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Check, Fingerprint, KeyRound, Moon, ShieldCheck, Sun, X } from "lucide-react";
import { useAppContext } from "./ThemeProvider";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Analyze" },
  { href: "/recruiter", label: "Recruiter Batches" },
  { href: "/methodology", label: "Methodology" },
];

export function GitDnaLogo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px]",
        className,
      )}
      style={{ background: "var(--accent)", color: "#FFFFFF" }}
      aria-hidden="true"
    >
      <Fingerprint className="h-[18px] w-[18px]" strokeWidth={1.9} />
    </span>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const { theme, toggleTheme, githubToken, setGithubToken } = useAppContext();
  const [tokenOpen, setTokenOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const popoverRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const closePopover = (restoreFocus = false) => {
    setTokenOpen(false);
    if (restoreFocus) {
      window.setTimeout(() => triggerRef.current?.focus(), 0);
    }
  };

  const togglePopover = () => {
    if (tokenOpen) {
      closePopover(true);
    } else {
      setDraft(githubToken);
      setTokenOpen(true);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  };

  useEffect(() => {
    if (!tokenOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setTokenOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setTokenOpen(false);
        window.setTimeout(() => triggerRef.current?.focus(), 0);
      }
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
    const cleaned = draft.trim();
    setGithubToken(cleaned);
    setAnnouncement(cleaned ? "Token saved for this browser tab." : "Token removed.");
    window.setTimeout(() => {
      setTokenOpen(false);
      triggerRef.current?.focus();
    }, 350);
  };

  const handleRemove = () => {
    setGithubToken("");
    setDraft("");
    setAnnouncement("Token removed from this browser tab.");
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const isNavActive = (href: string) =>
    href === "/" ? pathname === "/" || pathname.startsWith("/report") : pathname.startsWith(href);

  return (
    <header
      className="sticky top-0 z-40 border-b"
      style={{
        borderColor: "var(--border)",
        backgroundColor: "var(--surface)",
      }}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6 md:gap-8">
          <Link
            href="/"
            className="flex min-h-[40px] items-center gap-2.5"
          >
            <GitDnaLogo />
            <span
              className="font-headline text-[22px] font-semibold leading-none tracking-[-0.25px]"
              style={{ color: "var(--ink)" }}
            >
              GitDna
            </span>
          </Link>

          <nav className="hidden items-center gap-5 md:flex" aria-label="Primary">
            {NAV_ITEMS.map(({ href, label }) => {
              const active = isNavActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className="inline-flex h-16 items-center border-b-2 text-[14px] font-medium transition-colors"
                  style={{
                    color: active ? "var(--ink)" : "var(--ink-secondary)",
                    borderColor: active ? "var(--accent)" : "transparent",
                  }}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Stitch-style GitHub REST v3 status badge */}
          <div
            className="hidden items-center gap-1.5 rounded-[4px] border px-2.5 py-1 lg:flex"
            style={{
              background: "var(--surface-2)",
              borderColor: "var(--border)",
            }}
          >
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ background: "var(--verified)" }}
              aria-hidden="true"
            />
            <span className="font-mono text-[12px]" style={{ color: "var(--ink-secondary)" }}>
              GitHub REST v3
            </span>
          </div>

          <div className="relative" ref={popoverRef}>
            <button
              ref={triggerRef}
              type="button"
              onClick={togglePopover}
              aria-expanded={tokenOpen}
              aria-controls="github-token-dialog"
              className="touch-target inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] border px-3 text-[13px] font-medium transition-colors cursor-pointer"
              style={{
                borderColor: githubToken ? "var(--verified-border)" : "var(--border)",
                background: githubToken ? "var(--verified-soft)" : "var(--surface)",
                color: githubToken ? "var(--verified-ink)" : "var(--ink)",
              }}
            >
              {githubToken ? (
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {githubToken ? "Token active" : "GitHub token"}
              </span>
              <span className="sr-only sm:hidden">
                {githubToken ? "Token active — manage GitHub token" : "GitHub token"}
              </span>
            </button>

            {tokenOpen && (
              <div
                id="github-token-dialog"
                role="dialog"
                aria-label="Optional GitHub token"
                className="fixed inset-x-3 top-18 z-50 rounded-[8px] border p-4 animate-fade-in sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-[320px]"
                style={{
                  borderColor: "var(--border-strong)",
                  background: "var(--surface)",
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-[14px] font-semibold">Optional GitHub token</h2>
                    <p
                      className="mt-1 text-[12px] leading-relaxed"
                      style={{ color: "var(--ink-secondary)" }}
                    >
                      Raises GitHub’s public request limit from 60 to 5,000/hour. Sent only to{" "}
                      <code className="font-mono text-[12px]">api.github.com</code> and kept only in
                      this tab. Private repositories are always ignored.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => closePopover(true)}
                    className="touch-target flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] hover:bg-[var(--surface-2)] cursor-pointer"
                    style={{ color: "var(--ink-muted)" }}
                    aria-label="Close GitHub token dialog"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <form onSubmit={handleSave} className="mt-3 space-y-3">
                  <div>
                    <label
                      htmlFor="gh-token-input"
                      className="mb-1 block text-[12px] font-medium"
                      style={{ color: "var(--ink-secondary)" }}
                    >
                      Personal access token (read-only public access)
                    </label>
                    <input
                      ref={inputRef}
                      id="gh-token-input"
                      type="password"
                      autoComplete="off"
                      spellCheck={false}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="github_pat_..."
                      className="min-h-[40px] w-full rounded-[4px] border px-3 font-mono text-[13px] outline-none"
                      style={{
                        background: "var(--bg)",
                        borderColor: "var(--border-strong)",
                        color: "var(--ink)",
                      }}
                    />
                  </div>

                  <p className="text-[12px] leading-snug" style={{ color: "var(--ink-muted)" }}>
                    Saving does not verify the token. GitHub checks it on the next request.{" "}
                    <a
                      href="https://github.com/settings/personal-access-tokens/new"
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-2"
                      style={{ color: "var(--link)" }}
                    >
                      Create a public read-only token
                    </a>
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {githubToken ? (
                      <button
                        type="button"
                        onClick={handleRemove}
                        className="min-h-[36px] px-2 text-[13px] font-medium underline underline-offset-2 cursor-pointer"
                        style={{ color: "var(--danger)" }}
                      >
                        Remove token
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="submit"
                      className="btn-primary min-h-[38px] px-3.5 text-[13px] cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Save token
                    </button>
                  </div>
                </form>

                <p className="sr-only" role="status" aria-live="polite">
                  {announcement}
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="touch-target flex h-[38px] w-[38px] items-center justify-center rounded-[8px] border transition-colors hover:bg-[var(--surface-2)] cursor-pointer"
            style={{
              borderColor: "var(--border)",
              background: "var(--surface)",
              color: "var(--ink-secondary)",
            }}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Primary mobile"
        className="flex items-center gap-1 border-t px-3 py-1.5 md:hidden"
        style={{ borderColor: "var(--border)", background: "var(--surface-2)" }}
      >
        {NAV_ITEMS.map(({ href, label }) => {
          const active = isNavActive(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className="flex min-h-[36px] flex-1 items-center justify-center rounded-[4px] text-[13px] font-medium"
              style={{
                color: active ? "var(--ink)" : "var(--ink-secondary)",
                background: active ? "var(--surface)" : "transparent",
                border: active ? "1px solid var(--border)" : "1px solid transparent",
              }}
            >
              {label === "Recruiter Batches" ? "Recruiter" : label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
