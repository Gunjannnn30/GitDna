# GitDNA

[![CI](https://github.com/Gunjannnn30/GitDna/actions/workflows/ci.yml/badge.svg)](https://github.com/Gunjannnn30/GitDna/actions)
[![Live Demo](https://img.shields.io/badge/Live-gitdna--beta.vercel.app-0284c7?logo=vercel)](https://gitdna-beta.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-16.5.3-000000?logo=nextdotjs)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19.3.1-087ea4?logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3.3-06b6d4?logo=tailwindcss)](https://tailwindcss.com)
[![Vitest](https://img.shields.io/badge/Vitest-14_passed-6e9f18?logo=vitest)](https://vitest.dev)

**Evidence-based developer intelligence** — analyzes public GitHub repositories for verifiable engineering artifacts (tests, CI pipelines, documentation, API frameworks, databases, TypeScript, containers, and infrastructure-as-code) and converts them into explainable role-alignment reports, job-description fit checks, private CV verifications, evidence-constrained README drafts, learning roadmaps, and recruiter batch comparisons.

> **Live app:** https://gitdna-beta.vercel.app  
> **Repository:** https://github.com/Gunjannnn30/GitDna  
> **Inspiration:** [`dgexplores/devdna`](https://github.com/dgexplores/devdna)

GitDNA **never** treats commit counts, green contribution squares, streaks, stars, or followers as skill scores. Every single claim must point to a real, clickable public file on GitHub.

---

## Table of Contents

- [Why I Made This Project](#why-i-made-this-project)
- [How It Works (Step-by-Step Pipeline)](#how-it-works-step-by-step-pipeline)
- [Key Features & Surfaces](#key-features--surfaces)
- [Versioned Role Rubrics & Exact Evidence Rules](#versioned-role-rubrics--exact-evidence-rules)
- [Deep Dive Into Technical Mechanics](#deep-dive-into-technical-mechanics)
- [Tech Stack Explained in Detail](#tech-stack-explained-in-detail)
- [Repository Structure](#repository-structure)
- [Glossary & Key Definitions](#glossary--key-definitions)
- [Privacy, Security & Rate Limits](#privacy-security--rate-limits)
- [Local Development & Verification](#local-development--verification)
- [Frequently Asked Questions (FAQ)](#frequently-asked-questions-faq)
- [Explicit Non-Goals](#explicit-non-goals)
- [Credits](#credits)

---

## Why I Made This Project

Most GitHub analytics tools measure **activity and popularity** instead of **engineering quality**:

- A profile with 1,200 tiny `update README` commits or automated bot bumps looks "more active" than a developer who shipped a tested, containerized API with clean CI.
- Star and follower counts reward virality, marketing, and timing — not whether a project actually has automated tests, type safety, migrations, or reproducible deployment configs.
- Hiring teams and self-taught developers both end up guessing when looking at resumes full of self-reported buzzwords (`FastAPI`, `Docker`, `TypeScript`, `CI/CD`) with no quick way to verify which ones are backed by real public code.

I built **GitDNA** after analyzing [`dgexplores/devdna`](https://github.com/dgexplores/devdna) because I wanted a **fast, zero-infrastructure, browser-native version** of that evidence-first philosophy with:

1. **Verifiable proof over vanity scores** — every verified requirement links directly to the exact GitHub file (`blob` URL) that satisfies it.
2. **Real client-side privacy** — resumes (`.pdf`, `.docx`, `.txt`, `.md`), candidate lists (`.csv`), and pasted job descriptions are parsed **exclusively inside your browser's memory**. Nothing leaves your machine to a third-party backend or database.
3. **Practical developer & hiring workflows in one place** — instead of just showing a chart, GitDNA gives you copyable starter blueprints for missing practices, a live split-pane README Studio, a structured learning roadmap, a JD gap backlog, and a transparent recruiter batch table.
4. **Honest failure handling** — if a repository tree fails to load or hits a rate limit, GitDNA never invents facts. It flags the report `partial` with a clear warning explaining that missing proof means *unverified*, not *unskilled*.
5. **High-craft UI/UX** — clean dark/light developer-tool design, crisp typography (`Geist` + `Geist Mono`), tabular numerals for counts, reduced-motion support, and zero clutter.

---

## How It Works (Step-by-Step Pipeline)

Every analysis follows a strictly **deterministic** pipeline (same input snapshot + same rubric version = identical output every time — no LLM guesswork).

```mermaid
flowchart LR
    A["GitHub username or URL + Target role"] --> B{"Cached in localStorage?"}
    B -- Yes --> F["Role-agnostic GitHubSnapshot"]
    B -- No --> C["GitHub REST API (bounded parallel fetches)"]
    C --> D["Profile + up to 10 non-fork, non-archived repos"]
    D --> E["Recursive Git trees + up to 2 manifests/repo + languages + commits/events"]
    E --> F
    C -. "HTTP 403/429 rate limit" .-> S["Pre-verified fallback snapshot (labeled 'snapshot')"]
    S --> F
    F --> G["Evidence Engine (src/lib/evidence.ts)"]
    G --> H["Report Generator (src/lib/reports.ts)"]
    H --> I["6 Interactive Surfaces: Overview · Impact · JD Fit · CV Align · README Studio · Learning Plan"]
```

1. **Input normalization & validation** — Accepts a bare handle (`tiangolo`), an `@mention` (`@tiangolo`), or a full profile URL (`https://github.com/tiangolo`). Strips URL prefixes and validates against GitHub's username regex (`USERNAME_PATTERN`: alphanumeric with single hyphens, 1–39 chars, no consecutive `--`).
2. **Cache lookup (role-agnostic)** — Checks `localStorage` under `gitdna:snapshot:v2:<username>` (30-minute TTL). Because raw repository snapshots do not depend on the target role, **switching between Python Backend, React Frontend, Frontend, and DevOps is instant with zero extra API calls**.
3. **Bounded GitHub collection** — Calls the official GitHub REST API (`api.github.com`) with `Accept: application/vnd.github+json` and `X-GitHub-Api-Version: 2022-11-28`:
   - Fetches user profile and up to 100 owned repositories sorted by `pushed`.
   - Filters out forks, archived repos, and disabled repos.
   - Scores and boosts repositories relevant to the selected role, then picks **at most 10 repositories**.
   - Fetches each selected repository's **recursive Git tree** (bounded to **5,000 file paths**), language byte counts, and up to **2 dependency manifests** (up to **100 KB** each, decoded from Base64 UTF-8).
   - Fetches recent public events (up to 100) and commits from up to 5 recent repos (up to 25 commits each).
   - Uses bounded concurrency (`4` parallel workers for repo inspections, `3` for commits) to stay fast without overwhelming the API.
4. **Dependency extraction & evidence matching** — Parses manifest files into normalized lowercase package names (underscores normalized to hyphens, version specifiers stripped) and evaluates deterministic file-path + dependency rules to emit `EvidenceItem` records.
5. **Report assembly** — Maps emitted evidence keys against the chosen **versioned rubric**. Matched requirements become **Verified Strengths** (with direct GitHub links); unmatched requirements become **Gaps** paired with prioritized **Starter Blueprints** (copyable code templates).
6. **Downstream deterministic views** — The same saved snapshot powers Recent Impact, JD Fit Check, CV Alignment, README Studio, and the Learning Plan without re-fetching GitHub.

---

## Key Features & Surfaces

### 1. Home & Analyzer (`/`)
- Paste a username, `@mention`, or full `github.com/<user>` URL.
- Choose any of the 4 versioned role rubrics right inside the analyzer card.
- Quick one-click real examples (`@Gunjannnn30`, `@dgexplores`, `@tiangolo`, `@shadcn-ui`).
- Interactive **Deterministic Evidence Helix** visually showing how each rubric rule pairs with concrete repository proof.
- **Recent local analyses** strip persisted in `localStorage` so you can jump back to reports or delete entries anytime.

### 2. Report Workbench (`/report?u=<user>&role=<role>&tab=<tab>`)
Every report URL is shareable and bookmarkable, with 6 synchronized workspace tabs:

| Tab | What it does |
|---|---|
| **Overview** | Displays the radial **CoverageRing** (`X / Y evidenced` — never labeled a "score"), alignment tier, rubric & analyzer versions, **Detected Stack** chips, horizontal **Language Composition Bar** *(context only — never scored)*, public organizations, **Verified Strengths** with clickable GitHub blob URLs, **Gaps** with expandable & copyable starter blueprints, and the full **Inspected Repositories** list. |
| **Recent Impact** | Summarizes commits analyzed, meaningful commits, noise filtered (merges/bots/placeholders), PRs & issues, external OSS event share, deterministic intent bars (`Features`, `Fixes`, `Tests & Docs`, `Refactors / Perf`), interactive **kind filter chips**, notable commit timeline linking directly to GitHub commits, merged PRs, and touched repos. |
| **JD Fit** | Paste any job description (40–200,000 chars) or click one of 3 sample JDs (`Senior Python Backend`, `React / TypeScript Frontend`, `Platform / DevOps Engineer`). Matches demanded skills deterministically against saved evidence. Verified rows link source files; unmet rows become a **preparation backlog sorted by mention frequency**. |
| **CV Align** | Drag-and-drop a `.pdf`, `.docx`, `.txt`, or `.md` resume (max 8 MB, max 15 PDF pages) or paste text directly. Parsed **100% locally in browser memory**. Separates **Verified by public code** (with file links) from **Self-reported / CV-only** (no public proof). |
| **README Studio** | Split-pane workspace with an editable Markdown source pane on the left and a live **GitHub-flavored rendered preview** on the right. Switch between **Minimal**, **Badges** (with Shields.io badges), and **Centered** layouts. Includes one-click Copy and `README.md` file download. HTML comments are stripped from preview just like on GitHub. |
| **Learning Plan** | Turns every unverified rubric requirement into concrete **learning outcomes**, a focused **portfolio project brief**, and exact **evidence artifacts to publish** so the gap turns verified on re-analysis. Appends a separately labeled **dated market signal** (never treated as developer evidence) with its primary source URL and review date. |

Additional report controls: **Refresh** (bypasses local cache for fresh live fetch), **Share** (copies deep link with username, role, and active tab), and **JSON** export (downloads structured report, evidence, and activity data).

### 3. Recruiter Batch Comparison (`/recruiter`)
- Drag-and-drop `.csv`, `.docx`, `.pdf`, `.txt`, or `.md` — or paste free-form text (even an entire candidate bio or spreadsheet!).
- Automatically extracts `github.com/<user>` URLs, `@mentions`, or CSV columns named `github`, `github_id`, `github_username`, `username`, or `handle` (skipping reserved GitHub paths like `/features`, `/topics`, `/login`, `/settings`, etc.).
- Deduplicates and caps batches at **50 candidates**.
- Runs bounded parallel analysis (`2` candidates concurrently) with live progress updates.
- Ranks candidates **strictly by `requirements_met`** (alphabetical tie-break). Pending or failed candidates remain **unranked (`—`)**.
- Surfaces **capability highlight chips** (e.g., `FastAPI services`, `Pytest suites`, `GitHub Actions CI`, `Container delivery`) derived strictly from verified evidence keys.
- Displays a prominent **Human Review Required** governance notice — GitDNA assists review and never automates hiring rejections.

### 4. Methodology & Rules Explorer (`/methodology`)
- Interactive browser for all 4 versioned rubrics, exact evidence keys, required file artifacts, bounded inspection contract, and explicitly excluded vanity signals.

---

## Versioned Role Rubrics & Exact Evidence Rules

Alignment tiers are derived transparently from requirement coverage ratio:
- **All requirements met** → `Well-evidenced role alignment`
- **At least half met** (`>= floor(total / 2)`) → `Developing role alignment`
- **Fewer than half met** → `Foundational role alignment`

### `python_backend_developer:v1` (7 requirements)

| Requirement Key | Title | Evidence Key(s) | Required Artifacts |
|---|---|---|---|
| `python` | Python project foundation | `python.project` | `.py` source file + read Python manifest (`pyproject.toml`, `requirements*.txt`, `Pipfile`) |
| `api_framework` | Backend API framework | `api.framework.fastapi`, `api.framework.django`, `api.framework.flask` | Framework declared in Python manifest |
| `testing` | Automated testing | `testing.pytest` | Test file (`test/`, `tests/`, or `test_*.py`) + `pytest` dependency or `pytest.ini`/`tox.ini` |
| `database` | Database engineering | `database.tooling` | DB library (`sqlalchemy`, `sqlmodel`, `alembic`, `psycopg*`, `asyncpg`, `pymongo`, `motor`, `django`), optionally paired with `alembic.ini` / `migrations/` |
| `automation` | Continuous integration | `automation.github_actions` | Any workflow file under `.github/workflows/` |
| `delivery` | Containerized delivery | `delivery.container` | `Dockerfile`, `docker-compose*`, or `compose.*` |
| `documentation` | Project documentation | `documentation.project` | `README*` or any file under `docs/` |

### `frontend_react_developer:v1` (8 requirements)

| Requirement Key | Title | Evidence Key(s) | Required Artifacts |
|---|---|---|---|
| `react.app` | React application foundation | `react.app` | Non-test `.jsx`/`.tsx` source file + `package.json` declaring `react`/`react-dom` |
| `react.framework` | React component framework | `react.framework` | `react` or `react-dom` in `package.json` |
| `react.testing` | React automated testing | `react.testing` | Test file (`test/`, `tests/`, `__tests__/`, `.test.`, `.spec.`) + runner (`vitest`, `jest`, `@testing-library/react`, `playwright`, `cypress`) |
| `react.styling` | Styling system | `react.styling` | `.css`, `.scss`, `.sass`, or `.less` file in source |
| `react.typescript` | Type-safe React | `react.typescript` | `tsconfig.json` / `tsconfig.build.json` + `.ts`/`.tsx` source file |
| `automation.github_actions` | Continuous integration | `automation.github_actions` | `.github/workflows/*` |
| `delivery.container` | Containerized delivery | `delivery.container` | `Dockerfile`, `docker-compose*`, or `compose.*` |
| `documentation.project` | Project documentation | `documentation.project` | `README*` or `docs/` |

### `frontend_developer:v1` (8 requirements)
Generalized frontend rubric matching `frontend.app`, `frontend.framework.{react,vue,svelte,angular}`, `frontend.testing`, `frontend.styling`, `frontend.typescript`, plus shared CI, container, and documentation checks.

### `devops_engineer:v1` (7 requirements)

| Requirement Key | Title | Evidence Key(s) | Required Artifacts |
|---|---|---|---|
| `infrastructure.container` | Container packaging | `delivery.container` | `Dockerfile`, `docker-compose*`, or `compose.*` |
| `infrastructure.ci` | Continuous integration | `automation.github_actions` | `.github/workflows/*` |
| `infrastructure.as_code` | Infrastructure as code | `infrastructure.as_code` | `.tf`/`.tf.json`, `terraform/`, `ansible/`, or YAML containing `deployment`/`service`/`k8s`/`kubernetes`/`helm` |
| `infrastructure.observability` | Observability configuration | `infrastructure.observability` | Path matching `prometheus`, `grafana`, `datadog`, `otel`, or `opentelemetry` |
| `infrastructure.secrets` | Secret management | `infrastructure.secrets` | `.env.example`, `.env.sample`, or path mentioning `secrets` |
| `infrastructure.servicing` | Deployment configuration | `infrastructure.servicing` | Deployment/platform config (`deployment`, `service.yaml`, `render.yaml`, `vercel.json`, `fly.toml`, `helm`, or `.github/workflows/`) |
| `documentation.project` | Project documentation | `documentation.project` | `README*` or `docs/` |

---

## Deep Dive Into Technical Mechanics

- **Repository selection & boosting (`selectRepositories` in `src/lib/github.ts`)** — Excludes forks, archived repos, and disabled repos so copied templates don't inflate evidence. Repositories whose primary language, name, description, or topics match the selected role receive a relevance boost (`+2` to `+3`), then ties sort by most recent `pushed_at` timestamp, capped at 10 repos.
- **Manifest selection & parsing (`pickManifestPaths` + `extractDependencies`)** — Only inspects manifests at depth ≤ 3 named `pyproject.toml`, `requirements.txt`, `requirements-dev.txt`, `Pipfile`, or `package.json` (max 2 per repo, ≤ 100 KB each).
  - **TOML (`pyproject.toml`, `Pipfile`)**: Parsed structurally via `smol-toml`, reading PEP 621 `project.dependencies`, `project.optional-dependencies`, Poetry `[tool.poetry.dependencies]` / `group.*.dependencies`, and Pipenv `packages` / `dev-packages`.
  - **Requirements (`requirements*.txt`)**: Line-by-line parser skipping blank lines, `#` comments, and `-r`/`-e`/flag lines.
  - **JSON (`package.json`)**: Reads keys from `dependencies` and `devDependencies`.
  - **Normalization**: Strips version specifiers (`>=`, `==`, `~=`, `[extras]`, `; markers`), rejects relative/VCS paths, converts `_` → `-`, lowercases, and drops the bare `python` runtime entry.
- **Deterministic commit classification (`src/lib/activity.ts`)** — Inspects only the first line of each commit message:
  1. Drops bot/CI commits (`[bot]`, `[skip ci]`, `[ci skip]`, `[no ci]`, `dependabot`, `renovate`).
  2. Matches Conventional Commit prefixes (`feat`, `fix`/`bugfix`/`hotfix`/`patch`, `perf`, `refactor`/`cleanup`, `test`/`spec`, `doc`/`docs`/`readme`) — supports optional scopes like `feat(api):`.
  3. Drops noise messages (`merge`, `revert`, `wip`, `tmp`, `misc`, `asdf`, `chore`, `update dependencies`, `bump X from A to B`, `initial commit`, `first commit`, `update readme.md`).
  4. Keeps descriptive messages (`>= 40` chars, or `>= 25` chars containing spaces) as `general`; shorter cryptic messages become `noise`.
- **Technology stack detection (`extractTechnologies`)** — Cross-references normalized dependencies (`TECHNOLOGY_HINTS`) and repository paths (`PATH_TECHNOLOGY_HINTS`) to surface clean stack badges (`FastAPI`, `Django`, `SQLAlchemy`, `PostgreSQL`, `Redis`, `pytest`, `React`, `Next.js`, `TypeScript`, `Tailwind CSS`, `Vitest`, `Playwright`, `Docker`, `GitHub Actions`, `Terraform`, `Kubernetes`, `Prometheus`, `Grafana`, `OpenTelemetry`, etc.).
- **In-memory client-side document parsing (`src/lib/file-parser.ts`)** — Dynamically imports heavy parsers (`mammoth` for `.docx`, `pdfjs-dist` for `.pdf`) **only when a user drops/selects a file**, keeping the main initial JavaScript bundle fast and lightweight. Text files (`.txt`, `.md`, `.csv`) use native `file.text()`. Hard caps: `8 MB` file size, `15` PDF pages, `120,000` extracted characters.
- **React 19 state hygiene** — Avoids `setState` inside `useEffect` (passes `eslint-plugin-react-hooks` cleanly with 0 errors/warnings). Uses `useSyncExternalStore` for flicker-free subscription to `localStorage` (theme, analysis history) and `sessionStorage` (optional API token), and cancels in-flight GitHub fetches via `AbortController` when switching users/roles rapidly.
- **Shields.io badge encoding (`src/lib/readme.ts`)** — Escapes hyphens (`-` → `--`), underscores (`_` → `__`), and spaces (`%20` → `_`) so badge labels with spaces or special characters always render properly on GitHub.

---

## Tech Stack Explained in Detail

Every package below is actually installed in [`package.json`](package.json).

### Core Framework & Runtime

| Technology | Version | What it does | Why it was chosen | Where it's used |
|---|---|---|---|---|
| **Next.js (App Router + Turbopack)** | `16.5.3` | Full-stack React framework with file-system routing, automatic code splitting, static prerendering, and Turbopack bundler. | Zero-config Vercel deployment, fast incremental builds, built-in `next/font/google` optimization, and static prerendering of all routes (`/`, `/report`, `/recruiter`, `/methodology`) so pages load instantaneously. | `next.config.ts`, `src/app/**` |
| **React & React DOM** | `19.3.1` | Declarative UI library driving interactive state, tabs, drag-and-drop zones, and live previews. | Industry-standard component model with `useSyncExternalStore`, `Suspense` boundaries for search params, and improved compiler/hook ergonomics. | All components in `src/app/` and `src/components/` |
| **TypeScript** | `^5` | Statically typed superset of JavaScript checked at compile time (`tsc --noEmit`). | Essential for a rule-based analyzer: guarantees every rubric requirement, evidence key, report field, and API shape stays strictly aligned with zero silent `undefined` mismatches. | Entire codebase (`src/**/*.ts`, `src/**/*.tsx`) |

### Styling & Design System

| Technology | Version | What it does | Why it was chosen | Where it's used |
|---|---|---|---|---|
| **Tailwind CSS** | `4.3.3` | Utility-first CSS framework with CSS-first `@theme inline` configuration. | Rapid, consistent responsive layouts with zero runtime CSS-in-JS overhead. Paired with CSS custom properties (`--bg`, `--surface`, `--border`, `--accent`, `--verified`, `--warn`) for instant dark/light theme switching. | `src/app/globals.css`, all JSX layouts |
| **`@tailwindcss/turbopack`** | `4.3.3` | Official Tailwind v4 integration loader for Next.js Turbopack builds. | Native fast CSS compilation inside Next.js 16 Turbopack pipeline. | `next.config.ts` |
| **`clsx`** | `^2.1.1` | Tiny conditional class-name helper (`clsx("a", isActive && "b")`). | Clean, readable dynamic class composition without string-template mess. | `src/lib/utils.ts` (`cn()`) |
| **`tailwind-merge`** | `^3.7.3` | Intelligently merges conflicting Tailwind utility classes (e.g. `px-2 px-4` → `px-4`). | Prevents class precedence bugs when overriding base styles on reusable components. | `src/lib/utils.ts` (`cn()`) |
| **`lucide-react`** | `^1.97.0` | Tree-shakable crisp SVG icon library (consistent stroke width and geometry). | Clean technical icons that match the Linear × GitHub Next aesthetic while importing only the icons actually rendered. | Navbar, tabs, cards, buttons across UI |
| **Geist & Geist Mono (`next/font/google`)** | built-in | Self-hosted Google/Vercel sans-serif and monospace fonts loaded cleanly with zero layout shift. | `Geist` gives sharp UI legibility; `Geist Mono` with `tabular-nums` makes evidence keys, file paths, rubric versions, SHAs, and coverage counters align crisply. | `src/app/layout.tsx`, `src/app/globals.css` |

### Parsing, Rendering & Data Libraries

| Technology | Version | What it does | Why it was chosen | Where it's used |
|---|---|---|---|---|
| **`smol-toml`** | `^1.9.1` | Lightweight, spec-compliant TOML parser written in pure TypeScript with zero dependencies. | Safely parses real-world `pyproject.toml` and `Pipfile` manifests (including nested Poetry groups and PEP 621 optional dependencies) directly in the browser without fragile regexes. | `src/lib/evidence.ts` |
| **`mammoth`** | `^1.13.1` | Converts `.docx` (Microsoft Word) binary archives into clean raw text in browser memory. | Lets developers and recruiters drop real `.docx` resumes/candidate lists with **zero server upload**. Dynamically imported only on file drop. | `src/lib/file-parser.ts` (CV Align & Recruiter) |
| **`pdfjs-dist`** | `^6.5.438` | Mozilla's official PDF parsing engine running in the browser via a Web Worker. | Extracts readable text across up to 15 pages of unencrypted PDF resumes/batch files strictly inside browser memory. Dynamically imported on demand. | `src/lib/file-parser.ts` (CV Align & Recruiter) |
| **`react-markdown`** | `^10.1.0` | Safely parses Markdown into React elements (instead of `dangerouslySetInnerHTML`). | Prevents XSS injection while giving README Studio an accurate, live GitHub-style preview pane synced keystroke-for-keystroke with the editor. | `src/components/report/ReadmeStudioTab.tsx` |
| **`remark-gfm`** | `^4.0.1` | Remark plugin adding GitHub Flavored Markdown (tables, strikethrough, task lists, autolinks). | Ensures README Studio preview faithfully renders GFM syntax just like GitHub's README viewer. | `src/components/report/ReadmeStudioTab.tsx` |
| **`zod`** | `^4.6.7` | TypeScript-first schema validation library. | Installed in dependencies for optional runtime schema validation extensions; current core validation uses tight TypeScript contracts and compiled regex validators (`USERNAME_PATTERN`, `isSupportedRole`, `validateJdText`). | Listed in `package.json` |

### Testing, Quality & Deployment

| Technology | Version | What it does | Why it was chosen | Where it's used |
|---|---|---|---|---|
| **Vitest** | `^5.1.2` | Fast Vite-powered TypeScript unit test runner. | Zero-config ESM/TS execution running all 14 deterministic engine tests (dependency parsers, evidence rules, partial handling, vanity-metric immunity, commit noise filter, JD ordering, CV separation, README styles, recruiter extractor & ranking) in ~50ms. | `src/lib/__tests__/engine.test.ts` |
| **ESLint + `eslint-config-next`** | `10` / `16.5.3` | Static code & accessibility linter including React 19 hook rules. | Catches bugs, unused code, and cascading effect renders (`react-hooks/set-state-in-effect`) before shipping. | `eslint.config.mjs`, CI |
| **GitHub Actions** | v4 | Automated CI workflow running on every push and pull request. | Executes `npm ci`, `npm run typecheck`, `npm test`, and `npm run build` on Node 22 — so GitDNA passes its own `automation.github_actions` evidence rule! | `.github/workflows/ci.yml` |
| **Vercel** | Platform | Global edge hosting with automatic HTTPS, previews, and static CDN caching. | Instant zero-infrastructure hosting with `https://gitdna-beta.vercel.app` serving prerendered pages globally at low latency. | Production deployment |

### Browser APIs Used (No Backend Needed)
- **`fetch` + `AbortController`** — Direct calls to `api.github.com` with automatic cancellation when switching users/roles.
- **`localStorage`** — Stores role-agnostic GitHub snapshots (30-min TTL), recent report history (up to 12 items), and light/dark theme preference.
- **`sessionStorage`** — Stores the optional read-only GitHub PAT **only for the active browser tab**; cleared automatically when the tab closes.
- **`TextDecoder` & `atob`** — Decodes Base64-encoded manifest contents returned by GitHub's Contents API into clean UTF-8 strings.
- **`Blob` + `URL.createObjectURL`** — Enables instant client-side downloads for `README.md` and exported JSON reports.
- **`navigator.clipboard` (with fallback)** — One-click copy for starter templates, share links, and generated README Markdown.
- **`prefers-reduced-motion`** — Respects OS accessibility settings by disabling ambient/entrance motion automatically.

---

## Repository Structure

```text
GitDna/
├── .github/workflows/
│   └── ci.yml                       # GitHub Actions CI (typecheck, test, build)
├── src/
│   ├── app/
│   │   ├── layout.tsx               # Root layout, Geist fonts, metadata, ThemeProvider, Navbar, Footer
│   │   ├── globals.css              # Design tokens (dark/light), utilities, animations, README preview CSS
│   │   ├── page.tsx                 # Landing page, analyzer form, role selector, Evidence Helix, history
│   │   ├── report/page.tsx          # 6-tab report workbench + progress stepper + share/JSON export
│   │   ├── recruiter/page.tsx       # Batch CSV/DOCX/PDF/text candidate extraction & ranking table
│   │   └── methodology/page.tsx     # Interactive versioned rubric & evidence-key explorer
│   ├── components/
│   │   ├── Navbar.tsx               # Sticky frosted header, nav links, session API Token popover, theme toggle
│   │   ├── Footer.tsx               # Clean attribution & privacy summary footer
│   │   ├── ThemeProvider.tsx        # React 19 useSyncExternalStore theme & session token provider
│   │   ├── EvidenceHelix.tsx        # Interactive deterministic DNA signal spine visual
│   │   ├── CoverageRing.tsx         # Radial rubric coverage ring (never labeled a score)
│   │   └── report/
│   │       ├── OverviewTab.tsx      # CoverageRing, stack, languages, orgs, strengths, starter blueprints, repos
│   │       ├── ImpactTab.tsx        # Commit classification bars, noise count, filter chips, notable commits, PRs
│   │       ├── JdFitTab.tsx         # Paste JD / sample JDs, verified demands vs frequency-ordered gap backlog
│   │       ├── CvAlignTab.tsx       # In-memory PDF/DOCX/TXT CV dropzone, Verified vs CV-only split
│   │       ├── ReadmeStudioTab.tsx  # Split-pane editable Markdown + live GFM preview (3 styles)
│   │       └── LearningPlanTab.tsx  # Gap outcomes, project briefs, artifacts & dated market signals
│   └── lib/
│       ├── schemas.ts               # Shared TypeScript interfaces, role constants & username validator
│       ├── rubrics.ts               # 4 versioned role rubrics & copyable starter code templates
│       ├── evidence.ts              # Dependency parsers (TOML/requirements/JSON), tech hints & analyzer
│       ├── activity.ts              # Deterministic commit classifier & noise filters
│       ├── reports.ts               # Report builder, alignment labels & source deduplication
│       ├── jd.ts                    # JD skill matcher, sample JDs & recruiter capability labels
│       ├── cv.ts                    # In-memory CV skill verification rules
│       ├── readme.ts                # Evidence-constrained README generator (minimal/badges/centered)
│       ├── learning.ts              # Gap-to-learning roadmap generator & dated market signals
│       ├── recruiter.ts             # CSV / URL / @mention extractor & strict coverage ranker
│       ├── file-parser.ts           # Dynamic client-side PDF, DOCX, CSV, TXT, MD extraction
│       ├── github.ts                # Bounded GitHub REST collector, role-agnostic cache & fallback logic
│       ├── sample-snapshots.ts      # Real build-time public snapshots used only during rate-limit fallback
│       ├── storage.ts               # localStorage history/theme & sessionStorage token helpers
│       ├── utils.ts                 # cn(), relative dates, language colors, clipboard & download helpers
│       └── __tests__/
│           └── engine.test.ts       # 14 Vitest unit tests covering all core deterministic modules
├── next.config.ts                   # Next.js 16 Turbopack + remote image configuration
├── package.json                     # Dependencies & npm scripts
└── README.md                        # You are here
```

---

## Glossary & Key Definitions

| Term | Plain-English Definition |
|---|---|
| **Evidence-based analysis** | Evaluating only claims proven by concrete artifacts (source files, tests, configs, workflows) instead of proxies like commit counts or follower popularity. |
| **Deterministic analysis** | An algorithm that has zero randomness or LLM guesswork: running it twice on the same snapshot and rubric version always yields the exact same result. |
| **Rubric (versioned)** | A published checklist of engineering requirements for a specific role (e.g., `python_backend_developer:v1`). Versioning ensures old reports stay reproducible if rules evolve later. |
| **Evidence key** | A structured identifier emitted when a rule passes — for example `testing.pytest`, `automation.github_actions`, or `react.typescript`. |
| **Manifest file** | A project file listing external packages/dependencies, such as `pyproject.toml`, `requirements.txt`, `Pipfile`, or `package.json`. |
| **Recursive Git tree** | A single GitHub API call (`/git/trees/{branch}?recursive=1`) returning every file path in a repo at once — dramatically faster and lighter on API quota than crawling folders one by one. |
| **Tree truncation** | When a repository is huge and GitHub stops listing paths past its internal limit (`truncated: true`). GitDNA marks the report `partial` with a warning whenever this happens. |
| **Blob URL** | GitHub's direct link to a specific file at a specific branch, e.g. `https://github.com/owner/repo/blob/main/tests/test_app.py`. |
| **Partial inspection** | A report where at least one repository tree, event feed, or rate-limit constraint prevented full inspection. Unverified gaps are carefully worded as *"not verified in available inspection data"* rather than *"missing skill"*. |
| **CoverageRing** | Visual ring showing `requirements_met / requirements_total`. Explicitly **not** a universal developer score or IQ-style rating. |
| **Noise filtering** | Stripping low-signal commits (`Merge pull request`, `wip`, `chore`, Dependabot/Renovate bumps, `[skip ci]`, `initial commit`) before showing recent engineering intent. |
| **Conventional Commits** | A structured commit message standard using prefixes like `feat:`, `fix:`, `test:`, `docs:`, `refactor:`, and `perf:` to clearly state the intent of a change. |
| **Capability highlights** | Short, recruiter-friendly labels translated from distinct evidence keys (e.g., `FastAPI services`, `Pytest suites`, `Container delivery`). Display-only — never alter rank order. |
| **Ephemeral in-memory parsing** | Reading uploaded PDF/DOCX/CSV files directly into JavaScript RAM inside the browser tab and discarding them when closed, with zero network upload or database persistence. |
| **Market signal** | A separately labeled, dated industry trend (with primary source URL, e.g. GitHub Octoverse 2025) shown in the Learning Plan for optional exploration. Never treated as developer evidence. |
| **`localStorage` vs `sessionStorage`** | Both live strictly inside your browser. `localStorage` persists across reloads (used for theme, recent report links, and 30-min public repo cache); `sessionStorage` vanishes automatically when the tab closes (used for your optional GitHub PAT). |
| **Static prerendering** | Generating optimized HTML pages at build time (`next build`) so routes load from CDN edge servers instantly without waiting for a server render. |
| **Zero-backend architecture** | Running the entire application in the browser + static CDN with direct calls to GitHub's public REST API — eliminating database costs, server maintenance, and server-side storage of user files. |
| **Rate limit & quota** | GitHub restricts unauthenticated IPs to **60 requests/hour** (and authenticated read-only PATs to **5,000 requests/hour**). Headers `x-ratelimit-remaining` and `x-ratelimit-reset` report live quota. |
| **SPDX license** | Standardized short identifier for open-source licenses returned by GitHub (e.g., `MIT`, `Apache-2.0`, `GPL-3.0`). |

---

## Privacy, Security & Rate Limits

- **Public data only** — GitDNA never requests GitHub OAuth write permissions or access to private repositories.
- **Optional session-only token** — Click **API Token** in the header to supply a fine-grained read-only GitHub Personal Access Token (`public repositories` only, zero scopes needed). It stays strictly inside `sessionStorage` for that tab and is sent only as `Authorization: Bearer <token>` directly to `https://api.github.com`.
- **Zero upload of resumes or JDs** — CV PDFs/DOCXs, recruiter batch CSVs/PDFs/DOCXs, and job description text are processed 100% client-side in memory and never leave your browser.
- **XSS-safe rendering** — `react-markdown` renders Markdown as React nodes without raw HTML injection; PDF.js uses a sandboxed worker (`unpkg.com/pdfjs-dist@<version>/build/pdf.worker.min.mjs`).
- **Rate-limit resilience** —
  1. Role-agnostic caching (`30 min` TTL) prevents re-fetching when switching role rubrics.
  2. Click **Refresh** anytime to bypass cache and fetch fresh live data.
  3. If unauthenticated quota hits `0` (`HTTP 403`/`429`), pre-verified real snapshots (`src/lib/sample-snapshots.ts`) kick in for supported demo profiles and are transparently badged `snapshot` with a warning notice.

---

## Local Development & Verification

### Prerequisites
- Node.js `20+` (developed and tested on Node `24.21.0`)
- npm `10+`

### Install & run locally

```bash
git clone https://github.com/Gunjannnn30/GitDna.git
cd GitDna
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Verification scripts

```bash
npm run lint       # ESLint + React 19 hook rules (0 errors, 0 warnings)
npm run typecheck  # TypeScript strict check (tsc --noEmit)
npm test           # Vitest unit tests (14/14 passing)
npm run build      # Next.js 16 Turbopack production build & static prerender
```

---

## Frequently Asked Questions (FAQ)

<details>
<summary><strong>1. Is the CoverageRing (e.g. 6/7) a "developer score"?</strong></summary>

No. It is strictly a transparent **rubric coverage count** showing how many checklist items in a specific versioned role rubric have matching public file evidence. A developer with 7/7 on `python_backend_developer:v1` is not "better" than someone with 3/7 who does private enterprise work or specializes in systems programming — the latter simply has fewer matching *public* artifacts for that rubric.
</details>

<details>
<summary><strong>2. Why do I sometimes see a "Partial inspection notice"?</strong></summary>

GitDNA shows a `partial` notice when something prevented complete collection — for example, GitHub API rate limiting (`HTTP 403`/`429`), a truncated recursive tree on a massive monorepo, an unreachable repo, or an unavailable public events feed. It is a honesty safeguard: unmet items are worded as *"not verified in available inspection data"*, never fabricated.
</details>

<details>
<summary><strong>3. Does GitDNA store or upload my resume (CV), recruiter CSV, or job description?</strong></summary>

No. There is no application database or file-upload backend. Every `.pdf`, `.docx`, `.csv`, `.txt`, and `.md` file and every pasted JD is parsed inside your browser's JavaScript memory and discarded when you leave or reload the page.
</details>

<details>
<summary><strong>4. Why did I hit a GitHub API rate limit, and how do I fix it?</strong></summary>

GitHub caps unauthenticated requests to **60 requests/hour per IP address**. Each fresh profile inspection uses ~15–30 requests (profile + repos + trees + manifests + languages + commits). To get **5,000 requests/hour**, click **API Token** in the header and paste a read-only GitHub Personal Access Token (no special repo/write scopes needed for public repos). It stays in `sessionStorage` for that tab only.
</details>

<details>
<summary><strong>5. Can GitDNA analyze private repositories or private org code?</strong></summary>

No — by design. Analyzing private repositories requires OAuth write/read tokens and secure server-side secret custody, which falls outside GitDNA's public-evidence, zero-backend trust boundary.
</details>

<details>
<summary><strong>6. Why are forks and archived repositories skipped?</strong></summary>

Forked repos often mirror someone else's tests, CI, and Dockerfiles, which would falsely attribute engineering practices a user didn't build. Archived and disabled repos reflect retired work. Focusing on up to 10 recent owned, active, non-fork repos keeps evidence honest and bounded.
</details>

<details>
<summary><strong>7. Why are some of my skills missing even though I know them?</strong></summary>

GitDNA can only verify what exists in **inspected public repository files** matching the active rubric. Common reasons a skill won't show up yet:
- The work lives in private repos or an employer's GitLab/Bitbucket.
- The repo wasn't among the top 10 selected non-fork repos.
- The dependency lives deeper than folder depth 3 or outside recognized manifests (`pyproject.toml`, `requirements*.txt`, `Pipfile`, `package.json`).
- You're checking against a different role rubric (try switching roles in the dropdown — it's instant from cache!).
</details>

<details>
<summary><strong>8. How does README Studio avoid exaggerating skills?</strong></summary>

Every repository bullet and every item under **Engineering evidence** is generated directly from `report.strengths` and its verified GitHub source links. Missing items go into **Currently strengthening** (clearly framed as aspirational work), and nothing is auto-published — you review, edit, and copy/download it yourself.
</details>

<details>
<summary><strong>9. Why is "Recent Impact" kept separate from rubric coverage?</strong></summary>

Because commit frequency and message style depend heavily on team habits (squash-merging vs micro-commits, monorepos vs small apps). Keeping commit classification in its own context tab gives reviewers helpful insight into *what kind* of work happened recently without letting commit volume distort rubric coverage.
</details>

<details>
<summary><strong>10. Why do recruiter batches require human review?</strong></summary>

Automated hiring decisions based solely on public GitHub code discriminate unfairly against engineers whose strongest work is private, NDA-protected, non-code (architecture, mentoring, incident response), or done in languages outside the 4 rubrics. GitDNA explicitly frames batch results as **supporting evidence for human review**, keeps pending candidates unranked, and never infers protected traits.
</details>

<details>
<summary><strong>11. How do I add a new role rubric (e.g. Go backend or ML engineer)?</strong></summary>

1. Add the role slug to `SUPPORTED_ROLES` in [`src/lib/schemas.ts`](src/lib/schemas.ts).
2. Define its versioned `RoleRubric` and starter templates in [`src/lib/rubrics.ts`](src/lib/rubrics.ts).
3. Add a detection method in `RepositoryAnalyzer` inside [`src/lib/evidence.ts`](src/lib/evidence.ts).
4. Add learning outcomes & a market signal in [`src/lib/learning.ts`](src/lib/learning.ts), report version in [`src/lib/reports.ts`](src/lib/reports.ts), and README role summaries in [`src/lib/readme.ts`](src/lib/readme.ts).
5. Add unit tests in [`src/lib/__tests__/engine.test.ts`](src/lib/__tests__/engine.test.ts) and run `npm test`.
</details>

<details>
<summary><strong>12. How is GitDNA different from `dgexplores/devdna`?</strong></summary>

[`dgexplores/devdna`](https://github.com/dgexplores/devdna) is a full Python/FastAPI + PostgreSQL + Redis + RQ worker stack designed for self-hosted/Docker deployments. **GitDNA** takes that exact evidence-first product contract and rebuilds it as a **zero-infrastructure Next.js 16 + React 19 + TypeScript web workbench** adding:
- 100% browser-local PDF/DOCX/CSV parsing (no multipart uploads),
- completed learning-plan coverage for all 4 roles,
- live split-pane README preview with `react-markdown` + `remark-gfm`,
- interactive `EvidenceHelix`, `CoverageRing`, and dark/light theme system,
- role-agnostic snapshot caching + clearly labeled fallback snapshots, and
- one-command static/CDN Vercel deployment.
</details>

---

## Explicit Non-Goals

- No commit-count, green-square streak, star, or follower scoring.
- No private repository OAuth access or write scopes.
- No server-side storage or logging of uploaded CVs, candidate lists, or job descriptions.
- No automated profile README publishing to GitHub.
- No LLM-hallucinated skill claims that lack backing repository files.
- No autonomous candidate acceptance, rejection, or protected-trait inference.

---

## Credits

Product concept, evidence-based philosophy, and initial role rubrics inspired by **[dgexplores/devdna](https://github.com/dgexplores/devdna)** — rebuilt end-to-end as **GitDNA** with Next.js 16, React 19, TypeScript, Tailwind CSS v4, client-side document parsing, and live Vercel hosting.
