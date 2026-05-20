export function ScoreGauge({ score }: { score: number }) {
  const r = 56;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score));
  const offset = c - (pct / 100) * c;
  const tone =
    pct >= 70 ? "var(--success)" : pct >= 40 ? "var(--warning)" : "var(--danger)";
  const label = pct >= 70 ? "Strong" : pct >= 40 ? "Mixed" : "Weak";

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 flex items-center gap-6">
      <svg width="140" height="140" viewBox="0 0 140 140" className="-rotate-90">
        <circle
          cx="70"
          cy="70"
          r={r}
          fill="none"
          stroke="var(--border)"
          strokeWidth="10"
        />
        <circle
          cx="70"
          cy="70"
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 800ms ease" }}
        />
      </svg>
      <div>
        <div className="text-xs uppercase tracking-wide text-[var(--muted)]">
          Visibility Score
        </div>
        <div className="mt-1 text-5xl font-bold tabular-nums">{pct}</div>
        <div className="mt-1 text-sm font-medium" style={{ color: tone }}>
          {label} presence in AI answers
        </div>
        <div className="mt-2 text-xs text-[var(--muted)] max-w-xs">
          Composite of mention rate (55%), share of voice (30%), and rank (15%).
        </div>
      </div>
    </div>
  );
}
