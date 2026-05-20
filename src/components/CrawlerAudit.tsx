import type { CrawlerAudit as CrawlerAuditType } from "@/lib/types";

const VENDOR_ORDER = ["OpenAI", "Anthropic", "Perplexity", "Google", "Apple", "Common Crawl", "ByteDance", "Meta"];

export function CrawlerAudit({ audit }: { audit: CrawlerAuditType }) {
  const grouped = new Map<string, typeof audit.bots>();
  for (const b of audit.bots) {
    const list = grouped.get(b.vendor) ?? [];
    list.push(b);
    grouped.set(b.vendor, list);
  }

  const orderedVendors = VENDOR_ORDER.filter((v) => grouped.has(v));

  const scoreTone =
    audit.score >= 80
      ? "text-emerald-600 dark:text-emerald-400"
      : audit.score >= 50
      ? "text-amber-600 dark:text-amber-400"
      : "text-red-600 dark:text-red-400";

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
        <h3 className="text-base font-semibold">AI crawler accessibility</h3>
        <div className={`text-sm font-semibold tabular-nums ${scoreTone}`}>
          {audit.score}/100
        </div>
      </div>
      <p className="text-xs text-[var(--muted)] mb-4">
        Before optimizing for AI, make sure the AIs can actually fetch you. We check{" "}
        <code className="text-[11px]">robots.txt</code>, <code className="text-[11px]">llms.txt</code>,
        and the major AI user-agents.
      </p>

      <div className="grid gap-3 sm:grid-cols-2 mb-4">
        <FileCheck
          label="robots.txt"
          present={audit.robotsTxt.present}
          url={audit.robotsTxt.url}
          sizeBytes={audit.robotsTxt.sizeBytes}
          extra={
            audit.robotsTxt.present
              ? audit.robotsTxt.hasAiRules
                ? "Has AI-specific rules"
                : "No AI-specific rules - relies on default *"
              : audit.robotsTxt.error
          }
        />
        <FileCheck
          label="llms.txt"
          present={audit.llmsTxt.present}
          url={audit.llmsTxt.url}
          sizeBytes={audit.llmsTxt.sizeBytes}
          extra={
            audit.llmsTxt.present
              ? "Present - AIs get a curated map of the site"
              : "Missing - AIs have no curated guide to your site"
          }
        />
      </div>

      <div>
        <div className="mb-2 text-xs uppercase tracking-wide text-[var(--muted)]">
          AI user-agents
        </div>
        <div className="space-y-3">
          {orderedVendors.map((vendor) => (
            <div key={vendor}>
              <div className="text-xs font-medium mb-1">{vendor}</div>
              <div className="flex flex-wrap gap-1.5">
                {grouped.get(vendor)!.map((b) => (
                  <BotPill key={b.name} name={b.name} allowed={b.allowed} rule={b.rule} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {audit.llmsTxt.present && audit.llmsTxt.preview && (
        <details className="mt-4 rounded-lg border border-[var(--border)] bg-background p-3">
          <summary className="cursor-pointer text-xs font-medium text-[var(--muted)]">
            llms.txt preview
          </summary>
          <pre className="mt-2 whitespace-pre-wrap break-words text-[11px] leading-relaxed text-[var(--muted)]">
            {audit.llmsTxt.preview}
          </pre>
        </details>
      )}
    </div>
  );
}

function FileCheck({
  label,
  present,
  url,
  sizeBytes,
  extra,
}: {
  label: string;
  present: boolean;
  url: string;
  sizeBytes?: number;
  extra?: string;
}) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-background p-3">
      <div className="flex items-center gap-2">
        <span
          className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
            present
              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
              : "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
          }`}
          aria-hidden
        >
          {present ? "✓" : "✗"}
        </span>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-medium hover:underline"
        >
          {label}
        </a>
        {present && sizeBytes !== undefined && (
          <span className="ml-auto text-[11px] text-[var(--muted)] tabular-nums">
            {sizeBytes < 1024 ? `${sizeBytes} B` : `${(sizeBytes / 1024).toFixed(1)} kB`}
          </span>
        )}
      </div>
      {extra && <div className="mt-1 text-[11px] text-[var(--muted)]">{extra}</div>}
    </div>
  );
}

function BotPill({ name, allowed, rule }: { name: string; allowed: boolean; rule: string }) {
  return (
    <span
      title={rule}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] ${
        allowed
          ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-900/20 dark:text-emerald-300"
          : "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-900/20 dark:text-red-300"
      }`}
    >
      <span className="font-bold">{allowed ? "✓" : "✗"}</span>
      <code className="text-[11px]">{name}</code>
    </span>
  );
}
