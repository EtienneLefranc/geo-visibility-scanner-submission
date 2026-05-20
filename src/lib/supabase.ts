import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { ActionPlan, CrawlerAudit, Metrics, ScanResult } from "./types";

let _client: SupabaseClient | null = null;

export function supabase(): SupabaseClient | null {
  if (_client) return _client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  _client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return _client;
}

export type ScanSummary = {
  id: string;
  brand: string;
  website: string;
  visibility_score: number;
  mention_rate: number;
  created_at: string;
};

function metricsPayload(
  metrics: Metrics,
  extras?: { crawlerAudit?: CrawlerAudit; actionPlan?: ActionPlan }
): Metrics & { __crawlerAudit?: CrawlerAudit; __actionPlan?: ActionPlan } {
  if (!extras?.crawlerAudit && !extras?.actionPlan) return metrics;
  return {
    ...metrics,
    ...(extras.crawlerAudit ? { __crawlerAudit: extras.crawlerAudit } : {}),
    ...(extras.actionPlan ? { __actionPlan: extras.actionPlan } : {}),
  };
}

function extractExtras(row: {
  metrics: Metrics & { __crawlerAudit?: CrawlerAudit; __actionPlan?: ActionPlan };
  crawler_audit?: CrawlerAudit | null;
  action_plan?: ActionPlan | null;
}): { crawlerAudit?: CrawlerAudit; actionPlan?: ActionPlan } {
  return {
    crawlerAudit: row.crawler_audit ?? row.metrics?.__crawlerAudit,
    actionPlan: row.action_plan ?? row.metrics?.__actionPlan,
  };
}

export async function saveScan(scan: ScanResult): Promise<string | null> {
  const client = supabase();
  if (!client) return null;
  const durationMs =
    new Date(scan.finishedAt).getTime() - new Date(scan.startedAt).getTime();

  const baseRow = {
    brand: scan.context.brand,
    website: scan.context.website,
    visibility_score: scan.metrics.visibilityScore,
    mention_rate: Number(scan.metrics.mentionRate.toFixed(4)),
    duration_ms: durationMs,
    context: scan.context,
    prompts: scan.prompts,
    responses: scan.responses,
    analyses: scan.analyses,
    metrics: metricsPayload(scan.metrics, {
      crawlerAudit: scan.crawlerAudit,
      actionPlan: scan.actionPlan,
    }),
    recommendations: scan.recommendations,
  };

  let { data, error } = await client
    .from("scans")
    .insert({
      ...baseRow,
      crawler_audit: scan.crawlerAudit ?? null,
      action_plan: scan.actionPlan ?? null,
    })
    .select("id")
    .single();

  if (
    error?.message?.includes("crawler_audit") ||
    error?.message?.includes("action_plan")
  ) {
    ({ data, error } = await client.from("scans").insert(baseRow).select("id").single());
  }

  if (error) {
    console.error("[supabase] saveScan failed:", error.message);
    return null;
  }
  return data?.id ?? null;
}

export async function listRecentScans(limit = 12): Promise<ScanSummary[]> {
  const client = supabase();
  if (!client) return [];
  const { data, error } = await client
    .from("scans")
    .select("id, brand, website, visibility_score, mention_rate, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("[supabase] listRecentScans failed:", error.message);
    return [];
  }
  return data ?? [];
}

export async function loadScan(id: string): Promise<ScanResult | null> {
  const client = supabase();
  if (!client) return null;
  let { data, error } = await client
    .from("scans")
    .select(
      "context, prompts, responses, analyses, metrics, recommendations, crawler_audit, action_plan, created_at"
    )
    .eq("id", id)
    .single();

  if (
    error?.message?.includes("crawler_audit") ||
    error?.message?.includes("action_plan")
  ) {
    ({ data, error } = await client
      .from("scans")
      .select("context, prompts, responses, analyses, metrics, recommendations, created_at")
      .eq("id", id)
      .single());
  }

  if (error || !data) return null;

  const extras = extractExtras(data);
  const { __crawlerAudit: _c, __actionPlan: _a, ...metrics } = data.metrics as Metrics & {
    __crawlerAudit?: CrawlerAudit;
    __actionPlan?: ActionPlan;
  };

  return {
    context: data.context,
    prompts: data.prompts,
    responses: data.responses,
    analyses: data.analyses,
    metrics,
    recommendations: data.recommendations,
    crawlerAudit: extras.crawlerAudit,
    actionPlan: extras.actionPlan,
    startedAt: data.created_at,
    finishedAt: data.created_at,
  };
}
