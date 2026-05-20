# GEO Visibility Scanner

MVP built for the KYX AI technical case study.

The app scans how a brand appears in AI-generated answers, compares it with competitors, and returns concrete recommendations to improve visibility.

Live demo: https://geo-visibility-scanner.vercel.app/

For the preloaded demo, open **Recent scans** and select `Nuxe 2` or `KYX AI 2`.

## Features

- Brand and website input, with optional known competitors.
- Automatic brand context extraction from the homepage.
- Prompt generation across five intent categories: discovery, comparison, problem-solution, geo-local, and long-tail.
- Queries to OpenAI, Anthropic, and Perplexity.
- Perplexity citation extraction to understand which sources AI engines rely on.
- Visibility score, mention rate, share of voice, average position, and provider breakdown.
- Prompt-level drilldown with model answers, analysis, and citations.
- Crawler audit for `robots.txt`, `llms.txt`, and major AI user-agents.
- Recommendations and action plan with article ideas and channel suggestions.
- Supabase persistence for recent scans.

## Stack

- Next.js
- TypeScript
- Tailwind CSS
- OpenAI API
- Anthropic API
- Perplexity API
- Supabase
- Vercel

## Local setup

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Open http://localhost:3000.

Required environment variables:

```env
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
PERPLEXITY_API_KEY=
```

Optional persistence:

```env
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

If Supabase is configured, run the migrations in order:

```text
supabase/migrations/0001_init.sql
supabase/migrations/0002_audit_actionplan.sql
```

Without Supabase, the scan still works but results are not saved.

## Useful commands

```bash
pnpm dev
pnpm build
pnpm exec tsc --noEmit
pnpm seed
```

To re-seed the demo rows:

```bash
SEED_FORCE=1 pnpm seed
```

By default, the seed script stores new demo rows as `Nuxe 2` and `KYX AI 2`.

## Cost controls

The case study provides limited API budgets, so the pipeline tries to avoid unnecessary calls.

Implemented controls:

- Batched analysis: one structured extraction call per prompt instead of one per model response.
- Batched insights: recommendations and action plan are generated together.
- In-memory cache for development and demo replays.
- Configurable prompt count with `GEO_PROMPT_COUNT`.
- Development mode with fewer prompts and cheaper provider choices.
- Retry with exponential backoff for rate limits.

Useful environment variables:

```env
GEO_PROMPT_COUNT=5
GEO_DEV=1
GEO_INTERNAL_PROVIDER=anthropic
GEO_TESTED_PROVIDERS=anthropic,perplexity
GEO_CACHE=1
```

## How the scan works

1. Fetch homepage content and infer brand context.
2. Generate realistic prompts for the brand's category.
3. Query configured AI providers for each prompt.
4. Analyze each answer for brand mention, position, competitors, and sentiment.
5. Compute visibility metrics.
6. Build recommendations and an action plan.
7. Save the result to Supabase if configured.

The `/api/scan` route streams NDJSON events so the UI can update progressively while the scan runs.

## Project structure

```text
src/
  app/
    page.tsx
    api/scan/route.ts
    api/scans/route.ts
    api/scans/[id]/route.ts
  components/
    Dashboard.tsx
    ScanForm.tsx
    PromptResults.tsx
    Recommendations.tsx
    ActionPlan.tsx
    CrawlerAudit.tsx
  lib/
    config.ts
    types.ts
    supabase.ts
    cache.ts
    providers/
    pipeline/

docs/
  ARCHITECTURE.md

supabase/
  migrations/
```

## Architecture notes

The short architecture and production roadmap is in:

```text
docs/ARCHITECTURE.md
```

It explains the main product and technical choices, the current limits of the MVP, and what would need to change for a production version.

## Current limits

- A scan is a snapshot; LLM answers can vary between runs.
- Prompt generation is dynamic, so production tracking would need stable prompt IDs.
- The score currently combines no-web and web-grounded providers, although they measure different things.
- The site audit is still shallow: homepage, `robots.txt`, and `llms.txt`, not a full crawl.
- Recommendations depend on the number and quality of generated prompts.

## Deployment

The app is deployed on Vercel.

For production, set the same API keys and Supabase variables in the Vercel project environment.

## License

No public license. Built for the KYX AI case study.
