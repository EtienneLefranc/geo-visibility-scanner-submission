"use client";

import { useEffect, useState } from "react";
import type { ScanSummary } from "@/lib/supabase";

export function RecentScans({
  onLoad,
  refreshKey,
  disabled,
}: {
  onLoad: (id: string) => void;
  refreshKey: number;
  disabled: boolean;
}) {
  const [scans, setScans] = useState<ScanSummary[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/scans")
      .then((r) => (r.ok ? r.json() : { scans: [] }))
      .then((data) => {
        if (!cancelled) setScans(data.scans ?? []);
      })
      .catch(() => {
        if (!cancelled) setScans([]);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  if (!scans || scans.length === 0) return null;

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
      <div className="flex items-baseline justify-between mb-2">
        <h3 className="text-xs uppercase tracking-wide text-[var(--muted)]">
          Recent scans
        </h3>
        <span className="text-xs text-[var(--muted)]">{scans.length}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {scans.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onLoad(s.id)}
            disabled={disabled}
            className="group flex items-center gap-2 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs hover:bg-[var(--border)]/30 transition disabled:opacity-50"
            title={`${s.website} · ${new Date(s.created_at).toLocaleString()}`}
          >
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${
                s.visibility_score >= 70
                  ? "bg-[var(--success)]"
                  : s.visibility_score >= 40
                  ? "bg-[var(--warning)]"
                  : "bg-[var(--danger)]"
              }`}
            />
            <span className="font-medium">{s.brand}</span>
            <span className="text-[var(--muted)] tabular-nums">
              {s.visibility_score}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
