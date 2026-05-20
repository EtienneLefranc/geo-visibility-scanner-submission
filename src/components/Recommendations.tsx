import type { Recommendation } from "@/lib/types";

const PRIORITY_TONE: Record<Recommendation["priority"], string> = {
  high: "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-900",
  medium: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-900",
  low: "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
};

const CATEGORY_LABEL: Record<Recommendation["category"], string> = {
  content: "Content",
  structure: "Structure",
  authority: "Authority",
  technical: "Technical",
  "off-page": "Off-page",
};

export function Recommendations({ items }: { items: Recommendation[] }) {
  if (!items.length) return null;
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
      <h3 className="text-base font-semibold mb-1">Recommendations</h3>
      <p className="text-xs text-[var(--muted)] mb-4">
        Prioritized actions grounded in the GEO research (Aggarwal et al. 2024) and the specific
        gaps observed in this scan.
      </p>
      <div className="space-y-3">
        {items.map((rec, i) => (
          <div
            key={i}
            className="rounded-xl border border-[var(--border)] bg-background p-4"
          >
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${PRIORITY_TONE[rec.priority]}`}>
                {rec.priority}
              </span>
              <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-xs text-[var(--muted)]">
                {CATEGORY_LABEL[rec.category]}
              </span>
              <h4 className="text-sm font-semibold flex-1 min-w-0">{rec.title}</h4>
            </div>
            <p className="text-sm leading-relaxed">{rec.action}</p>
            <div className="mt-2 grid gap-1.5 text-xs">
              <div>
                <span className="font-medium text-[var(--muted)]">Why: </span>
                <span className="text-[var(--muted)]">{rec.rationale}</span>
              </div>
              <div>
                <span className="font-medium text-[var(--muted)]">Evidence: </span>
                <span className="text-[var(--muted)]">{rec.evidence}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
