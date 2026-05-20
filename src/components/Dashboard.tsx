import type {
  ActionPlan as ActionPlanType,
  BrandContext,
  CrawlerAudit as CrawlerAuditType,
  GeneratedPrompt,
  Metrics,
  ModelResponse,
  ProviderId,
  Recommendation,
  ResponseAnalysis,
} from "@/lib/types";
import { MetricCard } from "./MetricCard";
import { ScoreGauge } from "./ScoreGauge";
import { ShareOfVoice } from "./ShareOfVoice";
import { PromptResults } from "./PromptResults";
import { Recommendations } from "./Recommendations";
import { Sources } from "./Sources";
import { CrawlerAudit } from "./CrawlerAudit";
import { ActionPlan } from "./ActionPlan";
import { PROVIDER_LABEL } from "@/lib/providerMeta";

export function Dashboard({
  context,
  prompts,
  responses,
  analyses,
  metrics,
  recommendations,
  crawlerAudit,
  actionPlan,
}: {
  context: BrandContext;
  prompts: GeneratedPrompt[];
  responses: ModelResponse[];
  analyses: ResponseAnalysis[];
  metrics: Metrics | null;
  recommendations: Recommendation[];
  crawlerAudit: CrawlerAuditType | null;
  actionPlan: ActionPlanType | null;
}) {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
        <div className="flex flex-wrap items-baseline gap-3">
          <h2 className="text-xl font-semibold">{context.brand}</h2>
          <span className="text-sm text-[var(--muted)]">{context.website}</span>
        </div>
        <p className="mt-2 text-sm text-[var(--muted)]">{context.positioning}</p>
        <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
          <Tag>{context.category}</Tag>
          {context.geos.slice(0, 3).map((g) => (
            <Tag key={g}>{g}</Tag>
          ))}
          <Tag>{context.audience}</Tag>
        </div>
      </div>

      {metrics && (
        <>
          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <ScoreGauge score={metrics.visibilityScore} />
            <div className="grid grid-cols-2 gap-3">
              <MetricCard
                label="Mention rate"
                value={`${Math.round(metrics.mentionRate * 100)}%`}
                hint={`${analyses.filter((a) => a.brandMentioned).length}/${analyses.length} answers`}
                tone={metrics.mentionRate >= 0.5 ? "success" : metrics.mentionRate >= 0.2 ? "warning" : "danger"}
              />
              <MetricCard
                label="Avg. position"
                value={metrics.avgPosition ? `#${metrics.avgPosition.toFixed(1)}` : "-"}
                hint="when mentioned in a list"
              />
              <MetricCard
                label="Share of voice"
                value={`${(metrics.shareOfVoice * 100).toFixed(1)}%`}
                hint="vs. all brands mentioned"
              />
              <MetricCard
                label="Sources cited"
                value={metrics.topSources.length || "-"}
                hint="unique domains in grounded answers"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
            <div className="flex items-baseline justify-between mb-3">
              <h3 className="text-base font-semibold">Mention rate by AI provider</h3>
              <span className="text-xs text-[var(--muted)]">
                {Object.values(metrics.byProvider).reduce((s, p) => s + (p?.sampleSize ?? 0), 0)} answers
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {(Object.entries(metrics.byProvider) as [ProviderId, NonNullable<Metrics["byProvider"][ProviderId]>][]).map(
                ([provider, m]) => (
                  <div
                    key={provider}
                    className="rounded-xl border border-[var(--border)] bg-background p-4"
                  >
                    <div className="text-xs uppercase tracking-wide text-[var(--muted)]">
                      {PROVIDER_LABEL[provider]}
                    </div>
                    <div className="mt-1 text-2xl font-semibold tabular-nums">
                      {Math.round(m.mentionRate * 100)}%
                    </div>
                    <div className="mt-1 text-xs text-[var(--muted)]">
                      {m.avgPosition ? `avg #${m.avgPosition.toFixed(1)}` : "no position"} · {m.sampleSize} answers
                    </div>
                  </div>
                )
              )}
            </div>
          </div>

          <ShareOfVoice context={context} metrics={metrics} analyses={analyses} />

          {metrics.topSources.length > 0 && <Sources sources={metrics.topSources} />}
        </>
      )}

      {crawlerAudit && <CrawlerAudit audit={crawlerAudit} />}

      <PromptResults
        prompts={prompts}
        responses={responses}
        analyses={analyses}
        context={context}
      />

      {actionPlan && <ActionPlan plan={actionPlan} prompts={prompts} />}

      {recommendations.length > 0 && <Recommendations items={recommendations} />}
    </div>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[var(--muted)]">
      {children}
    </span>
  );
}
