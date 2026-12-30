"use client";

import { useState } from "react";

const SIGNALS = [
  { key: "python.project", label: "Manifest + Source", proof: "pyproject.toml", verified: true },
  { key: "api.framework", label: "API Framework", proof: "fastapi / django", verified: true },
  { key: "testing.pytest", label: "Automated Tests", proof: "tests/test_*.py", verified: true },
  { key: "database.tooling", label: "Migrations & ORM", proof: "alembic.ini", verified: false },
  { key: "automation.ci", label: "GitHub Actions CI", proof: ".github/workflows/", verified: true },
  { key: "delivery.container", label: "Container Build", proof: "Dockerfile", verified: true },
  { key: "documentation", label: "Engineering Docs", proof: "README.md", verified: true },
];

export function EvidenceHelix() {
  const [active, setActive] = useState<number>(2);

  return (
    <div
      className="surface-card relative overflow-hidden p-5 sm:p-6"
      style={{
        boxShadow: "0 20px 60px rgba(0, 0, 0, 0.24)",
      }}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest" style={{ color: "var(--accent)" }}>
            Signal Spine
          </p>
          <h3 className="mt-0.5 text-sm font-semibold">Deterministic Evidence Helix</h3>
        </div>
        <span
          className="chip font-mono text-[11px]"
          style={{
            background: "var(--verified-soft)",
            color: "var(--verified)",
            border: "1px solid var(--verified-border)",
          }}
        >
          6 / 7 evidenced
        </span>
      </div>

      <div className="grid gap-1.5">
        {SIGNALS.map((sig, i) => {
          const offset = Math.sin((i / (SIGNALS.length - 1)) * Math.PI * 1.4) * 14;
          const isActive = active === i;
          return (
            <button
              key={sig.key}
              type="button"
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => setActive(i)}
              className="group flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer"
              style={{
                borderColor: isActive
                  ? sig.verified
                    ? "var(--verified-border)"
                    : "var(--warn-border)"
                  : "transparent",
                background: isActive ? "var(--surface-2)" : "transparent",
              }}
            >
              {/* Helix rung micro-graphic */}
              <div className="relative flex h-5 w-14 shrink-0 items-center justify-center">
                <div
                  className="h-px w-full transition-opacity"
                  style={{
                    background: sig.verified ? "var(--verified)" : "var(--ink-muted)",
                    opacity: isActive ? 0.85 : 0.35,
                  }}
                />
                <span
                  className="absolute h-2.5 w-2.5 rounded-full border-2 transition-transform"
                  style={{
                    transform: `translateX(${-offset}px)`,
                    background: "var(--bg)",
                    borderColor: sig.verified ? "var(--accent)" : "var(--ink-muted)",
                  }}
                />
                <span
                  className="absolute h-2.5 w-2.5 rounded-full transition-transform helix-node-pulse"
                  style={{
                    transform: `translateX(${offset}px)`,
                    background: sig.verified ? "var(--verified)" : "var(--warn)",
                    animationDelay: `${i * 180}ms`,
                  }}
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-medium">{sig.label}</span>
                  <span
                    className="font-mono text-[11px] shrink-0"
                    style={{ color: sig.verified ? "var(--verified)" : "var(--warn)" }}
                  >
                    {sig.verified ? "verified" : "missing"}
                  </span>
                </div>
                <p className="truncate font-mono text-[11px]" style={{ color: "var(--ink-muted)" }}>
                  {sig.proof}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <div
        className="mt-4 flex items-center justify-between rounded-lg px-3 py-2 font-mono text-[11px]"
        style={{ background: "var(--surface-2)", color: "var(--ink-secondary)" }}
      >
        <span className="truncate">
          rule: <strong style={{ color: "var(--ink)" }}>{SIGNALS[active].key}</strong>
        </span>
        <span className="shrink-0" style={{ color: "var(--ink-muted)" }}>
          0 vanity metrics
        </span>
      </div>
    </div>
  );
}
