import { runScan } from "../src/lib/pipeline/run";
import { supabase } from "../src/lib/supabase";
import type { ScanEvent } from "../src/lib/types";

/** Suffix appended on re-seed so new runs don't collide with prior demo rows. */
const SEED_SUFFIX = process.env.SEED_SUFFIX ?? " 2";

const SEEDS: { brand: string; website: string; competitors?: string[] }[] = [
  {
    brand: "Nuxe",
    website: "nuxe.com",
    competitors: ["L'Occitane", "Caudalie", "Avène", "Vichy"],
  },
  {
    brand: "KYX AI",
    website: "kyx-ai.com",
  },
];

async function main() {
  const client = supabase();
  if (!client) {
    console.error(
      "x Supabase env vars missing - set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in .env.local"
    );
    process.exit(1);
  }

  const force = process.env.SEED_FORCE === "1";
  console.log(`→ Seed run (suffix="${SEED_SUFFIX.trim()}", force=${force})`);
  console.log(
    `→ Internal: ${process.env.GEO_INTERNAL_PROVIDER ?? "(default)"} · Tested: ${process.env.GEO_TESTED_PROVIDERS ?? "(default)"} · Prompts: ${process.env.GEO_PROMPT_COUNT ?? "(default)"}`
  );

  for (const seed of SEEDS) {
    const brand = `${seed.brand}${SEED_SUFFIX}`;

    if (!force) {
      const { data } = await client
        .from("scans")
        .select("id, created_at, visibility_score")
        .ilike("brand", brand)
        .order("created_at", { ascending: false })
        .limit(1);

      if (data && data.length > 0) {
        const last = data[0];
        const age = Math.round(
          (Date.now() - new Date(last.created_at).getTime()) / (60 * 60 * 1000)
        );
        console.log(
          `✓ ${brand}: already in DB (${age}h ago, score ${last.visibility_score}). Skipping. Set SEED_FORCE=1 to re-run.`
        );
        continue;
      }
    }

    console.log(`→ Scanning ${brand} (${seed.website})…`);
    let savedId: string | null = null;

    await runScan(
      { brand, website: seed.website, competitors: seed.competitors },
      (event: ScanEvent) => {
        if (event.type === "context") {
          console.log(`  · context: ${event.context.category}, ${event.context.language}`);
        } else if (event.type === "crawler") {
          console.log(`  · crawler: score ${event.audit.score}/100, llms.txt=${event.audit.llmsTxt.present}`);
        } else if (event.type === "prompts") {
          console.log(`  · prompts: ${event.prompts.length} generated`);
        } else if (event.type === "metrics") {
          console.log(
            `  · metrics: visibility ${event.metrics.visibilityScore}/100, mention ${(event.metrics.mentionRate * 100).toFixed(0)}%`
          );
        } else if (event.type === "recommendations") {
          console.log(`  · recommendations: ${event.recommendations.length}`);
        } else if (event.type === "plan") {
          console.log(
            `  · action plan: ${event.plan.contentBriefs.length} briefs, ${event.plan.channels.length} channels`
          );
        } else if (event.type === "saved") {
          savedId = event.id;
        } else if (event.type === "error") {
          console.error(`  ✖ error: ${event.message}`);
        }
      }
    );

    if (savedId) {
      console.log(`✓ ${brand}: saved (${savedId})`);
    } else {
      console.error(`✖ ${brand}: not persisted`);
    }
  }

  console.log("\n→ Final DB state:");
  const { data: all } = await client
    .from("scans")
    .select("brand, website, visibility_score, mention_rate, created_at")
    .order("created_at", { ascending: false })
    .limit(20);
  for (const s of all ?? []) {
    console.log(
      `  ${s.brand.padEnd(18)} ${String(s.visibility_score).padStart(3)}/100  ${(Number(s.mention_rate) * 100).toFixed(0).padStart(3)}%  ${s.created_at}`
    );
  }
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error("✖ Seed failed:", err);
    process.exit(1);
  }
);
