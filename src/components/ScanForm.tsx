"use client";

import { useState } from "react";

export type ScanFormValues = {
  brand: string;
  website: string;
  competitors: string;
};

export function ScanForm({
  onSubmit,
  isScanning,
}: {
  onSubmit: (values: ScanFormValues) => void;
  isScanning: boolean;
}) {
  const [brand, setBrand] = useState("");
  const [website, setWebsite] = useState("");
  const [competitors, setCompetitors] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!brand.trim() || !website.trim()) return;
    onSubmit({ brand: brand.trim(), website: website.trim(), competitors });
  }

  function tryExample(b: string, w: string, c = "") {
    setBrand(b);
    setWebsite(w);
    setCompetitors(c);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 shadow-sm"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium mb-1.5">Brand name</label>
          <input
            type="text"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="Nuxe"
            disabled={isScanning}
            className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none transition focus:border-[var(--accent)]"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1.5">Website</label>
          <input
            type="text"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="nuxe.com"
            disabled={isScanning}
            className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none transition focus:border-[var(--accent)]"
            required
          />
        </div>
      </div>

      <div className="mt-5">
        <label className="block text-sm font-medium mb-1.5">
          Known competitors{" "}
          <span className="text-[var(--muted)] font-normal">(optional, comma-separated)</span>
        </label>
        <input
          type="text"
          value={competitors}
          onChange={(e) => setCompetitors(e.target.value)}
          placeholder="L'Occitane, Caudalie, Avène"
          disabled={isScanning}
          className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none transition focus:border-[var(--accent)]"
        />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3 justify-between">
        <div className="flex flex-wrap gap-2 text-xs text-[var(--muted)]">
          <span>Try:</span>
          <button
            type="button"
            disabled={isScanning}
            onClick={() =>
              tryExample("Nuxe 2", "nuxe.com", "L'Occitane, Caudalie, Avène, Vichy")
            }
            className="rounded-full border border-[var(--border)] px-2.5 py-1 hover:bg-[var(--border)]/40 transition disabled:opacity-50"
          >
            Nuxe
          </button>
          <button
            type="button"
            disabled={isScanning}
            onClick={() =>
              tryExample("KYX AI 2", "kyx-ai.com", "Artefact, Theodo, Onepoint, Mistral AI")
            }
            className="rounded-full border border-[var(--border)] px-2.5 py-1 hover:bg-[var(--border)]/40 transition disabled:opacity-50"
          >
            KYX AI
          </button>
        </div>
        <button
          type="submit"
          disabled={isScanning || !brand.trim() || !website.trim()}
          className="rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-foreground)] transition hover:opacity-90 disabled:opacity-50"
        >
          {isScanning ? "Scanning…" : "Run GEO scan"}
        </button>
      </div>
    </form>
  );
}
