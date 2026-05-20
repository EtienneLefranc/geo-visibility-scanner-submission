"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { ScanForm, type ScanFormValues } from "@/components/ScanForm";
import { Dashboard } from "@/components/Dashboard";
import { Progress } from "@/components/Progress";
import { RecentScans } from "@/components/RecentScans";
import type {
  ActionPlan,
  BrandContext,
  CrawlerAudit,
  GeneratedPrompt,
  Metrics,
  ModelResponse,
  Recommendation,
  ResponseAnalysis,
  ScanEvent,
  ScanResult,
} from "@/lib/types";

type Phase = "idle" | "context" | "prompts" | "querying" | "metrics" | "recs" | "done" | "error";

export default function Home() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [context, setContext] = useState<BrandContext | null>(null);
  const [prompts, setPrompts] = useState<GeneratedPrompt[]>([]);
  const [responses, setResponses] = useState<ModelResponse[]>([]);
  const [analyses, setAnalyses] = useState<ResponseAnalysis[]>([]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [crawlerAudit, setCrawlerAudit] = useState<CrawlerAudit | null>(null);
  const [actionPlan, setActionPlan] = useState<ActionPlan | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const reset = useCallback(() => {
    setError(null);
    setContext(null);
    setPrompts([]);
    setResponses([]);
    setAnalyses([]);
    setMetrics(null);
    setRecommendations([]);
    setCrawlerAudit(null);
    setActionPlan(null);
  }, []);

  const cancelScan = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const loadScanById = useCallback(async (id: string) => {
    abortRef.current?.abort();
    setError(null);
    setContext(null);
    setPrompts([]);
    setResponses([]);
    setAnalyses([]);
    setMetrics(null);
    setRecommendations([]);
    setCrawlerAudit(null);
    setActionPlan(null);
    setPhase("context");
    try {
      const res = await fetch(`/api/scans/${id}`);
      if (!res.ok) throw new Error(`Could not load scan (${res.status})`);
      const data = (await res.json()) as { scan: ScanResult };
      const s = data.scan;
      setContext(s.context);
      setPrompts(s.prompts);
      setResponses(s.responses);
      setAnalyses(s.analyses);
      setMetrics(s.metrics);
      setRecommendations(s.recommendations);
      setCrawlerAudit(s.crawlerAudit ?? null);
      setActionPlan(s.actionPlan ?? null);
      setPhase("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load scan");
      setPhase("error");
    }
  }, []);

  const handleScan = useCallback(async (values: ScanFormValues) => {
    reset();
    setPhase("context");

    const competitors = values.competitors
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    let res: Response;
    try {
      res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brand: values.brand,
          website: values.website,
          competitors,
        }),
        signal: ctrl.signal,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
      setPhase("error");
      return;
    }

    if (!res.ok || !res.body) {
      let msg = `Scan failed (${res.status})`;
      try {
        const data = await res.json();
        if (data?.error) msg = data.error;
      } catch {}
      setError(msg);
      setPhase("error");
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          let event: ScanEvent;
          try {
            event = JSON.parse(line);
          } catch {
            continue;
          }
          handleEvent(event);
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setPhase("idle");
      } else {
        setError(err instanceof Error ? err.message : "Stream interrupted");
        setPhase("error");
      }
    }

    function handleEvent(event: ScanEvent) {
      switch (event.type) {
        case "context":
          setContext(event.context);
          setPhase("prompts");
          break;
        case "crawler":
          setCrawlerAudit(event.audit);
          break;
        case "prompts":
          setPrompts(event.prompts);
          setPhase("querying");
          break;
        case "response":
          setResponses((r) => [...r, event.response]);
          break;
        case "analysis":
          setAnalyses((a) => [...a, event.analysis]);
          break;
        case "metrics":
          setMetrics(event.metrics);
          setPhase("recs");
          break;
        case "recommendations":
          setRecommendations(event.recommendations);
          setPhase("done");
          break;
        case "plan":
          setActionPlan(event.plan);
          break;
        case "saved":
          setRefreshKey((k) => k + 1);
          break;
        case "done":
          setPhase("done");
          break;
        case "error":
          setError(event.message);
          setPhase("error");
          break;
      }
    }
  }, [reset]);

  const isScanning = phase !== "idle" && phase !== "done" && phase !== "error";

  const steps = useMemo(
    () => [
      { label: "Brand context", state: stepState(phase, "context") },
      { label: "Generate prompts", state: stepState(phase, "prompts") },
      { label: "Query AIs", state: stepState(phase, "querying") },
      { label: "Compute metrics", state: stepState(phase, "metrics") },
      { label: "Recommendations", state: stepState(phase, "recs") },
    ],
    [phase]
  );

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-10 sm:py-16">
      <header className="mb-8 sm:mb-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] px-3 py-1 text-xs text-[var(--muted)] mb-4">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--success)]" />
          GEO Visibility Scanner · MVP
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
          How does <span className="underline decoration-[var(--accent)]/30 underline-offset-4">AI search</span> see your brand?
        </h1>
        <p className="mt-3 text-base text-[var(--muted)] max-w-2xl">
          Measure how often your brand surfaces in ChatGPT and Claude answers for realistic
          customer queries, where you rank vs. competitors, and what to do about it.
        </p>
      </header>

      <div className="mb-6">
        <ScanForm onSubmit={handleScan} isScanning={isScanning} />
      </div>

      <div className="mb-6">
        <RecentScans
          onLoad={loadScanById}
          refreshKey={refreshKey}
          disabled={isScanning}
        />
      </div>

      {(isScanning || phase === "done" || phase === "error") && (
        <div className="mb-6 space-y-3">
          <Progress steps={steps} />
          {isScanning && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={cancelScan}
                className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--muted)] hover:text-foreground hover:border-foreground/40 transition"
              >
                Cancel scan
              </button>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-900/20 dark:text-red-300">
          <div className="font-medium">Scan failed</div>
          <div className="mt-1 text-xs">{error}</div>
        </div>
      )}

      {context && (
        <Dashboard
          context={context}
          prompts={prompts}
          responses={responses}
          analyses={analyses}
          metrics={metrics}
          recommendations={recommendations}
          crawlerAudit={crawlerAudit}
          actionPlan={actionPlan}
        />
      )}

    </main>
  );
}

function stepState(
  phase: Phase,
  step: "context" | "prompts" | "querying" | "metrics" | "recs"
): "pending" | "active" | "done" {
  const order: Phase[] = ["idle", "context", "prompts", "querying", "metrics", "recs", "done"];
  const stepIdx = order.indexOf(step);
  const phaseIdx = order.indexOf(phase);
  if (phaseIdx === -1 || stepIdx === -1) return "pending";
  if (phase === "done") return "done";
  if (phaseIdx > stepIdx) return "done";
  if (phaseIdx === stepIdx) return "active";
  return "pending";
}
