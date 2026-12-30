"use client";

import { useState } from "react";
import { CheckCircle2, CircleDashed } from "lucide-react";
import { EvidenceLink, SectionHeading, StatusNotice } from "@/components/ui/primitives";
import {
  alignJdToEvidence,
  JD_MAX_CHARACTERS,
  JD_MIN_CHARACTERS,
  SAMPLE_JDS,
  validateJdText,
} from "@/lib/jd";
import type { AnalysisBundle } from "@/lib/schemas";
import type { EphemeralDrafts } from "@/app/report/page";

export function JdFitTab({
  bundle,
  drafts,
  updateDrafts,
}: {
  bundle: AnalysisBundle;
  drafts: EphemeralDrafts;
  updateDrafts: (patch: Partial<EphemeralDrafts>) => void;
}) {
  const [error, setError] = useState<string | null>(null);

  const text = drafts.jdText;
  const result = drafts.jdResult;
  const isOutOfDate = Boolean(result && drafts.jdCheckedText !== text.trim());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateJdText(text);
    if (!check.valid) {
      setError(check.error ?? "Invalid job description.");
      return;
    }
    setError(null);
    const aligned = alignJdToEvidence(bundle.github_username, check.cleaned, bundle.evidence);
    updateDrafts({ jdResult: aligned, jdCheckedText: check.cleaned });
  };

  const handleLoadExample = (sampleText: string) => {
    setError(null);
    updateDrafts({ jdText: sampleText });
  };

  const handleClear = () => {
    setError(null);
    updateDrafts({ jdText: "", jdCheckedText: "", jdResult: null });
  };

  // Recompute against current role evidence if user switched role with existing checked JD text
  const currentResult =
    drafts.jdResult && drafts.jdCheckedText
      ? alignJdToEvidence(bundle.github_username, drafts.jdCheckedText, bundle.evidence)
      : null;

  const verifiedSkills = currentResult?.skills.filter((s) => s.status === "verified") ?? [];
  const missingSkills = currentResult?.skills.filter((s) => s.status === "unverified") ?? [];

  return (
    <div className="space-y-6 animate-fade-in">
      <SectionHeading
        title="Check a job description"
        description="Recognized skills in the pasted description are compared with inspected public files. Only processed in this browser — never saved or sent anywhere."
      />

      <form onSubmit={handleSubmit} noValidate className="surface-card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] font-medium" style={{ color: "var(--ink-muted)" }}>
            Load an example
          </span>
          {SAMPLE_JDS.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => handleLoadExample(s.text)}
              className="btn-secondary min-h-[34px] px-3 text-[12px] cursor-pointer"
            >
              {s.label}
            </button>
          ))}
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="jd-textarea" className="text-[14px] font-medium">
              Job description
            </label>
            <span className="text-[12px]" style={{ color: "var(--ink-muted)" }}>
              Processed in this browser
            </span>
          </div>
          <textarea
            id="jd-textarea"
            rows={7}
            value={text}
            onChange={(e) => {
              updateDrafts({ jdText: e.target.value });
              if (error) setError(null);
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "jd-error jd-helper" : "jd-helper"}
            placeholder="Paste required skills, responsibilities, or preferred technologies from a job posting..."
            className="w-full rounded-lg border p-3.5 text-[14px] leading-relaxed outline-none"
            style={{
              background: "var(--bg)",
              borderColor: error ? "var(--danger)" : "var(--border-strong)",
              color: "var(--ink)",
            }}
          />
          {error && (
            <p id="jd-error" role="alert" className="mt-1.5 text-[13px] font-medium" style={{ color: "var(--danger)" }}>
              {error}
            </p>
          )}
          <div id="jd-helper" className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[12px]" style={{ color: "var(--ink-muted)" }}>
            <span>
              Minimum {JD_MIN_CHARACTERS} characters, maximum {JD_MAX_CHARACTERS.toLocaleString()}.
            </span>
            <span className="tabular-nums">{text.length.toLocaleString()} characters</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {text && (
            <button
              type="button"
              onClick={handleClear}
              className="btn-secondary px-4 text-[13px] cursor-pointer"
            >
              Clear text
            </button>
          )}
          <button
            type="submit"
            disabled={text.trim().length === 0}
            className="btn-primary px-5 text-[14px] cursor-pointer"
          >
            Check job fit
          </button>
        </div>
      </form>

      {isOutOfDate && currentResult && (
        <StatusNotice tone="warning" title="Results are out of date">
          The job description text changed after the last check. Click <strong>Check job fit</strong>{" "}
          to update these results.
        </StatusNotice>
      )}

      {currentResult && (
        <div className="space-y-5">
          {currentResult.requirements_considered === 0 ? (
            <StatusNotice tone="info" title="No recognized skills found">
              {currentResult.suggested_summary} Only recognized technical skills can be checked.
            </StatusNotice>
          ) : (
            <>
              <div className="surface-card p-5">
                <p className="text-[20px] font-semibold tracking-tight tabular-nums">
                  {currentResult.verified_count} of {currentResult.requirements_considered} recognized skills verified
                </p>
                <p className="mt-1 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
                  Only recognized technical skills in the text are checked. Unverified skills are
                  ordered by how often they appear in the description (mention count, not importance).
                </p>
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                <section className="surface-card p-5" aria-labelledby="jd-verified-heading">
                  <h3 id="jd-verified-heading" className="text-[16px] font-semibold">
                    Verified skills ({verifiedSkills.length})
                  </h3>
                  {verifiedSkills.length === 0 ? (
                    <p className="mt-2 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
                      None of the recognized skills in this description match inspected public files.
                    </p>
                  ) : (
                    <ul className="mt-3 divide-y" style={{ borderColor: "var(--border)" }}>
                      {verifiedSkills.map((s) => (
                        <li key={s.skill} className="py-3 first:pt-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-[14px] font-medium">
                              <CheckCircle2 className="h-4 w-4" style={{ color: "var(--verified)" }} aria-hidden="true" />
                              {s.skill}
                            </span>
                            <span className="text-[12px]" style={{ color: "var(--ink-muted)" }}>
                              Mentioned {s.mentions} {s.mentions === 1 ? "time" : "times"}
                            </span>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {s.evidence_sources.slice(0, 3).map((src) => (
                              <EvidenceLink key={`${src.repository}/${src.path}`} source={src} />
                            ))}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="surface-card p-5" aria-labelledby="jd-missing-heading">
                  <h3 id="jd-missing-heading" className="text-[16px] font-semibold">
                    Needs evidence ({missingSkills.length})
                  </h3>
                  {missingSkills.length === 0 ? (
                    <p className="mt-2 text-[13px]" style={{ color: "var(--ink-secondary)" }}>
                      Every recognized skill in this description has matching public evidence.
                    </p>
                  ) : (
                    <ul className="mt-3 divide-y" style={{ borderColor: "var(--border)" }}>
                      {missingSkills.map((s) => (
                        <li key={s.skill} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-1">
                          <span className="inline-flex items-center gap-2 text-[14px] font-medium">
                            <CircleDashed className="h-4 w-4" style={{ color: "var(--ink-muted)" }} aria-hidden="true" />
                            {s.skill}
                          </span>
                          <span className="text-[12px]" style={{ color: "var(--ink-muted)" }}>
                            Mentioned {s.mentions} {s.mentions === 1 ? "time" : "times"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
