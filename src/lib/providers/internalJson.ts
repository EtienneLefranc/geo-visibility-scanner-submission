import { z } from "zod";
import { cacheKey, withCache } from "../cache";
import { CONFIG } from "../config";
import { openaiJson } from "./openai";
import { anthropicJson } from "./anthropic";

export async function internalJson<T>(opts: {
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
  schemaName: string;
}): Promise<T> {
  const { provider, model } = CONFIG.internal;
  const key = cacheKey([
    "internalJson",
    provider,
    model,
    opts.schemaName,
    opts.system,
    opts.prompt,
  ]);

  return withCache(key, async () => {
    if (provider === "openai") {
      return openaiJson({ ...opts, model });
    }
    if (provider === "anthropic") {
      return anthropicJson({ ...opts, model });
    }
    throw new Error(`Unsupported internal provider: ${provider}`);
  });
}
