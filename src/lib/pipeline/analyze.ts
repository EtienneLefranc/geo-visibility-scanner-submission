import { z } from "zod";
import { internalJson } from "../providers/internalJson";
import type {
  BrandContext,
  GeneratedPrompt,
  ModelResponse,
  ResponseAnalysis,
} from "../types";

const SingleAnalysisSchema = z.object({
  responseRef: z.string().describe("Echo back the ref label of the answer being analyzed (e.g. 'A', 'B')."),
  brandMentioned: z.boolean(),
  brandPosition: z
    .union([z.number().int().min(1), z.null()])
    .describe("If the answer lists multiple options, the 1-indexed position of the brand. Null if not in a list or not mentioned."),
  totalBrandsMentioned: z
    .number()
    .int()
    .min(0)
    .describe("Total distinct brands mentioned in the answer."),
  competitorsMentioned: z
    .array(z.string())
    .describe("Other brand names mentioned alongside (excluding the target)."),
  sentiment: z.enum(["positive", "neutral", "negative", "absent"]),
  excerpt: z
    .union([z.string(), z.null()])
    .describe("Short verbatim excerpt mentioning the brand (max 200 chars), or null if not mentioned."),
  reasoning: z.string().describe("One sentence on why this scoring was assigned."),
});

const BatchSchema = z.object({
  analyses: z.array(SingleAnalysisSchema),
});

function errorAnalysis(
  prompt: GeneratedPrompt,
  response: ModelResponse
): ResponseAnalysis {
  return {
    promptId: prompt.id,
    provider: response.provider,
    model: response.model,
    brandMentioned: false,
    brandPosition: null,
    totalBrandsMentioned: 0,
    competitorsMentioned: [],
    sentiment: "absent",
    excerpt: null,
    reasoning: `Error from model: ${response.error}`,
  };
}

export async function analyzeResponsesForPrompt(opts: {
  context: BrandContext;
  prompt: GeneratedPrompt;
  responses: ModelResponse[];
}): Promise<ResponseAnalysis[]> {
  const { context, prompt, responses } = opts;
  if (!responses.length) return [];

  const ok = responses.filter((r) => !r.error && r.response.trim().length > 0);
  const failed = responses.filter((r) => r.error || !r.response.trim());

  if (!ok.length) return failed.map((r) => errorAnalysis(prompt, r));

  const refs = ok.map((r, i) => ({ ref: String.fromCharCode(65 + i), response: r }));

  const body = refs
    .map(
      ({ ref, response }) =>
        `=== Answer ${ref} (${response.provider}/${response.model}) ===\n${response.response}`
    )
    .join("\n\n");

  const userPrompt = `Target brand: ${context.brand}
Brand aliases (any of these counts as the brand): ${context.aliases.join(", ")}
Known competitors to watch for: ${context.competitors.join(", ")}

User asked the AI: """${prompt.text}"""

You are given ${refs.length} different AI answers below. Analyze each one INDEPENDENTLY for brand visibility. Return one analysis object per answer, with responseRef set to the matching letter (${refs.map((r) => r.ref).join(", ")}).

A passing mention in a long list still counts as mentioned, but should reflect in position. If the brand is part of a parent company / group, also count it as mentioned.

${body}`;

  const { analyses } = await internalJson({
    schemaName: "BatchedResponseAnalysis",
    schema: BatchSchema,
    system:
      "You analyze AI search answers for brand visibility. Return strict JSON, one entry per answer provided. Be precise: a casual mention is still a mention; track position carefully when answers are lists.",
    prompt: userPrompt,
  });

  const byRef = new Map(analyses.map((a) => [a.responseRef.trim().toUpperCase(), a]));

  const okResults: ResponseAnalysis[] = refs.map(({ ref, response }) => {
    const parsed = byRef.get(ref);
    if (!parsed) {
      return {
        promptId: prompt.id,
        provider: response.provider,
        model: response.model,
        brandMentioned: false,
        brandPosition: null,
        totalBrandsMentioned: 0,
        competitorsMentioned: [],
        sentiment: "absent",
        excerpt: null,
        reasoning: `Analyzer skipped this response (no matching ref ${ref})`,
      };
    }
    return {
      promptId: prompt.id,
      provider: response.provider,
      model: response.model,
      brandMentioned: parsed.brandMentioned,
      brandPosition: parsed.brandPosition,
      totalBrandsMentioned: parsed.totalBrandsMentioned,
      competitorsMentioned: parsed.competitorsMentioned,
      sentiment: parsed.sentiment,
      excerpt: parsed.excerpt,
      reasoning: parsed.reasoning,
    };
  });

  return [...okResults, ...failed.map((r) => errorAnalysis(prompt, r))];
}
