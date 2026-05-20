import type { ProviderId } from "./types";

const isDev =
  process.env.NODE_ENV === "development" || process.env.GEO_DEV === "1";

const PROMPT_COUNT = Number(
  process.env.GEO_PROMPT_COUNT ?? (isDev ? 5 : 10)
);

type InternalProviderConfig = { provider: ProviderId; model: string };

const INTERNAL_PRESETS: Record<string, InternalProviderConfig> = {
  openai: { provider: "openai", model: "gpt-4o-mini" },
  anthropic: { provider: "anthropic", model: "claude-haiku-4-5" },
};

function resolveInternal(): InternalProviderConfig {
  const choice = (
    process.env.GEO_INTERNAL_PROVIDER ?? (isDev ? "anthropic" : "openai")
  ).toLowerCase();
  return INTERNAL_PRESETS[choice] ?? INTERNAL_PRESETS.openai;
}

const ALL_TESTED = [
  { provider: "openai" as ProviderId, model: "gpt-4o-mini", label: "ChatGPT (gpt-4o-mini)" },
  { provider: "anthropic" as ProviderId, model: "claude-haiku-4-5", label: "Claude (haiku-4-5)" },
  { provider: "perplexity" as ProviderId, model: "sonar", label: "Perplexity (sonar)" },
] as const;

function resolveTested(): (typeof ALL_TESTED)[number][] {
  const env =
    process.env.GEO_TESTED_PROVIDERS ??
    (isDev ? "anthropic,perplexity" : undefined);
  if (!env) return [...ALL_TESTED];
  const wanted = new Set(
    env.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)
  );
  const picked = ALL_TESTED.filter((t) => wanted.has(t.provider));
  return picked.length ? picked : [...ALL_TESTED];
}

export const CONFIG = {
  isDev,
  prompts: {
    count: Number.isFinite(PROMPT_COUNT)
      ? Math.max(3, Math.min(20, PROMPT_COUNT))
      : isDev
        ? 5
        : 10,
  },
  tested: resolveTested(),
  internal: resolveInternal(),
  scoreWeights: {
    mentionRate: 0.55,
    shareOfVoice: 0.3,
    position: 0.15,
  },
  maxPromptConcurrency: isDev ? 1 : 2,
} as const;

export type TestedModel = (typeof CONFIG.tested)[number];
