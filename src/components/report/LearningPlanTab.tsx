"use client";

import { CheckSquare, ExternalLink, GraduationCap, Radio, Target } from "lucide-react";
import { generateLearningPlan } from "@/lib/learning";
import type { AnalysisBundle } from "@/lib/schemas";

export function LearningPlanTab({ bundle }: { bundle: AnalysisBundle }) {
  const plan = generateLearningPlan(bundle.report);
  const roleGaps = plan.recommendations.filter((r) => r.kind === "role_gap");
  const signals = plan.recommendations.filter((r) => r.kind === "market_signal");

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <GraduationCap className="h-4 w-4" style={{ color: "var(--accent)" }} />
            Actionable learning roadmap
          </h3>
          <p className="mt-1 text-xs" style={{ color: "var(--ink-secondary)" }}>
            Maps every unverified requirement into concrete learning outcomes, a focused portfolio
            brief, and the exact repository artifacts needed to verify it.
          </p>
        </div>
        <span
          className="chip font-mono text-[11px]"
          style={{ background: "var(--surface-2)", color: "var(--ink-muted)", border: "1px solid var(--border)" }}
        >
          {plan.generator_version}
        </span>
      </div>

      {roleGaps.length === 0 ? (
        <div
          className="rounded-xl border p-6 text-center text-xs"
          style={{
            borderColor: "var(--verified-border)",
            background: "var(--verified-soft)",
            color: "var(--verified)",
          }}
        >
          Zero unverified role requirements remain for this rubric. Explore the dated market
          signal below for next-level stretch work.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {roleGaps.map((item) => (
            <article key={item.priority} className="surface-card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="chip font-mono text-[11px] uppercase tracking-wider"
                    style={{ background: "var(--warn-soft)", color: "var(--warn)" }}
                  >
                    Step #{item.priority} · role gap
                  </span>
                </div>
                <h4 className="mt-2.5 text-sm font-bold">{item.title}</h4>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                  {item.rationale}
                </p>

                <div className="surface-inset mt-4 p-3">
                  <div className="mb-1 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--accent)" }}>
                    <Target className="h-3 w-3" />
                    Portfolio project brief
                  </div>
                  <p className="text-xs leading-relaxed">{item.project_brief}</p>
                </div>

                <div className="mt-4">
                  <p className="mb-1.5 font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                    Learning outcomes
                  </p>
                  <ul className="space-y-1 text-xs" style={{ color: "var(--ink-secondary)" }}>
                    {item.learning_outcomes.map((o) => (
                      <li key={o} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full" style={{ background: "var(--accent)" }} />
                        <span>{o}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-4 border-t pt-3" style={{ borderColor: "var(--border)" }}>
                <p className="mb-2 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--verified)" }}>
                  <CheckSquare className="h-3 w-3" />
                  Artifacts to publish as proof
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {item.evidence_to_publish.map((a) => (
                    <span
                      key={a}
                      className="rounded-md px-2 py-0.5 font-mono text-[11px]"
                      style={{ background: "var(--surface-2)", color: "var(--ink-secondary)" }}
                    >
                      {a}
                    </span>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Separately labeled dated market signals */}
      {signals.map((sig) => (
        <article
          key={sig.title}
          className="rounded-xl border p-5 sm:p-6"
          style={{
            borderColor: "var(--accent-border)",
            background: "var(--accent-soft)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="chip font-mono text-[11px] uppercase tracking-wider"
              style={{
                background: "var(--surface)",
                color: "var(--accent)",
                border: "1px solid var(--accent-border)",
              }}
            >
              <Radio className="h-3 w-3" />
              Dated market signal · not evidence
            </span>
            {sig.reviewed_on && (
              <span className="font-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
                reviewed {sig.reviewed_on}
              </span>
            )}
          </div>

          <h4 className="mt-3 text-base font-bold">{sig.title}</h4>
          <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            {sig.rationale}
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                Suggested focus areas
              </p>
              <ul className="space-y-1 text-xs" style={{ color: "var(--ink-secondary)" }}>
                {sig.learning_outcomes.map((o) => (
                  <li key={o}>• {o}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-1.5 font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                Stretch project
              </p>
              <p className="text-xs leading-relaxed" style={{ color: "var(--ink)" }}>
                {sig.project_brief}
              </p>
              {sig.source_url && (
                <a
                  href={sig.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium hover:underline"
                  style={{ color: "var(--accent)" }}
                >
                  Source: {sig.source_label ?? "Reference"}
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
