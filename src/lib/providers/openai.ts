import OpenAI from "openai";
import { z } from "zod";
import { zodTextFormat } from "openai/helpers/zod";
import { withRetry } from "./retry";

let _client: OpenAI | null = null;

export function openaiClient(): OpenAI {
  if (_client) return _client;
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not set");
  _client = new OpenAI({ apiKey, maxRetries: 0 });
  return _client;
}

export async function openaiAsk(opts: {
  model: string;
  prompt: string;
  system?: string;
}): Promise<string> {
  return withRetry(async () => {
    const res = await openaiClient().chat.completions.create({
      model: opts.model,
      messages: [
        ...(opts.system ? [{ role: "system" as const, content: opts.system }] : []),
        { role: "user" as const, content: opts.prompt },
      ],
      temperature: 0.4,
    });
    return res.choices[0]?.message?.content?.trim() ?? "";
  }, { label: `openai/${opts.model}` });
}

export async function openaiJson<T>(opts: {
  model: string;
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
  schemaName: string;
}): Promise<T> {
  return withRetry(async () => {
    const res = await openaiClient().responses.parse({
      model: opts.model,
      input: [
        { role: "system", content: opts.system },
        { role: "user", content: opts.prompt },
      ],
      text: {
        format: zodTextFormat(opts.schema, opts.schemaName),
      },
    });
    const parsed = res.output_parsed;
    if (!parsed) throw new Error("OpenAI returned no parsed output");
    return parsed as T;
  }, { label: `openai-json/${opts.schemaName}` });
}
