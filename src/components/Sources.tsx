import type { Metrics } from "@/lib/types";

export function Sources({ sources }: { sources: Metrics["topSources"] }) {
  const max = Math.max(1, ...sources.map((s) => s.mentions));

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
      <div className="flex items-baseline justify-between mb-1">
        <h3 className="text-base font-semibold">Top sources cited by AI</h3>
        <span className="text-xs text-[var(--muted)]">from grounded answers</span>
      </div>
      <p className="text-xs text-[var(--muted)] mb-4">
        These are the domains AI engines lean on to answer queries in your category. Getting
        covered on them is the off-page side of GEO.
      </p>
      <div className="space-y-2">
        {sources.map((s) => (
          <div key={s.domain} className="flex items-center gap-3 text-sm">
            <a
              href={`https://${s.domain}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-44 truncate font-medium hover:underline"
              title={s.sampleUrl}
            >
              {s.domain}
            </a>
            <div className="flex-1 h-2.5 rounded-full bg-[var(--border)]/60 overflow-hidden">
              <div
                className="h-full rounded-full bg-sky-500/70"
                style={{ width: `${(s.mentions / max) * 100}%` }}
              />
            </div>
            <div className="w-8 text-right tabular-nums text-xs">{s.mentions}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
