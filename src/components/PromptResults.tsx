"use client";

import { useState } from "react";
import type {
  BrandContext,
  Citation,
  GeneratedPrompt,
  ModelResponse,
  ProviderId,
  ResponseAnalysis,
} from "@/lib/types";
import { PROVIDER_LABEL } from "@/lib/providerMeta";

export function PromptResults({
  prompts,
  responses,
  analyses,
  context,
}: {
  prompts: GeneratedPrompt[];
  responses: ModelResponse[];
  analyses: ResponseAnalysis[];
  context: BrandContext;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
      <h3 className="text-base font-semibold mb-1">Per-prompt breakdown</h3>
      <p className="text-xs text-[var(--muted)] mb-4">
        Each row is a realistic discovery query asked to each AI. Click to inspect the raw answer.
      </p>
      <div className="divide-y divide-[var(--border)]">
        {prompts.map((prompt) => {
          const promptAnalyses = analyses.filter((a) => a.promptId === prompt.id);
          const promptResponses = responses.filter((r) => r.promptId === prompt.id);
          const key = prompt.id;
          const isOpen = expanded === key;
          const anyMention = promptAnalyses.some((a) => a.brandMentioned);

          return (
            <div key={key} className="py-3">
              <button
                onClick={() => setExpanded(isOpen ? null : key)}
                className="w-full text-left group"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-1.5 flex-shrink-0">
                    <CategoryDot category={prompt.category} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{prompt.text}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
                      <span className="capitalize">{prompt.category.replace("-", " ")}</span>
                      {promptAnalyses.length === 0 && promptResponses.length > 0 && (
                        <span className="pulse-soft">analyzing…</span>
                      )}
                      {promptAnalyses.length === 0 && promptResponses.length === 0 && (
                        <span className="pulse-soft">querying AIs…</span>
                      )}
                      {promptAnalyses.map((a) => (
                        <ResultPill key={a.provider + a.model} analysis={a} />
                      ))}
                    </div>
                  </div>
                  <div className="text-xs text-[var(--muted)] mt-1.5">
                    {anyMention ? "✓" : promptAnalyses.length ? "✗" : ""}
                  </div>
                </div>
              </button>

              {isOpen && (
                <div className="mt-3 ml-7 space-y-3 text-sm">
                  <div className="text-xs text-[var(--muted)] italic">
                    Intent: {prompt.rationale}
                  </div>
                  {promptResponses.map((r) => {
                    const a = promptAnalyses.find(
                      (x) => x.provider === r.provider && x.model === r.model
                    );
                    return (
                      <div
                        key={r.provider + r.model}
                        className="rounded-lg border border-[var(--border)] bg-background p-3"
                      >
                        <div className="flex items-center justify-between text-xs text-[var(--muted)] mb-2">
                          <span className="font-medium text-foreground">
                            {PROVIDER_LABEL[r.provider]} · {r.model}
                          </span>
                          <span>{r.latencyMs}ms</span>
                        </div>
                        {r.error ? (
                          <div className="text-xs text-[var(--danger)]">Error: {r.error}</div>
                        ) : (
                          <>
                            <div className="text-sm whitespace-pre-wrap leading-relaxed">
                              {highlight(r.response, context.aliases)}
                            </div>
                            {r.citations && r.citations.length > 0 && (
                              <CitationList citations={r.citations} />
                            )}
                            {a && (
                              <div className="mt-3 pt-3 border-t border-[var(--border)] text-xs text-[var(--muted)]">
                                {a.reasoning}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ResultPill({ analysis }: { analysis: ResponseAnalysis }) {
  const tone = analysis.brandMentioned
    ? analysis.sentiment === "positive"
      ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
      : analysis.sentiment === "negative"
      ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
      : "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
    : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400";

  const provider = analysis.provider as ProviderId;
  const label = analysis.brandMentioned
    ? `${PROVIDER_LABEL[provider]}: #${analysis.brandPosition ?? "N/A"}`
    : `${PROVIDER_LABEL[provider]}: missing`;

  return <span className={`rounded-full px-2 py-0.5 ${tone}`}>{label}</span>;
}

function CitationList({ citations }: { citations: Citation[] }) {
  return (
    <div className="mt-3 pt-3 border-t border-[var(--border)]">
      <div className="text-xs uppercase tracking-wide text-[var(--muted)] mb-1.5">
        Sources ({citations.length})
      </div>
      <ol className="space-y-1 text-xs">
        {citations.map((c, i) => {
          let domain = c.url;
          try {
            domain = new URL(c.url).hostname.replace(/^www\./, "");
          } catch {}
          return (
            <li key={c.url + i} className="flex items-baseline gap-2 min-w-0">
              <span className="text-[var(--muted)] tabular-nums">[{i + 1}]</span>
              <a
                href={c.url}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate text-sky-700 dark:text-sky-300 hover:underline"
                title={c.title ?? c.url}
              >
                {c.title ?? domain}
              </a>
              <span className="ml-auto shrink-0 text-[var(--muted)]">{domain}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function CategoryDot({ category }: { category: GeneratedPrompt["category"] }) {
  const colors: Record<GeneratedPrompt["category"], string> = {
    discovery: "bg-blue-500",
    comparison: "bg-purple-500",
    "problem-solution": "bg-orange-500",
    "geo-local": "bg-emerald-500",
    "long-tail": "bg-pink-500",
  };
  return <div className={`w-2 h-2 rounded-full ${colors[category]}`} />;
}

function highlight(text: string, aliases: string[]): React.ReactNode {
  const sorted = [...aliases]
    .filter((a) => a && a.trim().length >= 2)
    .sort((a, b) => b.length - a.length);
  if (!sorted.length) return text;
  const escaped = sorted.map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(${escaped})(?![\\p{L}\\p{N}])`, "giu");
  const parts = text.split(re);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <mark
        key={i}
        className="bg-yellow-200 dark:bg-yellow-500/30 text-foreground rounded px-0.5"
      >
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}
