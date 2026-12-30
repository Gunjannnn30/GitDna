import Link from "next/link";
import { GitDnaLogo } from "./Navbar";

export function Footer() {
  return (
    <footer className="mt-16 border-t" style={{ borderColor: "var(--border)" }}>
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-10 text-xs sm:flex-row sm:items-center sm:px-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2 font-semibold" style={{ color: "var(--ink)" }}>
            <GitDnaLogo className="h-5 w-5" />
            <span>GitDNA</span>
          </div>
          <p className="max-w-md leading-relaxed" style={{ color: "var(--ink-muted)" }}>
            Evidence-based developer intelligence. Reads public GitHub files only — never treats
            commit counts, streaks, stars, or followers as skill scores. CV and JD text stay in
            browser memory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5" style={{ color: "var(--ink-secondary)" }}>
          <Link href="/" className="hover:underline underline-offset-4">
            Analyze
          </Link>
          <Link href="/recruiter" className="hover:underline underline-offset-4">
            Recruiter
          </Link>
          <Link href="/methodology" className="hover:underline underline-offset-4">
            Methodology
          </Link>
          <a
            href="https://github.com/dgexplores/devdna"
            target="_blank"
            rel="noreferrer"
            className="hover:underline underline-offset-4"
          >
            Inspired by DevDNA
          </a>
        </div>
      </div>
    </footer>
  );
}
