import { CONFIG } from "../config";
import { askModel } from "../providers";
import type {
  BrandContext,
  CrawlerAudit,
  GeneratedPrompt,
  ModelResponse,
  ResponseAnalysis,
  ScanEvent,
  ScanInput,
  ScanResult,
} from "../types";
import { extractBrandContext } from "./context";
import { generatePrompts } from "./prompts";
import { analyzeResponsesForPrompt } from "./analyze";
import { computeMetrics } from "./metrics";
import { runCrawlerAudit } from "./crawlerAudit";
import { generateInsights } from "./insights";
import { saveScan } from "../supabase";

async function pool<T>(items: T[], concurrency: number, fn: (item: T) => Promise<void>) {
  let i = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const idx = i++;
      if (idx >= items.length) return;
      await fn(items[idx]);
    }
  });
  await Promise.all(workers);
}

async function queryPromptAcrossModels(
  prompt: GeneratedPrompt
): Promise<ModelResponse[]> {
  return Promise.all(
    CONFIG.tested.map(async (model): Promise<ModelResponse> => {
      const start = Date.now();
      try {
        const result = await askModel({
          provider: model.provider,
          model: model.model,
          prompt: prompt.text,
        });
        return {
          promptId: prompt.id,
          provider: model.provider,
          model: model.model,
          response: result.text,
          latencyMs: Date.now() - start,
          citations: result.citations.length ? result.citations : undefined,
        };
      } catch (err) {
        return {
          promptId: prompt.id,
          provider: model.provider,
          model: model.model,
          response: "",
          latencyMs: Date.now() - start,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    })
  );
}

export async function runScan(
  input: ScanInput,
  emit: (event: ScanEvent) => void
): Promise<void> {
  const startedAt = new Date().toISOString();
  try {
    const context = await extractBrandContext(input);
    emit({ type: "context", context });

    let crawlerAudit: CrawlerAudit | undefined;
    const auditPromise = runCrawlerAudit(context.website)
      .then((audit) => {
        crawlerAudit = audit;
        emit({ type: "crawler", audit });
      })
      .catch((err) => {
        console.error("[run] crawler audit failed:", err);
      });

    const prompts = await generatePrompts(context);
    emit({ type: "prompts", prompts });

    const analyses: ResponseAnalysis[] = [];
    const allResponses: ModelResponse[] = [];

    await pool(prompts, CONFIG.maxPromptConcurrency, async (prompt) => {
      const responses = await queryPromptAcrossModels(prompt);
      for (const r of responses) {
        allResponses.push(r);
        emit({ type: "response", response: r });
      }

      const batch = await analyzeResponsesForPrompt({
        context: context as BrandContext,
        prompt,
        responses,
      });
      for (const a of batch) {
        analyses.push(a);
        emit({ type: "analysis", analysis: a });
      }
    });

    const metrics = computeMetrics(analyses, allResponses);
    emit({ type: "metrics", metrics });

    const { recommendations, actionPlan } = await generateInsights({
      context: context as BrandContext,
      prompts,
      analyses,
      metrics,
    });
    emit({ type: "recommendations", recommendations });
    emit({ type: "plan", plan: actionPlan });

    await auditPromise;

    const result: ScanResult = {
      context,
      prompts,
      responses: allResponses,
      analyses,
      metrics,
      recommendations,
      crawlerAudit,
      actionPlan: actionPlan ?? undefined,
      startedAt,
      finishedAt: new Date().toISOString(),
    };
    try {
      const id = await saveScan(result);
      if (id) emit({ type: "saved", id });
    } catch (err) {
      console.error("[run] saveScan threw:", err);
    }

    emit({ type: "done" });
  } catch (err) {
    emit({
      type: "error",
      message: err instanceof Error ? err.message : String(err),
    });
  }
}
