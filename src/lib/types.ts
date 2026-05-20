export type ProviderId = "openai" | "anthropic" | "perplexity";

export type Citation = {
  url: string;
  title?: string;
  snippet?: string;
};

export type ScanInput = {
  brand: string;
  website: string;
  competitors?: string[];
};

export type BrandContext = {
  brand: string;
  website: string;
  aliases: string[];
  category: string;
  positioning: string;
  audience: string;
  geos: string[];
  language: string;
  competitors: string[];
  rawSnippet?: string;
};

export type GeneratedPrompt = {
  id: string;
  text: string;
  category: "discovery" | "comparison" | "problem-solution" | "geo-local" | "long-tail";
  rationale: string;
};

export type ModelResponse = {
  promptId: string;
  provider: ProviderId;
  model: string;
  response: string;
  latencyMs: number;
  citations?: Citation[];
  error?: string;
};

export type ResponseAnalysis = {
  promptId: string;
  provider: ProviderId;
  model: string;
  brandMentioned: boolean;
  brandPosition: number | null;
  totalBrandsMentioned: number;
  competitorsMentioned: string[];
  sentiment: "positive" | "neutral" | "negative" | "absent";
  excerpt: string | null;
  reasoning: string;
};

export type Metrics = {
  visibilityScore: number;
  mentionRate: number;
  avgPosition: number | null;
  shareOfVoice: number;
  sentimentBreakdown: {
    positive: number;
    neutral: number;
    negative: number;
    absent: number;
  };
  byProvider: Partial<
    Record<
      ProviderId,
      {
        mentionRate: number;
        avgPosition: number | null;
        sampleSize: number;
      }
    >
  >;
  topCompetitors: { name: string; mentions: number }[];
  topSources: { domain: string; mentions: number; sampleUrl: string }[];
};

export type Recommendation = {
  title: string;
  priority: "high" | "medium" | "low";
  category: "content" | "structure" | "authority" | "technical" | "off-page";
  rationale: string;
  action: string;
  evidence: string;
};

export type BotAccess = {
  name: string;
  vendor: string;
  allowed: boolean;
  rule: string;
};

export type CrawlerAudit = {
  robotsTxt: {
    present: boolean;
    url: string;
    sizeBytes?: number;
    hasAiRules: boolean;
    error?: string;
  };
  llmsTxt: {
    present: boolean;
    url: string;
    sizeBytes?: number;
    preview?: string;
    error?: string;
  };
  bots: BotAccess[];
  score: number;
};

export type ContentBrief = {
  title: string;
  angle: string;
  format: "comparison" | "guide" | "listicle" | "use-case" | "explainer";
  targetPromptIds: string[];
  outline: string[];
};

export type PublishingChannel = {
  type: "reddit" | "blog" | "press" | "forum" | "youtube" | "wikipedia" | "github";
  target: string;
  rationale: string;
  effort: "easy" | "medium" | "hard";
  cta: string;
};

export type ActionPlan = {
  contentBriefs: ContentBrief[];
  channels: PublishingChannel[];
};

export type ScanResult = {
  context: BrandContext;
  prompts: GeneratedPrompt[];
  responses: ModelResponse[];
  analyses: ResponseAnalysis[];
  metrics: Metrics;
  recommendations: Recommendation[];
  crawlerAudit?: CrawlerAudit;
  actionPlan?: ActionPlan;
  startedAt: string;
  finishedAt: string;
};

export type ScanEvent =
  | { type: "context"; context: BrandContext }
  | { type: "crawler"; audit: CrawlerAudit }
  | { type: "prompts"; prompts: GeneratedPrompt[] }
  | { type: "response"; response: ModelResponse }
  | { type: "analysis"; analysis: ResponseAnalysis }
  | { type: "metrics"; metrics: Metrics }
  | { type: "recommendations"; recommendations: Recommendation[] }
  | { type: "plan"; plan: ActionPlan }
  | { type: "saved"; id: string }
  | { type: "done" }
  | { type: "error"; message: string };
