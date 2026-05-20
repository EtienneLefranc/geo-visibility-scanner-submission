import { z } from "zod";
import { internalJson } from "../providers/internalJson";
import type {
  BrandContext,
  GeneratedPrompt,
  Metrics,
  Recommendation,
  ResponseAnalysis,
} from "../types";

const RecommendationsSchema = z.object({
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
});

const GEO_RESEARCH_PRIMER = `Findings from Aggarwal et al. 2024 "Generative Engine Optimization" (validated on Perplexity):
- Strategies that significantly boost visibility (+30-40%): adding CITATIONS to credible sources, adding QUOTATIONS from authoritative figures, adding STATISTICS and quantitative data.
- Strategies that moderately boost visibility (+15-30%): improving FLUENCY and READABILITY, making content EASY-TO-UNDERSTAND, adding TECHNICAL TERMS where relevant.
- Strategies that DO NOT help: keyword stuffing (classic SEO), generic authoritative tone, unique-word stuffing.
- Generative engines value: presentation quality, embedded credibility signals, and structured content with clear topical organization more than keyword density.
- Brand-level signals matter: third-party mentions on authoritative sites (Wikipedia, expert reviews, comparison articles, Reddit) feed retrieval; the brand needs to BE in the training data and the live retrievable corpus.`;

export async function generateRecommendations(opts: {
  context: BrandContext;
  prompts: GeneratedPrompt[];
  analyses: ResponseAnalysis[];
  metrics: Metrics;
}): Promise<Recommendation[]> {
  const { context, prompts, analyses, metrics } = opts;

  const failedPrompts = analyses
    .filter((a) => !a.brandMentioned)
    .map((a) => {
      const p = prompts.find((p) => p.id === a.promptId);
      return p
        ? { prompt: p.text, category: p.category, competitorsInstead: a.competitorsMentioned }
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

CURRENT VISIBILITY:
- Visibility score: ${metrics.visibilityScore}/100
- Mention rate: ${(metrics.mentionRate * 100).toFixed(0)}% (${analyses.filter((a) => a.brandMentioned).length}/${analyses.length} prompts)
- Average position when mentioned: ${metrics.avgPosition?.toFixed(1) ?? "N/A"}
- Share of voice: ${(metrics.shareOfVoice * 100).toFixed(1)}%

TOP COMPETITORS DOMINATING THE ANSWERS:
${metrics.topCompetitors.map((c) => `- ${c.name} (mentioned in ${c.mentions} responses)`).join("\n") || "(none observed)"}

PROMPTS WHERE THE BRAND IS ABSENT:
${failedPrompts.slice(0, 10).map((f) => `- [${f!.category}] "${f!.prompt}" -> instead: ${f!.competitorsInstead.join(", ") || "no brands"}`).join("\n") || "(none - brand is visible everywhere)"}

PROMPTS WHERE THE BRAND APPEARS:
${winningPrompts.slice(0, 6).map((w) => `- "${w!.prompt}" (position ${w!.position ?? "N/A"}, ${w!.sentiment})`).join("\n") || "(none)"}

Produce 5 to 7 concrete, prioritized recommendations to improve this brand's visibility in AI search answers. Be specific to THIS brand, category, and the actual gaps observed. Avoid generic SEO advice. Use the validated GEO research above. Each recommendation must:
- Have a clear action the team can execute (not "improve content").
- Cite specific evidence from the scan (failing prompt categories, dominant competitors, etc.).
- Be in the same language as the brand (${context.language}).`;

  const parsed = await internalJson({
    schemaName: "Recommendations",
    schema: RecommendationsSchema,
    system:
      "You are a senior GEO strategist. You produce sharp, prioritized, evidence-backed recommendations grounded in academic GEO research.",
    prompt: userPrompt,
  });

  return parsed.recommendations.slice(0, 7);
}
