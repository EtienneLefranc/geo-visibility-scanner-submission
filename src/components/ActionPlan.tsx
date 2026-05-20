import type { ActionPlan as ActionPlanType, GeneratedPrompt } from "@/lib/types";

const FORMAT_LABEL: Record<ActionPlanType["contentBriefs"][number]["format"], string> = {
  comparison: "Comparison",
  guide: "Guide",
  listicle: "Listicle",
  "use-case": "Use case",
  explainer: "Explainer",
};

const CHANNEL_LABEL: Record<ActionPlanType["channels"][number]["type"], string> = {
  reddit: "Reddit",
  blog: "Blog / press",
  press: "Press",
  forum: "Forum",
  youtube: "YouTube",
  wikipedia: "Wikipedia",
  github: "GitHub",
};

const CHANNEL_TONE: Record<ActionPlanType["channels"][number]["type"], string> = {
  reddit: "bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-900/20 dark:text-orange-300 dark:border-orange-900",
  blog: "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-900/20 dark:text-sky-300 dark:border-sky-900",
  press: "bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-900/20 dark:text-violet-300 dark:border-violet-900",
  forum: "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  youtube: "bg-red-50 text-red-800 border-red-200 dark:bg-red-900/20 dark:text-red-300 dark:border-red-900",
  wikipedia: "bg-gray-100 text-gray-800 border-gray-200 dark:bg-gray-900/20 dark:text-gray-300 dark:border-gray-800",
  github: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-900",
};

const EFFORT_TONE: Record<ActionPlanType["channels"][number]["effort"], string> = {
  easy: "text-emerald-600 dark:text-emerald-400",
  medium: "text-amber-600 dark:text-amber-400",
  hard: "text-red-600 dark:text-red-400",
};

export function ActionPlan({
  plan,
  prompts,
}: {
  plan: ActionPlanType;
  prompts: GeneratedPrompt[];
}) {
  if (!plan.contentBriefs.length && !plan.channels.length) return null;

  const promptById = new Map(prompts.map((p) => [p.id, p]));

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
      <h3 className="text-base font-semibold mb-1">Action plan</h3>
      <p className="text-xs text-[var(--muted)] mb-5">
        Concrete articles to write and concrete places to publish, derived from the prompts
        where the brand is absent and the domains the AIs already cite.
      </p>

      {plan.contentBriefs.length > 0 && (
        <div className="mb-6">
          <div className="text-xs uppercase tracking-wide text-[var(--muted)] mb-2">
            Articles to write ({plan.contentBriefs.length})
          </div>
          <div className="space-y-3">
            {plan.contentBriefs.map((brief, i) => (
              <div
                key={i}
                className="rounded-xl border border-[var(--border)] bg-background p-4"
              >
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[11px] text-[var(--muted)]">
                    {FORMAT_LABEL[brief.format]}
                  </span>
                  <h4 className="text-sm font-semibold flex-1 min-w-0">{brief.title}</h4>
                </div>
                <p className="text-xs text-[var(--muted)] mb-2">{brief.angle}</p>
                {brief.outline.length > 0 && (
                  <ul className="mb-2 space-y-1 text-xs">
                    {brief.outline.map((s, j) => (
                      <li key={j} className="flex gap-2">
                        <span className="text-[var(--muted)]">›</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {brief.targetPromptIds.length > 0 && (
                  <div className="mt-2 border-t border-[var(--border)] pt-2">
                    <div className="text-[10px] uppercase tracking-wide text-[var(--muted)] mb-1">
                      Targets these failing prompts
                    </div>
                    <div className="space-y-1">
                      {brief.targetPromptIds.map((id) => {
                        const p = promptById.get(id);
                        if (!p) return null;
                        return (
                          <div key={id} className="text-[11px] text-[var(--muted)] italic">
                            “{p.text}”
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {plan.channels.length > 0 && (
        <div>
          <div className="text-xs uppercase tracking-wide text-[var(--muted)] mb-2">
            Where to be cited ({plan.channels.length})
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {plan.channels.map((ch, i) => (
              <div
                key={i}
                className="rounded-xl border border-[var(--border)] bg-background p-3"
              >
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${CHANNEL_TONE[ch.type]}`}
                  >
                    {CHANNEL_LABEL[ch.type]}
                  </span>
                  <code className="flex-1 truncate text-xs font-medium">{ch.target}</code>
                  <span className={`text-[10px] uppercase tracking-wide ${EFFORT_TONE[ch.effort]}`}>
                    {ch.effort}
                  </span>
                </div>
                <p className="text-xs leading-relaxed mb-1">{ch.cta}</p>
                <p className="text-[11px] text-[var(--muted)]">{ch.rationale}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
