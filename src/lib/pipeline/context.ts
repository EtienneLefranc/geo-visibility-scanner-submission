import * as cheerio from "cheerio";
import { z } from "zod";
import { cacheKey, withCache } from "../cache";
import { internalJson } from "../providers/internalJson";
import type { BrandContext } from "../types";

const ContextSchema = z.object({
  category: z.string().describe("Primary product category, e.g. 'premium skincare', 'B2B email warmup tools'"),
  positioning: z.string().describe("How the brand positions itself in 1-2 sentences"),
  audience: z.string().describe("Primary target audience"),
  geos: z
    .preprocess(
      (v) => (typeof v === "string" ? [v] : Array.isArray(v) ? v : []),
      z.array(z.string())
    )
    .describe("Primary geographic markets (countries or regions)"),
  language: z.string().describe("Primary language of the brand site (ISO code or English)"),
  aliases: z.array(z.string()).describe("All plausible ways the brand may be referred to (variants, full name, casual)"),
  competitors: z.array(z.string()).describe("Likely direct competitors based on category and positioning, 5-8 names"),
});

async function fetchHomepageText(url: string): Promise<string> {
  try {
    const normalized = url.startsWith("http") ? url : `https://${url}`;
    const res = await fetch(normalized, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; GeoVisibilityScanner/0.1; +https://example.com)",
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return "";
    const html = await res.text();
    const $ = cheerio.load(html);
    $("script,style,noscript,svg").remove();
    const title = $("title").first().text().trim();
    const description = $('meta[name="description"]').attr("content")?.trim() ?? "";
    const ogDescription = $('meta[property="og:description"]').attr("content")?.trim() ?? "";
    const h1s = $("h1").map((_, el) => $(el).text().trim()).get().filter(Boolean);
    const h2s = $("h2").map((_, el) => $(el).text().trim()).get().filter(Boolean).slice(0, 10);
    const bodyText = $("body").text().replace(/\s+/g, " ").trim().slice(0, 4000);
    return [
      `TITLE: ${title}`,
      `META: ${description}`,
      `OG: ${ogDescription}`,
      `H1: ${h1s.join(" | ")}`,
      `H2: ${h2s.join(" | ")}`,
      `BODY: ${bodyText}`,
    ]
      .filter((line) => line.split(": ")[1])
      .join("\n");
  } catch {
    return "";
  }
}

export async function extractBrandContext(input: {
  brand: string;
  website: string;
  competitors?: string[];
}): Promise<BrandContext> {
  const rawSnippet = await withCache(
    cacheKey(["homepage", input.website]),
    () => fetchHomepageText(input.website),
    3_600_000
  );
  const userPrompt = `Brand: ${input.brand}
Website: ${input.website}
${rawSnippet ? `\nHomepage signals:\n${rawSnippet}` : "\n(Could not fetch homepage - infer from brand name and public knowledge.)"}
${input.competitors?.length ? `\nKnown competitors: ${input.competitors.join(", ")}` : ""}

Extract a precise positioning profile. Be concrete and specific (no generic answers). For aliases, include common variants the brand is known by (e.g. "Nuxe", "Nuxe Paris"). For competitors, list direct competitors a customer would consider alongside this brand.`;

  const parsed = await internalJson({
    schemaName: "BrandContext",
    schema: ContextSchema,
    system:
      "You are a market research analyst. Given a brand and homepage signals, extract a structured positioning profile that will be used to test how visible the brand is in AI search results.",
    prompt: userPrompt,
  });

  const aliases = Array.from(
    new Set([input.brand, ...parsed.aliases].map((s) => s.trim()).filter(Boolean))
  );
  const competitors = Array.from(
    new Set([...(input.competitors ?? []), ...parsed.competitors].map((s) => s.trim()).filter(Boolean))
  );

  return {
    brand: input.brand,
    website: input.website,
    aliases,
    competitors,
    category: parsed.category,
    positioning: parsed.positioning,
    audience: parsed.audience,
    geos: parsed.geos,
    language: parsed.language,
    rawSnippet: rawSnippet || undefined,
  };
}
