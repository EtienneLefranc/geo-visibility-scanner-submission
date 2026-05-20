import { cacheKey, withCache } from "../cache";
import type { BotAccess, CrawlerAudit } from "../types";

const AI_BOTS: { name: string; vendor: string }[] = [
  { name: "GPTBot", vendor: "OpenAI" },
  { name: "OAI-SearchBot", vendor: "OpenAI" },
  { name: "ChatGPT-User", vendor: "OpenAI" },
  { name: "ClaudeBot", vendor: "Anthropic" },
  { name: "anthropic-ai", vendor: "Anthropic" },
  { name: "PerplexityBot", vendor: "Perplexity" },
  { name: "Perplexity-User", vendor: "Perplexity" },
  { name: "Google-Extended", vendor: "Google" },
  { name: "Applebot-Extended", vendor: "Apple" },
  { name: "CCBot", vendor: "Common Crawl" },
  { name: "Bytespider", vendor: "ByteDance" },
  { name: "Meta-ExternalAgent", vendor: "Meta" },
];

function normalizeOrigin(website: string): string {
  try {
    const u = website.startsWith("http") ? website : `https://${website}`;
    const parsed = new URL(u);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return `https://${website.replace(/\/+$/, "")}`;
  }
}

async function fetchText(
  url: string,
  timeoutMs = 6000
): Promise<{ ok: boolean; text: string; status: number; error?: string }> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; GeoVisibilityScanner/0.1; +https://geo-scanner.example)",
        Accept: "text/plain, */*;q=0.5",
      },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "follow",
    });
    if (!res.ok) return { ok: false, text: "", status: res.status };
    const text = await res.text();
    return { ok: true, text, status: res.status };
  } catch (err) {
    return {
      ok: false,
      text: "",
      status: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

type RobotsGroup = { agents: string[]; rules: { type: "allow" | "disallow"; path: string }[] };

function parseRobotsTxt(body: string): RobotsGroup[] {
  const groups: RobotsGroup[] = [];
  let current: RobotsGroup | null = null;
  for (const rawLine of body.split(/\r?\n/)) {
    const noComment = rawLine.replace(/#.*$/, "").trim();
    if (!noComment) {
      current = null;
      continue;
    }
    const [keyRaw, ...rest] = noComment.split(":");
    if (!rest.length) continue;
    const key = keyRaw.trim().toLowerCase();
    const value = rest.join(":").trim();
    if (key === "user-agent") {
      if (!current) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value);
    } else if (key === "allow" || key === "disallow") {
      if (!current) {
        current = { agents: ["*"], rules: [] };
        groups.push(current);
      }
      current.rules.push({ type: key, path: value });
    } else {
      // sitemap, host, crawl-delay: ignore for our access check
    }
  }
  return groups;
}

function botAccess(groups: RobotsGroup[], botName: string): BotAccess {
  const lcBot = botName.toLowerCase();
  const directGroups = groups.filter((g) => g.agents.some((a) => a.toLowerCase() === lcBot));
  const wildcardGroups = groups.filter((g) => g.agents.includes("*"));
  const applicable = directGroups.length ? directGroups : wildcardGroups;

  if (!applicable.length) {
    return {
      name: botName,
      vendor: "",
      allowed: true,
      rule: "no rule (default allow)",
    };
  }

  const rules = applicable.flatMap((g) => g.rules);
  const blanketDisallow = rules.some((r) => r.type === "disallow" && r.path === "/");
  const blanketAllow = rules.some((r) => r.type === "allow" && r.path === "/");
  const emptyDisallow = rules.some((r) => r.type === "disallow" && r.path === "");

  if (blanketDisallow && !blanketAllow) {
    return {
      name: botName,
      vendor: "",
      allowed: false,
      rule: directGroups.length ? "Disallow: / (named)" : "Disallow: / (via *)",
    };
  }

  if (blanketAllow) {
    return {
      name: botName,
      vendor: "",
      allowed: true,
      rule: directGroups.length ? "Allow: / (named)" : "Allow: / (via *)",
    };
  }

  if (emptyDisallow) {
    return {
      name: botName,
      vendor: "",
      allowed: true,
      rule: directGroups.length ? "Disallow: (empty, full allow)" : "Disallow: (empty, via *)",
    };
  }

  // Partial rules: assume allowed for the homepage / training corpus
  return {
    name: botName,
    vendor: "",
    allowed: true,
    rule: directGroups.length
      ? `${rules.length} path rule(s) (named)`
      : `${rules.length} path rule(s) (via *)`,
  };
}

function computeScore(
  bots: BotAccess[],
  hasLlmsTxt: boolean,
  robotsPresent: boolean,
  hasAiRules: boolean
): number {
  const critical = bots.filter((b) =>
    ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"].includes(b.name)
  );
  const criticalAllowed = critical.filter((b) => b.allowed).length;
  let score = (criticalAllowed / Math.max(1, critical.length)) * 70;
  if (robotsPresent) score += 10;
  if (hasLlmsTxt) score += 15;
  if (hasAiRules) score += 5;
  return Math.round(Math.min(100, score));
}

export async function runCrawlerAudit(website: string): Promise<CrawlerAudit> {
  return withCache(
    cacheKey(["crawlerAudit", website]),
    () => runCrawlerAuditUncached(website),
    3_600_000
  );
}

async function runCrawlerAuditUncached(website: string): Promise<CrawlerAudit> {
  const origin = normalizeOrigin(website);
  const robotsUrl = `${origin}/robots.txt`;
  const llmsUrl = `${origin}/llms.txt`;

  const [robotsRes, llmsRes] = await Promise.all([fetchText(robotsUrl), fetchText(llmsUrl)]);

  const groups = robotsRes.ok ? parseRobotsTxt(robotsRes.text) : [];
  const declaredAgents = new Set(
    groups.flatMap((g) => g.agents.map((a) => a.toLowerCase()))
  );
  const hasAiRules = AI_BOTS.some((b) => declaredAgents.has(b.name.toLowerCase()));

  const bots: BotAccess[] = AI_BOTS.map((b) => {
    const access = botAccess(groups, b.name);
    return { ...access, vendor: b.vendor };
  });

  const llmsPreview = llmsRes.ok ? llmsRes.text.split(/\r?\n/).slice(0, 6).join("\n").slice(0, 600) : undefined;

  const audit: CrawlerAudit = {
    robotsTxt: {
      present: robotsRes.ok,
      url: robotsUrl,
      sizeBytes: robotsRes.ok ? robotsRes.text.length : undefined,
      hasAiRules,
      error: robotsRes.ok ? undefined : robotsRes.error ?? `HTTP ${robotsRes.status}`,
    },
    llmsTxt: {
      present: llmsRes.ok,
      url: llmsUrl,
      sizeBytes: llmsRes.ok ? llmsRes.text.length : undefined,
      preview: llmsPreview,
      error: llmsRes.ok ? undefined : llmsRes.error ?? `HTTP ${llmsRes.status}`,
    },
    bots,
    score: computeScore(bots, llmsRes.ok, robotsRes.ok, hasAiRules),
  };

  return audit;
}
