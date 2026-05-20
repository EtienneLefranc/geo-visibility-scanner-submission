import type { ProviderId } from "./types";

export const PROVIDER_LABEL: Record<ProviderId, string> = {
  openai: "ChatGPT",
  anthropic: "Claude",
  perplexity: "Perplexity",
};

export const PROVIDER_DOT: Record<ProviderId, string> = {
  openai: "bg-emerald-500",
  anthropic: "bg-orange-500",
  perplexity: "bg-sky-500",
};
