import { CONFIG } from "../config";
import type {
  Metrics,
  ModelResponse,
  ProviderId,
  ResponseAnalysis,
} from "../types";

export function computeMetrics(
  analyses: ResponseAnalysis[],
  responses: ModelResponse[] = []
): Metrics {
  const total = analyses.length || 1;
  const mentioned = analyses.filter((a) => a.brandMentioned);
  const mentionRate = mentioned.length / total;

  const positions = mentioned
    .map((a) => a.brandPosition)
    .filter((p): p is number => typeof p === "number" && p > 0);
  const avgPosition = positions.length
    ? positions.reduce((sum, p) => sum + p, 0) / positions.length
    : null;

  const totalBrandMentions = analyses.reduce(
    (sum, a) => sum + a.totalBrandsMentioned,
    0
  );
  const shareOfVoice = totalBrandMentions > 0 ? mentioned.length / totalBrandMentions : 0;

  const sentimentBreakdown = analyses.reduce(
    (acc, a) => {
      acc[a.sentiment] = (acc[a.sentiment] ?? 0) + 1;
      return acc;
    },
    { positive: 0, neutral: 0, negative: 0, absent: 0 } as Metrics["sentimentBreakdown"]
  );

  const providers = Array.from(
    new Set(CONFIG.tested.map((t) => t.provider) as ProviderId[])
  );
  const byProvider: Metrics["byProvider"] = {};
  for (const provider of providers) {
    const slice = analyses.filter((a) => a.provider === provider);
    if (!slice.length) continue;
    const m = slice.filter((a) => a.brandMentioned).length;
    const ps = slice
      .map((a) => a.brandPosition)
      .filter((p): p is number => typeof p === "number" && p > 0);
    byProvider[provider] = {
      mentionRate: m / slice.length,
      avgPosition: ps.length ? ps.reduce((s, p) => s + p, 0) / ps.length : null,
      sampleSize: slice.length,
    };
  }

  const competitorCounts = new Map<string, number>();
  for (const a of analyses) {
    for (const c of a.competitorsMentioned) {
      const key = c.trim();
      if (!key) continue;
      competitorCounts.set(key, (competitorCounts.get(key) ?? 0) + 1);
    }
  }
  const topCompetitors = Array.from(competitorCounts.entries())
    .map(([name, mentions]) => ({ name, mentions }))
    .sort((a, b) => b.mentions - a.mentions)
    .slice(0, 8);

  const domainCounts = new Map<string, { count: number; sampleUrl: string }>();
  for (const r of responses) {
    if (!r.citations?.length) continue;
    const seenForResponse = new Set<string>();
    for (const c of r.citations) {
      const domain = safeDomain(c.url);
      if (!domain || seenForResponse.has(domain)) continue;
      seenForResponse.add(domain);
      const prev = domainCounts.get(domain);
      domainCounts.set(domain, {
        count: (prev?.count ?? 0) + 1,
        sampleUrl: prev?.sampleUrl ?? c.url,
      });
    }
  }
  const topSources = Array.from(domainCounts.entries())
    .map(([domain, { count, sampleUrl }]) => ({ domain, mentions: count, sampleUrl }))
    .sort((a, b) => b.mentions - a.mentions)
    .slice(0, 10);

  const positionScore = avgPosition ? Math.max(0, 1 - (avgPosition - 1) / 9) : 0;
  const w = CONFIG.scoreWeights;
  const visibilityScore = Math.round(
    100 * (w.mentionRate * mentionRate + w.shareOfVoice * shareOfVoice + w.position * positionScore)
  );

  return {
    visibilityScore,
    mentionRate,
    avgPosition,
    shareOfVoice,
    sentimentBreakdown,
    byProvider,
    topCompetitors,
    topSources,
  };
}

function safeDomain(url: string): string | null {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}
