import type { Citation } from "../types";
import { withRetry } from "./retry";

type ChatChoice = { message?: { content?: string } };
type SearchResult = { title?: string; url?: string; snippet?: string };
type PerplexityResponse = {
  choices?: ChatChoice[];
  citations?: string[];
  search_results?: SearchResult[];
};

const ENDPOINT = "https://api.perplexity.ai/chat/completions";

class PerplexityError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function perplexityAsk(opts: {
  model: string;
  prompt: string;
  system?: string;
}): Promise<{ text: string; citations: Citation[] }> {
  const apiKey = process.env.PERPLEXITY_API_KEY;
  if (!apiKey) throw new Error("PERPLEXITY_API_KEY is not set");

  return withRetry(() => callPerplexity(apiKey, opts), {
    label: `perplexity/${opts.model}`,
  });
}

async function callPerplexity(
  apiKey: string,
  opts: { model: string; prompt: string; system?: string }
): Promise<{ text: string; citations: Citation[] }> {
  const messages = [
    ...(opts.system ? [{ role: "system" as const, content: opts.system }] : []),
    { role: "user" as const, content: opts.prompt },
  ];

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: opts.model,
      messages,
      temperature: 0.4,
      max_tokens: 1024,
      return_related_questions: false,
    }),
    signal: AbortSignal.timeout(45_000),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new PerplexityError(res.status, `Perplexity ${res.status}: ${detail.slice(0, 200)}`);
  }

  const data = (await res.json()) as PerplexityResponse;
  const text = data.choices?.[0]?.message?.content?.trim() ?? "";

  const citations: Citation[] = [];
  const seen = new Set<string>();
  for (const r of data.search_results ?? []) {
    if (!r.url || seen.has(r.url)) continue;
    seen.add(r.url);
    citations.push({ url: r.url, title: r.title, snippet: r.snippet });
  }
  for (const url of data.citations ?? []) {
    if (!url || seen.has(url)) continue;
    seen.add(url);
    citations.push({ url });
  }

  return { text, citations };
}
