export function Progress({
  steps,
}: {
  steps: { label: string; state: "pending" | "active" | "done" }[];
}) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
      <div className="text-xs uppercase tracking-wide text-[var(--muted)] mb-3">
        Scan progress
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {steps.map((step, i) => (
          <div key={i} className="flex items-center gap-2">
            <span
              className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                step.state === "done"
                  ? "bg-[var(--success)] text-white"
                  : step.state === "active"
                  ? "bg-[var(--accent)] text-[var(--accent-foreground)] pulse-soft"
                  : "border border-[var(--border)] text-[var(--muted)]"
              }`}
            >
              {step.state === "done" ? "✓" : i + 1}
            </span>
            <span
              className={
                step.state === "pending"
                  ? "text-[var(--muted)]"
                  : step.state === "active"
                  ? "font-medium"
                  : ""
              }
            >
              {step.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
