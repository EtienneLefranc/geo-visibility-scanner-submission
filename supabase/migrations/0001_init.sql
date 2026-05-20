-- GEO Visibility Scanner - Supabase schema
-- Single table, JSONB blobs. Cheap to ship, fine to denormalize later.

create extension if not exists "pgcrypto";

create table if not exists public.scans (
  id uuid primary key default gen_random_uuid(),
  brand text not null,
  website text not null,
  visibility_score int not null,
  mention_rate numeric(5, 4) not null,
  duration_ms int not null,
  context jsonb not null,
  prompts jsonb not null,
  responses jsonb not null,
  analyses jsonb not null,
  metrics jsonb not null,
  recommendations jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists scans_created_idx on public.scans (created_at desc);
create index if not exists scans_brand_idx on public.scans (lower(brand));

-- Lock down: only the service role (used server-side) can read/write.
-- Client UI hits Next.js API routes, never Supabase directly.
alter table public.scans enable row level security;
