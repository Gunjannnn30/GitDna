"use client";

import { useState } from "react";
import { AlertCircle, Briefcase, CheckCircle2, ExternalLink, Sparkles } from "lucide-react";
import { alignJdToEvidence, SAMPLE_JDS, validateJdText } from "@/lib/jd";
import type { AnalysisBundle, JdAlignment } from "@/lib/schemas";

export function JdFitTab({ bundle }: { bundle: AnalysisBundle }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<JdAlignment | null>(null);

  const runCheck = (input: string) => {
    const check = validateJdText(input);
    if (!check.valid) {
      setError(check.error ?? "Invalid job description.");
      setResult(null);
      return;
    }
    setError(null);
    setResult(alignJdToEvidence(bundle.github_username, check.cleaned, bundle.evidence));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runCheck(text);
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="surface-card p-5 sm:p-6">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:flex-nowrap">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Briefcase className="h-4 w-4 shrink-0" style={{ color: "var(--accent)" }} />
              Job description fit check
            </h3>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              Paste any job description. Demanded skills match deterministically against saved
              repository evidence for <strong>@{bundle.github_username}</strong>. Text stays in
              browser memory and is never stored.
            </p>
          </div>
          <span
            className="chip shrink-0 font-mono text-[11px]"
            style={{ background: "var(--surface-2)", color: "var(--ink-muted)", border: "1px solid var(--border)" }}
          >
            in-memory only
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
            Load sample JD:
          </span>
          {SAMPLE_JDS.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => {
                setText(s.text);
                runCheck(s.text);
              }}
              className="chip border cursor-pointer hover:border-[var(--accent-border)]"
              style={{
                borderColor: "var(--border-strong)",
                background: "var(--surface-2)",
                color: "var(--ink-secondary)",
              }}
            >
              <Sparkles className="h-3 w-3" style={{ color: "var(--accent)" }} />
              {s.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError(null);
            }}
            rows={7}
            placeholder="Paste job requirements, responsibilities, or preferred stack..."
            className="w-full rounded-xl border p-3.5 text-xs leading-relaxed outline-none focus:ring-2"
            style={{
              background: "var(--bg)",
              borderColor: error ? "var(--danger)" : "var(--border-strong)",
              color: "var(--ink)",
            }}
          />
          {error && (
            <p className="text-xs font-medium" style={{ color: "var(--danger)" }}>
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
              {text.length.toLocaleString()} characters
            </span>
            <div className="flex gap-2">
              {text && (
                <button
                  type="button"
                  onClick={() => {
                    setText("");
                    setResult(null);
                    setError(null);
                  }}
                  className="btn-secondary rounded-lg px-3.5 py-2 text-xs font-medium cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="submit"
                className="btn-primary rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Check fit against evidence
              </button>
            </div>
          </div>
        </form>
      </div>

      {result && (
        <div className="space-y-4 animate-fade-up">
          <div className="surface-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--accent)" }}>
                JD Fit Summary
              </p>
              <p className="mt-1 text-sm font-semibold">{result.suggested_summary}</p>
            </div>
            <div className="shrink-0 text-left sm:text-right">
              <div className="font-mono text-2xl font-bold tabular-nums">
                <span style={{ color: "var(--verified)" }}>{result.verified_count}</span>
                <span className="text-sm font-normal" style={{ color: "var(--ink-muted)" }}>
                  /{result.requirements_considered}
                </span>
              </div>
              <div className="font-mono text-[11px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                demands verified
              </div>
            </div>
          </div>

          {result.skills.length > 0 && (
            <div className="surface-card overflow-hidden">
              <div className="border-b px-5 py-3 font-mono text-[11px] uppercase tracking-wider" style={{ borderColor: "var(--border)", color: "var(--ink-muted)" }}>
                Unverified rows ordered first by mention frequency (preparation backlog)
              </div>
              <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                {result.skills.map((skill) => {
                  const verified = skill.status === "verified";
                  return (
                    <div key={skill.skill} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-start">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {verified ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: "var(--verified)" }} />
                          ) : (
                            <AlertCircle className="h-4 w-4 shrink-0" style={{ color: "var(--warn)" }} />
                          )}
                          <span className="text-sm font-semibold">{skill.skill}</span>
                          <span
                            className="chip font-mono text-[11px]"
                            style={{
                              background: verified ? "var(--verified-soft)" : "var(--warn-soft)",
                              color: verified ? "var(--verified)" : "var(--warn)",
                            }}
                          >
                            {verified ? "verified" : "unverified"}
                          </span>
                          <span className="font-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
                            {skill.mentions}× mentioned
                          </span>
                        </div>

                        {verified && skill.evidence_sources.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {skill.evidence_sources.slice(0, 4).map((src) => (
                              <a
                                key={`${src.repository}/${src.path}`}
                                href={src.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] hover:border-[var(--accent-border)]"
                                style={{
                                  borderColor: "var(--border)",
                                  background: "var(--surface-2)",
                                  color: "var(--ink-secondary)",
                                }}
                              >
                                {src.repository.split("/")[1]}/{src.path}
                                <ExternalLink className="h-2.5 w-2.5" style={{ color: "var(--accent)" }} />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="surface-inset p-4">
            <ul className="space-y-1.5 text-xs" style={{ color: "var(--ink-secondary)" }}>
              {result.guidance.map((g) => (
                <li key={g}>• {g}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
