"use client";

import { useState } from "react";
import { Ban, BookOpen, CheckCircle2, ShieldCheck } from "lucide-react";
import { listRubrics } from "@/lib/rubrics";
import type { SupportedRole } from "@/lib/schemas";

export default function MethodologyPage() {
  const rubrics = listRubrics();
  const [selected, setSelected] = useState<SupportedRole>("python_backend_developer");
  const active = rubrics.find((r) => r.role === selected) ?? rubrics[0];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 max-w-3xl">
        <p className="font-mono text-[11px] uppercase tracking-widest" style={{ color: "var(--accent)" }}>
          Transparency & Rubrics
        </p>
        <h1 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
          How GitDNA verifies engineering evidence
        </h1>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
          Every conclusion in GitDNA is deterministic and reproducible. Given the same repository
          snapshot and rubric version, the analyzer produces the exact same report — with zero LLM
          hallucinations and zero vanity activity scores.
        </p>
      </div>

      {/* Policy cards */}
      <div className="mb-8 grid gap-4 md:grid-cols-2">
        <div className="surface-card p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck className="h-4 w-4" style={{ color: "var(--verified)" }} />
            Bounded inspection contract
          </h2>
          <ul className="mt-3 space-y-1.5 text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            <li>• Up to 10 recent non-fork, non-archived owner repositories per analysis.</li>
            <li>• Up to 5,000 file paths per repository tree, read recursively.</li>
            <li>• Up to 2 manifests per repo (<code className="font-mono">pyproject.toml</code>, <code className="font-mono">requirements.txt</code>, <code className="font-mono">Pipfile</code>, <code className="font-mono">package.json</code>).</li>
            <li>• Every verified claim links directly to its public GitHub blob URL.</li>
            <li>• Any failed repository fetch marks the report <code className="font-mono">partial</code> with a visible warning.</li>
          </ul>
        </div>

        <div className="surface-card p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Ban className="h-4 w-4" style={{ color: "var(--warn)" }} />
            Explicitly excluded signals
          </h2>
          <ul className="mt-3 space-y-1.5 text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            <li>• Total commit counts, green-square streaks, or push frequency.</li>
            <li>• GitHub stars, forks, followers, or repository popularity.</li>
            <li>• Self-declared bio text or unverified CV claims.</li>
            <li>• Private repositories or OAuth write scopes.</li>
            <li>• Autonomous candidate acceptance or rejection decisions.</li>
          </ul>
        </div>
      </div>

      {/* Role Rubric Selector */}
      <section className="surface-card overflow-hidden">
        <div className="flex flex-col justify-between gap-4 border-b p-5 sm:flex-row sm:items-center" style={{ borderColor: "var(--border)" }}>
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <BookOpen className="h-4 w-4" style={{ color: "var(--accent)" }} />
              Versioned role rubrics
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: "var(--ink-secondary)" }}>
              Active version: <code className="font-mono">{active.version}</code>
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {rubrics.map((r) => (
              <button
                key={r.role}
                type="button"
                onClick={() => setSelected(r.role)}
                className="rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                style={{
                  borderColor: selected === r.role ? "var(--accent-border)" : "var(--border-strong)",
                  background: selected === r.role ? "var(--accent-soft)" : "var(--surface-2)",
                  color: selected === r.role ? "var(--ink)" : "var(--ink-secondary)",
                }}
              >
                {r.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y" style={{ borderColor: "var(--border)" }}>
          {active.requirements.map((req, idx) => (
            <div key={req.key} className="grid gap-4 p-5 md:grid-cols-12">
              <div className="md:col-span-5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
                    0{idx + 1}
                  </span>
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--verified)" }} />
                  <h3 className="text-sm font-semibold">{req.title}</h3>
                </div>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                  {req.description}
                </p>
              </div>
              <div className="md:col-span-4">
                <p className="mb-1 font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  Evidence keys
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {req.evidence_keys.map((k) => (
                    <code
                      key={k}
                      className="rounded-md px-2 py-0.5 font-mono text-[11px]"
                      style={{ background: "var(--surface-2)", color: "var(--accent)" }}
                    >
                      {k}
                    </code>
                  ))}
                </div>
              </div>
              <div className="md:col-span-3">
                <p className="mb-1 font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  Required artifacts
                </p>
                <ul className="space-y-0.5 text-[11px]" style={{ color: "var(--ink-secondary)" }}>
                  {req.evidence_needed.map((n) => (
                    <li key={n}>• {n}</li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
