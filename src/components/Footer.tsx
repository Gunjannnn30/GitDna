import Link from "next/link";
import { GitDnaLogo } from "./Navbar";

export function Footer() {
  return (
    <footer className="mt-16 border-t" style={{ borderColor: "var(--border)" }}>
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-[13px] sm:flex-row sm:items-center sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-2 font-headline text-[17px] font-semibold" style={{ color: "var(--ink)" }}>
            <GitDnaLogo className="h-6 w-6" />
            GitDna
          </span>
          <span style={{ color: "var(--ink-muted)" }}>
            Public GitHub evidence only. CVs and job descriptions stay in this browser.
          </span>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap items-center gap-5" style={{ color: "var(--ink-secondary)" }}>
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
            style={{ color: "var(--ink-muted)" }}
          >
            Based on DevDNA
          </a>
        </nav>
      </div>
    </footer>
  );
}
