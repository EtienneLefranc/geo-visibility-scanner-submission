import { z } from "zod";
import { internalJson } from "../providers/internalJson";
import { CONFIG } from "../config";
import type { BrandContext, GeneratedPrompt } from "../types";

const PromptSchema = z.object({
  prompts: z.array(
    z.object({
      text: z.string(),
      category: z.enum(["discovery", "comparison", "problem-solution", "geo-local", "long-tail"]),
      rationale: z.string(),
    })
  ),
});

export async function generatePrompts(context: BrandContext): Promise<GeneratedPrompt[]> {
  const userPrompt = `Brand to test: ${context.brand}
Category: ${context.category}
Positioning: ${context.positioning}
Audience: ${context.audience}
Geos: ${context.geos.join(", ") || "global"}
Language: ${context.language}

Generate ${CONFIG.prompts.count} realistic discovery prompts that a real customer in this category would ask ChatGPT / Claude / Perplexity. The brand should NOT be mentioned in the prompts - these are the queries we will use to test whether the brand appears unprompted in the answer.

Constraints:
- Mix all 5 categories proportionally: discovery (top-of-funnel category queries), comparison (X vs Y, alternatives), problem-solution (specific use cases / pain points), geo-local (queries tied to the brand's geo if relevant), long-tail (specific attributes like price range, certifications, ingredients).
- Each prompt should have realistic intent (a customer making a real purchase decision).
- Write prompts in the brand's primary language (${context.language}).
- Avoid generic prompts like "what is skincare". Be specific to the category and audience.
- Each rationale should explain the buyer intent it captures.`;

  const parsed = await internalJson({
    schemaName: "GeneratedPrompts",
    schema: PromptSchema,
    system:
      "You are a GEO (Generative Engine Optimization) expert. You design realistic discovery prompts that test whether a brand surfaces in AI answers.",
    prompt: userPrompt,
  });

  return parsed.prompts.slice(0, CONFIG.prompts.count).map((p, i) => ({
    id: `p${i + 1}`,
    text: p.text,
    category: p.category,
    rationale: p.rationale,
  }));
}
