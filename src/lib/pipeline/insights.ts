import { z } from "zod";
import { internalJson } from "../providers/internalJson";
import type {
  ActionPlan,
  BrandContext,
  GeneratedPrompt,
  Metrics,
  Recommendation,
  ResponseAnalysis,
} from "../types";

const InsightsSchema = z.object({
  recommendations: z.array(
    z.object({
      title: z.string(),
      priority: z.enum(["high", "medium", "low"]),
      category: z.enum(["content", "structure", "authority", "technical", "off-page"]),
      rationale: z.string(),
      action: z.string(),
      evidence: z.string(),
    })
  ),
  contentBriefs: z
    .array(
      z.object({
        title: z.string(),
        angle: z.string(),
        format: z.enum(["comparison", "guide", "listicle", "use-case", "explainer"]),
        targetPromptIds: z.array(z.string()).default([]),
        outline: z.array(z.string()).default([]),
      })
    )
    .default([]),
  channels: z
    .array(
      z.object({
        type: z.enum(["reddit", "blog", "press", "forum", "youtube", "wikipedia", "github"]),
        target: z.string(),
        rationale: z.string(),
        effort: z.enum(["easy", "medium", "hard"]),
        cta: z.string(),
      })
    )
    .default([]),
});

const GEO_RESEARCH_PRIMER = `Findings from Aggarwal et al. 2024 "Generative Engine Optimization" (validated on Perplexity):
- Strategies that significantly boost visibility (+30-40%): adding CITATIONS to credible sources, adding QUOTATIONS from authoritative figures, adding STATISTICS and quantitative data.
- Strategies that moderately boost visibility (+15-30%): improving FLUENCY and READABILITY, making content EASY-TO-UNDERSTAND, adding TECHNICAL TERMS where relevant.
- Strategies that DO NOT help: keyword stuffing (classic SEO), generic authoritative tone, unique-word stuffing.
- Generative engines value: presentation quality, embedded credibility signals, and structured content with clear topical organization more than keyword density.
- Brand-level signals matter: third-party mentions on authoritative sites (Wikipedia, expert reviews, comparison articles, Reddit) feed retrieval; the brand needs to BE in the training data and the live retrievable corpus.`;

export async function generateInsights(opts: {
  context: BrandContext;
  prompts: GeneratedPrompt[];
  analyses: ResponseAnalysis[];
  metrics: Metrics;
}): Promise<{ recommendations: Recommendation[]; actionPlan: ActionPlan }> {
  const { context, prompts, analyses, metrics } = opts;

  const failedPrompts = analyses
    .filter((a) => !a.brandMentioned)
    .map((a) => {
      const p = prompts.find((p) => p.id === a.promptId);
      return p
        ? { id: p.id, prompt: p.text, category: p.category, competitorsInstead: a.competitorsMentioned }
        : null;
    })
    .filter(Boolean);

  const winningPrompts = analyses
    .filter((a) => a.brandMentioned)
    .map((a) => {
      const p = prompts.find((p) => p.id === a.promptId);
      return p ? { prompt: p.text, position: a.brandPosition, sentiment: a.sentiment } : null;
    })
    .filter(Boolean);

  const userPrompt = `${GEO_RESEARCH_PRIMER}

BRAND: ${context.brand}
WEBSITE: ${context.website}
CATEGORY: ${context.category}
POSITIONING: ${context.positioning}
AUDIENCE: ${context.audience}
LANGUAGE: ${context.language}

VISIBILITY:
- Score: ${metrics.visibilityScore}/100
- Mention rate: ${(metrics.mentionRate * 100).toFixed(0)}% (${analyses.filter((a) => a.brandMentioned).length}/${analyses.length})
- Share of voice: ${(metrics.shareOfVoice * 100).toFixed(1)}%

TOP COMPETITORS:
${metrics.topCompetitors.map((c) => `- ${c.name} (${c.mentions})`).join("\n") || "(none)"}

TOP DOMAINS CITED BY AIs:
${metrics.topSources.slice(0, 10).map((s) => `- ${s.domain} (${s.mentions})`).join("\n") || "(none)"}

FAILING PROMPTS (brand absent):
${failedPrompts.slice(0, 12).map((f) => `- [${f!.category}] (id=${f!.id}) "${f!.prompt}" → winners: ${f!.competitorsInstead.slice(0, 3).join(", ") || "none"}`).join("\n") || "(none)"}

WINNING PROMPTS:
${winningPrompts.slice(0, 6).map((w) => `- "${w!.prompt}" (#${w!.position ?? "N/A"}, ${w!.sentiment})`).join("\n") || "(none)"}

Return THREE blocks in one JSON payload:

1. recommendations (5-7): prioritized GEO actions grounded in the paper and the gaps above. Language: ${context.language}. No generic SEO fluff.

2. contentBriefs (3-6): blog articles ${context.brand} should publish to capture failing prompts. Each brief targets specific prompt ids. Concrete titles in ${context.language}.

3. channels (4-8): off-page places to appear (specific subreddits, publication domains from top sources, Wikipedia pages if relevant). CTAs must be one executable sentence each.`;

  const parsed = await internalJson({
    schemaName: "ScanInsights",
    schema: InsightsSchema,
    system:
      "You are a senior GEO strategist. Produce evidence-backed recommendations AND an executable publishing plan (articles + channels) in a single structured response. Be ruthlessly specific to this brand.",
    prompt: userPrompt,
  });

  return {
    recommendations: parsed.recommendations.slice(0, 7),
    actionPlan: {
      contentBriefs: parsed.contentBriefs.slice(0, 6),
      channels: parsed.channels.slice(0, 8),
    },
  };
}
