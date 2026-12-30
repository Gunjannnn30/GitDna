"use client";

import { useState } from "react";
import { SectionHeading } from "@/components/ui/primitives";
import { listRubrics } from "@/lib/rubrics";
import type { SupportedRole } from "@/lib/schemas";

export default function MethodologyPage() {
  const rubrics = listRubrics();
  const [selected, setSelected] = useState<SupportedRole>("python_backend_developer");
  const active = rubrics.find((r) => r.role === selected) ?? rubrics[0];

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 max-w-3xl">
        <h1 className="font-headline text-[28px] font-semibold tracking-[-0.5px] sm:text-[34px]">
          How evidence is checked
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
          GitDNA uses deterministic rules to check public repository files. Given the same snapshot
          and role checklist, it always produces the same result.
        </p>
      </div>

      {/* Three plain steps */}
      <section className="mb-8 grid gap-4 md:grid-cols-3" aria-label="How checking works">
        <div className="surface-card p-5">
          <span className="font-mono text-[12px]" style={{ color: "var(--ink-muted)" }}>
            Step 1
          </span>
          <h2 className="mt-1 text-[16px] font-semibold">Inspect public repositories</h2>
          <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            Selects up to 10 recent owned, non-fork, non-archived repositories and reads their file
            trees and common dependency manifests.
          </p>
        </div>
        <div className="surface-card p-5">
          <span className="font-mono text-[12px]" style={{ color: "var(--ink-muted)" }}>
            Step 2
          </span>
          <h2 className="mt-1 text-[16px] font-semibold">Match files to role requirements</h2>
          <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            Checks whether each requirement in the selected role checklist is supported by real
            source files, tests, workflows, or declared dependencies.
          </p>
        </div>
        <div className="surface-card p-5">
          <span className="font-mono text-[12px]" style={{ color: "var(--ink-muted)" }}>
            Step 3
          </span>
          <h2 className="mt-1 text-[16px] font-semibold">Link each finding to its source</h2>
          <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            Verified requirements include direct GitHub links to the exact files found. Failed
            fetches mark a report partial rather than guessing.
          </p>
        </div>
      </section>

      {/* Expandable limits & exclusions */}
      <div className="mb-8 grid gap-4 md:grid-cols-2">
        <details className="surface-card p-5" open>
          <summary className="cursor-pointer text-[15px] font-semibold">
            What GitDNA checks
          </summary>
          <ul className="mt-3 space-y-1.5 text-[13px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            <li>• Up to 10 recent owned, non-fork, non-archived public repositories.</li>
            <li>• Up to 5,000 file paths per repository tree.</li>
            <li>
              • Up to 2 manifests per repository (<code className="font-mono text-[12px]">pyproject.toml</code>,{" "}
              <code className="font-mono text-[12px]">requirements*.txt</code>,{" "}
              <code className="font-mono text-[12px]">Pipfile</code>,{" "}
              <code className="font-mono text-[12px]">package.json</code>), up to 100 KB each.
            </li>
            <li>• Public commits from up to 5 recent repositories and recent public events.</li>
            <li>• Every verified claim links directly to its public GitHub file URL.</li>
          </ul>
        </details>

        <details className="surface-card p-5" open>
          <summary className="cursor-pointer text-[15px] font-semibold">
            What GitDNA does not score
          </summary>
          <ul className="mt-3 space-y-1.5 text-[13px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            <li>• Total commit counts, contribution streaks, or push frequency.</li>
            <li>• Stars, forks, followers, or repository popularity.</li>
            <li>• Self-reported bio text or unverified CV statements.</li>
            <li>• Private repositories or code behind login walls.</li>
            <li>• Automated candidate acceptance or rejection decisions.</li>
          </ul>
        </details>
      </div>

      {/* Role requirements explorer */}
      <section aria-labelledby="role-requirements-explorer">
        <SectionHeading
          id="role-requirements-explorer"
          title="Role requirements"
          description="These are the rules checked for each target role — not results for any developer."
          aside={
            <div>
              <label htmlFor="methodology-role-select" className="mb-1 block text-[12px] font-medium" style={{ color: "var(--ink-secondary)" }}>
                Target role
              </label>
              <select
                id="methodology-role-select"
                value={selected}
                onChange={(e) => setSelected(e.target.value as SupportedRole)}
                className="min-h-[40px] rounded-lg border px-3 text-[13px] font-medium"
                style={{
                  background: "var(--surface-2)",
                  borderColor: "var(--border-strong)",
                  color: "var(--ink)",
                }}
              >
                {rubrics.map((r) => (
                  <option key={r.role} value={r.role}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          }
        />

        <div className="surface-card mt-4 divide-y overflow-hidden" style={{ borderColor: "var(--border)" }}>
          {active.requirements.map((req, idx) => (
            <div key={req.key} className="grid gap-4 p-4 sm:p-5 md:grid-cols-12">
              <div className="md:col-span-5">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 font-mono text-[12px] tabular-nums" style={{ color: "var(--ink-muted)" }}>
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 className="text-[15px] font-semibold">{req.title}</h3>
                    <p className="mt-1 text-[13px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                      {req.description}
                    </p>
                  </div>
                </div>
              </div>

              <div className="md:col-span-4">
                <p className="text-[12px] font-medium" style={{ color: "var(--ink-muted)" }}>
                  Files or dependencies needed
                </p>
                <ul className="mt-1 space-y-0.5 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
                  {req.evidence_needed.map((n) => (
                    <li key={n}>• {n}</li>
                  ))}
                </ul>
              </div>

              <div className="md:col-span-3">
                <p className="text-[12px] font-medium" style={{ color: "var(--ink-muted)" }}>
                  Technical key
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {req.evidence_keys.map((k) => (
                    <code
                      key={k}
                      className="rounded-md px-2 py-0.5 font-mono text-[12px] break-all"
                      style={{ background: "var(--surface-2)", color: "var(--ink-secondary)" }}
                    >
                      {k}
                    </code>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>

        <details className="mt-3 text-[12px]" style={{ color: "var(--ink-muted)" }}>
          <summary className="cursor-pointer py-1 font-medium hover:underline underline-offset-4">
            Technical details
          </summary>
          <div className="surface-inset mt-2 p-3 font-mono text-[12px]">
            rubric_version: {active.version} · analyzer_version: evidence-v1
          </div>
        </details>
      </section>
    </div>
  );
}
