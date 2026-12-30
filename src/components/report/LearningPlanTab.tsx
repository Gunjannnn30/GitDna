"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import { SectionHeading, StatusNotice } from "@/components/ui/primitives";
import { generateLearningPlan } from "@/lib/learning";
import type { AnalysisBundle } from "@/lib/schemas";

export function LearningPlanTab({
  bundle,
  onOpenOverview,
}: {
  bundle: AnalysisBundle;
  onOpenOverview?: () => void;
}) {
  const plan = generateLearningPlan(bundle.report);
  const gaps = plan.recommendations.filter((r) => r.kind === "role_gap");
  const readings = plan.recommendations.filter((r) => r.kind === "market_signal");
  const isPartial = bundle.status === "partial";

  const [expanded, setExpanded] = useState<Record<number, boolean>>(() =>
    gaps.length > 0 ? { [gaps[0].priority]: true } : {},
  );

  return (
    <div className="space-y-8 animate-fade-in">
      <SectionHeading
        title="Next steps for this role"
        description={
          gaps.length === 0
            ? "All requirements have public evidence for this role."
            : `${gaps.length} ${gaps.length === 1 ? "requirement does" : "requirements do"} not yet have public evidence.`
        }
        aside={
          onOpenOverview && (
            <button
              type="button"
              onClick={onOpenOverview}
              className="btn-secondary min-h-[36px] px-3 text-[13px] cursor-pointer"
            >
              Back to requirements
            </button>
          )
        }
      />

      {isPartial && (
        <StatusNotice tone="warning" title="Check inspection coverage first">
          Some repositories could not be checked during this run. Before starting new portfolio
          projects, try a live refresh or confirm whether those artifacts already exist in skipped
          repositories.
        </StatusNotice>
      )}

      {gaps.length > 0 ? (
        <div className="surface-card divide-y overflow-hidden" style={{ borderColor: "var(--border)" }}>
          {gaps.map((item) => {
            const isOpen = Boolean(expanded[item.priority]);
            return (
              <article key={item.priority} className="p-4 sm:p-5">
                <button
                  type="button"
                  onClick={() =>
                    setExpanded((p) => ({ ...p, [item.priority]: !p[item.priority] }))
                  }
                  aria-expanded={isOpen}
                  className="flex w-full items-start justify-between gap-4 text-left cursor-pointer"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 font-mono text-[12px] tabular-nums" style={{ color: "var(--ink-muted)" }}>
                      {String(item.priority).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-semibold" style={{ color: "var(--ink)" }}>
                        {item.title}
                      </h3>
                      <p className="mt-0.5 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
                        {item.rationale}
                      </p>
                    </div>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="mt-1 h-4 w-4 shrink-0" style={{ color: "var(--ink-muted)" }} aria-hidden="true" />
                  ) : (
                    <ChevronDown className="mt-1 h-4 w-4 shrink-0" style={{ color: "var(--ink-muted)" }} aria-hidden="true" />
                  )}
                </button>

                {isOpen && (
                  <div className="mt-4 grid gap-4 border-t pt-4 pl-0 sm:pl-7 md:grid-cols-3" style={{ borderColor: "var(--border)" }}>
                    <div>
                      <h4 className="text-[12px] font-semibold" style={{ color: "var(--ink)" }}>
                        What to learn
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
                        {item.learning_outcomes.map((o) => (
                          <li key={o}>• {o}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h4 className="text-[12px] font-semibold" style={{ color: "var(--ink)" }}>
                        Project idea
                      </h4>
                      <p className="mt-2 text-[13px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                        {item.project_brief}
                      </p>
                    </div>

                    <div>
                      <h4 className="text-[12px] font-semibold" style={{ color: "var(--ink)" }}>
                        Evidence to publish
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
                        {item.evidence_to_publish.map((a) => (
                          <li key={a}>• {a}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <StatusNotice tone="verified" title="All requirements have public evidence for this role.">
          No unverified items remain on this checklist. The optional industry reading below offers
          further ideas — it does not indicate a gap.
        </StatusNotice>
      )}

      {/* Separately labeled dated reading */}
      {readings.length > 0 && (
        <section aria-labelledby="optional-reading-heading" className="space-y-3">
          <SectionHeading
            id="optional-reading-heading"
            title="Optional industry reading"
            description="Dated external context — never treated as verified developer evidence."
          />

          {readings.map((sig) => (
            <article key={sig.title} className="surface-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[16px] font-semibold">{sig.title}</h3>
                {sig.reviewed_on && (
                  <span className="text-[12px]" style={{ color: "var(--ink-muted)" }}>
                    Reviewed {sig.reviewed_on}
                  </span>
                )}
              </div>
              <p className="mt-2 text-[13px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                {sig.rationale}
              </p>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <h4 className="text-[12px] font-semibold">Suggested topics</h4>
                  <ul className="mt-1.5 space-y-1 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
                    {sig.learning_outcomes.map((o) => (
                      <li key={o}>• {o}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="text-[12px] font-semibold">Optional project idea</h4>
                  <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                    {sig.project_brief}
                  </p>
                  {sig.source_url && (
                    <a
                      href={sig.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium underline underline-offset-4"
                      style={{ color: "var(--accent)" }}
                    >
                      Source: {sig.source_label ?? "Reference"}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      <details className="text-[12px]" style={{ color: "var(--ink-muted)" }}>
        <summary className="cursor-pointer py-1 font-medium hover:underline underline-offset-4">
          Technical details
        </summary>
        <div className="surface-inset mt-2 p-3 font-mono text-[12px]">
          generator_version: {plan.generator_version}
        </div>
      </details>
    </div>
  );
}
