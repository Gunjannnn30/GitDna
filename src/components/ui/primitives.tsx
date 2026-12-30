import { AlertTriangle, CheckCircle2, ExternalLink, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EvidenceSource } from "@/lib/schemas";

export type NoticeTone = "info" | "verified" | "warning" | "error";

const NOTICE_STYLES: Record<NoticeTone, { bg: string; border: string; fg: string; Icon: typeof Info }> = {
  info: {
    bg: "var(--accent-soft)",
    border: "var(--accent-border)",
    fg: "var(--accent)",
    Icon: Info,
  },
  verified: {
    bg: "var(--verified-soft)",
    border: "var(--verified-border)",
    fg: "var(--verified)",
    Icon: CheckCircle2,
  },
  warning: {
    bg: "var(--warn-soft)",
    border: "var(--warn-border)",
    fg: "var(--warn)",
    Icon: AlertTriangle,
  },
  error: {
    bg: "var(--danger-soft)",
    border: "var(--danger-border)",
    fg: "var(--danger)",
    Icon: XCircle,
  },
};

export function StatusNotice({
  tone = "info",
  title,
  children,
  actions,
  className,
  role = "status",
}: {
  tone?: NoticeTone;
  title?: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  role?: "status" | "alert" | "note";
}) {
  const { bg, border, fg, Icon } = NOTICE_STYLES[tone];
  return (
    <div
      role={role}
      className={cn("flex items-start gap-3 rounded-xl border p-4 text-[13px] leading-relaxed", className)}
      style={{ background: bg, borderColor: border, color: "var(--ink)" }}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color: fg }} aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-2">
        <div>
          {title && (
            <p className="font-semibold" style={{ color: "var(--ink)" }}>
              {title}
            </p>
          )}
          <div className={title ? "mt-0.5" : undefined} style={{ color: "var(--ink-secondary)" }}>
            {children}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 pt-0.5">{actions}</div>}
      </div>
    </div>
  );
}

export function EvidenceLink({
  source,
  showFullRepo = false,
  className,
}: {
  source: EvidenceSource;
  showFullRepo?: boolean;
  className?: string;
}) {
  const repoLabel = showFullRepo ? source.repository : (source.repository.split("/")[1] ?? source.repository);
  return (
    <a
      href={source.url}
      target="_blank"
      rel="noreferrer"
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[12px] transition-colors hover:border-[var(--accent-border)]",
        className,
      )}
      style={{
        borderColor: "var(--border)",
        background: "var(--surface-2)",
        color: "var(--ink)",
      }}
      title={`${source.repository}/${source.path}`}
    >
      <span className="break-all leading-snug">
        <span style={{ color: "var(--ink-muted)" }}>{repoLabel} / </span>
        <span>{source.path}</span>
      </span>
      <ExternalLink className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--accent)" }} aria-hidden="true" />
      <span className="sr-only">(opens GitHub in a new tab)</span>
    </a>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="surface-card flex flex-col items-center justify-center px-6 py-10 text-center">
      <div
        className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border"
        style={{
          borderColor: "var(--border)",
          background: "var(--surface-2)",
          color: "var(--ink-muted)",
        }}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-[15px] font-semibold" style={{ color: "var(--ink)" }}>
        {title}
      </h3>
      <p className="mt-1 max-w-md text-[13px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SectionHeading({
  title,
  description,
  aside,
  id,
}: {
  title: string;
  description?: string;
  aside?: React.ReactNode;
  id?: string;
}) {
  return (
    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
      <div className="min-w-0">
        <h2 id={id} className="text-[20px] font-semibold tracking-tight sm:text-[22px]">
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-[13px] leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            {description}
          </p>
        )}
      </div>
      {aside && <div className="shrink-0">{aside}</div>}
    </div>
  );
}
