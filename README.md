# GitDNA

[![CI](https://github.com/Gunjannnn30/GitDna/actions/workflows/ci.yml/badge.svg)](https://github.com/Gunjannnn30/GitDna/actions)
[![Live Demo](https://img.shields.io/badge/Live-gitdna--beta.vercel.app-0284c7?logo=vercel)](https://gitdna-beta.vercel.app)

**Evidence-based developer intelligence** — analyzes public GitHub repositories for verifiable engineering artifacts (tests, CI workflows, docs, APIs, databases, TypeScript, containers, and IaC) and turns them into explainable role-alignment reports, JD fit checks, private CV verification, README drafts, learning roadmaps, and recruiter batch comparisons.

> **Live app:** https://gitdna-beta.vercel.app  
> **Inspired by:** [dgexplores/devdna](https://github.com/dgexplores/devdna)

No vanity metrics. GitDNA **never** treats commit counts, contribution streaks, stars, or followers as skill scores.

---

## Key Capabilities

### For developers
- **Evidence report (`/report`)** — Enter any GitHub username or profile URL + target role. Inspects up to 10 recent non-fork, non-archived repositories (bounded file trees and manifests) and maps deterministic evidence keys to versioned rubrics. Every verified claim links directly to its public GitHub file URL; partial inspections surface a visible warning rather than fabricating claims.
- **Four versioned role rubrics** — `python_backend_developer:v1`, `frontend_react_developer:v1`, `frontend_developer:v1`, and `devops_engineer:v1`.
- **Recent impact** — Rule-based commit classification (`feature`, `fix`, `tests`, `docs`, `refactor`, `perf`) with noise filters for merges, bots, and placeholders. Includes merged PRs, opened issues, external OSS share, and direct links to notable commits.
- **JD fit check** — Paste any job description (or load a sample JD) to verify demanded skills against saved repository evidence. Verified rows link source files; unmet rows form a preparation backlog ordered by demand frequency. Processed strictly in browser memory.
- **Private CV alignment** — Drop a `.pdf`, `.docx`, `.txt`, or `.md` resume (or paste text). Parsed **100% in browser memory** — never uploaded or stored on any server. Strictly separates **verified by public code** from **self-reported / CV-only** skills.
- **README studio** — Split-pane editable Markdown + live GitHub-flavored preview across **Minimal**, **Badges**, and **Centered** layouts, grounded strictly in verified evidence. One-click copy and `README.md` download.
- **Learning plan** — Converts every unverified rubric requirement into concrete learning outcomes, a focused portfolio brief, and exact artifacts to publish as proof — plus separately labeled, dated market signals with primary sources.

### For hiring teams
- **Recruiter batch comparison (`/recruiter`)** — Drop a `.csv`, `.docx`, `.pdf`, `.txt` file or paste free-form text containing `github.com/<user>` links or `@mentions` (up to 50 candidates). Ranks candidates strictly by verified rubric coverage with concrete **capability highlight chips** (FastAPI services, Pytest suites, GitHub Actions CI, Container delivery, etc.). Pending candidates remain unranked, and human review is explicitly required.

### Transparency & privacy
- **Methodology explorer (`/methodology`)** — Browse every rubric version, evidence key, required file artifact, and explicit non-goal.
- **Optional session-only GitHub token** — Add a read-only personal access token via **API Token** in the header to raise quota from 60 to 5,000 req/hr. Stored only in `sessionStorage` and never leaves your browser tab except directly to `api.github.com`.
- **Local caching & verified fallback** — Role-agnostic snapshot caching makes switching roles instant with zero extra API calls. When unauthenticated rate limits hit, pre-verified real snapshots are clearly labeled `snapshot`.

---

## Architecture

```text
src/
  app/
    page.tsx                 # Landing, analyzer form, Evidence Helix, local history
    report/page.tsx          # 6-tab report workbench (Overview, Impact, JD, CV, README, Learning)
    recruiter/page.tsx       # Batch candidate extraction & evidence-ranked comparison
    methodology/page.tsx     # Versioned rubrics, rules & explicit non-goals
    globals.css              # Dark/light token system & motion primitives
  components/
    Navbar.tsx               # Sticky header, route nav, session API token popover, theme toggle
    EvidenceHelix.tsx        # Interactive deterministic signal spine visual
    CoverageRing.tsx         # Transparent rubric coverage ring (never a vanity score)
    report/                  # OverviewTab, ImpactTab, JdFitTab, CvAlignTab, ReadmeStudioTab, LearningPlanTab
  lib/
    schemas.ts               # Shared TypeScript contracts & username validation
    rubrics.ts               # 4 versioned role rubrics & copyable starter code templates
    evidence.ts              # Dependency parsers (TOML/requirements/package.json) & deterministic analyzer
    activity.ts              # Commit intent classifier & noise filters
    reports.ts               # Deterministic report generator
    jd.ts                    # Job description skill matcher & capability highlight labels
    cv.ts                    # In-memory CV skill verification
    readme.ts                # Evidence-constrained README generator (minimal/badges/centered)
    learning.ts              # Gap-to-roadmap generator & dated market signals
    recruiter.ts             # CSV / URL / @mention extractor & strict coverage ranker
    file-parser.ts           # Client-side PDF, DOCX, CSV, TXT, MD extraction
    github.ts                # Bounded GitHub REST collector with role-agnostic cache & fallback
    storage.ts               # Local history, theme, and session token helpers
    __tests__/engine.test.ts # Vitest unit tests covering every core engine module
```

**Stack:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, `smol-toml`, `mammoth`, `pdfjs-dist`, `react-markdown`, `remark-gfm`, `lucide-react`, Vitest.

---

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Verification

```bash
npm run lint       # ESLint (0 errors, 0 warnings)
npm run typecheck  # TypeScript strict check
npm test           # Vitest unit tests (14/14)
npm run build      # Production build & static prerender
```

---

## Explicit Non-Goals

- No commit-count, streak, star, or follower scoring.
- No private repository OAuth access.
- No server-side storage of uploaded CVs, resumes, or pasted job descriptions.
- No automated profile README publishing to GitHub.
- No autonomous candidate acceptance, rejection, or protected-trait inference.

## Credits

Concept, rubrics, and evidence-based contract inspired by **[dgexplores/devdna](https://github.com/dgexplores/devdna)** — rebuilt as a zero-infrastructure Next.js / TypeScript web workbench with client-side privacy, live README preview, dark/light design system, and instant Vercel deployment.
