import { cacheKey, withCache } from "../cache";
import type { Citation, ProviderId } from "../types";
import { openaiAsk } from "./openai";
import { anthropicAsk } from "./anthropic";
import { perplexityAsk } from "./perplexity";

export type AskResult = { text: string; citations: Citation[] };

export async function askModel(opts: {
  provider: ProviderId;
  model: string;
  prompt: string;
  system?: string;
}): Promise<AskResult> {
  const key = cacheKey([
    "askModel",
    opts.provider,
    opts.model,
    opts.system,
    opts.prompt,
  ]);

  return withCache(key, async () => {
    if (opts.provider === "openai") {
      const text = await openaiAsk(opts);
      return { text, citations: [] };
    }
    if (opts.provider === "anthropic") {
      const text = await anthropicAsk(opts);
      return { text, citations: [] };
    }
    if (opts.provider === "perplexity") {
      return perplexityAsk(opts);
    }
    throw new Error(`Unsupported provider: ${opts.provider}`);
  });
}
