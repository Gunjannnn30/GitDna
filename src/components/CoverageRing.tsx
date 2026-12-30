"use client";

export function CoverageRing({
  met,
  total,
  size = 112,
  strokeWidth = 9,
}: {
  met: number;
  total: number;
  size?: number;
  strokeWidth?: number;
}) {
  const safeTotal = Math.max(1, total);
  const ratio = Math.min(1, Math.max(0, met / safeTotal));
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - ratio);

  const color =
    met === total
      ? "var(--verified)"
      : met >= Math.max(1, Math.floor(total / 2))
        ? "var(--accent)"
        : "var(--warn)";

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--surface-3)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{
            transition: "stroke-dashoffset 600ms cubic-bezier(0.23, 1, 0.32, 1)",
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono text-2xl font-bold tracking-tight tabular-nums leading-none">
          {met}
          <span className="text-sm font-normal" style={{ color: "var(--ink-muted)" }}>
            /{total}
          </span>
        </span>
        <span className="mt-1 font-mono text-[9px] uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
          evidenced
        </span>
      </div>
    </div>
  );
}
