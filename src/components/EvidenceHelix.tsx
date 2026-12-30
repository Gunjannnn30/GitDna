import { CheckCircle2, CircleDashed } from "lucide-react";
import type { SupportedRole } from "@/lib/schemas";

interface ExampleRow {
  label: string;
  source: string;
  verified: boolean;
}

const EXAMPLE_BY_ROLE: Record<SupportedRole, { roleName: string; rows: ExampleRow[] }> = {
  python_backend_developer: {
    roleName: "Python Backend",
    rows: [
      { label: "Python project foundation", source: "pyproject.toml", verified: true },
      { label: "Backend API framework", source: "fastapi in manifest", verified: true },
      { label: "Automated testing", source: "tests/test_api.py", verified: true },
      { label: "Database engineering", source: "No migrations found", verified: false },
      { label: "Continuous integration", source: ".github/workflows/ci.yml", verified: true },
    ],
  },
  frontend_react_developer: {
    roleName: "React Frontend",
    rows: [
      { label: "React application foundation", source: "src/App.tsx", verified: true },
      { label: "Type-safe React", source: "tsconfig.json", verified: true },
      { label: "Styling system", source: "src/globals.css", verified: true },
      { label: "React automated testing", source: "No test runner found", verified: false },
      { label: "Continuous integration", source: ".github/workflows/ci.yml", verified: true },
    ],
  },
  frontend_developer: {
    roleName: "Frontend",
    rows: [
      { label: "Frontend application source", source: "package.json", verified: true },
      { label: "Component framework", source: "vue / svelte / react", verified: true },
      { label: "Styling system", source: "src/styles.css", verified: true },
      { label: "Containerized delivery", source: "No Dockerfile found", verified: false },
      { label: "Project documentation", source: "README.md", verified: true },
    ],
  },
  devops_engineer: {
    roleName: "DevOps",
    rows: [
      { label: "Container packaging", source: "Dockerfile", verified: true },
      { label: "Continuous integration", source: ".github/workflows/ci.yml", verified: true },
      { label: "Infrastructure as code", source: "infra/main.tf", verified: true },
      { label: "Observability configuration", source: "No config found", verified: false },
      { label: "Secret management", source: ".env.example", verified: true },
    ],
  },
};

export function EvidenceHelix({ role = "python_backend_developer" }: { role?: SupportedRole }) {
  const example = EXAMPLE_BY_ROLE[role];

  return (
    <aside
      aria-label="Example evidence preview"
      className="surface-card p-5"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-semibold" style={{ color: "var(--ink)" }}>
            Example evidence
          </h2>
          <p className="text-[12px]" style={{ color: "var(--ink-muted)" }}>
            Illustrative {example.roleName} checklist — not live data
          </p>
        </div>
      </div>

      <ul className="divide-y" style={{ borderColor: "var(--border)" }}>
        {example.rows.map((row) => (
          <li key={row.label} className="flex items-start justify-between gap-3 py-2.5">
            <div className="flex min-w-0 items-start gap-2.5">
              {row.verified ? (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: "var(--verified)" }}
                  aria-hidden="true"
                />
              ) : (
                <CircleDashed
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: "var(--ink-muted)" }}
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <p className="text-[13px] font-medium leading-snug">{row.label}</p>
                <p className="font-mono text-[12px] break-all" style={{ color: "var(--ink-muted)" }}>
                  {row.source}
                </p>
              </div>
            </div>
            <span
              className="shrink-0 text-[12px] font-medium whitespace-nowrap"
              style={{ color: row.verified ? "var(--verified)" : "var(--ink-muted)" }}
            >
              {row.verified ? "Verified" : "Not verified"}
            </span>
          </li>
        ))}
      </ul>

      <p
        className="mt-3 border-t pt-3 text-[12px] leading-relaxed"
        style={{ borderColor: "var(--border)", color: "var(--ink-secondary)" }}
      >
        Each real report links directly to the public file on GitHub that supports a requirement.
      </p>
    </aside>
  );
}
