import type { BrandContext, Metrics, ResponseAnalysis } from "@/lib/types";

export function ShareOfVoice({
  context,
  metrics,
  analyses,
}: {
  context: BrandContext;
  metrics: Metrics;
  analyses: ResponseAnalysis[];
}) {
  const brandMentions = analyses.filter((a) => a.brandMentioned).length;
  const rows = [
    { name: context.brand, mentions: brandMentions, isBrand: true },
    ...metrics.topCompetitors,
  ];
  const max = Math.max(1, ...rows.map((r) => r.mentions));

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
      <div className="flex items-baseline justify-between mb-4">
        <h3 className="text-base font-semibold">Share of voice</h3>
        <span className="text-xs text-[var(--muted)]">across {analyses.length} AI answers</span>
      </div>
      {rows.length === 1 && rows[0].mentions === 0 ? (
        <div className="text-sm text-[var(--muted)]">No brands consistently surfaced. Try a broader brand or wait for more responses.</div>
      ) : (
        <div className="space-y-2.5">
          {rows.map((r) => (
            <div key={r.name + (r as { isBrand?: boolean }).isBrand} className="flex items-center gap-3 text-sm">
              <div className={`w-32 truncate ${"isBrand" in r ? "font-medium" : "text-[var(--muted)]"}`}>
                {r.name}
              </div>
              <div className="flex-1 h-2.5 rounded-full bg-[var(--border)]/60 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    "isBrand" in r ? "bg-[var(--accent)]" : "bg-[var(--muted)]/60"
                  }`}
                  style={{ width: `${(r.mentions / max) * 100}%` }}
                />
              </div>
              <div className="w-8 text-right tabular-nums text-xs">{r.mentions}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
